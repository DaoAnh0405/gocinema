(() => {
  'use strict';

  const page = document.querySelector('[data-checkin-page]');
  if (!page) return;

  const form = page.querySelector('[data-checkin-form]');
  const input = form.elements.code;

  // máy quét cầm tay gõ mã rồi Enter vào ô đang focus, nên luôn đưa con trỏ về ô nhập
  input.focus({ preventScroll: true });

  /* quét bằng camera: chỉ bật khi trình duyệt có BarcodeDetector và getUserMedia (cần HTTPS hoặc localhost) */
  const bar = page.querySelector('[data-checkin-camera-bar]');
  const video = page.querySelector('[data-checkin-video]');
  const placeholder = page.querySelector('[data-checkin-placeholder]');
  const message = page.querySelector('[data-checkin-camera-msg]');
  const startBtn = page.querySelector('[data-checkin-camera-start]');
  const stopBtn = page.querySelector('[data-checkin-camera-stop]');
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;

  bar.hidden = false;
  let stream = null;
  let timer = null;
  let busy = false;

  function stop() {
    clearInterval(timer);
    timer = null;
    if (stream) stream.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    placeholder.hidden = false;
    startBtn.hidden = false;
    stopBtn.hidden = true;
  }

  async function start() {
    message.textContent = '';
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      video.srcObject = stream;
      await video.play();
      video.hidden = false;
      placeholder.hidden = true;
      startBtn.hidden = true;
      stopBtn.hidden = false;
      timer = setInterval(async () => {
        if (busy) return;
        busy = true;
        try {
          const found = await detector.detect(video);
          if (found.length && found[0].rawValue) {
            input.value = found[0].rawValue.trim();
            stop();
            form.requestSubmit();
          }
        } catch (err) {
          // khung hình chưa sẵn sàng, thử lại ở lần sau
        } finally {
          busy = false;
        }
      }, 300);
    } catch (err) {
      stop();
      message.textContent = 'Không mở được camera. Hãy cho phép truy cập camera hoặc nhập mã tay.';
    }
  }

  startBtn.addEventListener('click', start);
  stopBtn.addEventListener('click', stop);
  window.addEventListener('pagehide', stop);
})();