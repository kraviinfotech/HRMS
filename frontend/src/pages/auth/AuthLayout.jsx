import { Link, useLocation } from "react-router-dom";
import { createElement } from "react";
import { CalendarCheck2, CircleDollarSign, ShieldCheck, Users } from "lucide-react";
import { useAppConfig } from "../../context/AppConfigContext.jsx";
import { getPageTheme } from "../../utils/pageThemes.js";

export function AuthLayout({ title, children, footer }) {
  const { appName } = useAppConfig();
  const { pathname } = useLocation();

  return (
    <main className="page-theme flex min-h-screen bg-[#f4f7fb] text-slate-950 dark:bg-slate-950 dark:text-slate-100" style={getPageTheme(pathname)}>
      <section className="page-hero relative hidden min-h-screen w-[52%] flex-col justify-between overflow-hidden p-12 text-white lg:flex xl:p-16">
        <div className="absolute -right-32 -top-28 h-[440px] w-[440px] rounded-full border-[56px] border-white/[0.055]" />
        <div className="absolute -bottom-36 -left-20 h-[450px] w-[450px] rounded-full bg-white/[0.09] blur-3xl" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-lg font-extrabold ring-1 ring-white/15">K</div>
          <div>
            <p className="text-lg font-bold tracking-wide">Kravi Infotech</p>
            <p className="mt-0.5 text-xs font-medium uppercase tracking-[0.14em] text-white/75">{appName}</p>
          </div>
        </div>
        <div className="relative max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-xs font-semibold text-white/85"><ShieldCheck className="h-3.5 w-3.5" /> People operations, connected</span>
          <h1 className="mt-6 text-4xl font-bold leading-[1.12] tracking-tight xl:text-5xl">A clearer way to manage your workday.</h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-white/85">Attendance, payroll, leave, documents and team workflows in one secure workspace.</p>
          <div className="mt-9 grid max-w-lg grid-cols-3 gap-3">
            {[
              { label: "People", icon: Users },
              { label: "Attendance", icon: CalendarCheck2 },
              { label: "Payroll", icon: CircleDollarSign },
            ].map(({ label, icon: Icon }) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-4 backdrop-blur">{createElement(Icon, { className: "h-5 w-5 text-white/85" })}<p className="mt-3 text-xs font-semibold text-white">{label}</p></div>)}
          </div>
        </div>
        <p className="relative text-xs text-white/70">Secure access for your team.</p>
      </section>
      <section className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-7 shadow-[0_16px_50px_rgba(15,23,42,0.08)] dark:border-slate-800 dark:bg-slate-900 sm:p-9">
          <Link to="/" className="page-accent-link inline-flex items-center gap-2 text-sm font-bold">
            <span className="page-primary-button flex h-8 w-8 items-center justify-center rounded-xl text-xs text-white">K</span>{appName}
          </Link>
          <h2 className="mt-8 text-2xl font-bold tracking-tight text-slate-950 dark:text-white">{title}</h2>
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-5 text-sm text-slate-600 dark:text-slate-300">{footer}</div> : null}
        </div>
      </section>
    </main>
  );
}
