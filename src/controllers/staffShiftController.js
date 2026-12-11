const shiftService = require('../services/shiftService');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const saveSession = require('../utils/saveSession');
const { accountIdOf } = require('../utils/currentAccount');
const { MAX_CASH, validateOpenShift, validateCloseShift } = require('../validators/shiftValidator');
const fmt = require('../utils/format');

const SHIFT_URL = '/staff/shift';

function addError(result, field, message) {
  result.fieldErrors[field || '_form'] = message;
  result.errors = Object.values(result.fieldErrors);
}

async function flashRedirect(req, res, type, message) {
  req.flash(type, message);
  await saveSession(req);
  return res.redirect(SHIFT_URL);
}

// lỗi nghiệp vụ dự kiến (400/403/409)
const isExpected = (err) => err instanceof AppError && err.status < 500 && err.status !== 404;

// form = null: không có lỗi, ngược lại { action: 'open' | 'close', values, errors, fieldErrors }
async function renderIndex(req, res, { form = null, status = 200 } = {}) {
  const data = await shiftService.overview(accountIdOf(req));
  return res.status(status).render('pages/staff/shift/index', {
    title: 'Ca làm việc',
    pageStyles: ['/css/staffShifts.css'],
    pageScripts: ['/js/shiftStaff.js'],
    ...data,
    maxCash: MAX_CASH,
    form,
  });
}

const index = asyncHandler(async (req, res) => renderIndex(req, res));

const open = asyncHandler(async (req, res) => {
  const result = validateOpenShift(req.body);
  if (result.errors.length) return renderIndex(req, res, { form: { action: 'open', ...result }, status: 400 });
  try {
    await shiftService.open(accountIdOf(req), result.values);
  } catch (err) {
    if (isExpected(err)) {
      addError(result, '_form', err.message);
      return renderIndex(req, res, { form: { action: 'open', ...result }, status: err.status });
    }
    throw err;
  }
  return flashRedirect(req, res, 'success', 'Đã mở ca làm việc');
});

const close = asyncHandler(async (req, res) => {
  const result = validateCloseShift(req.body);
  if (result.errors.length) return renderIndex(req, res, { form: { action: 'close', ...result }, status: 400 });
  let shift;
  try {
    shift = await shiftService.close(accountIdOf(req), result.values);
  } catch (err) {
    if (isExpected(err)) {
      addError(result, '_form', err.message);
      return renderIndex(req, res, { form: { action: 'close', ...result }, status: err.status });
    }
    throw err;
  }
  const diff = shift.difference;
  const note = diff === 0 ? 'Tiền mặt khớp với doanh thu ca'
    : `Chênh lệch ${diff > 0 ? '+' : '−'}${fmt.money(Math.abs(diff))}`;
  return flashRedirect(req, res, diff === 0 ? 'success' : 'warning', `Đã đóng ca làm việc. ${note}`);
});

module.exports = { index, open, close };