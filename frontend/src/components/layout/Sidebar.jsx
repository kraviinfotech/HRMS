import { NavLink } from "react-router-dom";
import {
  Bell,
  Briefcase,
  CalendarDays,
  ClipboardCheck,
  FileArchive,
  FileText,
  Gauge,
  Gift,
  Landmark,
  LayoutDashboard,
  Megaphone,
  ScrollText,
  Settings,
  Timer,
  Wallet,
  UserRound,
  Users,
} from "lucide-react";
import { useAppConfig } from "../../context/AppConfigContext.jsx";

const adminItems = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/employees", label: "Employees", icon: Users },
  { to: "/admin/attendance", label: "Attendance", icon: ClipboardCheck },
  { to: "/admin/shifts", label: "Shifts", icon: Timer },
  { to: "/admin/timesheets", label: "Timesheets", icon: CalendarDays },
  { to: "/admin/leaves", label: "Leaves", icon: Briefcase },
  { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { to: "/admin/notifications", label: "Notifications", icon: Bell },
  { to: "/admin/birthdays", label: "Birthdays", icon: Gift },
  { to: "/admin/reports", label: "Reports", icon: Gauge },
  { to: "/admin/holidays", label: "Holidays", icon: CalendarDays },
  { to: "/admin/salary", label: "Salary", icon: Wallet },
  { to: "/admin/joining-letters", label: "Letters", icon: FileText },
  { to: "/admin/documents", label: "Documents", icon: FileArchive },
  { to: "/admin/settings", label: "Settings", icon: Settings },
  { to: "/admin/profile", label: "Profile", icon: UserRound },
];

const employeeItems = [
  { to: "/employee", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/employee/profile", label: "Profile", icon: UserRound },
  { to: "/employee/attendance", label: "Attendance", icon: ClipboardCheck },
  { to: "/employee/timesheets", label: "Timesheets", icon: CalendarDays },
  { to: "/employee/leave", label: "Leave", icon: Briefcase },
  { to: "/employee/salary", label: "Salary", icon: Landmark },
  { to: "/employee/notifications", label: "Notifications", icon: Bell },
  { to: "/employee/documents", label: "Documents", icon: ScrollText },
];

export function Sidebar({ role, open, onClose }) {
  const items = role === "admin" ? adminItems : employeeItems;
  const { appName } = useAppConfig();

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-30 w-[min(18rem,88vw)] border-r border-slate-800/80 bg-[#111a2e] text-white shadow-2xl shadow-slate-950/10 transition-transform duration-200 lg:static lg:w-72 lg:translate-x-0 ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="flex h-[76px] items-center gap-3 border-b border-white/[0.08] px-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-teal-700 text-sm font-extrabold text-white shadow-lg shadow-slate-950/30">K</div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-wide text-white">Kravi Infotech</p>
          <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">{appName}</p>
        </div>
      </div>
      <div className="px-5 pb-1 pt-5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Workspace</div>
      <nav className="h-[calc(100vh-8.3rem)] overflow-y-auto px-3 pb-5 pt-2">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                  `relative mb-1 flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-base font-semibold transition duration-150 ${
                  isActive
                    ? "page-nav-active text-white shadow-inner shadow-white/[0.025] before:absolute before:bottom-2 before:left-0 before:top-2 before:w-[3px] before:rounded-r-full"
                    : "text-white/85 hover:bg-white/[0.08] hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? "page-accent-text" : "text-white/65"}`} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
