const router = require('express').Router();
const controller = require('../../controllers/staffShiftController');
const { requirePermission } = require('../../middlewares/permission');
const { catalogCsrfToken, verifyCatalogCsrf } = require('../../middlewares/csrf');
const { PERMISSION } = require('../../constants');

router.use('/shift', requirePermission(PERMISSION.MANAGE_SHIFTS), catalogCsrfToken);

router.get('/shift', controller.index);
router.post('/shift/open', verifyCatalogCsrf, controller.open);
router.post('/shift/close', verifyCatalogCsrf, controller.close);

module.exports = router;