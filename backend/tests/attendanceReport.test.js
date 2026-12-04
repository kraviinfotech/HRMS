import express from "express";
import request from "supertest";
import ExcelJS from "exceljs";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listAttendanceForReport } = vi.hoisted(() => ({
  listAttendanceForReport: vi.fn(),
}));

vi.mock("../src/services/attendanceService.js", () => ({
  checkIn: vi.fn(),
  checkOut: vi.fn(),
  getTodayAttendance: vi.fn(),
  listAttendance: vi.fn(),
  listAttendanceForReport,
  requestAttendanceCorrection: vi.fn(),
  reviewAttendanceCorrection: vi.fn(),
}));

import { exportReport } from "../src/controllers/attendanceController.js";
import { ATTENDANCE_REPORT_COLUMNS, buildAttendanceReportRows } from "../src/services/attendanceReportService.js";

const attendances = [
  {
    employee: { employeeCode: "KRV-2026-0001", firstName: "Asha", lastName: "Rao" },
    date: new Date("2026-12-01T00:00:00.000Z"),
    status: "present",
    shiftName: "Day shift",
    shiftStartTime: "09:00",
    shiftEndTime: "18:00",
    shiftGraceMinutes: 10,
    checkInAt: new Date("2026-12-01T03:45:00.000Z"),
    checkOutAt: new Date("2026-12-01T12:30:00.000Z"),
    durationMinutes: 525,
    punches: [
      { type: "check_in", at: new Date("2026-12-01T03:45:00.000Z"), location: { label: "Office" } },
      { type: "check_out", at: new Date("2026-12-01T12:30:00.000Z"), location: { label: "Office" } },
    ],
    correctionRequest: { status: "approved" },
  },
];

function binaryParser(response, callback) {
  const chunks = [];
  response.on("data", (chunk) => chunks.push(chunk));
  response.on("end", () => callback(null, Buffer.concat(chunks)));
}

const app = express();
app.get(
  "/attendance/export",
  (req, _res, next) => {
    req.validated = { query: req.query };
    next();
  },
  exportReport,
);

describe("attendance Excel export", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("serves a valid styled XLSX workbook with the existing report columns and rows", async () => {
    listAttendanceForReport.mockResolvedValue(attendances);

    const response = await request(app)
      .get("/attendance/export")
      .query({ from: "2026-12-01", to: "2026-12-31" })
      .buffer(true)
      .parse(binaryParser)
      .expect(200);

    expect(response.headers["content-type"]).toBe("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    expect(response.headers["content-disposition"]).toBe('attachment; filename="attendance-report-current.xlsx"');
    expect(response.body.subarray(0, 2)).toEqual(Buffer.from("PK"));
    expect(listAttendanceForReport).toHaveBeenCalledWith({
      query: { from: "2026-12-01", to: "2026-12-31" },
      user: undefined,
    });

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(response.body);
    const worksheet = workbook.getWorksheet("Attendance Report");
    const exportedHeaders = worksheet.getRow(1).values.slice(1);
    const exportedValues = worksheet.getRow(2).values.slice(1);
    const expectedRows = buildAttendanceReportRows(attendances);

    expect(exportedHeaders).toEqual(ATTENDANCE_REPORT_COLUMNS.map(({ label }) => label));
    expect(exportedValues).toEqual(ATTENDANCE_REPORT_COLUMNS.map(({ key }) => expectedRows[0][key]));
    expect(worksheet.getCell("A1").font.bold).toBe(true);
    expect(worksheet.getCell("A1").font.color.argb).toBe("FFFFFFFF");
    expect(worksheet.getCell("A1").fill.fgColor.argb).toBe("FF1D4ED8");
  });
});
