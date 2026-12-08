const TZ = 'Asia/Ho_Chi_Minh';

function date(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TZ,
  }).format(new Date(value));
}

function dateTime(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', timeZone: TZ,
  }).format(new Date(value));
}

function money(value) {
  return `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)}đ`;
}

// GC26061248392173 -> GC26 0612 4839 2173 (chỉ để hiển thị)
const orderCode = (code) => {
  const m = /^(GC\d{2})(\d{4})(\d{4})(\d{4})$/.exec(String(code || ''));
  return m ? `${m[1]} ${m[2]} ${m[3]} ${m[4]}` : String(code || '');
};

const SHOW_FORMAT = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', day: '2-digit', month: '2-digit',
  year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function showLabel(value) {
  if (!value) return '';
  const p = Object.fromEntries(SHOW_FORMAT.formatToParts(new Date(value)).map((x) => [x.type, x.value]));
  return `${p.hour}:${p.minute} ${p.weekday}, ${p.day}/${p.month}/${p.year}`;
}

module.exports = { date, dateTime, money, orderCode, showLabel };