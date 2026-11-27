import { minutesBetween } from "../utils/dates.js";
import { calculateOvertimeMinutes } from "../utils/attendanceCalculations.js";
import PDFDocument from "pdfkit";

const REPORT_TIME_ZONE = "Asia/Kolkata";

// Excel includes the Admin > Attendance columns plus the location source for both punches.
// The PDF retains the compact Admin > Attendance columns; Actions are never exported.
const PDF_REPORT_COLUMNS = [
  { key: "date", label: "Date" },
  { key: "employeeId", label: "Employee ID" },
  { key: "employeeName", label: "Employee" },
  { key: "status", label: "Status" },
  { key: "shift", label: "Shift" },
  { key: "checkIn", label: "In Time" },
  { key: "checkOut", label: "Out Time" },
  { key: "lateBy", label: "Late By" },
  { key: "earlyBy", label: "Early By" },
  { key: "totalOvertime", label: "Total OT" },
  { key: "duration", label: "Duration" },
  { key: "totalDuration", label: "T Duration" },
  { key: "correction", label: "Correction" },
];

export const ATTENDANCE_REPORT_COLUMNS = [
  ...PDF_REPORT_COLUMNS.slice(0, 6),
  { key: "checkInLocationSource", label: "Location Source (In)" },
  ...PDF_REPORT_COLUMNS.slice(6, 7),
  { key: "checkOutLocationSource", label: "Location Source (Out)" },
  ...PDF_REPORT_COLUMNS.slice(7),
];

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: REPORT_TIME_ZONE,
});

const timeFormatter = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  hourCycle: "h23",
  minute: "2-digit",
  timeZone: REPORT_TIME_ZONE,
});

function escapeXml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function humanize(value) {
  return String(value || "-")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatReportDate(value) {
  if (!value) return "-";
  return dateFormatter.format(new Date(value));
}

function formatReportTime(value) {
  if (!value) return "-";
  return timeFormatter.format(new Date(value));
}

function formatDuration(minutes) {
  const total = Math.max(Math.round(Number(minutes) || 0), 0);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function timeOnDate(date, time) {
  const [hours, minutes] = String(time || "00:00").split(":").map(Number);
  const value = new Date(date);
  value.setHours(hours, minutes, 0, 0);
  return value;
}

function shiftWindow(attendance) {
  const start = timeOnDate(attendance.date, attendance.shiftStartTime || "09:00");
  const end = timeOnDate(attendance.date, attendance.shiftEndTime || "18:00");
  if (end <= start) end.setDate(end.getDate() + 1);
  return { start, end, expectedMinutes: minutesBetween(start, end) };
}

function latestPunch(attendance) {
  const punches = attendance.punches || [];
  return punches[punches.length - 1] || null;
}

function firstPunchOfType(attendance, type) {
  return (attendance.punches || []).find((punch) => punch.type === type) || null;
}

function lastPunchOfType(attendance, type) {
  const punches = attendance.punches || [];
  for (let index = punches.length - 1; index >= 0; index -= 1) {
    if (punches[index].type === type) return punches[index];
  }
  return null;
}

function calculateLateBy(checkInAt, shiftStart) {
  return checkInAt && checkInAt > shiftStart ? minutesBetween(shiftStart, checkInAt) : 0;
}

function calculateEarlyBy(checkOutAt, shiftEnd) {
  return checkOutAt && checkOutAt < shiftEnd ? minutesBetween(checkOutAt, shiftEnd) : 0;
}

export function buildAttendanceReportRows(attendances) {
  return attendances.map((attendance) => {
    const employee = attendance.employee || {};
    const checkInAt = attendance.checkInAt ? new Date(attendance.checkInAt) : null;
    const checkOutAt = attendance.checkOutAt ? new Date(attendance.checkOutAt) : null;
    const { start, end, expectedMinutes } = shiftWindow(attendance);
    const lateByMinutes = calculateLateBy(checkInAt, start);
    const earlyByMinutes = calculateEarlyBy(checkOutAt, end);
    const overtimeMinutes = calculateOvertimeMinutes(attendance, end);
    const firstCheckInPunch = firstPunchOfType(attendance, "check_in");
    const lastCheckOutPunch = lastPunchOfType(attendance, "check_out");
    const latest = latestPunch(attendance);
    const runningMinutes = latest?.type === "check_in" && !["absent", "missing_checkout"].includes(attendance.status)
      ? minutesBetween(latest.at, new Date())
      : 0;
    const status = ["absent", "missing_checkout", "on_leave", "half_day"].includes(attendance.status)
      ? attendance.status
      : checkInAt && lateByMinutes > Number(attendance.shiftGraceMinutes ?? attendance.shift?.graceMinutes ?? 0)
        ? "late"
        : attendance.status;

    return {
      date: formatReportDate(attendance.date),
      employeeId: employee.employeeCode || "-",
      employeeName: `${employee.firstName || ""} ${employee.lastName || ""}`.trim() || "-",
      status: humanize(status),
      shift: attendance.shiftName || attendance.shift?.name || `${attendance.shiftStartTime || "09:00"} - ${attendance.shiftEndTime || "18:00"}`,
      checkIn: formatReportTime(attendance.checkInAt),
      checkInLocationSource: firstCheckInPunch?.location?.label || "-",
      checkOut: formatReportTime(attendance.checkOutAt),
      checkOutLocationSource: lastCheckOutPunch?.location?.label || "-",
      lateBy: formatDuration(lateByMinutes),
      earlyBy: formatDuration(earlyByMinutes),
      totalOvertime: formatDuration(overtimeMinutes),
      duration: formatDuration(Number(attendance.durationMinutes || 0) + runningMinutes),
      totalDuration: formatDuration(expectedMinutes),
      correction: humanize(attendance.correctionRequest?.status || "none"),
    };
  });
}

export function buildAttendanceReportWorkbook(rows) {
  const headerCells = ATTENDANCE_REPORT_COLUMNS.map(
    (column) => `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(column.label)}</Data></Cell>`,
  ).join("");
  const bodyRows = rows
    .map((row) => {
      const cells = ATTENDANCE_REPORT_COLUMNS.map(
        (column) => `<Cell><Data ss:Type="String">${escapeXml(row[column.key])}</Data></Cell>`,
      ).join("");
      return `<Row>${cells}</Row>`;
    })
    .join("");

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#1D4ED8" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Attendance Report">
    <Table>
      <Row>${headerCells}</Row>
      ${bodyRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

export function buildAttendanceReportPdf(rows) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({ size: "A3", layout: "landscape", margin: 28, info: { Title: "Attendance Report" } });
    const chunks = [];
    document.on("data", (chunk) => chunks.push(chunk));
    document.on("end", () => resolve(Buffer.concat(chunks)));
    document.on("error", reject);

    const margin = 28;
    const pageWidth = document.page.width;
    const pageBottom = document.page.height - margin;
    const columnWeights = [8, 9, 14, 8, 12, 7, 7, 7, 7, 7, 8, 8, 9];
    const totalWeight = columnWeights.reduce((sum, weight) => sum + weight, 0);
    const availableWidth = pageWidth - margin * 2;
    const columnWidths = columnWeights.map((weight) => (availableWidth * weight) / totalWeight);
    const headerHeight = 28;

    document.font("Helvetica-Bold").fontSize(16).fillColor("#172033").text("Attendance Report", margin, margin);
    document.font("Helvetica").fontSize(8).fillColor("#64748b")
      .text(`${rows.length} records · Generated ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: REPORT_TIME_ZONE }).format(new Date())}`, margin, margin + 24);

    const drawHeader = (top) => {
      document.save().fillColor("#137d78").rect(margin, top, availableWidth, headerHeight).fill().restore();
      let x = margin;
      PDF_REPORT_COLUMNS.forEach((column, index) => {
        const width = columnWidths[index];
        document.font("Helvetica-Bold").fontSize(7).fillColor("#ffffff")
          .text(column.label, x + 3, top + 8, { width: width - 6, height: headerHeight - 10, align: "center", lineBreak: false, ellipsis: true });
        x += width;
      });
      return top + headerHeight;
    };

    let y = drawHeader(margin + 43);
    rows.forEach((row, rowIndex) => {
      const rowHeight = 25;
      if (y + rowHeight > pageBottom) {
        document.addPage();
        y = drawHeader(margin);
      }

      document.save()
        .fillColor(rowIndex % 2 === 0 ? "#f1f7f8" : "#ffffff")
        .rect(margin, y, availableWidth, rowHeight)
        .fill()
        .restore();

      let x = margin;
      PDF_REPORT_COLUMNS.forEach((column, index) => {
        const width = columnWidths[index];
        document.save().strokeColor("#dce6e8").lineWidth(0.35).rect(x, y, width, rowHeight).stroke().restore();
        document.font("Helvetica").fontSize(7).fillColor("#334155")
          .text(String(row[column.key] ?? "-"), x + 4, y + 8, { width: width - 8, height: rowHeight - 10, lineBreak: false, ellipsis: true });
        x += width;
      });
      y += rowHeight;
    });

    document.end();
  });
}
