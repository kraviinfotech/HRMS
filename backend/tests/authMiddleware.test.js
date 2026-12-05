import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sessionFindOne: vi.fn(),
  userFindById: vi.fn(),
  userPopulate: vi.fn(),
}));

vi.mock("../src/models/Session.js", () => ({
  Session: { findOne: mocks.sessionFindOne },
}));

vi.mock("../src/models/User.js", () => ({
  User: { findById: mocks.userFindById },
}));

import { env } from "../src/config/env.js";
import { attachSession } from "../src/middleware/auth.js";

describe("attachSession last-seen writes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.userFindById.mockReturnValue({ populate: mocks.userPopulate });
    mocks.userPopulate.mockResolvedValue({ status: "active" });
  });

  it("does not write lastSeenAt for every request within one minute", async () => {
    const session = {
      lastSeenAt: new Date(Date.now() - 30_000),
      save: vi.fn(),
    };
    mocks.sessionFindOne.mockResolvedValue(session);
    const req = { cookies: { [env.COOKIE_NAME]: "session-token" } };
    const next = vi.fn();

    await attachSession(req, {}, next);

    expect(session.save).not.toHaveBeenCalled();
    expect(req.session).toBe(session);
    expect(next).toHaveBeenCalledWith();
  });

  it("updates lastSeenAt when it is at least one minute old", async () => {
    const session = {
      lastSeenAt: new Date(Date.now() - 61_000),
      save: vi.fn().mockResolvedValue(undefined),
    };
    mocks.sessionFindOne.mockResolvedValue(session);

    await attachSession({ cookies: { [env.COOKIE_NAME]: "session-token" } }, {}, vi.fn());

    expect(session.save).toHaveBeenCalledOnce();
    expect(session.lastSeenAt.getTime()).toBeGreaterThan(Date.now() - 1_000);
  });
});
