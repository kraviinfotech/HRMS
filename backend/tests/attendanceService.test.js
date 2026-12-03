import { describe, expect, it } from "vitest";
import { attendanceRules } from "../src/services/attendanceService.js";

const policy = { mode: "after_hours", hours: 2, time: null };

describe("attendance reset rules", () => {
  it("keeps an open check-in active until its configured reset deadline", () => {
    const checkedInAt = new Date("2026-11-28T08:00:00.000Z");
    const attendance = { punches: [{ type: "check_in", at: checkedInAt }] };

    expect(attendanceRules.hasStaleOpenSession(attendance, policy, new Date("2026-11-28T09:59:00.000Z"))).toBe(false);
    expect(attendanceRules.hasStaleOpenSession(attendance, policy, new Date("2026-11-28T10:00:00.000Z"))).toBe(true);
  });

  it("does not treat a checked-out attendance as an open session", () => {
    const attendance = { punches: [{ type: "check_out", at: new Date("2026-11-28T09:00:00.000Z") }] };

    expect(attendanceRules.hasStaleOpenSession(attendance, policy, new Date("2026-11-29T09:00:00.000Z"))).toBe(false);
  });

  it("resumes a checked-out attendance only before its reset deadline", () => {
    const checkedInAt = new Date("2026-11-28T08:00:00.000Z");
    const attendance = {
      checkInAt: checkedInAt,
      punches: [{ type: "check_out", at: new Date("2026-11-28T09:00:00.000Z") }],
    };

    expect(attendanceRules.canResumeAttendance(attendance, policy, new Date("2026-11-28T09:59:00.000Z"))).toBe(true);
    expect(attendanceRules.canResumeAttendance(attendance, policy, new Date("2026-11-28T10:00:00.000Z"))).toBe(false);
  });

  it("restores an active attendance status from its check-in and shift", () => {
    const date = new Date(2026, 10, 28);
    const attendance = {
      date,
      checkInAt: new Date(2026, 10, 28, 10, 11),
      shiftStartTime: "09:00",
      shiftGraceMinutes: 0,
    };

    expect(attendanceRules.activeAttendanceStatus(attendance)).toBe("late");
    expect(attendance.lateMinutes).toBe(71);
  });
});
