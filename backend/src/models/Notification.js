import mongoose from "mongoose";

export const NOTIFICATION_RETENTION_SECONDS = 48 * 60 * 60;
export const NOTIFICATION_EXPIRY_INDEX_NAME = "notification_created_at_ttl";

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, default: "info" },
    readAt: Date,
    link: String,
  },
  { timestamps: true },
);

notificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });
notificationSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: NOTIFICATION_RETENTION_SECONDS, name: NOTIFICATION_EXPIRY_INDEX_NAME },
);

export const Notification = mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
