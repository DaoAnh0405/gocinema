(() => {
  'use strict';

  const page = document.querySelector('[data-shift-page]');
  if (!page) return;

  const form = page.querySelector('[data-shift-close-form]');
  const dialog = page.querySelector('[data-shift-dialog]');
  const errors = page.querySelector('[data-shift-errors]');
  if (errors) errors.focus();
  if (!form) return;

  const input = form.elements.closing_cash;
  const hint = form.querySelector('[data-shift-diff]');
  const expected = Number(form.dataset.expected) || 0;
  const money = (n) => `${n.toLocaleString('vi-VN')}đ`;

  // báo chênh lệch ngay khi nhập để nhân viên kiểm lại két trước khi đóng
  function showDifference() {
    if (input.value === '' || !input.checkValidity()) {
      hint.hidden = true;
      return;
    }
    const diff = Number(input.value) - expected;
    hint.hidden = false;
    hint.className = `gc-shift__hint gc-shift__hint--${diff === 0 ? 'ok' : 'warn'}`;
    hint.textContent = diff === 0
      ? 'Khớp với tiền mặt dự kiến'
      : `Chênh lệch ${diff > 0 ? '+' : '−'}${money(Math.abs(diff))} so với dự kiến`;
  }

  input.addEventListener('input', showDifference);
  showDifference();

  // hỏi xác nhận trước khi đóng ca không có <dialog> thì gửi form như bình thường
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const message = dialog.querySelector('[data-shift-dialog-message]');
  let confirmed = false;

  form.addEventListener('submit', (event) => {
    if (confirmed) return;
    event.preventDefault();
    message.textContent = `Tiền mặt thực tế ${money(Number(input.value))}. Sau khi đóng ca, bạn không thể bán vé tại quầy cho đến khi mở ca mới.`;
    dialog.showModal();
  });

  dialog.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('[data-shift-cancel]')) dialog.close();
    if (event.target.closest('[data-shift-confirm]')) {
      confirmed = true;
      dialog.close();
      form.submit();
    }
  });
})();