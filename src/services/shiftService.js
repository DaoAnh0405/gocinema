const shiftModel = require('../models/shiftModel');

const current = (staffId) => shiftModel.findOpen(staffId);

async function overview(staffId) {
  const [currentShift, recentShifts] = await Promise.all([
    shiftModel.findOpen(staffId),
    shiftModel.listRecent(staffId),
  ]);
  return { currentShift, recentShifts };
}

const open = (staffId, values) => shiftModel.open(staffId, values.opening_cash);
const close = (staffId, values) => shiftModel.close(staffId, values.closing_cash);

module.exports = { current, overview, open, close };