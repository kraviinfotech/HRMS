import { createElement, useEffect, useState } from "react";
import { BriefcaseBusiness, CalendarCheck2, CalendarClock, CircleHelp, ListTodo, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, apiErrorMessage, unwrap } from "../../api/client.js";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/dashboard/admin")
      .then((response) => setData(unwrap(response)))
      .catch((requestError) => setError(apiErrorMessage(requestError)));
  }, []);

  if (error) return <div className="text-sm text-red-600">{error}</div>;
  if (!data) return <Spinner />;

  const stats = [
    { label: "Active employees", value: data.activeEmployees, icon: Users, tone: "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300" },
    { label: "Pending timesheets", value: data.pendingTimesheets, icon: CalendarClock, tone: "bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300" },
    { label: "Pending leaves", value: data.pendingLeaves, icon: BriefcaseBusiness, tone: "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300" },
    { label: "Open tickets", value: data.openTickets, icon: CircleHelp, tone: "bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300" },
    { label: "Open tasks", value: data.openTasks, icon: ListTodo, tone: "bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300" },
    { label: "Payroll drafts", value: data.payrollDrafts, icon: CalendarCheck2, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" },
  ];

  const attendanceChart = Object.entries(data.attendance || {}).map(([name, value]) => ({ name, value }));
  const chartColors = ["#315bd6", "#11a889", "#e6a23c", "#ef6b77", "#8b78e6", "#94a3b8"];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="page-accent-text mb-1 text-xs font-bold uppercase tracking-[0.16em]">People operations</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">A current view of your team and pending work.</p>
        </div>
        <p className="mt-2 text-sm font-medium text-slate-500 dark:text-slate-400 sm:mt-0">{new Intl.DateTimeFormat("en-IN", { dateStyle: "full" }).format(new Date())}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="page-accent-card group hover:shadow-md dark:hover:border-slate-700">
            <CardBody className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{value || 0}</p>
              </div>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}>{createElement(Icon, { className: "h-5 w-5" })}</span>
            </CardBody>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Attendance today" description="Team attendance by current status" />
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={attendanceChart} dataKey="value" nameKey="name" outerRadius={92} innerRadius={58} paddingAngle={3} label>
                  {attendanceChart.map((entry, index) => <Cell key={entry.name} fill={chartColors[index % chartColors.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Work queue" description="Items waiting for attention" />
          <CardBody className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.slice(1).map(({ label, value }) => ({ name: label, value }))}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
              <Bar dataKey="value" fill="var(--page-accent)" radius={[8, 8, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
