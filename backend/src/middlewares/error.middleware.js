/**
 * @file error.middleware.js
 * @description Centralized global Express error handler middleware.
 * Formats operational errors (ApiError) and unhandled application errors into consistent JSON responses.
 */

import { ApiError } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../utils/constants.js';
import { config } from '../config/env.js';

export const errorHandler = (err, req, res, next) => {
  let error = err;

  // Convert non-ApiError instances into operational ApiError format
  if (!(error instanceof ApiError)) {
    let statusCode = error.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;
    let message = error.message || 'Internal Server Error';
    let errors = [];

    if (error.name === 'CastError') {
      statusCode = HTTP_STATUS.BAD_REQUEST;
      message = `Invalid ${error.path || 'resource'} ID`;
    } else if (error.name === 'ValidationError') {
      statusCode = HTTP_STATUS.BAD_REQUEST;
      errors = Object.values(error.errors || {}).map((e) => ({
        field: e.path,
        message: e.message,
      }));
      message = errors[0]?.message || 'Validation failed';
    } else if (error.code === 11000) {
      statusCode = HTTP_STATUS.CONFLICT;
      const dupField = Object.keys(error.keyPattern || {})[0] || 'field';
      message = `Duplicate value for ${dupField}`;
    } else if (error.name === 'MulterError') {
      statusCode = HTTP_STATUS.BAD_REQUEST;
      if (error.code === 'LIMIT_FILE_SIZE') {
        message = 'Uploaded file is too large (maximum size is 5MB)';
      }
    } else if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      statusCode = HTTP_STATUS.UNAUTHORIZED;
      message = 'Invalid or expired authentication token';
    }

    error = new ApiError(statusCode, message, errors, err.stack);
  }

  const response = {
    success: false,
    statusCode: error.statusCode,
    message: error.message,
    errors: error.errors || [],
    ...(config.env === 'development' && { stack: error.stack }),
  };

  res.status(error.statusCode).json(response);
};
