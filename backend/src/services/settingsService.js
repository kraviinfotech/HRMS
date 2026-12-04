import { CompanySettings } from "../models/CompanySettings.js";

export async function getCompanySettings() {
  const settings = await CompanySettings.findOne({ singletonKey: "company" });
  if (settings) return settings;
  return CompanySettings.create({
    singletonKey: "company",
    leaveTypes: [
      { name: "Casual Leave", annualAllowance: 12, carryForward: false },
      { name: "Sick Leave", annualAllowance: 6, carryForward: false },
      { name: "Earned Leave", annualAllowance: 12, carryForward: true },
    ],
  });
}

export async function updateCompanySettings(payload) {
  return CompanySettings.findOneAndUpdate(
    { singletonKey: "company" },
    { $set: payload },
    { new: true, upsert: true, runValidators: true },
  );
}
