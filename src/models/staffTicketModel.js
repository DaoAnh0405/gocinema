const { query } = require('../config/db');

const SEARCH_LIMIT = 20;

// cinemaId null = nhân viên chưa gán rạp (xem mọi rạp)
const scopeOf = (cinemaId) => (cinemaId == null ? { sql: '', params: [] } : { sql: 'AND o.cinema_id = ?', params: [cinemaId] });

const CONDITIONS = {
  email: () => ({ sql: 'a.email = ?', params: (s) => [s.term] }),
  phone: () => ({ sql: 'a.phone = ?', params: (s) => [s.term] }),
  code: () => ({
    sql: `(o.order_code = ? OR EXISTS (SELECT 1 FROM tickets t WHERE t.order_id = o.order_id AND t.qr_code = ?))`,
    params: (s) => [s.orderCode, s.ticketCode],
  }),
};

// tìm đơn theo email, số điện thoại, mã đơn hoặc mã vé; chỉ trong rạp của nhân viên
async function search(cinemaId, criteria) {
  const cond = CONDITIONS[criteria.kind]();
  const scope = scopeOf(cinemaId);
  return query(
    `SELECT o.order_id, o.order_code, o.status, o.channel, o.total_amount, o.created_at,
            cu.full_name AS customer_name, a.email AS customer_email, a.phone AS customer_phone,
            (SELECT COUNT(*) FROM tickets t WHERE t.order_id = o.order_id AND t.status <> -1) AS ticket_count,
            (SELECT GROUP_CONCAT(DISTINCT m.title ORDER BY m.title SEPARATOR ', ')
               FROM tickets t
               JOIN showtimes s ON s.showtime_id = t.showtime_id
               JOIN movies m    ON m.movie_id = s.movie_id
              WHERE t.order_id = o.order_id) AS titles
       FROM orders o
       LEFT JOIN accounts a   ON a.account_id = o.customer_id
       LEFT JOIN customers cu ON cu.account_id = o.customer_id
      WHERE ${cond.sql} ${scope.sql}
      ORDER BY o.created_at DESC, o.order_id DESC
      LIMIT ?`,
    [...cond.params(criteria), ...scope.params, SEARCH_LIMIT],
  );
}

async function findOrder(cinemaId, orderCode) {
  const scope = scopeOf(cinemaId);
  const rows = await query(
    `SELECT o.order_id, o.order_code, o.channel, o.status, o.subtotal, o.discount_amount, o.total_amount,
            o.created_at, o.cancelled_at, o.cancel_reason, pr.promo_code,
            cu.full_name AS customer_name, a.email AS customer_email, a.phone AS customer_phone,
            sf.full_name AS staff_name
       FROM orders o
       LEFT JOIN promotions pr ON pr.promotion_id = o.promotion_id
       LEFT JOIN accounts a    ON a.account_id = o.customer_id
       LEFT JOIN customers cu  ON cu.account_id = o.customer_id
       LEFT JOIN staff sf      ON sf.account_id = o.staff_id
      WHERE o.order_code = ? ${scope.sql}`,
    [orderCode, ...scope.params],
  );
  return rows[0] || null;
}

// ended: suất đã kết thúc (không còn in lại vé)
async function listTickets(orderId) {
  return query(
    `SELECT t.ticket_id, t.qr_code, t.ticket_price, t.status, t.checked_in_at,
            se.seat_row, se.seat_number, st.seat_type_name,
            s.showtime_id, s.start_time, s.end_time, s.screen_format, s.language, s.status AS showtime_status,
            (s.end_time < NOW()) AS ended,
            m.title, m.age_rating, r.room_name, c.cinema_name, c.address
       FROM tickets t
       JOIN seats se      ON se.seat_id = t.seat_id
       JOIN seat_types st ON st.seat_type_id = se.seat_type_id
       JOIN showtimes s   ON s.showtime_id = t.showtime_id
       JOIN movies m      ON m.movie_id = s.movie_id
       JOIN rooms r       ON r.room_id = s.room_id
       JOIN cinemas c     ON c.cinema_id = r.cinema_id
      WHERE t.order_id = ?
      ORDER BY s.start_time, se.seat_row, se.seat_number, t.ticket_id`,
    [orderId],
  );
}

const listFoods = (orderId) => query(
  `SELECT f.food_name, ofi.quantity, ofi.unit_price
     FROM order_food_items ofi JOIN food_items f ON f.food_id = ofi.food_id
    WHERE ofi.order_id = ? ORDER BY ofi.order_food_id`,
  [orderId],
);

const listPayments = (orderId) => query(
  `SELECT payment_method, amount, transaction_ref, status, paid_at
     FROM payments WHERE order_id = ? ORDER BY payment_id`,
  [orderId],
);

module.exports = { SEARCH_LIMIT, search, findOrder, listTickets, listFoods, listPayments };