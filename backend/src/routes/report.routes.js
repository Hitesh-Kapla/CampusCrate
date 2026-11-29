/**
 * @file report.routes.js
 * @description Express Router defining abuse and fraud reporting endpoints.
 */

import { Router } from 'express';
import { createReport, getReports, updateReportStatus } from '../controllers/report.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/role.middleware.js';
import { USER_ROLES } from '../utils/constants.js';

const router = Router();

// File abuse report (authenticated users)
router.post('/', authenticate, createReport);

// View and update reports (admin only)
router.get('/', authenticate, authorizeRoles(USER_ROLES.ADMIN), getReports);
router.patch('/:id/status', authenticate, authorizeRoles(USER_ROLES.ADMIN), updateReportStatus);

export default router;
