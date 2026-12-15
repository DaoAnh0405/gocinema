const service = require('../services/counterService');
const showtimeModel = require('../models/showtimeModel');
const validator = require('../validators/counterValidator');
const { accountIdOf } = require('../utils/currentAccount');
const asyncHandler = require('../utils/asyncHandler');
const AppError = require('../utils/AppError');
const { METHODS } = require('../services/counterCheckoutService');
const counterModel = require('../models/counterModel');

const index = asyncHandler(async (req, res) => {
  const staffId = accountIdOf(req);
  const [data, pending] = await Promise.all([
    service.page(req.shift, staffId, req.query.showtime), counterModel.findPending(staffId)]);
  res.render('pages/staff/counter/index', { title: 'Bán vé tại quầy',
    pageStyles: ['/css/staffCounter.css'], pageScripts: ['/js/staffCounter.js'],
    ...data, pending, methods: METHODS });
});

// API trong router staff dùng chung phân quyền, ca làm việc và CSRF.
const json = (work) => asyncHandler(async (req, res, next) => {
  try { return res.json({ success: true, ...await work(req) }); }
  catch (err) {
    if (err instanceof AppError) return res.status(err.status).json({ success: false, message: err.message });
    return next(err);
  }
});
const showtimes = json(async (req) => ({ showtimes: await showtimeModel.listShowtimes(req.shift.cinema_id, validator.positiveId(req.query.movie)) }));
const seats = json(async (req) => {
  const showtime = await service.scopedShowtime(req.params.id, req.shift.cinema_id);
  return service.seatData(showtime, accountIdOf(req));
});
const hold = json((req) => service.hold(accountIdOf(req), validator.positiveId(req.params.id), validator.seatIds(req.body.seatIds)));

module.exports = { index, showtimes, seats, hold };
