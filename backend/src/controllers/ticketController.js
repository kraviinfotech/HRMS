import { createTicket, listTickets, updateTicket } from "../services/ticketService.js";
import { writeAudit } from "../services/auditService.js";
import { sendCreated, sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { notifyAdmins, notifyEmployee } from "../services/notificationService.js";

export const index = asyncHandler(async (req, res) => {
  const result = await listTickets({ user: req.user, query: req.validated.query });
  sendSuccess(res, result.items, "Tickets loaded", 200, result.meta);
});

export const create = asyncHandler(async (req, res) => {
  const ticket = await createTicket({ user: req.user, payload: req.validated.body });
  await writeAudit({ req, action: "create_ticket", entity: "Ticket", entityId: ticket._id });
  await notifyAdmins({ title: "New employee ticket", message: `${req.user.name} submitted ${ticket.ticketNo}: ${ticket.subject}`, type: "ticket", link: "/admin" });
  sendCreated(res, ticket, "Ticket created");
});

export const update = asyncHandler(async (req, res) => {
  const ticket = await updateTicket({ user: req.user, id: req.params.id, payload: req.validated.body });
  await writeAudit({ req, action: "update_ticket", entity: "Ticket", entityId: ticket._id });
  if (req.user.role === "admin") {
    if (req.validated.body.status || req.validated.body.priority || (req.validated.body.comment && !req.validated.body.internal)) {
      await notifyEmployee(ticket.employee, { title: "Ticket updated", message: `${ticket.ticketNo}: ${ticket.subject}${ticket.status ? ` — ${ticket.status}` : ""}`, type: "ticket", link: "/employee/notifications" });
    }
  } else {
    await notifyAdmins({ title: "Employee updated a ticket", message: `${req.user.name} updated ${ticket.ticketNo}: ${ticket.subject}`, type: "ticket", link: "/admin" });
  }
  sendSuccess(res, ticket, "Ticket updated");
});
