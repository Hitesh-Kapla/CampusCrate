/**
 * @file admin.controller.js
 * @description Controller handlers for administrative management routes.
 * Handles system stats, user role management, and content moderation.
 */

import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { HTTP_STATUS } from '../utils/constants.js';
import { AdminService } from '../services/admin.service.js';

/**
 * @route GET /api/v1/admin/dashboard
 * @desc Get system analytics and summary stats
 * @access Private/Admin
 */
export const getDashboardStats = asyncHandler(async (req, res) => {
  const stats = await AdminService.getDashboardStats();
  return res.status(HTTP_STATUS.OK).json(
    new ApiResponse(HTTP_STATUS.OK, stats, 'Dashboard stats retrieved successfully')
  );
});

/**
 * @route GET /api/v1/admin/users
 * @desc Manage registered users and permissions
 * @access Private/Admin
 */
export const manageUsers = asyncHandler(async (req, res) => {
  const users = await AdminService.manageUsers();
  return res.status(HTTP_STATUS.OK).json(
    new ApiResponse(HTTP_STATUS.OK, users, 'Users list retrieved successfully')
  );
});
