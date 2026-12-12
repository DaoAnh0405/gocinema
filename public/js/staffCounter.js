(() => {
  const root = document.querySelector('[data-counter]');
  if (!root) return;
  const showtimeId = Number(root.dataset.showtime);
  const csrf = document.querySelector('meta[name="csrf-token"]').content;
  const error = root.querySelector('[data-error]');
  const buttons = [...root.querySelectorAll('[data-seat]')];
  const foodRows = [...root.querySelectorAll('[data-food]')];
  const pairs = JSON.parse(root.querySelector('[data-pairs]')?.dataset.pairs || '[]');
  let busy = false;
  let validUntil = 0;
  let total = 0;
  function message(text) { error.textContent = text; error.hidden = !text; }
  async function request(url, body) {
    const response = await fetch(url, { method:body === undefined ? 'GET' : 'POST',
      headers:{'Content-Type':'application/json','X-CSRF-Token':csrf}, body:body === undefined ? undefined : JSON.stringify(body) });
    const data = await response.json().catch(() => ({message:'Phiên làm việc đã thay đổi. Vui lòng tải lại trang.'}));
    if (!response.ok || !data.success) throw new Error(data.message || 'Không thể xử lý yêu cầu.');
    return data;
  }
  const selected = () => buttons.filter(button => button.dataset.state === 'mine');
  const foods = () => foodRows.filter(row => Number(row.querySelector('output').value) > 0)
    .map(row => ({id:Number(row.dataset.food),quantity:Number(row.querySelector('output').value),name:row.dataset.name,price:Number(row.dataset.price)}));
  function summarize() {
    const lines = root.querySelector('[data-lines]');
    lines.replaceChildren(); total = 0;
    const addLine = (label, amount) => {
      const line = document.createElement('div'); line.className = 'counter-line';
      const name = document.createElement('span'); name.textContent = label;
      const value = document.createElement('span'); value.textContent = money(amount);
      line.append(name,value); lines.append(line); total += amount;
    };
    selected().forEach(button => addLine(`Ghế ${button.dataset.label}`, Number(button.dataset.price)));
    foods().forEach(food => addLine(`${food.quantity} × ${food.name}`, food.quantity * food.price));
    if (!lines.children.length) lines.textContent = 'Chưa có ghế và đồ ăn.';
    root.querySelector('[data-total]').textContent = money(total);
  }
  function money(value) { return `${new Intl.NumberFormat('vi-VN').format(value)} đ`; }
  function applySeats(seats) {
    let seconds = Infinity;
    seats.forEach(seat => {
      const button = buttons.find(item => Number(item.dataset.seat) === seat.id);
      if (!button) return;
      button.dataset.state = seat.state; button.dataset.price = seat.price ?? '';
      button.disabled = ['sold','held'].includes(seat.state) || seat.price === null;
      button.setAttribute('aria-pressed', String(seat.state === 'mine'));
      button.textContent = seat.state === 'sold' ? '×' : seat.number;
      if (seat.state === 'mine') seconds = Math.min(seconds, seat.secondsLeft);
    });
    validUntil = Number.isFinite(seconds) ? Date.now() + seconds * 1000 : 0;
    summarize();
  }
  async function refresh() {
    if (!showtimeId) return;
    const data = await request(`/staff/counter/showtimes/${showtimeId}/seats`);
    if (!busy) applySeats(data.seats);
  }
  buttons.forEach(button => button.addEventListener('click', async () => {
    if (busy) return;
    const id = Number(button.dataset.seat);
    const group = pairs.find(pair => pair.includes(id)) || [id];
    if (group.some(member => buttons.find(item => Number(item.dataset.seat) === member)?.disabled)) {
      return message('Một vị trí trong cặp ghế đã bán, đang giữ hoặc chưa có giá.');
    }
    const ids = new Set(selected().map(item => Number(item.dataset.seat)));
    const remove = ids.has(id); group.forEach(member => remove ? ids.delete(member) : ids.add(member));
    if (ids.size > 8) return message('Chỉ được chọn tối đa 8 ghế cho một đơn.');
    busy = true; summarize(); message('');
    try { applySeats((await request(`/staff/counter/showtimes/${showtimeId}/hold`,{seatIds:[...ids]})).seats); }
    catch (err) { message(err.message); busy = false; await refresh().catch(() => {}); }
    finally { busy = false; summarize(); }
  }));
  foodRows.forEach(row => row.querySelectorAll('[data-step]').forEach(button => button.addEventListener('click', () => {
    if (busy) return;
    const output = row.querySelector('output');
    output.value = Math.min(10, Math.max(0, Number(output.value) + Number(button.dataset.step)));
    summarize();
  })));
  root.querySelector('[data-movies]').addEventListener('click', async event => {
    const button = event.target.closest('[data-movie]'); if (!button || busy) return;
    busy = true; summarize(); message('');
    try {
      const data = await request(`/staff/counter/showtimes?movie=${button.dataset.movie}`);
      root.querySelectorAll('[data-movie]').forEach(item => item.classList.toggle('active', item === button));
      const container = root.querySelector('[data-showtimes]'); container.replaceChildren();
      data.showtimes.forEach(item => {
        const link = document.createElement('a'); link.className='counter-pill'; link.dataset.showtimeLink='';
        link.href = `/staff/counter?showtime=${item.showtime_id}`;
        link.textContent = `${new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(new Date(item.start_time))} · ${item.room_name} · ${item.screen_format}`;
        container.append(link);
      });
      if (!data.showtimes.length) container.textContent = 'Không còn suất chiếu mở bán.';
    } catch(err) { message(err.message); } finally { busy = false; summarize(); }
  });
  root.querySelector('[data-showtimes]').addEventListener('click', async event => {
    const link = event.target.closest('[data-showtime-link]'); if (!link) return;
    event.preventDefault(); if (busy) return;
    busy = true; summarize();
    try {
      if (showtimeId && selected().length) await request(`/staff/counter/showtimes/${showtimeId}/hold`,{seatIds:[]});
      window.location.assign(link.href);
    } catch(err) { message(err.message); busy = false; summarize(); }
  });
  root.querySelector('[data-refresh]').addEventListener('click', () => { if (!busy) refresh().catch(err => message(err.message)); });
  const initialSeconds = selected().map(button => Number(button.dataset.seconds));
  if (initialSeconds.length) validUntil = Date.now() + Math.min(...initialSeconds) * 1000;
  summarize();
  setInterval(() => {
    const countdown = root.querySelector('[data-countdown]'); if (!countdown) return;
    const seconds = Math.max(0, Math.ceil((validUntil - Date.now())/1000));
    countdown.textContent = seconds ? `Thời gian giữ ghế: ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}` : 'Chọn ghế để bắt đầu giữ chỗ.';
    if (validUntil && !seconds && !busy) { validUntil=0; refresh().catch(err=>message(err.message)); }
    summarize();
  },1000);
  setInterval(() => { if (!busy && !document.hidden) refresh().catch(err=>message(err.message)); },15000);
})();
