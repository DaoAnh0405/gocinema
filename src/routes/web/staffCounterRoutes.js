const router = require('express').Router();
const { requirePermission } = require('../../middlewares/permission');
const { requireOpenShift } = require('../../middlewares/shift');
const { PERMISSION } = require('../../constants');
const controller = require('../../controllers/staffCounterController');
const pay = require('../../controllers/counterCheckoutController');
const { bookingLimiter } = require('../../middlewares/rateLimit');

router.use('/counter', requirePermission(PERMISSION.SELL_TICKETS));

router.get('/counter/payment/sepay/:code/:result', pay.sepayReturn);
router.use('/counter', requireOpenShift);

router.get('/counter', controller.index);
router.get('/counter/showtimes', controller.showtimes);
router.get('/counter/showtimes/:id/seats', controller.seats);
router.post('/counter/showtimes/:id/hold', bookingLimiter, controller.hold);
router.post('/counter/showtimes/:id/checkout', bookingLimiter, pay.checkout);
router.get('/counter/orders/:code', pay.show);
router.get('/counter/orders/:code/sepay', pay.sepay);
router.get('/counter/orders/:code/print', pay.print);
router.post('/counter/orders/:code/cancel', pay.cancel);

module.exports = router;