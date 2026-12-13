const { parseId } = require('./adminCatalogValidator');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE = /^[A-Za-z0-9 _-]{4,60}$/;
const ORDER_CODE = /^[A-Za-z0-9]{6,20}$/;
const MAX_LENGTH = 100;

// 84912345678 / +84 912 345 678 -> 0912345678
function normalizePhone(text) {
  let digits = text.replace(/\D/g, '');
  if (digits.startsWith('84') && digits.length === 11) digits = `0${digits.slice(2)}`;
  return digits;
}

// q chưa có (undefined) = chưa tìm gì. kind: email | phone | code
// code: ticketCode là mã vé (QR), orderCode là mã đơn bỏ dấu cách/gạch
function normalizeTicketSearch(input = {}) {
  input = input || {};
  if (input.q === undefined) return { searched: false, q: '', errors: [] };

  const raw = input.q;
  if (typeof raw !== 'string') return { searched: true, q: '', errors: ['Từ khóa tìm kiếm không hợp lệ'] };
  const q = raw.trim();
  if (!q) return { searched: true, q, errors: ['Vui lòng nhập mã vé, mã đơn, số điện thoại hoặc email'] };
  if (q.length > MAX_LENGTH) return { searched: true, q: q.slice(0, MAX_LENGTH), errors: [`Từ khóa tối đa ${MAX_LENGTH} ký tự`] };

  if (q.includes('@')) {
    if (!EMAIL.test(q)) return { searched: true, q, errors: ['Email không hợp lệ'] };
    return { searched: true, q, errors: [], kind: 'email', term: q.toLowerCase() };
  }
  // số điện thoại: 9-12 chữ số, cho phép dấu cách, chấm, gạch ngang, dấu +
  if (/^\d{9,12}$/.test(q.replace(/[\s.+-]/g, ''))) {
    return { searched: true, q, errors: [], kind: 'phone', term: normalizePhone(q) };
  }
  if (!CODE.test(q)) return { searched: true, q, errors: ['Mã không hợp lệ (chỉ gồm chữ, số, dấu cách và gạch ngang)'] };
  const ticketCode = q.replace(/\s+/g, '').toUpperCase();
  return { searched: true, q, errors: [], kind: 'code', ticketCode, orderCode: ticketCode.replace(/[-_]/g, '') };
}

const isOrderCode = (value) => typeof value === 'string' && ORDER_CODE.test(value);

module.exports = { normalizeTicketSearch, normalizePhone, isOrderCode, parseTicketId: parseId };