(() => {
  'use strict';

  // đếm ngược thời gian còn lại để thanh toán đơn đang chờ; hết giờ thì tải lại để thấy trạng thái mới
  document.querySelectorAll('[data-pay-countdown]').forEach((el) => {
    const initial = Number(el.dataset.secondsLeft) || 0;
    const deadline = Date.now() + initial * 1000;
    const paint = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      el.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
      return left;
    };
    paint();
    if (initial <= 0) return;
    const timer = setInterval(() => {
      if (paint() <= 0) {
        clearInterval(timer);
        window.location.reload();
      }
    }, 1000);
  });

  // hỏi lại trước khi hủy đơn, và chống bấm đúp khi đang gửi
  document.querySelectorAll('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      if (!window.confirm(form.dataset.confirm)) {
        event.preventDefault();
        return;
      }
      setTimeout(() => {
        form.querySelectorAll('button[type="submit"]').forEach((button) => { button.disabled = true; });
      }, 0);
    });
  });
})();