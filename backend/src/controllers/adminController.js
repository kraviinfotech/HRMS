import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import { Announcement } from "../models/Announcement.js";
import { Holiday } from "../models/Holiday.js";
import { Employee } from "../models/Employee.js";
import { Attendance } from "../models/Attendance.js";
import { Timesheet } from "../models/Timesheet.js";
import { Leave } from "../models/Leave.js";
import { Notification } from "../models/Notification.js";
import { Shift } from "../models/Shift.js";
import { getCompanySettings, updateCompanySettings } from "../services/settingsService.js";
import { writeAudit } from "../services/auditService.js";
import { getPagination, paginate } from "../utils/pagination.js";
import { buildTextSearchFilter } from "../utils/search.js";
import { sendCreated, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { HttpError, assertOrThrow } from "../utils/httpError.js";
import { notifyAllEmployees, notifyEmployeesWithShift } from "../services/notificationService.js";

export const listAnnouncements = asyncHandler(async (req, res) => {
  const query = req.validated?.query || req.query;
  const { page, limit, skip } = getPagination(query);
  const filters = {};
  const searchFilter = buildTextSearchFilter(query.search, ["title", "body", "audience"]);
  if (searchFilter) Object.assign(filters, searchFilter);
  const result = await paginate(
    Announcement.find(filters).sort({ publishAt: -1 }).skip(skip).limit(limit),
    Announcement.countDocuments(filters),
    { page, limit },
  );
  sendSuccess(res, result.items, "Announcements loaded", 200, result.meta);
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.create({ ...req.validated.body, createdBy: req.user._id });
  await writeAudit({ req, action: "create_announcement", entity: "Announcement", entityId: announcement._id });
  await notifyAllEmployees({ title: "New company announcement", message: announcement.title, type: "announcement", link: "/employee" });
  sendCreated(res, announcement, "Announcement created");
});

export const updateAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findByIdAndUpdate(req.params.id, req.validated.body, { new: true, runValidators: true });
  assertOrThrow(announcement, 404, "Announcement not found");
  await writeAudit({ req, action: "update_announcement", entity: "Announcement", entityId: announcement._id });
  await notifyAllEmployees({ title: "Company announcement updated", message: announcement.title, type: "announcement", link: "/employee" });
  sendSuccess(res, announcement, "Announcement updated");
});

export const deleteAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findByIdAndDelete(req.params.id);
  assertOrThrow(announcement, 404, "Announcement not found");
  await writeAudit({ req, action: "delete_announcement", entity: "Announcement", entityId: announcement._id });
  sendSuccess(res, null, "Announcement deleted");
});

export const listHolidays = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filters = {};
  const searchFilter = buildTextSearchFilter(req.query.search, ["name", "type"]);
  if (searchFilter) Object.assign(filters, searchFilter);
  const result = await paginate(Holiday.find(filters).sort({ date: 1 }).skip(skip).limit(limit), Holiday.countDocuments(filters), {
    page,
    limit,
  });
  sendSuccess(res, result.items, "Holidays loaded", 200, result.meta);
});

async function ensureHolidayDateAvailable(date, excludedId) {
  const filters = { date };
  if (excludedId) filters._id = { $ne: excludedId };
  assertOrThrow(!(await Holiday.exists(filters)), 409, "A holiday already exists on this date");
}

async function saveHoliday(action) {
  try {
    return await action();
  } catch (error) {
    if (error?.code === 11000) {
      throw new HttpError(409, "A holiday already exists on this date");
    }
    throw error;
  }
}

export const createHoliday = asyncHandler(async (req, res) => {
  const payload = req.validated.body;
  await ensureHolidayDateAvailable(payload.date);
  const holiday = await saveHoliday(() => Holiday.create(payload));
  await writeAudit({ req, action: "create_holiday", entity: "Holiday", entityId: holiday._id });
  if (holiday.active) await notifyAllEmployees({ title: "Company holiday added", message: `${holiday.name} — ${new Date(holiday.date).toLocaleDateString("en-IN")}`, type: "holiday", link: "/employee/holidays" });
  sendCreated(res, holiday, "Holiday created");
});

export const updateHoliday = asyncHandler(async (req, res) => {
  const payload = req.validated.body;
  if (payload.date) await ensureHolidayDateAvailable(payload.date, req.params.id);
  const holiday = await saveHoliday(() => Holiday.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true }));
  assertOrThrow(holiday, 404, "Holiday not found");
  await writeAudit({ req, action: "update_holiday", entity: "Holiday", entityId: holiday._id });
  if (holiday.active) await notifyAllEmployees({ title: "Company holiday updated", message: `${holiday.name} — ${new Date(holiday.date).toLocaleDateString("en-IN")}`, type: "holiday", link: "/employee/holidays" });
  sendSuccess(res, holiday, "Holiday updated");
});

export const deleteHoliday = asyncHandler(async (req, res) => {
  const holiday = await Holiday.findByIdAndDelete(req.params.id);
  assertOrThrow(holiday, 404, "Holiday not found");
  await writeAudit({ req, action: "delete_holiday", entity: "Holiday", entityId: holiday._id });
  sendSuccess(res, null, "Holiday deleted");
});

export const getSettings = asyncHandler(async (_req, res) => {
  sendSuccess(res, await getCompanySettings(), "Company settings loaded");
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await updateCompanySettings(req.validated.body);
  await writeAudit({ req, action: "update_settings", entity: "CompanySettings", entityId: settings._id });
  await notifyAllEmployees({ title: "Company settings updated", message: "Your attendance or company settings have been updated by admin.", type: "settings", link: "/employee" });
  sendSuccess(res, settings, "Company settings updated");
});

export const listShifts = asyncHandler(async (req, res) => {
  const filters = {};
  const searchFilter = buildTextSearchFilter(req.query.search, ["name", "startTime", "endTime"]);
  if (searchFilter) Object.assign(filters, searchFilter);
  sendSuccess(res, await Shift.find(filters).sort({ name: 1 }), "Shifts loaded");
});

export const createShift = asyncHandler(async (req, res) => {
  const shift = await Shift.create(req.validated.body);
  await writeAudit({ req, action: "create_shift", entity: "Shift", entityId: shift._id });
  sendCreated(res, shift, "Shift created");
});

export const updateShift = asyncHandler(async (req, res) => {
  const shift = await Shift.findByIdAndUpdate(req.params.id, req.validated.body, { new: true, runValidators: true });
  assertOrThrow(shift, 404, "Shift not found");
  await writeAudit({ req, action: "update_shift", entity: "Shift", entityId: shift._id });
  await notifyEmployeesWithShift(shift._id, { title: "Your shift was updated", message: `${shift.name}: ${shift.startTime}–${shift.endTime}`, type: "shift", link: "/employee/attendance" });
  sendSuccess(res, shift, "Shift updated");
});

export const deleteShift = asyncHandler(async (req, res) => {
  const assigned = await Employee.exists({ shift: req.params.id });
  assertOrThrow(!assigned, 409, "Reassign employees before deleting this shift");
  const shift = await Shift.findByIdAndDelete(req.params.id);
  assertOrThrow(shift, 404, "Shift not found");
  await writeAudit({ req, action: "delete_shift", entity: "Shift", entityId: shift._id });
  sendSuccess(res, null, "Shift deleted");
});

export const reports = asyncHandler(async (_req, res) => {
  const [employees, attendance, timesheets, leaves] = await Promise.all([
    Employee.countDocuments({}),
    Attendance.countDocuments({}),
    Timesheet.countDocuments({}),
    Leave.countDocuments({}),
  ]);

  sendSuccess(
    res,
    {
      employees,
      attendance,
      timesheets,
      leaves,
    },
    "Reports loaded",
  );
});

export const birthdays = asyncHandler(async (_req, res) => {
  const employees = await Employee.find({ employmentStatus: "active" })
    .select("firstName lastName dateOfBirth department")
    .sort({ firstName: 1, lastName: 1 })
    .limit(100);
  sendSuccess(res, employees, "Birthdays loaded");
});

export const createNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.create(req.validated.body);
  await writeAudit({ req, action: "create_notification", entity: "Notification", entityId: notification._id });
  sendCreated(res, notification, "Notification created");
});

export const generateJoiningLetter = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.validated.body.employee);
  assertOrThrow(employee, 404, "Employee not found");
  const settings = await getCompanySettings();
  const directory = path.join("storage", "letters");
  await fsp.mkdir(directory, { recursive: true });
  const fileName = `joining-letter-${employee.employeeCode}.pdf`;
  const filePath = path.join(directory, fileName);

  await new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 56 });
    const stream = fs.createWriteStream(filePath);
    stream.on("finish", resolve);
    stream.on("error", reject);
    doc.pipe(stream);
    doc.fontSize(18).text(settings.companyName, { align: "center" });
    doc.moveDown(2);
    doc.fontSize(12).text(`Date: ${new Date().toLocaleDateString("en-IN")}`);
    doc.moveDown();
    doc.text(`Dear ${employee.firstName} ${employee.lastName},`);
    doc.moveDown();
    doc.text(`We are pleased to confirm your joining with ${settings.companyName} as ${employee.designation} in the ${employee.department} department.`);
    doc.moveDown();
    doc.text(`Your employee ID is ${employee.employeeCode}, and your joining date is ${new Date(employee.joiningDate).toLocaleDateString("en-IN")}.`);
    doc.moveDown();
    doc.text("This letter is generated by Kravi HRMS and should be reviewed by an authorized HR representative before formal issuance.");
    doc.moveDown(3);
    doc.text("Authorized Signatory");
    doc.end();
  });

  await writeAudit({ req, action: "generate_joining_letter", entity: "Employee", entityId: employee._id });
  res.download(filePath, fileName);
});
