const AppError = require('../utils/AppError');
const { accountIdOf } = require('../utils/currentAccount');
const shiftService = require('../services/shiftService');

// chỉ cho đi tiếp khi nhân viên đang có ca làm việc mở, dùng sau requireLogin
// ca tìm được gắn vào req.shift để controller lấy shift_id, không phải truy vấn lại
async function requireOpenShift(req, res, next) {
  try {
    const shift = await shiftService.current(accountIdOf(req));
    if (shift) {
      req.shift = shift;
      res.locals.currentShift = shift;
      return next();
    }
    
    if (req.method === 'GET') {
      return res.status(409).render('pages/staff/shift/required', { title: 'Chưa mở ca làm việc' });
    }
    return next(new AppError('Vui lòng mở ca làm việc trước khi bán vé tại quầy', 409));
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireOpenShift };