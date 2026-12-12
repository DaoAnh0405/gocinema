const checkinModel = require('../models/checkinModel');
const AppError = require('../utils/AppError');
const fmt = require('../utils/format');
const { CHECKIN, TICKET_STATUS, ORDER_STATUS, SHOWTIME_STATUS } = require('../constants');

const TITLES = Object.freeze({
  OK: 'Vé hợp lệ',
  NOT_FOUND: 'Không tìm thấy vé',
  CANCELLED: 'Vé đã bị hủy',
  NOT_PAID: 'Vé chưa có hiệu lực',
  SHOWTIME_CANCELLED: 'Suất chiếu đã bị hủy',
  WRONG_CINEMA: 'Vé thuộc rạp khác',
  USED: 'Vé đã được sử dụng',
  TOO_EARLY: 'Chưa đến giờ soát vé',
  ENDED: 'Suất chiếu đã kết thúc',
});

const hourMinute = (value) => new Date(value).toLocaleTimeString('vi-VN', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Ho_Chi_Minh',
});

// thứ tự kiểm tra: vé hủy, đơn chưa thanh toán, suất hủy, sai rạp, đã dùng, chưa tới giờ, đã hết suất
// staffCinemaId null nghĩa là nhân viên chưa gán rạp (không giới hạn theo rạp)
function judge(ticket, staffCinemaId) {
  if (ticket.status === TICKET_STATUS.CANCELLED) return 'CANCELLED';
  if (ticket.order_status !== ORDER_STATUS.PAID) return 'NOT_PAID';
  if (ticket.showtime_status === SHOWTIME_STATUS.CANCELLED) return 'SHOWTIME_CANCELLED';
  if (staffCinemaId != null && ticket.cinema_id !== staffCinemaId) return 'WRONG_CINEMA';
  if (ticket.status === TICKET_STATUS.USED) return 'USED';
  if (ticket.too_early) return 'TOO_EARLY';
  if (ticket.ended) return 'ENDED';
  return 'OK';
}

// dòng giải thích hiển thị dưới tiêu đề kết quả
function detailOf(verdict, ticket) {
  switch (verdict) {
    case 'NOT_FOUND': return 'Kiểm tra lại mã hoặc tra cứu ở mục Xử lý vé.';
    case 'CANCELLED': return 'Vé này đã bị hủy, không được vào phòng chiếu.';
    case 'NOT_PAID': return 'Đơn hàng chưa thanh toán, đã hủy hoặc đã hết hạn thanh toán.';
    case 'SHOWTIME_CANCELLED': return 'Suất chiếu của vé này đã bị hủy.';
    case 'WRONG_CINEMA': return `Vé này của ${ticket.cinema_name}.`;
    case 'USED': return `Đã soát lúc ${fmt.dateTime(ticket.checked_in_at)}${ticket.checked_by_name ? ` bởi ${ticket.checked_by_name}` : ''}.`;
    case 'TOO_EARLY': return `Suất chiếu bắt đầu lúc ${hourMinute(ticket.start_time)}. Soát vé mở trước giờ chiếu ${CHECKIN.OPEN_BEFORE_MINUTES} phút.`;
    case 'ENDED': return `Suất chiếu đã kết thúc lúc ${hourMinute(ticket.end_time)}.`;
    default: return '';
  }
}

const verdictResult = (verdict, ticket = null) => ({
  verdict, ok: verdict === 'OK', title: TITLES[verdict], detail: detailOf(verdict, ticket), ticket,
});

async function checkIn(staffId, code) {
  const cinemaId = await checkinModel.staffCinemaId(staffId);
  if (cinemaId === undefined) throw new AppError('Không tìm thấy hồ sơ nhân viên', 403);

  // lần 2 chỉ xảy ra khi vé vừa bị máy khác soát/đổi trạng thái giữa lúc đọc và ghi: đọc lại để báo đúng lý do
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const ticket = await checkinModel.findByCode(code);
    if (!ticket) return verdictResult('NOT_FOUND');
    const verdict = judge(ticket, cinemaId);
    if (verdict !== 'OK') return verdictResult(verdict, ticket);
    if (await checkinModel.markUsed(ticket.ticket_id, staffId)) {
      return verdictResult('OK', await checkinModel.findByCode(code));
    }
  }
  throw new AppError('Không thể soát vé lúc này, vui lòng thử lại', 409);
}

const listRecent = (staffId) => checkinModel.listRecent(staffId);

module.exports = { TITLES, judge, checkIn, listRecent };