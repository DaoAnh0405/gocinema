const AppError = require('../utils/AppError');
const staffModel = require('../models/staffModel');
const showtimeModel = require('../models/staffShowtimeModel');
const { partsOf, todayYmd, dayLabel } = require('../utils/vnTime');
const { SEAT_STATUS } = require('../constants');

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_BEFORE = 1; // gồm hôm qua để xem lại suất khuya
const DAYS_AFTER = 5;

const PHASE_LABELS = Object.freeze({
  UPCOMING: 'Sắp chiếu',
  PLAYING: 'Đang chiếu',
  ENDED: 'Đã chiếu',
  CLOSED: 'Đã đóng bán',
  CANCELLED: 'Đã hủy',
});

const addDays = (ymd, n) => partsOf(new Date(Date.parse(`${ymd}T12:00:00+07:00`) + n * DAY_MS)).ymd;

// các ngày hiển thị trên thanh chọn ngày; ngày đang chọn nằm ngoài khoảng thì thêm vào để vẫn bấm lại được
function buildDays(today, selected) {
  const ymds = [];
  for (let i = -DAYS_BEFORE; i <= DAYS_AFTER; i += 1) ymds.push(addDays(today, i));
  if (!ymds.includes(selected)) ymds.push(selected);
  return [...new Set(ymds)].sort().map((ymd) => ({ ymd, label: dayLabel(ymd) }));
}

// sơ đồ ghế chỉ đọc; ghế giữ đã quá hạn tính là trống
function buildSeatMap(rows) {
  const byRow = new Map();
  const counts = { available: 0, sold: 0, held: 0 };
  const types = [];
  for (const r of rows) {
    let state = 'available';
    if (r.status === SEAT_STATUS.SOLD) state = 'sold';
    else if (r.is_held) state = 'held';
    counts[state] += 1;
    if (!types.includes(r.seat_type_name)) types.push(r.seat_type_name);
    if (!byRow.has(r.seat_row)) byRow.set(r.seat_row, []);
    byRow.get(r.seat_row).push({ id: r.seat_id, number: r.seat_number, type: r.seat_type_name, state });
  }
  return { rows: [...byRow].map(([row, seats]) => ({ row, seats })), counts, types };
}

async function overview(staffId, { date, showtimeId }) {
  const cinemaId = await staffModel.cinemaIdOf(staffId);
  if (cinemaId === undefined) throw new AppError('Không tìm thấy hồ sơ nhân viên', 403);

  const today = todayYmd();
  const selectedDate = date || today;
  const showtimes = (await showtimeModel.listByDay(cinemaId, selectedDate)).map((s) => ({
    ...s, available_seats: s.total_seats - s.sold_seats - s.held_seats,
  }));

  // chỉ xem được sơ đồ của suất đang hiện trong danh sách (đúng rạp, đúng ngày)
  const selected = showtimeId ? showtimes.find((s) => s.showtime_id === showtimeId) || null : null;
  const seatMap = selected ? buildSeatMap(await showtimeModel.listSeats(selected.showtime_id)) : null;

  return {
    allCinemas: cinemaId === null,
    days: buildDays(today, selectedDate),
    date: selectedDate,
    showtimes,
    selected,
    seatMap,
    phaseLabels: PHASE_LABELS,
  };
}

module.exports = { PHASE_LABELS, buildDays, buildSeatMap, overview };