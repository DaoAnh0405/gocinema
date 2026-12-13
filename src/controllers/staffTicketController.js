const service = require('../services/staffTicketService');
const asyncHandler = require('../utils/asyncHandler');
const saveSession = require('../utils/saveSession');
const AppError = require('../utils/AppError');
const { accountIdOf } = require('../utils/currentAccount');
const { normalizeTicketSearch, parseTicketId } = require('../validators/staffTicketValidator');

const TICKETS_URL = '/staff/tickets';

// tìm theo ?q=. Đúng một đơn thì vào thẳng chi tiết (quét mã vé là ra ngay vé đó)
const index = asyncHandler(async (req, res) => {
  const criteria = normalizeTicketSearch(req.query);
  let orders = [];
  if (criteria.searched && !criteria.errors.length) {
    orders = await service.search(accountIdOf(req), criteria);
    if (orders.length === 1) return res.redirect(`${TICKETS_URL}/${orders[0].order_code}`);
  }
  return res.status(criteria.errors.length ? 400 : 200).render('pages/staff/tickets/index', {
    title: 'Xử lý vé',
    pageStyles: ['/css/staffTickets.css'],
    q: criteria.q,
    searched: criteria.searched,
    errors: criteria.errors,
    orders,
    statusLabels: service.STATUS_LABELS,
  });
});

const show = asyncHandler(async (req, res) => {
  const data = await service.detail(accountIdOf(req), req.params.code);
  return res.render('pages/staff/tickets/detail', {
    title: `Đơn ${data.order.order_code}`,
    pageStyles: ['/css/staffTickets.css'],
    breadcrumbs: [{ label: 'Xử lý vé', href: TICKETS_URL }, { label: data.order.order_code }],
    ...data,
  });
});

// trang in riêng, không dùng layout dashboard. Không in được thì quay về chi tiết kèm lý do
const print = asyncHandler(async (req, res) => {
  const ticketId = req.query.ticket === undefined ? null : parseTicketId(req.query.ticket);
  if (req.query.ticket !== undefined && !ticketId) throw new AppError('Không tìm thấy vé', 404);
  try {
    const data = await service.printData(accountIdOf(req), req.params.code, ticketId);
    return res.render('pages/staff/tickets/print', {
      layout: false,
      title: `In vé ${data.order.order_code}`,
      ...data,
    });
  } catch (err) {
    if (!(err instanceof AppError) || err.status !== 409) throw err;
    req.flash('warning', err.message);
    await saveSession(req);
    return res.redirect(`${TICKETS_URL}/${encodeURIComponent(req.params.code)}`);
  }
});

module.exports = { index, show, print };