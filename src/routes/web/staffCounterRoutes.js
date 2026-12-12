const router = require('express').Router();
const { requirePermission } = require('../../middlewares/permission');
const { requireOpenShift } = require('../../middlewares/shift');
const { PERMISSION } = require('../../constants');
const controller = require('../../controllers/staffCounterController');
const { bookingLimiter } = require('../../middlewares/rateLimit');

router.use('/counter', requirePermission(PERMISSION.SELL_TICKETS), requireOpenShift);
router.get('/counter', controller.index);
router.get('/counter/showtimes', controller.showtimes);
router.get('/counter/showtimes/:id/seats', controller.seats);
router.post('/counter/showtimes/:id/hold', bookingLimiter, controller.hold);

module.exports = router;
