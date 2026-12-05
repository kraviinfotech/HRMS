import { createElement, useEffect, useState } from "react";
import { Cake, CalendarClock, CheckCircle2, Clock3, Megaphone } from "lucide-react";
import { api, apiErrorMessage, unwrap } from "../../api/client.js";
import { Card, CardBody, CardHeader } from "../../components/ui/Card.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { Badge } from "../../components/ui/Badge.jsx";
import { formatDate, minutesToHours } from "../../utils/format.js";
import AttendanceTodayCard from "./AttendanceTodayCard.jsx";

export default function EmployeeDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [announcements, setAnnouncements] = useState([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(true);
  const [announcementsError, setAnnouncementsError] = useState("");

  useEffect(() => {
    let isMounted = true;

    api
      .get("/dashboard/employee")
      .then((response) => {
        if (isMounted) setData(unwrap(response));
      })
      .catch((requestError) => {
        if (isMounted) setError(apiErrorMessage(requestError));
      });

    let announcementsLoaded = false;
    let lastAnnouncementRefreshAt = 0;
    const loadAnnouncements = async () => {
      try {
        const firstResponse = await api.get("/admin/announcements", { params: { page: 1, limit: 100 } });
        const firstPage = unwrap(firstResponse) || [];
        const totalPages = Number(firstResponse.data?.meta?.pages || 1);
        const remainingPages = await Promise.all(
          Array.from({ length: Math.max(totalPages - 1, 0) }, (_, index) =>
            api.get("/admin/announcements", { params: { page: index + 2, limit: 100 } }),
          ),
        );
        const allAnnouncements = [
          ...firstPage,
          ...remainingPages.flatMap((response) => unwrap(response) || []),
        ];

        if (isMounted) {
          setAnnouncements(allAnnouncements);
          setAnnouncementsError("");
          setAnnouncementsLoading(false);
          announcementsLoaded = true;
        }
      } catch (requestError) {
        if (isMounted) {
          if (!announcementsLoaded) setAnnouncementsError(apiErrorMessage(requestError));
          setAnnouncementsLoading(false);
        }
      }
    };

    lastAnnouncementRefreshAt = Date.now();
    loadAnnouncements();
    const refreshAnnouncements = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastAnnouncementRefreshAt < 1000) return;
      lastAnnouncementRefreshAt = now;
      loadAnnouncements();
    };
    window.addEventListener("focus", refreshAnnouncements);
    document.addEventListener("visibilitychange", refreshAnnouncements);
    return () => {
      isMounted = false;
      window.removeEventListener("focus", refreshAnnouncements);
      document.removeEventListener("visibilitychange", refreshAnnouncements);
    };
  }, []);

  if (error) return <div className="text-sm text-red-600">{error}</div>;
  if (!data) return <Spinner />;

  const attendanceStatus = data.attendance?.checkInAt
    ? data.attendance.status || "present"
    : data.attendance?.status === "on_leave"
      ? "on_leave"
      : "absent";
  const summaryCards = [
    { label: "Today’s attendance", value: <Badge value={attendanceStatus} />, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300" },
    { label: "Working hours", value: minutesToHours(data.attendance?.durationMinutes), icon: Clock3, tone: "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300" },
  ];
  const employeeBirthday = data.employee.dateOfBirth ? new Date(data.employee.dateOfBirth) : null;
  const birthdayIsToday = employeeBirthday && employeeBirthday.getUTCDate() === new Date().getDate() && employeeBirthday.getUTCMonth() === new Date().getMonth();
  const updateAttendance = (attendance) => setData((current) => ({ ...current, attendance }));

  return (
    <div className="space-y-5">
      <section className="page-hero relative overflow-hidden rounded-3xl px-6 py-7 text-white shadow-lg shadow-slate-950/10 sm:px-8">
        <div className="absolute -right-12 -top-24 h-64 w-64 rounded-full border-[36px] border-white/[0.07]" />
        <div className="absolute -bottom-20 right-40 h-40 w-40 rounded-full bg-cyan-300/10 blur-2xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/75">Employee workspace</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Welcome, {data.employee.firstName}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/80">Your work, attendance and leave information in one place.</p>
          </div>
          <div className="flex items-center gap-2 text-sm font-medium text-white/80"><CalendarClock className="h-4 w-4" />{new Intl.DateTimeFormat("en-IN", { dateStyle: "full" }).format(new Date())}</div>
        </div>
      </section>
      <AttendanceTodayCard onAttendanceChanged={updateAttendance} />
      {employeeBirthday ? (
        <Card className="page-accent-border">
          <CardBody className="flex items-center gap-4">
            <span className="page-accent-soft page-accent-icon flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl">
              <Cake className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Your birthday</p>
              <p className="mt-1 font-semibold text-slate-900 dark:text-white">
                {birthdayIsToday ? "Happy Birthday! Today is your day 🎉" : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long" }).format(employeeBirthday)}
              </p>
            </div>
          </CardBody>
        </Card>
      ) : null}
      <Card>
        <CardHeader
          title="Company announcements"
          description="Updates and notices shared by your admin"
          action={
            <span className="page-accent-soft page-accent-strong-text inline-flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-xs font-semibold sm:self-auto">
              <Megaphone className="h-3.5 w-3.5" />
              {announcementsLoading ? "Loading" : `${announcements.length} ${announcements.length === 1 ? "notice" : "notices"}`}
            </span>
          }
        />
        {announcementsLoading ? (
          <CardBody className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
            <Spinner />
            Loading company announcements…
          </CardBody>
        ) : announcementsError ? (
          <CardBody>
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-400/20 dark:bg-rose-400/10 dark:text-rose-300">
              Announcements could not be loaded: {announcementsError}
            </p>
          </CardBody>
        ) : announcements.length === 0 ? (
          <CardBody>
            <div className="flex items-center gap-4 rounded-2xl bg-slate-50 px-5 py-5 dark:bg-slate-800/60">
              <span className="page-accent-soft page-accent-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                <Megaphone className="h-5 w-5" />
              </span>
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-100">You’re all caught up</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">There are no current announcements from your admin.</p>
              </div>
            </div>
          </CardBody>
        ) : (
          <CardBody className="grid gap-4 lg:grid-cols-2">
            {announcements.map((announcement, index) => (
              <article
                key={announcement._id}
                className={`rounded-2xl border p-5 ${index === 0 ? "page-accent-border page-accent-soft" : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="page-accent-icon mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-slate-800">
                      <Megaphone className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-semibold leading-6 text-slate-900 dark:text-white">{announcement.title}</h3>
                      <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">Published {formatDate(announcement.publishAt)}</p>
                    </div>
                  </div>
                  {index === 0 ? <Badge value="latest" /> : null}
                </div>
                <p className="mt-4 whitespace-pre-line break-words text-sm leading-6 text-slate-600 dark:text-slate-300">{announcement.body}</p>
              </article>
            ))}
          </CardBody>
        )}
      </Card>
      <div className="grid gap-4 sm:grid-cols-2">
        {summaryCards.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="hover:border-slate-300 hover:shadow-md dark:hover:border-slate-700">
            <CardBody className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</p>
                <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{value}</div>
              </div>
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone}`}>{createElement(Icon, { className: "h-5 w-5" })}</span>
            </CardBody>
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent leave requests" description="Your latest leave activity" />
          <CardBody className="space-y-3">
            {data.leaves.map((leave) => (
              <div key={leave._id} className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0">
                <span>{leave.type} - {formatDate(leave.startDate)}</span>
                <Badge value={leave.status} />
              </div>
            ))}
            {!data.leaves.length ? <p className="py-5 text-center text-sm text-slate-500">No recent leave activity.</p> : null}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Upcoming holidays" description="Active holidays announced by your admin" />
          <CardBody className="space-y-3">
            {data.holidays.map((holiday) => (
              <div key={holiday._id} className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3 last:border-0">
                <div>
                  <p className="font-medium text-slate-900 dark:text-white">{holiday.name}</p>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{formatDate(holiday.date)}</p>
                </div>
                <Badge value={holiday.type} />
              </div>
            ))}
            {!data.holidays.length ? <p className="py-5 text-center text-sm text-slate-500">No upcoming holidays announced.</p> : null}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
