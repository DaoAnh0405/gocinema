// Chỉ khởi tạo database riêng của tính năng tại quầy, không nhận tên DB từ tham số.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config();
const DB_NAME = 'gocinema_counter_dbtest';
async function initialize() {
  const conn = await mysql.createConnection({host:process.env.DB_HOST,port:Number(process.env.DB_PORT || 3307),
    user:process.env.DB_USER,password:process.env.DB_PASSWORD,multipleStatements:true,timezone:'+07:00'});
  try {
    for (const file of ['schema.sql','seed.sql']) {
      const sql = fs.readFileSync(path.join(__dirname,'../src/database',file),'utf8')
        .replace(/\b(DROP DATABASE IF EXISTS|CREATE DATABASE|USE)\s+gocinema\b/gi, `$1 ${DB_NAME}`);
      await conn.query(sql);
    }
    // Suất chiếu mẫu luôn nằm trong tương lai, chỉ thêm trong DB test.
    await conn.query(`INSERT INTO showtimes (movie_id,room_id,start_time,end_time,screen_format,language,status)
      SELECT m.movie_id,r.room_id,DATE_ADD(NOW(), INTERVAL 2 DAY),DATE_ADD(NOW(), INTERVAL 2 DAY)+INTERVAL 3 HOUR,'2D','Phụ đề',1
      FROM movies m JOIN rooms r ON r.cinema_id=(SELECT cinema_id FROM staff WHERE account_id=(SELECT account_id FROM accounts WHERE email='staff1@gocinema.vn'))
      WHERE m.status='NOW_SHOWING' AND r.status=1 LIMIT 1`);
    const [shows] = await conn.query(`SELECT showtime_id,room_id FROM showtimes ORDER BY showtime_id DESC LIMIT 1`);
    await conn.query('INSERT INTO showtime_seats (showtime_id,seat_id,status) SELECT ?,seat_id,1 FROM seats WHERE room_id=?', [shows[0].showtime_id,shows[0].room_id]);
    await conn.query(`INSERT INTO ticket_prices (seat_type_id,screen_format,day_type,price)
      SELECT seat_type_id,'2D',d.day_type,CASE seat_type_name WHEN 'VIP' THEN 95000 WHEN 'Couple' THEN 80000 ELSE 75000 END
      FROM seat_types CROSS JOIN (SELECT 'WEEKDAY' AS day_type UNION ALL SELECT 'WEEKEND') d`);
    console.log(`Ready: ${DB_NAME}; demo showtime ${shows[0].showtime_id}`);
  } finally { await conn.end(); }
}
if (require.main === module) initialize().catch(err=>{console.error(err.code || err.message);process.exitCode=1;});
module.exports = { initialize, DB_NAME };
