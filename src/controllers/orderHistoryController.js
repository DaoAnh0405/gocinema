const orderHistoryModel = require('../models/orderHistoryModel');
const profileService = require('../services/profileService');
const { ORDER_STATUS } = require('../constants');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const orderService = require('../services/orderService');
const env = require('../config/env');

const statusLabels = {
  ALL: 'Tất cả',
  PAID: 'Đã thanh toán',
  PENDING: 'Chờ thanh toán',
  CANCELLED: 'Đã hủy',
  EXPIRED: 'Hết hạn',
};

const index = asyncHandler(async (req, res) => {
  const status = req.query.status === undefined ? 'ALL' : req.query.status;
  if (status !== 'ALL' && !Object.values(ORDER_STATUS).includes(status)) {
    throw new AppError('Trạng thái giao dịch không hợp lệ', 400);
  }
  const user = req.session.user;
  await orderService.expireOverdueForCustomer(user.id);   // đơn đã quá hạn thanh toán thì hủy luôn, không hiện nút thanh toán
  const [profile, summary, orders] = await Promise.all([
    profileService.getProfile(user),
    orderHistoryModel.getSummary(user.id),
    orderHistoryModel.listRecent(user.id, status === 'ALL' ? null : status, env.booking.holdMinutes),
  ]);
  res.render('pages/customer/orders', {
    layout: 'layouts/main',
    title: 'Lịch sử giao dịch', profile, summary, orders, status, statusLabels, canRepay: orderService.canRepay(),
  });
});

module.exports = { index };