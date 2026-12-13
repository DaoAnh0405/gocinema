const AppError = require('../utils/AppError');
const { withTransaction } = require('../config/db');
const env = require('../config/env');
const model = require('../models/counterModel');
const bookingModel = require('../models/bookingModel');
const showtimeModel = require('../models/showtimeModel');
const foodModel = require('../models/foodModel');
const pricingService = require('./pricingService');
const pairCoupleSeats = require('../../public/js/seatPairs');
const { positiveId } = require('../validators/counterValidator');

async function scopedShowtime(rawId, cinemaId) {
  const showtime = await showtimeModel.findForBooking(positiveId(rawId));
  if (!showtime || showtime.cinema_id !== cinemaId) throw new AppError('Suất chiếu không thuộc rạp trực ca.', 404);
  if (!showtime.bookable) throw new AppError('Suất chiếu không còn mở bán.', 409);
  return showtime;
}

// Giữ nguyên ranh giới ghế đôi đã cấu hình trong sơ đồ phòng.
async function seatData(showtime, staffId) {
  const [rows, prices, storedPairs] = await Promise.all([
    bookingModel.getSeatRows(showtime.showtime_id),
    pricingService.getPriceMap(showtime.start_time, showtime.screen_format), model.layout(showtime.room_id),
  ]);
  const rowNumber = (label) => [...label].reduce((n, letter) => n * 26 + letter.charCodeAt(0) - 64, 0) - 1;
  const cells = [];
  for (const seat of rows) {
    const row = rowNumber(seat.seat_row);
    while (cells.length <= row) cells.push([]);
    cells[row][seat.seat_number - 1] = seat.seat_type_id;
  }
  const couple = rows.find((seat) => seat.seat_type_name === 'Couple');
  const pairs = pairCoupleSeats(cells, couple?.seat_type_id, storedPairs);
  const positions = new Map(rows.map((seat) => [`${rowNumber(seat.seat_row)}:${seat.seat_number - 1}`, seat.seat_id]));
  return {
    seats: rows.map((seat) => ({ id: seat.seat_id, row: seat.seat_row, number: seat.seat_number,
      label: `${seat.seat_row}${seat.seat_number}`, type: seat.seat_type_name,
      price: prices.get(seat.seat_type_id) ?? null,
      state: seat.status === -1 ? 'sold' : seat.is_held ? (seat.held_by === staffId ? 'mine' : 'held') : 'available',
      secondsLeft: seat.seconds_left,
    })),
    pairs: pairs.map(([row, col]) => [positions.get(`${row}:${col}`), positions.get(`${row}:${col + 1}`)]),
  };
}

function assertPairs(data, ids) {
  const selected = new Set(ids);
  if (data.pairs.some(([a, b]) => selected.has(a) !== selected.has(b))) {
    throw new AppError('Vui lòng chọn đủ hai vị trí của ghế Couple.', 400);
  }
}

async function page(shift, staffId, rawShowtimeId) {
  const [movies, foods] = await Promise.all([
    showtimeModel.listMoviesByCinema(shift.cinema_id), foodModel.listActive(),
  ]);
  let showtime = null;
  let map = { seats: [], pairs: [] };
  if (rawShowtimeId) {
    showtime = await scopedShowtime(rawShowtimeId, shift.cinema_id);
    map = await seatData(showtime, staffId);
  }
  const movieId = showtime?.movie_id || movies[0]?.movie_id;
  const showtimes = movieId ? await showtimeModel.listShowtimes(shift.cinema_id, movieId) : [];
  return { movies, foods, showtimes, movieId, showtime, ...map };
}

async function hold(staffId, showtimeId, ids) {
  await withTransaction(async (conn) => {
    const shift = await model.lockShift(conn, staffId);
    if (!shift) throw new AppError('Ca đã đóng hoặc rạp trực ca không còn hoạt động.', 409);
    if (!await model.lockShowtime(conn, showtimeId, shift.cinema_id)) throw new AppError('Suất chiếu không còn mở bán tại rạp trực ca.', 409);
    const showtime = await scopedShowtime(showtimeId, shift.cinema_id);
    const data = await seatData(showtime, staffId);
    assertPairs(data, ids);
    const locked = ids.length ? await bookingModel.lockSeats(conn, showtimeId, ids) : [];
    if (locked.length !== ids.length) throw new AppError('Ghế không thuộc suất chiếu.', 400);
    if (locked.some((seat) => seat.status === -1 || (seat.is_held && seat.held_by !== staffId))) {
      throw new AppError('Ghế vừa được người khác chọn. Vui lòng tải lại sơ đồ ghế.', 409);
    }
    // Một nhân viên chỉ xử lý một lựa chọn tại quầy, chuyển suất sẽ trả lựa chọn cũ.
    await conn.query(`UPDATE showtime_seats SET status = 1, held_until = NULL, held_by = NULL
      WHERE held_by = ? AND status = 0 AND showtime_id <> ?`, [staffId, showtimeId]);
    await bookingModel.releaseHolds(conn, showtimeId, staffId, ids);
    if (ids.length) await bookingModel.markHeld(conn, showtimeId, staffId, ids, env.booking.holdMinutes);
  });
  const showtime = await showtimeModel.findForBooking(showtimeId);
  return { seatIds: ids, ...(await seatData(showtime, staffId)) };
}


module.exports = { scopedShowtime, seatData, page, hold };
