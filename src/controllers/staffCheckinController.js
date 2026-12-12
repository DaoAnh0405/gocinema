const checkinService = require('../services/checkinService');
const asyncHandler = require('../utils/asyncHandler');
const { accountIdOf } = require('../utils/currentAccount');
const { validateCheckin } = require('../validators/checkinValidator');

// result = null khi chưa quét; form = { values, errors, fieldErrors } khi mã nhập sai định dạng
async function renderIndex(req, res, { result = null, form = null, status = 200 } = {}) {
  const recent = await checkinService.listRecent(accountIdOf(req));
  return res.status(status).render('pages/staff/checkin/index', {
    title: 'Soát vé',
    pageStyles: ['/css/staffCheckin.css'],
    pageScripts: ['/js/checkinStaff.js'],
    recent,
    result,
    form,
  });
}

const index = asyncHandler(async (req, res) => renderIndex(req, res));

const check = asyncHandler(async (req, res) => {
  const form = validateCheckin(req.body);
  if (form.errors.length) return renderIndex(req, res, { form, status: 400 });
  const result = await checkinService.checkIn(accountIdOf(req), form.values.code);
  return renderIndex(req, res, { result });
});

module.exports = { index, check };