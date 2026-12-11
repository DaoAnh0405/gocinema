const { query, withTransaction } = require('../config/db');
const AppError = require('../utils/AppError');

const RECENT_LIMIT = 10;

// doanh thu tính theo đơn đã thanh toán gắn với ca; tiền mặt chỉ tính các khoản thu bằng tiền mặt
const SHIFT_SELECT = `SELECT w.shift_id, w.staff_id, w.cinema_id, w.start_time, w.end_time,
    w.opening_cash, w.closing_cash, w.status, c.cinema_name,
    COALESCE((SELECT SUM(o.total_amount) FROM orders o
               WHERE o.shift_id = w.shift_id AND o.status = 'PAID'), 0) AS revenue,
    COALESCE((SELECT COUNT(*) FROM tickets t JOIN orders o ON o.order_id = t.order_id
               WHERE o.shift_id = w.shift_id AND o.status = 'PAID' AND t.status >= 0), 0) AS tickets_sold,
    COALESCE((SELECT SUM(p.amount) FROM payments p JOIN orders o ON o.order_id = p.order_id
               WHERE o.shift_id = w.shift_id AND o.status = 'PAID'
                 AND p.payment_method = 'CASH' AND p.status = 1), 0) AS cash_revenue
  FROM work_shifts w
  LEFT JOIN cinemas c ON c.cinema_id = w.cinema_id`;

// tiền mặt lẽ ra có trong két = tiền đầu ca + tiền mặt thu được; chênh lệch chỉ có khi ca đã đóng
function withCash(shift) {
  if (!shift) return null;
  const expected = Number(shift.opening_cash) + Number(shift.cash_revenue);
  return {
    ...shift,
    expected_cash: expected,
    difference: shift.closing_cash == null ? null : Number(shift.closing_cash) - expected,
  };
}

async function findOpen(staffId) {
  const rows = await query(`${SHIFT_SELECT} WHERE w.staff_id = ? AND w.status = 1 LIMIT 1`, [staffId]);
  return withCash(rows[0]);
}

async function listRecent(staffId, limit = RECENT_LIMIT) {
  const rows = await query(
    `${SHIFT_SELECT} WHERE w.staff_id = ? AND w.status = 0 ORDER BY w.start_time DESC LIMIT ?`,
    [staffId, limit],
  );
  return rows.map(withCash);
}

// khóa dòng nhân viên để hai lần bấm "Mở ca" cùng lúc không tạo ra hai ca đang mở
async function open(staffId, openingCash) {
  return withTransaction(async (conn) => {
    const [staff] = await conn.query('SELECT cinema_id FROM staff WHERE account_id = ? FOR UPDATE', [staffId]);
    if (!staff.length) throw new AppError('Không tìm thấy hồ sơ nhân viên', 403);
    const [opened] = await conn.query('SELECT 1 FROM work_shifts WHERE staff_id = ? AND status = 1 LIMIT 1', [staffId]);
    if (opened.length) throw new AppError('Bạn đang có ca làm việc chưa đóng', 409);
    const [result] = await conn.query(
      `INSERT INTO work_shifts (staff_id, cinema_id, start_time, opening_cash, status)
       VALUES (?, ?, NOW(), ?, 1)`,
      [staffId, staff[0].cinema_id, openingCash],
    );
    return result.insertId;
  });
}

async function close(staffId, closingCash) {
  const shiftId = await withTransaction(async (conn) => {
    const [rows] = await conn.query(
      'SELECT shift_id FROM work_shifts WHERE staff_id = ? AND status = 1 FOR UPDATE', [staffId],
    );
    if (!rows.length) throw new AppError('Bạn chưa mở ca làm việc', 409);
    await conn.query(
      'UPDATE work_shifts SET end_time = NOW(), closing_cash = ?, status = 0 WHERE shift_id = ?',
      [closingCash, rows[0].shift_id],
    );
    return rows[0].shift_id;
  });
  const rows = await query(`${SHIFT_SELECT} WHERE w.shift_id = ?`, [shiftId]);
  return withCash(rows[0]);
}

module.exports = { RECENT_LIMIT, findOpen, listRecent, open, close };