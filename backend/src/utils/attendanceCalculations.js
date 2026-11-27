export function calculateOvertimeMinutes(attendance, shiftEnd) {
  const punches = attendance?.punches || [];
  let openCheckIn = null;
  let completedSessions = 0;
  let overtimeMilliseconds = 0;
  const shiftEndAt = new Date(shiftEnd).getTime();

  for (const punch of punches) {
    if (punch.type === "check_in") {
      const checkInAt = new Date(punch.at).getTime();
      openCheckIn = Number.isFinite(checkInAt) ? checkInAt : null;
    } else if (punch.type === "check_out" && openCheckIn !== null) {
      const checkOutAt = new Date(punch.at).getTime();
      if (Number.isFinite(checkOutAt) && checkOutAt > openCheckIn) {
        const overtimeStartsAt = Math.max(openCheckIn, shiftEndAt);
        overtimeMilliseconds += Math.max(checkOutAt - overtimeStartsAt, 0);
        completedSessions += 1;
      }
      openCheckIn = null;
    }
  }

  if (completedSessions === 0 && attendance?.checkInAt && attendance?.checkOutAt) {
    const checkInAt = new Date(attendance.checkInAt).getTime();
    const checkOutAt = new Date(attendance.checkOutAt).getTime();
    if (Number.isFinite(checkInAt) && Number.isFinite(checkOutAt) && checkOutAt > checkInAt) {
      overtimeMilliseconds = Math.max(checkOutAt - Math.max(checkInAt, shiftEndAt), 0);
    }
  }

  return Math.round(overtimeMilliseconds / 60000);
}
