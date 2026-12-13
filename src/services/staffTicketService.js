const AppError = require('../utils/AppError');
const staffModel = require('../models/staffModel');
const model = require('../models/staffTicketModel');
const qrcodeService = require('./qrcodeService');
const { isOrderCode } = require('../validators/staffTicketValidator');
const { ORDER_STATUS, TICKET_STATUS, SHOWTIME_STATUS } = require('../constants');

const STATUS_LABELS = Object.freeze({
  PENDING: 'Chờ thanh toán', PAID: 'Đã thanh toán', CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn',
});
const CHANNEL_LABELS = Object.freeze({ ONLINE: 'Đặt online', COUNTER: 'Bán tại quầy' });
const PAYMENT_LABELS = Object.freeze({
  CASH: 'Tiền mặt', CARD: 'Thẻ', E_WALLET: 'Ví điện tử', BANK_TRANSFER: 'Chuyển khoản',
});
const PAYMENT_STATUS_LABELS = Object.freeze({ 1: 'Thành công', 0: 'Thất bại', '-1': 'Đã hoàn tiền' });
const GUEST_LABEL = 'Khách vãng lai';

async function cinemaOf(staffId) {
  const cinemaId = await staffModel.cinemaIdOf(staffId);
  if (cinemaId === undefined) throw new AppError('Không tìm thấy hồ sơ nhân viên', 403);
  return cinemaId;
}

// trạng thái vé và lý do (nếu có) không in lại được. Chỉ in vé còn hiệu lực của đơn đã thanh toán,
// suất chưa kết thúc và chưa bị hủy
function describeTicket(ticket, orderStatus) {
  const base = { ...ticket, ended: Boolean(ticket.ended), seatLabel: `${ticket.seat_row}${ticket.seat_number}` };
  if (ticket.status === TICKET_STATUS.CANCELLED) return { ...base, label: { text: 'Đã hủy', tone: 'cancelled' }, printable: false, reason: 'Vé đã hủy' };
  if (orderStatus !== ORDER_STATUS.PAID) return { ...base, label: { text: 'Chưa có hiệu lực', tone: 'pending' }, printable: false, reason: 'Đơn chưa thanh toán' };
  if (ticket.status === TICKET_STATUS.USED) return { ...base, label: { text: 'Đã soát vé', tone: 'used' }, printable: false, reason: 'Vé đã sử dụng' };
  if (ticket.showtime_status === SHOWTIME_STATUS.CANCELLED) return { ...base, label: { text: 'Suất bị hủy', tone: 'cancelled' }, printable: false, reason: 'Suất chiếu đã hủy' };
  if (base.ended) return { ...base, label: { text: 'Suất đã chiếu', tone: 'used' }, printable: false, reason: 'Suất chiếu đã kết thúc' };
  return { ...base, label: { text: 'Còn hiệu lực', tone: 'paid' }, printable: true, reason: '' };
}

const decorateOrder = (order) => ({
  ...order,
  statusLabel: STATUS_LABELS[order.status] || order.status,
  channelLabel: CHANNEL_LABELS[order.channel] || order.channel,
  customerLabel: order.customer_name || GUEST_LABEL,
});

// kết quả tìm: chỉ đơn thuộc rạp của nhân viên
async function search(staffId, criteria) {
  const cinemaId = await cinemaOf(staffId);
  const rows = await model.search(cinemaId, criteria);
  return rows.map((row) => ({ ...decorateOrder(row), ticket_count: Number(row.ticket_count) }));
}

async function loadOrder(cinemaId, orderCode) {
  const order = isOrderCode(orderCode) ? await model.findOrder(cinemaId, orderCode.toUpperCase()) : null;
  // đơn của rạp khác báo như không tồn tại để không lộ thông tin
  if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
  return order;
}

async function detail(staffId, orderCode) {
  const order = await loadOrder(await cinemaOf(staffId), orderCode);
  const [tickets, foods, payments] = await Promise.all([
    model.listTickets(order.order_id), model.listFoods(order.order_id), model.listPayments(order.order_id),
  ]);
  const described = tickets.map((t) => describeTicket(t, order.status));
  return {
    order: decorateOrder(order),
    tickets: described,
    foods: foods.map((f) => ({ ...f, lineTotal: Number(f.quantity) * Number(f.unit_price) })),
    payments: payments.map((p) => ({
      ...p, methodLabel: PAYMENT_LABELS[p.payment_method] || p.payment_method, statusLabel: PAYMENT_STATUS_LABELS[p.status] || '',
    })),
    canReprint: described.some((t) => t.printable),
  };
}

// dữ liệu trang in: vé in được của đơn (hoặc một vé nếu có ticketId), kèm ảnh QR
async function printData(staffId, orderCode, ticketId) {
  const order = await loadOrder(await cinemaOf(staffId), orderCode);
  const all = (await model.listTickets(order.order_id)).map((t) => describeTicket(t, order.status));
  const wanted = ticketId ? all.filter((t) => t.ticket_id === ticketId) : all;
  if (ticketId && !wanted.length) throw new AppError('Không tìm thấy vé', 404);
  const tickets = wanted.filter((t) => t.printable);
  if (!tickets.length) {
    const why = [...new Set(wanted.map((t) => t.reason))].join(', ').toLowerCase();
    throw new AppError(`Không có vé nào in lại được${why ? ` (${why})` : ''}`, 409);
  }
  const qrs = await Promise.all(tickets.map((t) => qrcodeService.toDataUrl(t.qr_code)));
  return { order: decorateOrder(order), tickets: tickets.map((t, i) => ({ ...t, qrDataUrl: qrs[i] })) };
}

module.exports = { STATUS_LABELS, describeTicket, search, detail, printData };