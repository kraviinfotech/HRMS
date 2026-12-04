import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  holidayExists: vi.fn(),
  holidayCreate: vi.fn(),
  holidayUpdate: vi.fn(),
}));

vi.mock("../src/models/Holiday.js", () => ({
  Holiday: {
    exists: mocks.holidayExists,
    create: mocks.holidayCreate,
    findByIdAndUpdate: mocks.holidayUpdate,
  },
}));

import { errorHandler } from "../src/middleware/errorHandler.js";
import { createHoliday } from "../src/controllers/adminController.js";

const app = express();
app.use(express.json());
app.post(
  "/holidays",
  (req, _res, next) => {
    req.validated = { body: req.body };
    next();
  },
  createHoliday,
);
app.use(errorHandler);

const payload = {
  name: "Company Day",
  date: "2026-12-05T00:00:00.000Z",
  type: "public",
  active: false,
};

describe("holiday creation conflicts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns a clear conflict when that holiday date already exists", async () => {
    mocks.holidayExists.mockResolvedValue({ _id: "existing-holiday" });

    const response = await request(app).post("/holidays").send(payload).expect(409);

    expect(response.body.message).toBe("A holiday already exists on this date");
    expect(mocks.holidayCreate).not.toHaveBeenCalled();
  });

  it("converts a concurrent duplicate-date insert into a conflict response", async () => {
    mocks.holidayExists.mockResolvedValue(null);
    mocks.holidayCreate.mockRejectedValue(Object.assign(new Error("Duplicate key"), { code: 11000 }));

    const response = await request(app).post("/holidays").send(payload).expect(409);

    expect(response.body.message).toBe("A holiday already exists on this date");
  });
});
