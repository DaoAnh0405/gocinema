const router = require('express').Router();
const { requirePermission } = require('../../middlewares/permission');
const { requireOpenShift } = require('../../middlewares/shift');
const { PERMISSION } = require('../../constants');

// bán vé tại quầy: phải có quyền và đang trong ca làm việc
router.use('/counter', requirePermission(PERMISSION.SELL_TICKETS), requireOpenShift);

// demo
router.get('/counter', (req, res) => res.render('pages/staff/counter/index', { title: 'Bán vé tại quầy' }));

module.exports = router;