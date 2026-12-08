(() => {
  'use strict';

  // đếm ngược thời gian còn lại để thanh toán đơn đang chờ
  // hết thời gian thì tải lại trang để cập nhật trạng thái đơn hàng
  document.querySelectorAll('[data-pay-countdown]').forEach((el) => {
    const initial = Number(el.dataset.secondsLeft) || 0;
    const deadline = Date.now() + initial * 1000;
    const paint = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      el.textContent =
        `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`;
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

  // modal xác nhận hủy đơn hàng
  const dialog = document.querySelector('[data-cancel-dialog]');
  if (!dialog) return;
  const message = dialog.querySelector('[data-cancel-message]');
  const closeButton = dialog.querySelector('[data-cancel-close]');
  const confirmButton = dialog.querySelector('[data-cancel-confirm]');
  let pendingForm = null;
  let pendingSubmitter = null;
  let confirmedForm = null;
  // bắt sự kiện gửi form hủy đơn
  document.querySelectorAll('form[data-confirm]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      if (confirmedForm === form) {
        confirmedForm = null;
        // chống gửi nhiều yêu cầu do bấm đúp
        form.querySelectorAll(
          'button[type="submit"], input[type="submit"]'
        ).forEach((button) => {
          button.disabled = true;
        });
        return;
      }
      // ngăn gửi form ngay lập tức
      event.preventDefault();
      // không mở nhiều modal cùng lúc
      if (pendingForm) return;
      pendingForm = form;
      pendingSubmitter = event.submitter || null;
      // lấy nội dung xác nhận từ thuộc tính data-confirm
      message.textContent = form.dataset.confirm ||
        'Bạn có chắc chắn muốn hủy đơn hàng này?';
      // hiển thị modal
      dialog.showModal();
    });
  });

  function closeDialog() {
    pendingForm = null;
    pendingSubmitter = null;
    if (dialog.open) {
      dialog.close();
    }
  }

  closeButton.addEventListener('click', closeDialog);
  // người dùng xác nhận hủy đơn
  confirmButton.addEventListener('click', () => {
    if (!pendingForm || confirmButton.disabled) return;
    const form = pendingForm;
    const submitter = pendingSubmitter;
    // kiểm tra form trước khi gửi
    if (!form.reportValidity()) return;
    // khóa thao tác xác nhận trong lúc xử lý
    confirmButton.disabled = true;
    confirmButton.textContent = 'Đang xử lý...';
    // xóa form khỏi trạng thái chờ
    pendingForm = null;
    pendingSubmitter = null;

    confirmedForm = form;

    dialog.close();

    // gửi lại form, giữ nguyên submitter nếu có
    if (submitter && submitter.form === form && !submitter.disabled) {
      form.requestSubmit(submitter);
    } else {
      form.requestSubmit();
    }
  });

  // khi modal đóng bằng ESC hoặc nút quay lại,
  // không gửi yêu cầu hủy đơn
  dialog.addEventListener('close', () => {
    pendingForm = null;
    pendingSubmitter = null;
    confirmButton.disabled = false;
    confirmButton.textContent = 'Xác nhận hủy';
  });
  // click vào vùng nền bên ngoài modal để đóng
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      closeDialog();
    }
  });
})();