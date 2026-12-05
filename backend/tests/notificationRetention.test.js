import { afterEach, describe, expect, it, vi } from "vitest";
import { ensureNotificationExpiryIndex } from "../src/config/database.js";
import { activeNotificationFilter } from "../src/controllers/notificationController.js";
import {
  NOTIFICATION_EXPIRY_INDEX_NAME,
  NOTIFICATION_RETENTION_SECONDS,
  Notification,
} from "../src/models/Notification.js";

describe("notification retention", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("defines a TTL index that expires notifications 48 hours after creation", () => {
    const [keys, options] = Notification.schema.indexes().find(
      ([indexKeys]) => indexKeys.createdAt === 1 && Object.keys(indexKeys).length === 1,
    );

    expect(keys).toEqual({ createdAt: 1 });
    expect(options).toMatchObject({
      expireAfterSeconds: 48 * 60 * 60,
      name: NOTIFICATION_EXPIRY_INDEX_NAME,
    });
    expect(NOTIFICATION_RETENTION_SECONDS).toBe(48 * 60 * 60);
  });

  it("creates the TTL index explicitly when production auto-indexing is disabled", async () => {
    const createIndex = vi.spyOn(Notification.collection, "createIndex").mockResolvedValue("notification_created_at_ttl");

    await ensureNotificationExpiryIndex();

    expect(createIndex).toHaveBeenCalledWith(
      { createdAt: 1 },
      {
        expireAfterSeconds: NOTIFICATION_RETENTION_SECONDS,
        name: NOTIFICATION_EXPIRY_INDEX_NAME,
      },
    );
  });

  it("filters expired notifications from queries and unread counts", () => {
    const filter = activeNotificationFilter("user-id", { unreadOnly: true });

    expect(filter).toMatchObject({
      user: "user-id",
      readAt: null,
      createdAt: { $gte: expect.any(Date) },
    });
    expect(Date.now() - filter.createdAt.$gte.getTime()).toBeGreaterThanOrEqual(NOTIFICATION_RETENTION_SECONDS * 1000 - 1000);
    expect(Date.now() - filter.createdAt.$gte.getTime()).toBeLessThan(NOTIFICATION_RETENTION_SECONDS * 1000 + 1000);
  });
});
