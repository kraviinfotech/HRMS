import { z } from "zod";
import { objectId, paginationQuery } from "./commonValidation.js";

export const announcementSchema = z.object({
  body: z.object({
    title: z.string().min(2).max(160),
    body: z.string().min(5).max(2000),
    audience: z.enum(["all", "admins", "employees"]).optional(),
    publishAt: z.preprocess((value) => value === "" || value === null ? undefined : value, z.coerce.date().optional()),
    expiresAt: z.preprocess((value) => value === "" || value === null ? undefined : value, z.coerce.date().optional()),
  }),
  params: z.object({ id: objectId }).partial(),
  query: z.object({}),
});

export const holidaySchema = z.object({
  body: z.object({
    name: z.string().min(2).max(120),
    date: z.coerce.date(),
    type: z.enum(["public", "company", "optional"]).optional(),
    active: z.boolean().optional(),
  }),
  params: z.object({ id: objectId }).partial(),
  query: z.object({}),
});

export const settingsSchema = z.object({
  body: z.object({
    companyName: z.string().min(1).max(160).optional(),
    timezone: z.string().min(1).max(100).optional(),
    payrollCutoffDay: z.coerce.number().int().min(1).max(31).optional(),
    retentionPolicy: z.object({
      auditLogMonths: z.coerce.number().int().min(1).max(240).optional(),
      documentMonths: z.coerce.number().int().min(1).max(240).optional(),
      locationMonths: z.coerce.number().int().min(1).max(240).optional(),
    }).optional(),
    attendancePolicy: z.object({
      resetOpenCheckInHours: z.coerce.number().int().min(1).max(72).optional(),
      overtimeMultiplier: z.coerce.number().min(1).max(5).optional(),
    }).optional(),
  }),
  params: z.object({}),
  query: z.object({}),
});

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm time format");
const shiftBody = z.object({
  name: z.string().min(2).max(80),
  startTime: timeSchema,
  endTime: timeSchema,
  graceMinutes: z.coerce.number().int().min(0).max(180).default(10),
  weeklyOffs: z.array(z.coerce.number().int().min(0).max(6)).default([]),
  active: z.coerce.boolean().default(true),
});

export const shiftCreateSchema = z.object({ body: shiftBody, params: z.object({}), query: z.object({}) });
export const shiftUpdateSchema = z.object({ body: shiftBody.partial(), params: z.object({ id: objectId }), query: z.object({}) });

export const notificationCreateSchema = z.object({
  body: z.object({
    user: objectId,
    title: z.string().min(2).max(160),
    message: z.string().min(2).max(500),
    type: z.string().max(40).optional(),
    link: z.string().max(250).optional(),
  }),
  params: z.object({}),
  query: z.object({}),
});

export const joiningLetterSchema = z.object({
  body: z.object({ employee: objectId }),
  params: z.object({}),
  query: z.object({}),
});

export const listSchema = z.object({
  body: z.object({}).optional(),
  params: z.object({}).partial(),
  query: paginationQuery.passthrough(),
});
