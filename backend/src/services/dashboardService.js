import { Attendance } from "../models/Attendance.js";
import { Employee } from "../models/Employee.js";
import { Holiday } from "../models/Holiday.js";
import { Leave } from "../models/Leave.js";
import { Timesheet } from "../models/Timesheet.js";
import { startOfLocalDay } from "../utils/dates.js";

export async function getAdminDashboard() {
  const today = startOfLocalDay();
  const [activeEmployees, attendance, pendingTimesheets, pendingLeaves, birthdays] =
    await Promise.all([
      Employee.countDocuments({ employmentStatus: "active" }),
      Attendance.aggregate([{ $match: { date: today } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Timesheet.countDocuments({ status: "submitted" }),
      Leave.countDocuments({ status: "pending" }),
      Employee.find({ employmentStatus: "active" }).select("firstName lastName dateOfBirth department").limit(8),
    ]);

  return {
    activeEmployees,
    attendance: Object.fromEntries(attendance.map((item) => [item._id, item.count])),
    pendingTimesheets,
    pendingLeaves,
    birthdays,
  };
}

export async function getEmployeeDashboard(user) {
  const today = startOfLocalDay();
  const [attendance, timesheets, leaves, holidays] = await Promise.all([
    Attendance.findOne({ employee: user.employee._id, date: today }),
    Timesheet.find({ employee: user.employee._id, status: { $in: ["draft", "correction_requested", "rejected"] } }).sort({ date: -1 }).limit(5),
    Leave.find({ employee: user.employee._id }).sort({ createdAt: -1 }).limit(5),
    Holiday.find({ active: true, date: { $gte: today } }).sort({ date: 1 }).limit(5),
  ]);

  return {
    employee: user.employee,
    attendance,
    timesheets,
    leaves,
    holidays,
  };
}
