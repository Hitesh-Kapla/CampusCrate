/**
 * @file report.service.js
 * @description Business logic layer for flagging abuse, fraudulent listings, and suspicious activities.
 */

import { Report } from '../models/Report.js';
import { Item } from '../models/Item.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../utils/constants.js';

const ALLOWED_REASONS = ['SPAM', 'FRAUD', 'INAPPROPRIATE', 'OTHER'];

export class ReportService {
  /**
   * Submit an abuse or fraud report.
   */
  static async createReport({ reportedItem, reportedUser, reason, details }, reporterId) {
    if (!reportedItem && !reportedUser) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        'Report must specify either a reported item or reported user'
      );
    }

    const normalizedReason = String(reason || '').trim().toUpperCase();
    if (!ALLOWED_REASONS.includes(normalizedReason)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Report reason must be one of: ${ALLOWED_REASONS.join(', ')}`
      );
    }

    if (reportedItem) {
      const targetItem = await Item.findById(reportedItem);
      if (!targetItem) {
        throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Reported item not found');
      }
      if (targetItem.postedBy.toString() === reporterId.toString()) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'You cannot report your own listing');
      }
      const existing = await Report.findOne({
        reporter: reporterId,
        reportedItem,
        status: 'pending',
      });
      if (existing) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          'You already have a pending report for this listing'
        );
      }
    }

    if (reportedUser) {
      const targetUser = await User.findById(reportedUser);
      if (!targetUser) {
        throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Reported user not found');
      }
      if (targetUser._id.toString() === reporterId.toString()) {
        throw new ApiError(HTTP_STATUS.BAD_REQUEST, 'You cannot report your own account');
      }
    }

    const report = await Report.create({
      reporter: reporterId,
      reportedItem: reportedItem || null,
      reportedUser: reportedUser || null,
      reason: normalizedReason,
      details: details ? String(details).trim() : '',
    });

    return await report.populate([
      { path: 'reporter', select: 'name email' },
      { path: 'reportedItem', select: 'title category' },
      { path: 'reportedUser', select: 'name email' },
    ]);
  }

  /**
   * Retrieve submitted reports for moderation.
   */
  static async getReports() {
    return await Report.find()
      .populate('reporter', 'name email')
      .populate('reportedItem', 'title category')
      .populate('reportedUser', 'name email')
      .sort({ createdAt: -1 });
  }

  /**
   * Update moderation status of a report.
   */
  static async updateReportStatus(reportId, status) {
    const allowed = ['pending', 'reviewed', 'dismissed', 'actioned'];
    if (!allowed.includes(status)) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        `Invalid report status. Must be one of: ${allowed.join(', ')}`
      );
    }

    const report = await Report.findByIdAndUpdate(
      reportId,
      { status },
      { new: true, runValidators: true }
    )
      .populate('reporter', 'name email')
      .populate('reportedItem', 'title category')
      .populate('reportedUser', 'name email');

    if (!report) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Report not found');
    }

    return report;
  }
}
