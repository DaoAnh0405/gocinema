const { isValidYmd } = require('../utils/vnTime');
const { parseId } = require('./adminCatalogValidator');

const MIN_DATE = '2026-10-01';
const MAX_DATE = '2100-12-31';

// date rỗng nghĩa là hôm nay; showtime là suất đang xem sơ đồ ghế (null nếu không chọn)
function normalizeShowtimeFilters(input = {}) {
  input = input || {};
  const date = typeof input.date === 'string' && isValidYmd(input.date) && input.date >= MIN_DATE && input.date <= MAX_DATE
    ? input.date : '';
  return { date, showtimeId: parseId(input.showtime) };
}

module.exports = { normalizeShowtimeFilters };