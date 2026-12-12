const CODE_PATTERN = /^[A-Za-z0-9_-]{1,50}$/;

// mã vé do máy quét hoặc nhân viên nhập tay; chỉ nhận chữ, số, gạch ngang, gạch dưới
function validateCheckin(input = {}) {
  input = input || {};
  const fieldErrors = {};
  const raw = input.code;
  const code = typeof raw === 'string' ? raw.trim() : '';

  if (raw != null && typeof raw !== 'string') fieldErrors.code = 'Giá trị không hợp lệ';
  else if (!code) fieldErrors.code = 'Vui lòng quét hoặc nhập mã vé';
  else if (!CODE_PATTERN.test(code)) fieldErrors.code = 'Mã vé không hợp lệ (tối đa 50 ký tự: chữ, số, gạch ngang)';

  return { values: { code }, errors: Object.values(fieldErrors), fieldErrors };
}

module.exports = { validateCheckin };