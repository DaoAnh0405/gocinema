const { randomBytes, timingSafeEqual } = require('crypto');
const AppError = require('../utils/AppError');

function csrfToken(req, res, next) {
  if (!req.session.csrfToken) req.session.csrfToken = randomBytes(32).toString('hex');
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

// token lấy từ trường form `_csrf` hoặc header `X-CSRF-Token` (cho fetch JSON)
function verifyCsrf(req, _res, next) {
  const fromBody = req.body && req.body._csrf;
  const actual = typeof fromBody === 'string' ? fromBody : req.get('x-csrf-token');
  const expected = req.session.csrfToken;
  if (
    typeof actual !== 'string' || typeof expected !== 'string' ||
    !/^[a-f0-9]{64}$/.test(actual) || actual.length !== expected.length ||
    !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
  ) {
    return next(new AppError('Phiên biểu mẫu không hợp lệ. Vui lòng tải lại trang rồi thử lại', 403));
  }
  return next();
}

// áp dụng toàn cục cho mọi request ghi dữ liệu
function csrfGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  // multipart: multer phải đọc body trước, các route upload tự gọi verifyCsrf sau multer
  if (req.is('multipart/form-data')) return next();
  return verifyCsrf(req, res, next);
}

module.exports = {
  csrfToken, verifyCsrf, csrfGuard,
  catalogCsrfToken: csrfToken,
  verifyCatalogCsrf: verifyCsrf,
};