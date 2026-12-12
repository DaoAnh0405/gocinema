const { query } = require('../config/db');
const { CHECKIN } = require('../constants');

const RECENT_LIMIT = 10;

// too_early / ended tính bằng giờ của DB để cùng một đồng hồ với NOW() khi ghi checked_in_at
const TICKET_SELECT = `SELECT t.ticket_id, t.qr_code, t.status, t.checked_in_at,
    sf.full_name AS checked_by_name,
    o.order_code, o.status AS order_status,
    se.seat_row, se.seat_number, st.seat_type_name,
    s.start_time, s.end_time, s.status AS showtime_status,
    s.start_time > DATE_ADD(NOW(), INTERVAL ? MINUTE) AS too_early,
    s.end_time < NOW() AS ended,
    m.title, r.room_name, r.cinema_id, c.cinema_name
  FROM tickets t
  JOIN orders o      ON o.order_id = t.order_id
  JOIN seats se      ON se.seat_id = t.seat_id
  JOIN seat_types st ON st.seat_type_id = se.seat_type_id
  JOIN showtimes s   ON s.showtime_id = t.showtime_id
  JOIN movies m      ON m.movie_id = s.movie_id
  JOIN rooms r       ON r.room_id = s.room_id
  JOIN cinemas c     ON c.cinema_id = r.cinema_id
  LEFT JOIN staff sf ON sf.account_id = t.checked_by_staff_id`;

async function findByCode(code) {
  const rows = await query(`${TICKET_SELECT} WHERE t.qr_code = ? LIMIT 1`, [CHECKIN.OPEN_BEFORE_MINUTES, code]);
  const ticket = rows[0];
  if (!ticket) return null;
  return { ...ticket, too_early: Boolean(ticket.too_early), ended: Boolean(ticket.ended) };
}

// rạp của nhân viên; undefined nếu không có hồ sơ nhân viên, null nếu chưa gán rạp
async function staffCinemaId(staffId) {
  const rows = await query('SELECT cinema_id FROM staff WHERE account_id = ?', [staffId]);
  return rows.length ? rows[0].cinema_id : undefined;
}

// chỉ đánh dấu khi vé còn hiệu lực VÀ đơn còn PAID, hai máy quét cùng một vé thì chỉ một máy thành công
async function markUsed(ticketId, staffId) {
  const result = await query(
    `UPDATE tickets t JOIN orders o ON o.order_id = t.order_id
        SET t.status = 0, t.checked_by_staff_id = ?, t.checked_in_at = NOW()
      WHERE t.ticket_id = ? AND t.status = 1 AND o.status = 'PAID'`,
    [staffId, ticketId],
  );
  return result.affectedRows === 1;
}

async function listRecent(staffId, limit = RECENT_LIMIT) {
  return query(
    `SELECT t.ticket_id, t.qr_code, t.checked_in_at, se.seat_row, se.seat_number,
            m.title, r.room_name, s.start_time
       FROM tickets t
       JOIN seats se    ON se.seat_id = t.seat_id
       JOIN showtimes s ON s.showtime_id = t.showtime_id
       JOIN movies m    ON m.movie_id = s.movie_id
       JOIN rooms r     ON r.room_id = s.room_id
      WHERE t.checked_by_staff_id = ? AND t.status = 0
      ORDER BY t.checked_in_at DESC, t.ticket_id DESC
      LIMIT ?`,
    [staffId, limit],
  );
}

module.exports = { RECENT_LIMIT, findByCode, staffCinemaId, markUsed, listRecent };