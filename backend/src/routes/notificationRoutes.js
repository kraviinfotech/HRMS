import { Router } from "express";
import * as notifications from "../controllers/notificationController.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { idParam } from "../validations/commonValidation.js";

export const notificationRoutes = Router();

notificationRoutes.get("/unread-count", requireAuth, notifications.unreadCount);
notificationRoutes.get("/", requireAuth, notifications.index);
notificationRoutes.patch("/read-all", requireAuth, notifications.markAllRead);
notificationRoutes.patch("/:id/read", requireAuth, validate(idParam), notifications.markRead);
