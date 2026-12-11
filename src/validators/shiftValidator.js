const INTEGER = /^\d+$/;
const MAX_CASH = 100000000;

const money = (n) => n.toLocaleString('vi-VN');

// field 'opening_cash' (mở ca) hoặc 'closing_cash' (đóng ca), dùng chung một quy tắc tiền mặt
function validateCash(input = {}, field, label) {
  input = input || {};
  const fieldErrors = {};
  const raw = input[field];
  const text = typeof raw === 'string' ? raw.trim() : '';
  const values = { [field]: text };

  if (raw != null && typeof raw !== 'string') fieldErrors[field] = 'Giá trị không hợp lệ';
  else if (!text) fieldErrors[field] = `Vui lòng nhập ${label}`;
  else if (!INTEGER.test(text) || Number(text) > MAX_CASH) {
    fieldErrors[field] = `${label[0].toUpperCase()}${label.slice(1)} phải là số nguyên từ 0 đến ${money(MAX_CASH)}`;
  } else values[field] = Number(text);

  return { values, errors: Object.values(fieldErrors), fieldErrors };
}

const validateOpenShift = (input) => validateCash(input, 'opening_cash', 'tiền mặt đầu ca');
const validateCloseShift = (input) => validateCash(input, 'closing_cash', 'tiền mặt thực tế trong két');

module.exports = { MAX_CASH, validateOpenShift, validateCloseShift };