const router = require('express').Router();
const { requireLogin, requireRole } = require('../../middlewares/auth');
const { staffLayout } = require('../../middlewares/layout');
const { ROLE } = require('../../constants');
const asyncHandler = require('../../utils/asyncHandler');
const { accountIdOf } = require('../../utils/currentAccount');
const shiftService = require('../../services/shiftService');

router.use(requireLogin, requireRole(ROLE.STAFF), staffLayout);

router.get('/', asyncHandler(async (req, res) => res.render('pages/staff/dashboard', {
  title: 'Tổng quan',
  currentShift: await shiftService.current(accountIdOf(req)),
})));

//shift
router.use(require('./staffShiftRoutes'));
//counter (bán vé, bắt buộc có ca)
router.use(require('./staffCounterRoutes'));
//checkin
router.use(require('./staffCheckinRoutes'));
//tickets
router.use(require('./staffTicketRoutes'));
//showtimes
router.use(require('./staffShowtimeRoutes'));

module.exports = router;