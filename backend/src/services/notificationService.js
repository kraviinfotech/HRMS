import { Employee } from "../models/Employee.js";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { logger } from "../config/logger.js";

async function deliver(userIds, notification) {
  const recipients = [...new Set(userIds.filter(Boolean).map((id) => id.toString()))];
  if (!recipients.length) return;

  try {
    await Notification.insertMany(
      recipients.map((user) => ({ user, ...notification })),
      { ordered: false },
    );
  } catch (error) {
    logger.error({ err: error }, "Could not create notification records");
  }
}

export async function notifyUser(userId, notification) {
  await deliver([userId], notification);
}

export async function notifyAdmins(notification) {
  try {
    const admins = await User.find({ role: "admin", status: "active" }).select("_id").lean();
    await deliver(admins.map((admin) => admin._id), notification);
  } catch (error) {
    logger.error({ err: error }, "Could not find admin notification recipients");
  }
}

export async function notifyEmployee(employeeId, notification) {
  try {
    const id = employeeId?._id || employeeId;
    if (!id) return;
    const employee = await Employee.findById(id).select("user").lean();
    await deliver([employee?.user], notification);
  } catch (error) {
    logger.error({ err: error }, "Could not find employee notification recipient");
  }
}

export async function notifyAllEmployees(notification) {
  try {
    const employees = await User.find({ role: "employee", status: "active" }).select("_id").lean();
    await deliver(employees.map((employee) => employee._id), notification);
  } catch (error) {
    logger.error({ err: error }, "Could not find employee notification recipients");
  }
}

export async function notifyEmployeesWithShift(shiftId, notification) {
  try {
    const employees = await Employee.find({ shift: shiftId }).select("user").lean();
    await deliver(employees.map((employee) => employee.user), notification);
  } catch (error) {
    logger.error({ err: error }, "Could not find employees assigned to shift");
  }
}
