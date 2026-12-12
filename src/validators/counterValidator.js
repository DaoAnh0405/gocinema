const AppError = require('../utils/AppError');
const { BOOKING } = require('../constants');

function positiveId(raw) {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError('Mã dữ liệu không hợp lệ.', 400);
  return id;
}

function seatIds(raw) {
  if (!Array.isArray(raw) || raw.length > BOOKING.MAX_SEATS_PER_ORDER) {
    throw new AppError(`Chỉ được chọn tối đa ${BOOKING.MAX_SEATS_PER_ORDER} ghế.`, 400);
  }
  return [...new Set(raw.map(positiveId))].sort((a, b) => a - b);
}

module.exports = { positiveId, seatIds };
