// Nạp schema.sql + seed.sql vào DB đang cấu hình trong .env (dùng cho DB cloud)
//   npm run db:import             chỉ chạy khi DB chưa tồn tại
//   npm run db:import -- --force  XÓA DB cũ rồi nạp lại
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../config/env');

async function main() {
  const force = process.argv.includes('--force');
  // schema.sql / seed.sql viết cứng tên DB "gocinema"
  if (env.db.database !== 'gocinema') {
    console.error(`DB_NAME phải là "gocinema" (đang là "${env.db.database}") vì file SQL viết cứng tên này.`);
    process.exitCode = 1;
    return;
  }

  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    ssl: env.db.ssl,
    multipleStatements: true,
    charset: 'utf8mb4',
  });

  try {
    await conn.query("SET time_zone = '+07:00'");
    const [exists] = await conn.query('SELECT 1 FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = ?', ['gocinema']);
    if (exists.length && !force) {
      console.error('Database "gocinema" đã tồn tại. Chạy lại với --force nếu muốn XÓA và nạp lại.');
      process.exitCode = 1;
      return;
    }
    for (const file of ['schema.sql', 'seed.sql']) {
      console.log(`Đang nạp ${file} ...`);
      await conn.query(fs.readFileSync(path.join(__dirname, file), 'utf8'));
    }
    console.log('Xong: đã tạo schema và dữ liệu mẫu.');
  } finally {
    await conn.end();
  }
}

main().catch((err) => {
  console.error('Lỗi:', err.message);
  process.exitCode = 1;
});