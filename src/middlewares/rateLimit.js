const rateLimit = require('express-rate-limit');
const AppError = require('../utils/AppError');
const env = require('../config/env');

const make = (windowMs, limit) => rateLimit({
  windowMs, limit,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.isTest,
  handler: (_req, _res, next) => next(new AppError('Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.', 429)),
});

module.exports = {
  authLimiter: make(15 * 60 * 1000, 5),    // đăng nhập, đăng ký, đặt lại mật khẩu
  mailLimiter: make(60 * 60 * 1000, 5),     // thao tác gửi email
  otpLimiter: make(15 * 60 * 1000, 5),     // nhập OTP
  bookingLimiter: make(60 * 1000, 60),      // giữ/nhả ghế
};