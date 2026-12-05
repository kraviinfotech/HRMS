import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  attendanceFind: vi.fn(),
  getCompanySettings: vi.fn(),
}));

vi.mock("../src/models/Attendance.js", () => ({
  Attendance: { find: mocks.attendanceFind },
}));

vi.mock("../src/services/settingsService.js", () => ({
  getCompanySettings: mocks.getCompanySettings,
}));

vi.mock("../src/services/employeeService.js", () => ({
  ensureEmployeeForUser: vi.fn(),
}));

import { resetExpiredAttendances } from "../src/services/attendanceService.js";

describe("attendance cleanup query", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getCompanySettings.mockResolvedValue({ attendancePolicy: { resetOpenCheckInHours: 24 } });
    mocks.attendanceFind.mockReturnValue({ populate: vi.fn().mockResolvedValue([]) });
  });

  it("limits cleanup to recent open attendance records", async () => {
    await resetExpiredAttendances();

    const filter = mocks.attendanceFind.mock.calls[0][0];
    expect(filter.date.$gte).toBeInstanceOf(Date);
    expect(filter.checkOutAt).toBeNull();
    expect(filter["punches.type"]).toBe("check_in");
  });
});
