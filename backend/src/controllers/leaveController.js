import { applyLeave, cancelLeave, listLeaves, reviewLeave } from "../services/leaveService.js";
import { writeAudit } from "../services/auditService.js";
import { sendCreated, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notifyAdmins, notifyEmployee } from "../services/notificationService.js";

export const index = asyncHandler(async (req, res) => {
  const result = await listLeaves({ user: req.user, query: req.validated.query });
  sendSuccess(res, result.items, "Leave requests loaded", 200, result.meta);
});

export const apply = asyncHandler(async (req, res) => {
  const leave = await applyLeave({ user: req.user, payload: req.validated.body });
  await writeAudit({ req, action: "apply_leave", entity: "Leave", entityId: leave._id });
  await notifyAdmins({ title: "New leave request", message: `${req.user.name} submitted a leave request for ${leave.days} day(s).`, type: "leave", link: "/admin/leaves" });
  sendCreated(res, leave, "Leave request submitted");
});

export const review = asyncHandler(async (req, res) => {
  const leave = await reviewLeave({ admin: req.user, id: req.params.id, ...req.validated.body });
  await writeAudit({ req, action: `leave_${req.validated.body.status}`, entity: "Leave", entityId: leave._id });
  await notifyEmployee(leave.employee, { title: "Leave request updated", message: `Your leave request was ${leave.status}.${leave.reviewNote ? ` Note: ${leave.reviewNote}` : ""}`, type: "leave", link: "/employee/leave" });
  sendSuccess(res, leave, "Leave reviewed");
});

export const cancel = asyncHandler(async (req, res) => {
  const leave = await cancelLeave({ user: req.user, id: req.params.id });
  await notifyAdmins({ title: "Leave request cancelled", message: `${req.user.name} cancelled a pending leave request.`, type: "leave", link: "/admin/leaves" });
  sendSuccess(res, leave, "Leave request cancelled");
});
