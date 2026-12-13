const showtimeService = require('../services/staffShowtimeService');
const asyncHandler = require('../utils/asyncHandler');
const { accountIdOf } = require('../utils/currentAccount');
const { normalizeShowtimeFilters } = require('../validators/staffShowtimeValidator');

const index = asyncHandler(async (req, res) => {
  const data = await showtimeService.overview(accountIdOf(req), normalizeShowtimeFilters(req.query));
  // đang xem sơ đồ ghế thì thanh trên hiện đường dẫn để quay về danh sách
  const breadcrumbs = data.selected ? [
    { label: 'Lịch chiếu & ghế', href: `/staff/showtimes?date=${data.date}` },
    { label: `${data.selected.title} · ${data.selected.room_name}` },
  ] : [];
  return res.render('pages/staff/showtimes/index', {
    title: 'Lịch chiếu & ghế',
    pageStyles: ['/css/staffShowtimes.css'],
    breadcrumbs,
    ...data,
  });
});

module.exports = { index };