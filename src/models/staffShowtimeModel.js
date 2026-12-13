const { query } = require('../config/db');

// phase: trạng thái hiển thị của suất. Số ghế đếm theo showtime_seats
// ghế đang giữ đã quá hạn coi như trống (cùng quy ước với trang đặt vé)
const SHOWTIME_SELECT = `SELECT s.showtime_id, s.start_time, s.end_time, s.screen_format, s.language,
    m.title, r.room_name, r.status AS room_status, c.cinema_id, c.cinema_name,
    CASE WHEN s.status = -1 THEN 'CANCELLED'
         WHEN s.status = 0 THEN 'CLOSED'
         WHEN s.end_time < NOW() THEN 'ENDED'
         WHEN s.start_time <= NOW() THEN 'PLAYING'
         ELSE 'UPCOMING' END AS phase,
    (SELECT COUNT(*) FROM showtime_seats ss WHERE ss.showtime_id = s.showtime_id) AS total_seats,
    (SELECT COUNT(*) FROM showtime_seats ss
      WHERE ss.showtime_id = s.showtime_id AND ss.status = -1) AS sold_seats,
    (SELECT COUNT(*) FROM showtime_seats ss
      WHERE ss.showtime_id = s.showtime_id AND ss.status = 0 AND ss.held_until > NOW()) AS held_seats
  FROM showtimes s
  JOIN movies m  ON m.movie_id = s.movie_id
  JOIN rooms r   ON r.room_id = s.room_id
  JOIN cinemas c ON c.cinema_id = r.cinema_id`;

// suất chiếu bắt đầu trong ngày ymd; cinemaId null = mọi rạp
async function listByDay(cinemaId, ymd) {
  const params = [ymd, ymd];
  let scope = '';
  if (cinemaId != null) {
    scope = 'AND c.cinema_id = ?';
    params.push(cinemaId);
  }
  return query(
    `${SHOWTIME_SELECT}
      WHERE s.start_time >= ? AND s.start_time < DATE_ADD(?, INTERVAL 1 DAY) ${scope}
      ORDER BY s.start_time, s.showtime_id`,
    params,
  );
}

async function listSeats(showtimeId) {
  return query(
    `SELECT se.seat_id, se.seat_row, se.seat_number, st.seat_type_name, ss.status,
            (ss.status = 0 AND ss.held_until > NOW()) AS is_held
       FROM showtime_seats ss
       JOIN seats se      ON se.seat_id = ss.seat_id
       JOIN seat_types st ON st.seat_type_id = se.seat_type_id
      WHERE ss.showtime_id = ?
      ORDER BY se.seat_row, se.seat_number`,
    [showtimeId],
  );
}

module.exports = { listByDay, listSeats };