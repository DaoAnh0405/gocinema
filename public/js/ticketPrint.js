(() => {
  'use strict';

  const printBtn = document.querySelector('[data-print]');
  const closeBtn = document.querySelector('[data-close]');
  if (printBtn) printBtn.addEventListener('click', () => window.print());
  if (closeBtn) closeBtn.addEventListener('click', () => window.close());

  // mở trang là hiện hộp thoại in luôn; ảnh QR là data URL nên đã sẵn sàng
  window.addEventListener('load', () => setTimeout(() => window.print(), 300));
})();