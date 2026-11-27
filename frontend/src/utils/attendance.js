export function attendanceMetrics(row) {
  const date = new Date(row?.date || row?.checkInAt || Date.now());
  const timeAt = (value) => {
    const [hours, minutes] = String(value || "09:00").split(":").map(Number);
    const result = new Date(date);
    result.setHours(hours, minutes, 0, 0);
    return result;
  };
  const start = timeAt(row?.shiftStartTime || row?.shift?.startTime || "09:00");
  const end = timeAt(row?.shiftEndTime || row?.shift?.endTime || "18:00");
  if (end <= start) end.setDate(end.getDate() + 1);
  const minutes = (from, to) => Math.max(Math.round((to - from) / 60000), 0);
  const checkIn = row?.checkInAt ? new Date(row.checkInAt) : null;
  const checkOut = row?.checkOutAt ? new Date(row.checkOutAt) : null;
  const punches = row?.punches || [];
  const lastPunch = punches[punches.length - 1];
  const hasActiveCheckIn = lastPunch?.type === "check_in" && !["absent", "missing_checkout"].includes(row?.status);
  const runningMinutes = hasActiveCheckIn ? minutes(new Date(lastPunch.at), new Date()) : 0;
  const lateBy = checkIn && checkIn > start ? minutes(start, checkIn) : 0;
  const earlyBy = checkOut && checkOut < end ? minutes(checkOut, end) : 0;
  const overtime = calculateOvertime(row, end, checkIn, checkOut);
  const format = (value) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  return {
    lateBy: format(lateBy),
    earlyBy: format(earlyBy),
    overtime: format(overtime),
    duration: format(Number(row?.durationMinutes || 0) + runningMinutes),
    totalDuration: format(minutes(start, end)),
    status: ["absent", "missing_checkout", "on_leave", "half_day"].includes(row?.status)
      ? row.status
      : lateBy > Number(row?.shiftGraceMinutes ?? row?.shift?.graceMinutes ?? 0) && checkIn ? "late" : row?.status || "absent",
    shift: row?.shiftName || row?.shift?.name || `${row?.shiftStartTime || "09:00"} - ${row?.shiftEndTime || "18:00"}`,
  };
}

function calculateOvertime(row, shiftEnd, checkIn, checkOut) {
  const punches = row?.punches || [];
  let openCheckIn = null;
  let completedSessions = 0;
  let overtimeMilliseconds = 0;

  for (const punch of punches) {
    if (punch.type === "check_in") {
      const startedAt = new Date(punch.at).getTime();
      openCheckIn = Number.isFinite(startedAt) ? startedAt : null;
    } else if (punch.type === "check_out" && openCheckIn !== null) {
      const endedAt = new Date(punch.at).getTime();
      if (Number.isFinite(endedAt) && endedAt > openCheckIn) {
        const overtimeStart = Math.max(openCheckIn, shiftEnd.getTime());
        overtimeMilliseconds += Math.max(endedAt - overtimeStart, 0);
        completedSessions += 1;
      }
      openCheckIn = null;
    }
  }

  if (completedSessions > 0) return Math.round(overtimeMilliseconds / 60000);
  if (punches.length && !checkOut) return 0;
  if (!checkIn || !checkOut || checkOut <= checkIn) return Number(row?.overtimeMinutes || 0);
  return Math.max(Math.round((checkOut.getTime() - Math.max(checkIn.getTime(), shiftEnd.getTime())) / 60000), 0);
}

export function attendanceTime(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value));
}
