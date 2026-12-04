import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildTextSearchFilter } from "../src/utils/search.js";

const mocks = vi.hoisted(() => ({
  findEmployeeIdsBySearch: vi.fn(),
  timesheetFind: vi.fn(),
  timesheetCount: vi.fn(),
  leaveFind: vi.fn(),
  leaveCount: vi.fn(),
}));

vi.mock("../src/models/Timesheet.js", () => ({
  Timesheet: {
    find: mocks.timesheetFind,
    countDocuments: mocks.timesheetCount,
  },
}));

vi.mock("../src/models/Leave.js", () => ({
  Leave: {
    find: mocks.leaveFind,
    countDocuments: mocks.leaveCount,
  },
}));

vi.mock("../src/services/employeeService.js", () => ({
  ensureEmployeeForUser: vi.fn(),
  findEmployeeIdsBySearch: mocks.findEmployeeIdsBySearch,
}));

import { listLeaves } from "../src/services/leaveService.js";
import { listTimesheets } from "../src/services/timesheetService.js";

function queryResult(items = []) {
  const query = {
    populate: vi.fn(() => query),
    sort: vi.fn(() => query),
    skip: vi.fn(() => query),
    limit: vi.fn(() => query),
    then: (resolve, reject) => Promise.resolve(items).then(resolve, reject),
  };
  return query;
}

describe("text search filters", () => {
  it("searches all terms case-insensitively while escaping regex characters", () => {
    expect(buildTextSearchFilter("Bab.  maurya", ["firstName", "employeeCode"])).toEqual({
      $and: [
        {
          $or: [
            { firstName: { $regex: "Bab\\.", $options: "i" } },
            { employeeCode: { $regex: "Bab\\.", $options: "i" } },
          ],
        },
        {
          $or: [
            { firstName: { $regex: "maurya", $options: "i" } },
            { employeeCode: { $regex: "maurya", $options: "i" } },
          ],
        },
      ],
    });
    expect(buildTextSearchFilter("   ", ["name"])).toBeNull();
  });
});

describe("searchable resource lists", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findEmployeeIdsBySearch.mockResolvedValue(["employee-id"]);
    mocks.timesheetFind.mockReturnValue(queryResult());
    mocks.timesheetCount.mockResolvedValue(0);
    mocks.leaveFind.mockReturnValue(queryResult());
    mocks.leaveCount.mockResolvedValue(0);
  });

  it("filters admin timesheets by employee name/code and entry text", async () => {
    await listTimesheets({ user: { role: "admin" }, query: { search: "bab" } });

    expect(mocks.findEmployeeIdsBySearch).toHaveBeenCalledWith("bab");
    expect(mocks.timesheetFind).toHaveBeenCalledWith({
      $or: [
        { employee: { $in: ["employee-id"] } },
        {
          $and: [
            {
              $or: [
                { status: { $regex: "bab", $options: "i" } },
                { "entries.description": { $regex: "bab", $options: "i" } },
              ],
            },
          ],
        },
      ],
    });
  });

  it("filters admin leave requests by employee name/code and leave details", async () => {
    await listLeaves({ user: { role: "admin" }, query: { search: "bab" } });

    expect(mocks.findEmployeeIdsBySearch).toHaveBeenCalledWith("bab");
    expect(mocks.leaveFind).toHaveBeenCalledWith({
      $or: [
        { employee: { $in: ["employee-id"] } },
        {
          $and: [
            {
              $or: [
                { type: { $regex: "bab", $options: "i" } },
                { reason: { $regex: "bab", $options: "i" } },
                { status: { $regex: "bab", $options: "i" } },
                { reviewNote: { $regex: "bab", $options: "i" } },
              ],
            },
          ],
        },
      ],
    });
  });
});
