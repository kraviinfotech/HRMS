import { useEffect, useState } from "react";
import { Bell, LogOut, Menu } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { api } from "../../api/client.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { Button } from "../ui/Button.jsx";

export function Header({ onMenu }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false);
  const initials = user?.name?.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "U";
  const userId = user?._id || user?.id;

  useEffect(() => {
    if (!userId) {
      setHasUnreadNotifications(false);
      return undefined;
    }

    let active = true;
    let lastRefreshAt = 0;
    const refreshUnreadStatus = async (force = false) => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastRefreshAt < 1000) return;
      lastRefreshAt = now;

      try {
        const response = await api.get("/notifications/unread-count");
        if (active) setHasUnreadNotifications(Number(response.data?.data?.count || 0) > 0);
      } catch {
        // Keep the header usable if the notification service is temporarily unavailable.
      }
    };
    const refreshAfterNotificationChange = () => refreshUnreadStatus(true);
    const refreshOnFocus = () => refreshUnreadStatus();
    const refreshOnVisibilityChange = () => refreshUnreadStatus();

    refreshUnreadStatus();
    window.addEventListener("notifications:changed", refreshAfterNotificationChange);
    window.addEventListener("focus", refreshOnFocus);
    document.addEventListener("visibilitychange", refreshOnVisibilityChange);

    return () => {
      active = false;
      window.removeEventListener("notifications:changed", refreshAfterNotificationChange);
      window.removeEventListener("focus", refreshOnFocus);
      document.removeEventListener("visibilitychange", refreshOnVisibilityChange);
    };
  }, [userId]);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-slate-200/80 bg-white/90 px-2.5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90 sm:h-[76px] sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3.5">
        <Button variant="ghost" icon={Menu} size="sm" className="h-9 w-9 shrink-0 !p-0 sm:h-10 sm:w-10 lg:hidden" onClick={onMenu} aria-label="Open navigation" />
        <div className="page-accent-soft page-accent-text flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 ring-black/5 dark:ring-white/10 sm:h-10 sm:w-10">{initials}</div>
        <div className="min-w-0">
          <p className="max-w-[92px] truncate text-xs font-semibold text-slate-900 dark:text-white min-[375px]:max-w-[120px] sm:max-w-none sm:text-sm">{user?.name}</p>
          <p className="mt-0.5 hidden text-[11px] font-medium capitalize text-slate-500 dark:text-slate-400 sm:block">{user?.role} workspace</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
        <Button
          variant="ghost"
          size="sm"
          className="relative h-11 w-11 !p-0 sm:h-12 sm:w-12"
          onClick={() => navigate(user?.role === "employee" ? "/employee/notifications" : "/admin/notifications")}
          aria-label={hasUnreadNotifications ? "Notifications, unread items" : "Notifications"}
        >
          <span className="relative inline-flex">
            <Bell className="h-5 w-5" />
            {hasUnreadNotifications ? <span aria-hidden="true" className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-red-500 dark:border-slate-900" /> : null}
          </span>
        </Button>
        <Button variant="danger" icon={LogOut} className="ml-0.5 h-10 w-10 !p-0 sm:ml-1 sm:h-12 sm:w-auto sm:min-h-12 sm:rounded-xl sm:!px-5 sm:!py-3 sm:text-base" onClick={logout} aria-label="Logout">
          <span className="hidden sm:inline">Logout</span>
        </Button>
      </div>
    </header>
  );
}
