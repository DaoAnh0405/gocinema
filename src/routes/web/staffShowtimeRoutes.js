const router = require('express').Router();
const controller = require('../../controllers/staffShowtimeController');
const { requirePermission } = require('../../middlewares/permission');
const { PERMISSION } = require('../../constants');

router.use('/showtimes', requirePermission(PERMISSION.VIEW_SHOWTIMES));

router.get('/showtimes', controller.index);

module.exports = router;