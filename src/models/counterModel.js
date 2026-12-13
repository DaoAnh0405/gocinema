const { query } = require('../config/db');

async function lockShift(conn, staffId) {
  const [rows] = await conn.query(`SELECT w.shift_id, w.cinema_id FROM work_shifts w
    JOIN staff st ON st.account_id = w.staff_id
    JOIN cinemas c ON c.cinema_id = w.cinema_id AND c.status = 1
    WHERE w.staff_id = ? AND w.status = 1 AND st.cinema_id = w.cinema_id
    ORDER BY w.shift_id DESC LIMIT 1 FOR UPDATE`, [staffId]);
  return rows[0] || null;
}

async function lockShowtime(conn, showtimeId, cinemaId) {
  const [rows] = await conn.query(`SELECT s.showtime_id FROM showtimes s
    JOIN rooms r ON r.room_id=s.room_id JOIN cinemas c ON c.cinema_id=r.cinema_id
    WHERE s.showtime_id=? AND c.cinema_id=? AND s.status=1 AND s.start_time>NOW()
      AND r.status=1 AND c.status=1 FOR UPDATE`,[showtimeId,cinemaId]);
  return rows.length > 0;
}

async function layout(roomId) {
  const rows = await query('SELECT column_count, couple_pairs FROM room_layouts WHERE room_id = ?', [roomId]);
  const value = rows[0]?.couple_pairs;
  return {
    columns: rows[0]?.column_count || 0,
    pairs: typeof value === 'string' ? JSON.parse(value) : value || [],
  };
}

async function findPending(staffId, conn) {
  const sql = `SELECT order_code FROM orders
    WHERE staff_id = ? AND channel = 'COUNTER' AND status = 'PENDING' LIMIT 1`;
  const rows = conn ? (await conn.query(sql, [staffId]))[0] : await query(sql, [staffId]);
  return rows[0] || null;
}

module.exports = { lockShift, lockShowtime, layout, findPending };