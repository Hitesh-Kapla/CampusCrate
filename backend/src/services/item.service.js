/**
 * @file item.service.js
 * @description Business logic layer for Lost & Found Items operations.
 * Handles creation, filtering, image uploads, updates, and deletion of item postings.
 */

import mongoose from 'mongoose';
import { Item } from '../models/Item.js';
import { Claim } from '../models/Claim.js';
import { ApiError } from '../utils/ApiError.js';
import { HTTP_STATUS } from '../utils/constants.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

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
        images.push(...itemData.images.filter(Boolean));
      } else if (typeof itemData.images === 'string' && itemData.images.trim()) {
        images.push(itemData.images.trim());
      }
    } else if (itemData.imageUrl && typeof itemData.imageUrl === 'string' && itemData.imageUrl.trim()) {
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

    return await item.populate('postedBy', 'name email phone avatar');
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
      query.status = status;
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
        .populate('postedBy', 'name email phone avatar')
        .populate('claimedBy', 'name email')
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
  static async getItemById(itemId) {
    const item = await Item.findById(itemId)
      .populate('postedBy', 'name email phone avatar')
      .populate('claimedBy', 'name email');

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

    const allowedFields = ['title', 'description', 'category', 'type', 'location', 'date', 'status', 'images'];
    for (const field of allowedFields) {
      if (updateData[field] !== undefined) {
        item[field] = updateData[field];
      }
    }
    await item.save();

    return await item.populate([
      { path: 'postedBy', select: 'name email phone avatar' },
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

    await Claim.deleteMany({ item: itemId });
    await item.deleteOne();
    return { success: true, itemId };
  }
}
