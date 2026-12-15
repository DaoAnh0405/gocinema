(() => {
  const root = document.querySelector('[data-counter]');
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const $$ = (s) => [...root.querySelectorAll(s)];
  const showtimeId = Number(root.dataset.showtime);
  const csrf = document.querySelector('meta[name="csrf-token"]').content;
  const seatButtons = $$('[data-seat]');
  const foodRows = $$('[data-food]');
  const idsOf = (button) => button.dataset.seat.split(',').map(Number);
  const received = $('[data-received]');
  let busy = false;
  let validUntil = 0;
  let total = 0;

  const money = (v) => `${new Intl.NumberFormat('vi-VN').format(v)} đ`;
  const message = (text) => { $('[data-error]').textContent = text; $('[data-error]').hidden = !text; };
  const selected = () => seatButtons.filter((b) => b.dataset.state === 'mine');
  const qty = (row) => Number(row.querySelector('output').value);
  const method = () => $('[name="method"]:checked').value;

  async function request(url, body) {
    const res = await fetch(url, { method: body ? 'POST' : 'GET',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: body && JSON.stringify(body) });
    const data = await res.json().catch(() => ({ message: 'Phiên đã thay đổi. Vui lòng tải lại trang.' }));
    if (!res.ok || !data.success) throw new Error(data.message || 'Không thể xử lý yêu cầu.');
    return data;
  }

  function addLine(label, amount) {
    const line = document.createElement('div');
    line.className = 'counter-line';
    [label, money(amount)].forEach((text) => {
      const span = document.createElement('span');
      span.textContent = text;
      line.append(span);
    });
    $('[data-lines]').append(line);
    total += amount;
  }

  function render() {
    $('[data-lines]').replaceChildren();
    total = 0;
    selected().forEach((b) => addLine(`Ghế ${b.dataset.label}`, Number(b.dataset.price)));
    foodRows.filter(qty).forEach((r) => addLine(`${qty(r)} × ${r.dataset.name}`, qty(r) * r.dataset.price));
    if (!total) $('[data-lines]').textContent = 'Chưa có ghế và đồ ăn.';
    $('[data-total]').textContent = money(total);
    const cash = method() === 'CASH';
    $('[data-cash]').hidden = !cash;
    const change = Number(received.value) - total;
    $('[data-change]').textContent = money(Math.max(0, change));
    $('[data-pay]').disabled = busy || Boolean(root.dataset.pending) || !selected().length || (cash && change < 0);
  }

  function applySeats(seats) {
    const byId = new Map(seats.map((s) => [s.id, s]));
    seatButtons.forEach((b) => {
      const group = idsOf(b).map((id) => byId.get(id));
      if (group.some((s) => !s)) return;
      const has = (state) => group.some((s) => s.state === state);
      const state = has('sold') ? 'sold' : has('held') ? 'held'
        : group.every((s) => s.state === 'mine') ? 'mine' : 'available';
      const noPrice = group.some((s) => s.price === null);
      b.dataset.state = state;
      b.dataset.price = noPrice ? '' : group.reduce((n, s) => n + s.price, 0);
      b.dataset.seconds = Math.min(...group.map((s) => s.secondsLeft || 0));
      b.disabled = state === 'sold' || state === 'held' || noPrice;
      b.textContent = state === 'sold' ? '×' : b.dataset.number;
    });
    startTimer();
    render();
  }

  function startTimer() {
    const seconds = selected().map((b) => Number(b.dataset.seconds));
    validUntil = seconds.length ? Date.now() + Math.min(...seconds) * 1000 : 0;
  }

  async function refresh() {
    if (!showtimeId) return;
    const data = await request(`/staff/counter/showtimes/${showtimeId}/seats`);
    if (!busy) applySeats(data.seats);
  }

  async function run(work) {
    if (busy) return;
    busy = true; message(''); render();
    try { await work(); } catch (err) {
      message(err.message);
      busy = false;
      await refresh().catch(() => {});
    } finally { busy = false; render(); }
  }

  const hold = (seatIds) => request(`/staff/counter/showtimes/${showtimeId}/hold`, { seatIds });

  seatButtons.forEach((button) => button.addEventListener('click', () => run(async () => {
    const ids = new Set(selected().flatMap(idsOf));
    const remove = button.dataset.state === 'mine';
    idsOf(button).forEach((id) => (remove ? ids.delete(id) : ids.add(id)));
    if (ids.size > 8) throw new Error('Chỉ được chọn tối đa 8 ghế.');
    applySeats((await hold([...ids])).seats);
  })));

  // Giữ số lượng đồ ăn khi đổi suất chiếu
  const saved = JSON.parse(sessionStorage.getItem('counterFoods') || '{}');
  foodRows.forEach((row) => {
    const output = row.querySelector('output');
    output.value = saved[row.dataset.food] || 0;
    row.querySelectorAll('[data-step]').forEach((b) => b.addEventListener('click', () => {
      if (busy) return;
      output.value = Math.min(10, Math.max(0, qty(row) + Number(b.dataset.step)));
      saved[row.dataset.food] = qty(row);
      sessionStorage.setItem('counterFoods', JSON.stringify(saved));
      render();
    }));
  });

  $('[data-movies]').addEventListener('click', (event) => {
    const button = event.target.closest('[data-movie]');
    if (!button) return;
    run(async () => {
      const data = await request(`/staff/counter/showtimes?movie=${button.dataset.movie}`);
      $$('[data-movie]').forEach((m) => m.classList.toggle('active', m === button));
      $('[data-showtimes]').replaceChildren(...data.showtimes.map((s) => {
        const link = document.createElement('a');
        link.className = 'counter-pill';
        link.dataset.showtimeLink = '';
        link.href = `/staff/counter?showtime=${s.showtime_id}`;
        const when = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh',
          day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(s.start_time));
        link.textContent = `${when} · ${s.room_name} · ${s.screen_format} · còn ${s.available_seats} ghế`;
        return link;
      }));
    });
  });

  $('[data-showtimes]').addEventListener('click', (event) => {
    const link = event.target.closest('[data-showtime-link]');
    if (!link) return;
    event.preventDefault();
    run(async () => {
      if (showtimeId && selected().length && !root.dataset.pending) await hold([]);
      window.location.assign(link.href);
    });
  });

  $$('[name="method"]').forEach((i) => i.addEventListener('change', render));
  received.addEventListener('input', render);
  $$('[data-quick]').forEach((b) => b.addEventListener('click', () => {
    received.value = b.dataset.quick === 'exact' ? total : b.dataset.quick;
    render();
  }));

  $('[data-pay]').addEventListener('click', () => run(async () => {
    const data = await request(`/staff/counter/showtimes/${showtimeId}/checkout`, {
      seatIds: selected().flatMap(idsOf),
      foods: Object.fromEntries(foodRows.filter(qty).map((r) => [`food_${r.dataset.food}`, qty(r)])),
      method: method(), received: Number(received.value), total,
    });
    sessionStorage.removeItem('counterFoods');
    window.location.assign(data.redirectUrl);
  }));

  startTimer();
  render();
  setInterval(() => {
    const timer = $('[data-countdown]');
    if (!timer) return;
    const s = Math.max(0, Math.ceil((validUntil - Date.now()) / 1000));
    timer.textContent = s ? `Giữ ghế ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '';
    if (validUntil && !s && !busy) { validUntil = 0; refresh().catch((e) => message(e.message)); }
  }, 1000);
  setInterval(() => { if (!busy && !document.hidden) refresh().catch((e) => message(e.message)); }, 15000);
})();