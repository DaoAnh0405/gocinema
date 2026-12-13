const AppError = require('../utils/AppError');
const env = require('../config/env');
const { query, withTransaction } = require('../config/db');
const model = require('../models/counterModel');
const orderModel = require('../models/orderModel');
const bookingModel = require('../models/bookingModel');
const foodModel = require('../models/foodModel');
const ticketModel = require('../models/staffTicketModel');
const counterService = require('./counterService');
const orderService = require('./orderService');
const paymentService = require('./paymentService');
const sepay = require('./payment/sepayProvider');
const validator = require('../validators/counterValidator');

const METHODS = [
  { value: 'CASH', label: 'Tiền mặt' },
  env.payment.provider === 'sepay'
    ? { value: 'SEPAY', label: 'SePay (QR)' }
    : { value: 'BANK_TRANSFER', label: 'Chuyển khoản (giả lập)' },
];

async function find(staffId, rawCode, conn) {
  const sql = `SELECT order_id, order_code, status, subtotal, total_amount, promotion_id, created_at,
      TIMESTAMPDIFF(SECOND, NOW(), DATE_ADD(created_at, INTERVAL ? MINUTE)) AS seconds_left
    FROM orders WHERE order_code = ? AND staff_id = ? AND channel = 'COUNTER'${conn ? ' FOR UPDATE' : ''}`;
  const params = [env.booking.holdMinutes, String(rawCode || '').toUpperCase(), staffId];
  const rows = conn ? (await conn.query(sql, params))[0] : await query(sql, params);
  if (!rows[0]) throw new AppError('Không tìm thấy đơn hàng.', 404);
  return rows[0];
}

async function settle(conn, order, method, amount, ref) {
  await orderModel.insertPayment(conn, { orderId: order.orderId, method, amount, transactionRef: ref });
  await orderModel.setPaid(conn, order.orderId);
  await bookingModel.markSeatsSoldByOrder(conn, order.orderId);
}

// Giá luôn tính ở server, ghế phải đang do chính nhân viên này giữ.
async function checkout(staffId, rawShowtimeId, body) {
  const showtimeId = validator.positiveId(rawShowtimeId);
  const ids = validator.seatIds(body.seatIds);
  const wanted = orderService.parseFoods(body.foods);
  const { method } = body;
  if (!ids.length) throw new AppError('Vui lòng chọn ít nhất một ghế.', 400);
  if (!METHODS.some((m) => m.value === method)) throw new AppError('Phương thức thanh toán không hợp lệ.', 400);

  return withTransaction(async (conn) => {
    const shift = await model.lockShift(conn, staffId);
    if (!shift) throw new AppError('Ca đã đóng hoặc rạp trực ca không còn hoạt động.', 409);
    if (await model.findPending(staffId, conn)) throw new AppError('Bạn còn một đơn đang chờ thanh toán.', 409);
    if (!await model.lockShowtime(conn, showtimeId, shift.cinema_id)) throw new AppError('Suất chiếu không còn mở bán.', 409);
    const showtime = await counterService.scopedShowtime(showtimeId, shift.cinema_id);
    const data = await counterService.seatData(showtime, staffId);
    counterService.assertPairs(data, ids);

    const locked = await bookingModel.lockSeats(conn, showtimeId, ids);
    if (locked.length !== ids.length || !locked.every((s) => s.is_held && s.held_by === staffId)) {
      throw new AppError('Ghế đã hết thời gian giữ. Vui lòng chọn lại.', 409);
    }
    const seats = data.seats.filter((s) => ids.includes(s.id));
    if (seats.some((s) => s.price === null)) throw new AppError('Có ghế chưa được cấu hình giá.', 422);

    const found = await foodModel.findActiveByIds(wanted.map((f) => f.foodId));
    if (found.length !== wanted.length) throw new AppError('Có món đã ngừng bán. Vui lòng tải lại trang.', 409);
    const foods = wanted.map((f) => ({ id: f.foodId, quantity: f.quantity,
      unitPrice: found.find((row) => row.food_id === f.foodId).price }));

    const total = seats.reduce((n, s) => n + s.price, 0)
      + foods.reduce((n, f) => n + f.unitPrice * f.quantity, 0);
    if (Number(body.total) !== total) throw new AppError('Giá đã thay đổi. Vui lòng tải lại trang.', 409);
    const received = Number(body.received);
    if (method === 'CASH' && (!Number.isSafeInteger(received) || received < total)) {
      throw new AppError('Tiền khách đưa chưa đủ.', 400);
    }

    const order = await orderModel.createPending(conn, {
      customerId: null, staffId, shiftId: shift.shift_id, channel: 'COUNTER',
      quote: { showtime, seats, foods, promo: null, subtotal: total, discount: 0, total },
    });
    if (method === 'SEPAY') {
      await bookingModel.extendHold(conn, showtimeId, ids, env.booking.holdMinutes);
    } else {
      await settle(conn, order, method, total, method === 'CASH' ? null : `MOCK-${order.orderCode}`);
    }
    return { ...order, method, change: method === 'CASH' ? received - total : 0 };
  });
}

async function cancel(staffId, code) {
  await withTransaction(async (conn) => {
    const order = await find(staffId, code, conn);
    if (order.status !== 'PENDING') throw new AppError('Đơn không còn chờ thanh toán.', 409);
    await orderModel.setCancelled(conn, order.order_id, 'CANCELLED', 'Hủy tại quầy');
    await orderModel.cancelTickets(conn, order.order_id);
    await bookingModel.releaseSeatsByOrder(conn, order.order_id);
  });
}

async function sepayForm(staffId, code) {
  const order = await find(staffId, code);
  if (order.status !== 'PENDING' || order.seconds_left <= 0) {
    throw new AppError('Đơn không còn chờ thanh toán.', 409);
  }
  const { returnBase } = env.payment.sepay;
  const staffBase = /\/booking\/payment\/sepay\/?$/.test(returnBase)
    ? returnBase.replace(/\/booking\/payment\/sepay\/?$/, '/staff/counter/payment/sepay')
    : `${env.appUrl}/staff/counter/payment/sepay`;
  return sepay.buildCheckout({ orderCode: order.order_code, amount: order.total_amount, returnBase: staffBase });
}

async function sepayReturn(staffId, code, result) {
  const order = await find(staffId, code);
  if (order.status === 'PAID') return { type: 'success', message: 'Đơn đã được thanh toán.' };
  const r = await paymentService.verifyReturn({ order: order.order_code, result });
  if (!r.valid) throw new AppError('Dữ liệu từ cổng thanh toán không hợp lệ.', 400);
  if (r.pending) return { type: 'warning', message: 'Giao dịch đang xử lý, chưa giao vé cho khách.' };
  if (!r.success) {
    if (order.status === 'PENDING') await cancel(staffId, code);
    return { type: 'error', message: 'Thanh toán không thành công, đơn đã hủy.' };
  }
  if (r.amount !== order.total_amount) throw new AppError('Số tiền thanh toán không khớp.', 400);
  await withTransaction(async (conn) => {
    const current = await find(staffId, code, conn);
    if (current.status === 'PAID') return;
    const seats = await bookingModel.lockSeatsOfOrder(conn, current.order_id);
    if (current.status !== 'PENDING' || !seats.every((s) => s.status === 0 && s.held_by === staffId)) {
      throw new AppError(`Đã thu tiền nhưng đơn ${current.order_code} hết hạn. Cần hoàn tiền cho khách.`, 409);
    }
    await settle(conn, { orderId: current.order_id }, r.method, current.total_amount, r.transactionRef);
  });
  return { type: 'success', message: 'Thanh toán SePay thành công.' };
}

async function detail(staffId, code) {
  const order = await find(staffId, code);
  const [tickets, foods, payments] = await Promise.all([ticketModel.listTickets(order.order_id),
    ticketModel.listFoods(order.order_id), ticketModel.listPayments(order.order_id)]);
  return { order, tickets, foods, payment: payments[0] || null };
}

module.exports = { METHODS, checkout, cancel, sepayForm, sepayReturn, detail };