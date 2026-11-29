/**
 * @file ApiResponse.js
 * @description Standardized API response format for successful operations.
 * Ensures consistent JSON structure across all API endpoints.
 */

class ApiResponse {
  /**
   * @param {number} statusCode - HTTP success status code (2xx)
   * @param {any} data - Response payload data
   * @param {string} message - Human-readable success message
   * @param {object|null} pagination - Optional pagination/metadata object
   */
  constructor(statusCode, data, message = 'Success', pagination = null) {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    this.success = statusCode < 400;
    if (pagination) {
      this.pagination = pagination;
    }
  }
}

export { ApiResponse };
