const router = require('express').Router();
const controller = require('../../controllers/staffCheckinController');
const { requirePermission } = require('../../middlewares/permission');
const { catalogCsrfToken, verifyCatalogCsrf } = require('../../middlewares/csrf');
const { PERMISSION } = require('../../constants');

router.use('/checkin', requirePermission(PERMISSION.CHECKIN_TICKETS), catalogCsrfToken);

router.get('/checkin', controller.index);
router.post('/checkin', verifyCatalogCsrf, controller.check);

module.exports = router;