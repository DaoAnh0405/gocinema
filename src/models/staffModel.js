const { query } = require('../config/db');

// rạp của nhân viên; undefined nếu không có hồ sơ nhân viên, null nếu chưa gán rạp
async function cinemaIdOf(staffId) {
  const rows = await query('SELECT cinema_id FROM staff WHERE account_id = ?', [staffId]);
  return rows.length ? rows[0].cinema_id : undefined;
}

module.exports = { cinemaIdOf };