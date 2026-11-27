import fs from "node:fs";
import mongoose from "mongoose";
import { Document } from "../models/Document.js";
import { Employee } from "../models/Employee.js";
import { User } from "../models/User.js";
import { getPagination, paginate } from "../utils/pagination.js";
import { sendCreated, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { assertOrThrow, HttpError } from "../utils/httpError.js";
import { writeAudit } from "../services/auditService.js";
import { notifyAdmins, notifyEmployee } from "../services/notificationService.js";

function canAccessEmployee(req, employeeId) {
  return req.user.role === "admin" || req.user.employee?._id?.toString() === employeeId.toString();
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const index = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filters = {};
  if (req.user.role === "employee") {
    filters.employee = req.user.employee._id;
    filters.visibility = "employee";
    if (req.query.source === "received") {
      const adminIds = await User.find({ role: "admin" }).distinct("_id");
      filters.uploadedBy = { $in: adminIds };
    } else {
      filters.uploadedBy = req.user._id;
    }
  } else {
    const employeeFilter = {};
    if (req.query.employee) employeeFilter.$eq = req.query.employee;
    if (req.query.search?.trim()) {
      const terms = req.query.search.trim().split(/\s+/).map(escapeRegex);
      const employeeConditions = terms.map((term) => ({
        $or: [
          { firstName: { $regex: term, $options: "i" } },
          { lastName: { $regex: term, $options: "i" } },
          { employeeCode: { $regex: term, $options: "i" } },
          { email: { $regex: term, $options: "i" } },
        ],
      }));
      employeeFilter.$in = await Employee.find({ $and: employeeConditions }).distinct("_id");
    }
    if (Object.keys(employeeFilter).length) filters.employee = employeeFilter;
    const adminIds = await User.find({ role: "admin" }).distinct("_id");
    if (req.query.source === "shared") {
      filters.visibility = "employee";
      filters.uploadedBy = { $in: adminIds };
    } else if (req.query.source === "standard") {
      filters.$or = [
        { uploadedBy: { $nin: adminIds } },
        { visibility: "admin" },
      ];
    }
  }

  const result = await paginate(
    Document.find(filters)
      .populate("employee", "firstName lastName employeeCode")
      .populate("uploadedBy", "name role")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Document.countDocuments(filters),
    { page, limit },
  );
  sendSuccess(res, result.items, "Documents loaded", 200, result.meta);
});

export const upload = asyncHandler(async (req, res) => {
  assertOrThrow(req.file, 400, "Document file is required");
  const employeeIdentifier = req.params.employeeId.trim();
  const employeeQuery = mongoose.isValidObjectId(employeeIdentifier)
    ? { $or: [{ _id: employeeIdentifier }, { employeeCode: employeeIdentifier }] }
    : { employeeCode: employeeIdentifier };
  const employee = await Employee.findOne(employeeQuery);
  assertOrThrow(employee, 404, "Employee not found");
  assertOrThrow(canAccessEmployee(req, employee._id), 403, "You can only upload your own documents");

  const document = await Document.create({
    employee: employee._id,
    uploadedBy: req.user._id,
    type: req.body.type || "General",
    originalName: req.file.originalname,
    storedName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size,
    path: req.file.path,
    visibility: req.body.visibility === "admin" && req.user.role === "admin" ? "admin" : "employee",
  });
  await writeAudit({ req, action: "upload_document", entity: "Document", entityId: document._id });
  const documentNotice = { title: "Document uploaded", message: `${req.user.name} uploaded ${document.originalName} (${document.type}).`, type: "document", link: req.user.role === "admin" ? "/admin/documents" : "/employee/documents" };
  if (req.user.role === "admin") {
    if (document.visibility === "employee") await notifyEmployee(employee._id, { ...documentNotice, message: `Admin shared ${document.originalName} (${document.type}) with you.`, link: "/employee/documents/received" });
  } else {
    await notifyAdmins(documentNotice);
  }
  sendCreated(res, document, "Document uploaded");
});

export const download = asyncHandler(async (req, res) => {
  const document = await Document.findById(req.params.id);
  assertOrThrow(document, 404, "Document not found");
  if (req.user.role !== "admin") {
    assertOrThrow(document.visibility === "employee" && document.employee.toString() === req.user.employee._id.toString(), 403, "Document access denied");
  }
  if (!fs.existsSync(document.path)) {
    throw new HttpError(404, "Stored file is missing");
  }
  res.download(document.path, document.originalName);
});
