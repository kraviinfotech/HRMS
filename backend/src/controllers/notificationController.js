import { NOTIFICATION_RETENTION_SECONDS, Notification } from "../models/Notification.js";
import { getPagination, paginate } from "../utils/pagination.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertOrThrow } from "../utils/httpError.js";

export function activeNotificationFilter(userId, { unreadOnly = false } = {}) {
  return {
    user: userId,
    createdAt: { $gte: new Date(Date.now() - NOTIFICATION_RETENTION_SECONDS * 1000) },
    ...(unreadOnly ? { readAt: null } : {}),
  };
}

export const unreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.countDocuments(activeNotificationFilter(req.user._id, { unreadOnly: true }));
  sendSuccess(res, { count }, "Unread notification count loaded");
});

export const index = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = activeNotificationFilter(req.user._id);
  const result = await paginate(
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    { page, limit },
  );
  sendSuccess(res, result.items, "Notifications loaded", 200, result.meta);
});

export const markRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, ...activeNotificationFilter(req.user._id) },
    { $set: { readAt: new Date() } },
    { new: true },
  );
  assertOrThrow(notification, 404, "Notification not found");
  sendSuccess(res, notification, "Notification marked as read");
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    activeNotificationFilter(req.user._id, { unreadOnly: true }),
    { $set: { readAt: new Date() } },
  );
  sendSuccess(res, { modifiedCount: result.modifiedCount }, "All notifications marked as read");
});
