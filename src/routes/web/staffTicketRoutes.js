const router = require('express').Router();
const controller = require('../../controllers/staffTicketController');
const { requirePermission } = require('../../middlewares/permission');
const { PERMISSION } = require('../../constants');

// tra cứu và in lại vé
router.use('/tickets', requirePermission(PERMISSION.HANDLE_TICKETS));

router.get('/tickets', controller.index);
router.get('/tickets/:code', controller.show);
router.get('/tickets/:code/print', controller.print);

module.exports = router;