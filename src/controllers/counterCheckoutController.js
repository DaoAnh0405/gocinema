const service = require('../services/counterCheckoutService');
const ticketService = require('../services/staffTicketService');
const asyncHandler = require('../utils/asyncHandler');
const saveSession = require('../utils/saveSession');
const AppError = require('../utils/AppError');
const { accountIdOf } = require('../utils/currentAccount');
const { money } = require('../utils/format');

const orderUrl = (code) => `/staff/counter/orders/${encodeURIComponent(code)}`;

async function go(req, res, url, type, message) {
  if (message) req.flash(type, message);
  await saveSession(req);
  res.redirect(url);
}
const guard = (work) => asyncHandler(async (req, res) => {
  try { await work(req, res); } catch (err) {
    if (!(err instanceof AppError)) throw err;
    await go(req, res, '/staff/counter', 'error', err.message);
  }
});

const checkout = asyncHandler(async (req, res) => {
  try {
    const order = await service.checkout(accountIdOf(req), req.params.id, req.body);
    if (order.method === 'SEPAY') return res.json({ success: true, redirectUrl: `${orderUrl(order.orderCode)}/sepay` });
    req.flash('success', order.method === 'CASH'
      ? `Thanh toán thành công. Tiền thừa trả khách: ${money(order.change)}` : 'Thanh toán thành công.');
    await saveSession(req);
    return res.json({ success: true, redirectUrl: orderUrl(order.orderCode) });
  } catch (err) {
    if (!(err instanceof AppError)) throw err;
    return res.status(err.status).json({ success: false, message: err.message });
  }
});

const show = guard(async (req, res) => res.render('pages/staff/counter/order', {
  title: 'Đơn tại quầy', pageStyles: ['/css/staffCounter.css'],
  ...await service.detail(accountIdOf(req), req.params.code),
}));
const sepay = guard(async (req, res) => res.render('pages/booking/gatewayRedirect', {
  title: 'Chuyển sang SePay', form: await service.sepayForm(accountIdOf(req), req.params.code),
}));
const sepayReturn = guard(async (req, res) => {
  const result = ['success', 'error', 'cancel'].includes(req.params.result) ? req.params.result : 'error';
  const r = await service.sepayReturn(accountIdOf(req), req.params.code, result);
  await go(req, res, orderUrl(req.params.code), r.type, r.message);
});
const cancel = guard(async (req, res) => {
  await service.cancel(accountIdOf(req), req.params.code);
  await go(req, res, '/staff/counter', 'success', 'Đã hủy đơn và nhả ghế.');
});
const print = guard(async (req, res) => res.render('pages/staff/tickets/print', {
  layout: false, title: 'In vé',
  ...await ticketService.printData(accountIdOf(req), req.params.code, null),
}));

module.exports = { checkout, show, sepay, sepayReturn, cancel, print };