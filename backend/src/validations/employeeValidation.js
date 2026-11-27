import { z } from "zod";
import { objectId, paginationQuery, passwordSchema } from "./commonValidation.js";

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm time format");
const salaryStructureSchema = z.object({
  basic: z.coerce.number().positive(),
  hra: z.coerce.number().nonnegative().optional(),
  specialAllowance: z.coerce.number().nonnegative().optional(),
  reimbursements: z.coerce.number().nonnegative().optional(),
});

const employeeBody = z.object({
  employeeCode: z.string().min(3).max(40).optional(),
  firstName: z.string().min(1).max(80),
  lastName: z.string().min(1).max(80),
  email: z.string().email(),
  phone: z.string().max(30).optional(),
  department: z.string().min(1).max(80),
  designation: z.string().min(1).max(80),
  shift: objectId.optional().or(z.literal("")),
  attendanceResetMode: z.enum(["after_hours", "at_time"]).optional(),
  attendanceResetHours: z.union([z.literal(""), z.coerce.number().int().min(1).max(72)]).optional(),
  attendanceResetTime: z.union([z.literal(""), timeSchema]).optional(),
  salaryStructure: salaryStructureSchema.optional(),
  overtimeRatePerHour: z.coerce.number().nonnegative(),
  shiftStartTime: timeSchema.default("09:00"),
  shiftEndTime: timeSchema.default("18:00"),
  reportingManager: objectId.optional().or(z.literal("")),
  joiningDate: z.coerce.date(),
  employmentStatus: z.enum(["probation", "active", "notice", "exited", "inactive"]).optional(),
  address: z.string().max(500).optional(),
  dateOfBirth: z.coerce.date().optional(),
  emergencyContact: z
    .object({
      name: z.string().max(120).optional(),
      relation: z.string().max(80).optional(),
      phone: z.string().max(30).optional(),
    })
    .optional(),
});

function validateAttendanceReset(body, context) {
  if (body.attendanceResetMode === "at_time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.attendanceResetTime || "")) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["attendanceResetTime"],
      message: "Set a daily reset time when using the daily clock option",
    });
  }
}

export const createEmployeeSchema = z.object({
  body: employeeBody.extend({
    password: passwordSchema,
    salaryStructure: salaryStructureSchema,
  }).superRefine(validateAttendanceReset),
  params: z.object({}),
  query: z.object({}),
});

export const updateEmployeeSchema = z.object({
  body: employeeBody.partial().superRefine(validateAttendanceReset),
  params: z.object({ id: objectId }),
  query: z.object({}),
});

export const employeeListSchema = z.object({
  body: z.object({}).optional(),
  params: z.object({}),
  query: paginationQuery.extend({
    department: z.string().optional(),
    employmentStatus: z.enum(["probation", "active", "notice", "exited", "inactive"]).optional(),
  }),
});

export const employeeStatusSchema = z.object({
  body: z.object({ status: z.enum(["active", "inactive"]) }),
  params: z.object({ id: objectId }),
  query: z.object({}),
});
