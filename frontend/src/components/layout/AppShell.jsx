import { useState } from "react";
import { useLocation } from "react-router-dom";
import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar.jsx";
import { Header } from "./Header.jsx";
import { Breadcrumbs } from "./Breadcrumbs.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getPageTheme } from "../../utils/pageThemes.js";

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();

  return (
    <div className="page-theme min-h-screen bg-[#f4f7fb] text-slate-950 dark:bg-[#0b1220] dark:text-slate-100" style={getPageTheme(pathname)}>
      <div className="flex">
        <Sidebar role={user?.role} open={navOpen} onClose={() => setNavOpen(false)} />
        {navOpen ? <button className="fixed inset-0 z-20 bg-slate-950/30 lg:hidden" type="button" onClick={() => setNavOpen(false)} aria-label="Close navigation" /> : null}
        <div className="min-w-0 flex-1">
          <Header onMenu={() => setNavOpen(true)} />
          <main className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <Breadcrumbs />
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
