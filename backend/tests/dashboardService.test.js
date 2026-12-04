import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  attendanceFindOne: vi.fn(),
  timesheetFind: vi.fn(),
  leaveFind: vi.fn(),
  holidayFind: vi.fn(),
}));

vi.mock("../src/models/Attendance.js", () => ({
  Attendance: { findOne: mocks.attendanceFindOne },
}));

vi.mock("../src/models/Employee.js", () => ({
  Employee: { countDocuments: vi.fn(), aggregate: vi.fn(), find: vi.fn() },
}));

vi.mock("../src/models/Holiday.js", () => ({
  Holiday: { find: mocks.holidayFind },
}));

vi.mock("../src/models/Leave.js", () => ({
  Leave: { find: mocks.leaveFind },
}));

vi.mock("../src/models/Timesheet.js", () => ({
  Timesheet: { find: mocks.timesheetFind, countDocuments: vi.fn() },
}));

import { getEmployeeDashboard } from "../src/services/dashboardService.js";

function listQuery(items) {
  const query = {
    sort: vi.fn(() => query),
    limit: vi.fn(() => query),
    then: (resolve, reject) => Promise.resolve(items).then(resolve, reject),
  };
  return query;
}

describe("employee dashboard holidays", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.attendanceFindOne.mockResolvedValue(null);
    mocks.timesheetFind.mockReturnValue(listQuery([]));
    mocks.leaveFind.mockReturnValue(listQuery([]));
  });

  it("returns up to five active holidays from today onward, ordered by date", async () => {
    const holidays = [{ _id: "holiday-id", name: "Company Day", type: "company" }];
    mocks.holidayFind.mockReturnValue(listQuery(holidays));

    const result = await getEmployeeDashboard({ employee: { _id: "employee-id" } });

    expect(mocks.holidayFind).toHaveBeenCalledWith({
      active: true,
      date: { $gte: expect.any(Date) },
    });
    const holidayQuery = mocks.holidayFind.mock.results[0].value;
    expect(holidayQuery.sort).toHaveBeenCalledWith({ date: 1 });
    expect(holidayQuery.limit).toHaveBeenCalledWith(5);
    expect(result.holidays).toEqual(holidays);
  });
});
