/**
 * @file item.service.js
 * @description Business logic layer for Lost & Found Items operations.
 * Handles creation, filtering, image uploads, updates, and deletion of item postings.
 */

import mongoose from 'mongoose';
import { Item } from '../models/Item.js';
import { Claim } from '../models/Claim.js';
import { Report } from '../models/Report.js';
import { ApiError } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../utils/constants.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isSafeUrl = (url) => {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) || trimmed.startsWith('/uploads/');
};

const sanitizeImages = (list) => list.map((u) => String(u).trim()).filter(isSafeUrl);

export class ItemService {
  /**
   * Create a new Lost/Found item posting.
   */
  static async createItem(itemData, userId, file) {
    const images = [];

    if (file) {
      // Normalize upload path
      const imagePath = `/uploads/${file.filename}`;
      images.push(imagePath);
    } else if (itemData.images) {
      if (Array.isArray(itemData.images)) {
        images.push(...sanitizeImages(itemData.images));
      } else if (typeof itemData.images === 'string' && isSafeUrl(itemData.images)) {
        images.push(itemData.images.trim());
      }
    } else if (itemData.imageUrl && isSafeUrl(itemData.imageUrl)) {
      images.push(itemData.imageUrl.trim());
    }

    const item = await Item.create({
      title: itemData.title,
      description: itemData.description,
      category: itemData.category,
      type: itemData.type,
      location: itemData.location,
      date: itemData.date || new Date(),
      images,
      postedBy: userId,
    });

    return await item.populate('postedBy', 'name email phone avatar role');
  }

  /**
   * Query lost and found items with pagination and filters.
   */
  static async getItems(queryParams = {}) {
    const {
      type,
      category,
      status,
      location,
      postedBy,
      search,
      page = 1,
      limit = 10,
    } = queryParams;

    const query = {};

    if (type) {
      query.type = type;
    }

    if (category) {
      query.category = category;
    }

    if (status) {
      const statuses = String(status)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (statuses.length > 1) {
        query.status = { $in: statuses };
      } else if (statuses.length === 1) {
        query.status = statuses[0];
      }
    }

    if (location) {
      query.location = { $regex: escapeRegex(location.trim()), $options: 'i' };
    }

    if (postedBy && mongoose.Types.ObjectId.isValid(postedBy)) {
      query.postedBy = postedBy;
    }

    if (search) {
      const safeSearch = escapeRegex(search.trim());
      query.$or = [
        { title: { $regex: safeSearch, $options: 'i' } },
        { description: { $regex: safeSearch, $options: 'i' } },
        { location: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [items, total, lostCount, foundCount, resolvedCount] = await Promise.all([
      Item.find(query)
        .populate('postedBy', 'name avatar role')
        .populate('claimedBy', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Item.countDocuments(query),
      Item.countDocuments({ type: 'lost', status: 'open' }),
      Item.countDocuments({ type: 'found', status: 'open' }),
      Item.countDocuments({ status: { $in: ['claimed', 'resolved'] } }),
    ]);

    const pages = Math.ceil(total / limitNum) || 1;

    return {
      items,
      pagination: {
        total,
        totalItems: total,
        page: pageNum,
        limit: limitNum,
        pages,
        totalPages: pages,
        stats: {
          lostCount,
          foundCount,
          resolvedCount,
        },
      },
    };
  }

  /**
   * Fetch item details by item ID.
   */
  static async getItemById(itemId, isAuthenticated = false) {
    const posterFields = isAuthenticated
      ? 'name email phone avatar role'
      : 'name avatar role';

    const item = await Item.findById(itemId)
      .populate('postedBy', posterFields)
      .populate('claimedBy', isAuthenticated ? 'name email' : 'name');

    if (!item) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Item not found');
    }

    return item;
  }

  /**
   * Update item information or status.
   */
  static async updateItem(itemId, updateData, userId, userRole) {
    const item = await Item.findById(itemId);

    if (!item) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Item not found');
    }

    // Only owner or admin can update item
    if (item.postedBy.toString() !== userId.toString() && userRole !== 'admin') {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Not authorized to update this item'
      );
    }

    if (updateData.status !== undefined) {
      if (updateData.status === 'claimed') {
        throw new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          'Items can only become claimed by approving a verification claim'
        );
      }
      if (item.status === 'claimed' && updateData.status === 'open') {
        throw new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          'Claimed items cannot be reopened directly'
        );
      }
      if (item.status === 'resolved' && updateData.status === 'open') {
        throw new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          'Resolved items cannot be reopened directly'
        );
      }
      if (updateData.status === 'resolved' && item.status !== 'claimed') {
        throw new ApiError(
          HTTP_STATUS.BAD_REQUEST,
          'An item must be claimed and handed over before it can be resolved'
        );
      }
    }

    const allowedFields = ['title', 'description', 'category', 'type', 'location', 'date', 'status', 'images'];
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        item[field] =
          field === 'images' && Array.isArray(updateData[field])
            ? sanitizeImages(updateData[field])
            : updateData[field];
      }
    }
    await item.save();

    return await item.populate([
      { path: 'postedBy', select: 'name email phone avatar role' },
      { path: 'claimedBy', select: 'name email' },
    ]);
  }

  /**
   * Remove item posting.
   */
  static async deleteItem(itemId, userId, userRole) {
    const item = await Item.findById(itemId);

    if (!item) {
      throw new ApiError(HTTP_STATUS.NOT_FOUND, 'Item not found');
    }

    // Only owner or admin can delete item
    if (item.postedBy.toString() !== userId.toString() && userRole !== 'admin') {
      throw new ApiError(
        HTTP_STATUS.FORBIDDEN,
        'Not authorized to delete this item'
      );
    }

    await Promise.all([
      Claim.deleteMany({ item: itemId }),
      Report.deleteMany({ reportedItem: itemId }),
    ]);
    await item.deleteOne();
    return { success: true, itemId };
  }
}
