const env = require('./config/env');
const app = require('./app');
const { pool } = require('./config/db');
const { startJobs } = require('./jobs');

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('MySQL: kết nối thành công');
  } catch (err) {
    console.error(`MySQL: không kết nối được (${err.code || err.message})`, err);
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`GoCinema chạy tại http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // job nền: hủy đơn quá hạn thanh toán, nhả ghế hết hạn giữ (mỗi phút)
  if (env.nodeEnv !== 'test') startJobs();

  const shutdown = () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
