process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'gocinema_counter_dbtest';
require('dotenv').config();
const assert = require('node:assert/strict');
const { test, before, after } = require('node:test');
const request = require('supertest');
const { initialize } = require('./setupCounterTestDb');
const app = require('../src/app');
const { pool } = require('../src/config/db');
const service = require('../src/services/counterService');
const shiftModel = require('../src/models/shiftModel');
let agent, token, staffId, shiftId, showtimeId, ids, otherStaffId, initialOrders, initialPayments;
const csrf = html => html.match(/name="(?:_csrf|csrf-token)" (?:value|content)="([a-f0-9]+)"/)[1];
async function login(email) {
  const client = request.agent(app);
  const page = await client.get('/login');
  const res = await client.post('/login').type('form').send({_csrf:csrf(page.text),email,password:'Demo12345'});
  assert.equal(res.status,302);
  return client;
}
before(async()=>{
  await initialize(); agent = await login('staff1@gocinema.vn');
  const [[staff]] = await pool.query("SELECT account_id,cinema_id FROM staff WHERE account_id=(SELECT account_id FROM accounts WHERE email='staff1@gocinema.vn')"); staffId=staff.account_id;
  const [[other]] = await pool.query("SELECT account_id FROM accounts WHERE email='staff2@gocinema.vn'"); otherStaffId=other.account_id;
  await pool.query('UPDATE work_shifts SET status=0,end_time=NOW() WHERE staff_id IN (?,?)',[staffId,otherStaffId]);
  shiftId=await shiftModel.open(staffId,0);
  await pool.query('UPDATE staff SET cinema_id=? WHERE account_id=?',[staff.cinema_id,otherStaffId]); await shiftModel.open(otherStaffId,0);
  const [[show]]=await pool.query('SELECT showtime_id,room_id FROM showtimes ORDER BY showtime_id DESC LIMIT 1'); showtimeId=show.showtime_id;
  const [seats]=await pool.query("SELECT s.seat_id FROM seats s JOIN seat_types t ON t.seat_type_id=s.seat_type_id WHERE room_id=? AND t.seat_type_name='Standard' ORDER BY seat_id LIMIT 10",[show.room_id]); ids=seats.map(s=>s.seat_id);
  [[{n:initialOrders}]]=await pool.query('SELECT COUNT(*) AS n FROM orders');
  [[{n:initialPayments}]]=await pool.query('SELECT COUNT(*) AS n FROM payments');
});
after(()=>pool.end());
test('guests/customers cannot access counter; mutations require CSRF',async()=>{
  assert.equal((await request(app).get('/staff/counter')).status,302);
  const customer=await login('an.nguyen@example.com'); assert.equal((await customer.get('/staff/counter')).status,403);
  assert.equal((await agent.post(`/staff/counter/showtimes/${showtimeId}/hold`).send({seatIds:[ids[0]]})).status,403);
});
test('counter renders real seats, food and disabled payment placeholder',async()=>{
  const page=await agent.get(`/staff/counter?showtime=${showtimeId}`);assert.equal(page.status,200);
  assert.match(page.text,/data-seat=/);assert.match(page.text,/data-food=/);assert.match(page.text,/Chức năng thanh toán sẽ được bổ sung sau/);token=csrf(page.text);
});
test('holds selected seats and excludes another clerk',async()=>{
  const res=await agent.post(`/staff/counter/showtimes/${showtimeId}/hold`).set('X-CSRF-Token',token).send({seatIds:[ids[0]]});
  assert.equal(res.status,200);assert.equal(res.body.seats.find(s=>s.id===ids[0]).state,'mine');
  await assert.rejects(()=>service.hold(otherStaffId,showtimeId,[ids[0]]),e=>e.status===409);
});
test('rejects invalid IDs and more than eight seats',async()=>{
  for (const seatIds of [[-1],ids.slice(0,9),'bad']) {
    const res=await agent.post(`/staff/counter/showtimes/${showtimeId}/hold`).set('X-CSRF-Token',token).send({seatIds});assert.equal(res.status,400);
  }
});
test('rejects seats outside showtime and preserves previous hold',async()=>{
  await assert.rejects(()=>service.hold(staffId,showtimeId,[2147483647]),e=>e.status===400);
  const data=await service.seatData(await service.scopedShowtime(showtimeId,(await shiftModel.findOpen(staffId)).cinema_id),staffId);
  assert.equal(data.seats.find(s=>s.id===ids[0]).state,'mine');
});
test('couple selection requires both positions',async()=>{
  const show=await service.scopedShowtime(showtimeId,(await shiftModel.findOpen(staffId)).cinema_id);
  const data=await service.seatData(show,staffId);assert.ok(data.pairs.length);
  await assert.rejects(()=>service.hold(staffId,showtimeId,[data.pairs[0][0]]),e=>e.status===400);
  const result=await service.hold(staffId,showtimeId,data.pairs[0]);assert.equal(result.seats.filter(s=>s.state==='mine').length,2);
});
test('release returns all selected seats; sold seats stay unavailable',async()=>{
  const released=await service.hold(staffId,showtimeId,[]);assert.equal(released.seats.filter(s=>s.state==='mine').length,0);
  await pool.query('UPDATE showtime_seats SET status=-1 WHERE showtime_id=? AND seat_id=?',[showtimeId,ids[1]]);
  await assert.rejects(()=>service.hold(staffId,showtimeId,[ids[1]]),e=>e.status===409);
});
test('expired holds may be selected by another clerk',async()=>{
  await service.hold(staffId,showtimeId,[ids[2]]);
  await pool.query('UPDATE showtime_seats SET held_until=DATE_SUB(NOW(),INTERVAL 1 MINUTE) WHERE showtime_id=? AND seat_id=?',[showtimeId,ids[2]]);
  const result=await service.hold(otherStaffId,showtimeId,[ids[2]]);assert.equal(result.seats.find(s=>s.id===ids[2]).state,'mine');
});
test('cannot read or hold a showtime at a different cinema',async()=>{
  const [[other]]=await pool.query('SELECT s.showtime_id FROM showtimes s JOIN rooms r ON r.room_id=s.room_id WHERE r.cinema_id<>(SELECT cinema_id FROM staff WHERE account_id=?) LIMIT 1',[staffId]);assert.ok(other);
  const res=await agent.get(`/staff/counter/showtimes/${other.showtime_id}/seats`);assert.equal(res.status,404);
  await assert.rejects(()=>service.hold(staffId,other.showtime_id,[ids[3]]),e=>e.status===409);
});
test('same seat can only be held by one of two concurrent clerks',async()=>{
  const results=await Promise.allSettled([service.hold(staffId,showtimeId,[ids[4]]),service.hold(otherStaffId,showtimeId,[ids[4]])]);
  assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
});
test('closed shift blocks counter and holds',async()=>{
  await shiftModel.close(staffId,0);
  assert.equal((await agent.get('/staff/counter')).status,409);
  await assert.rejects(()=>service.hold(staffId,showtimeId,[ids[5]]),e=>e.status===409);
});
test('no counter payment endpoint and no orders/payments created',async()=>{
  const res=await agent.post('/staff/counter/checkout').set('X-CSRF-Token',token).send({}); assert.ok([404,409].includes(res.status));
  const [[orders]]=await pool.query('SELECT COUNT(*) AS n FROM orders');const [[payments]]=await pool.query('SELECT COUNT(*) AS n FROM payments');
  assert.equal(orders.n,initialOrders);assert.equal(payments.n,initialPayments);
});
