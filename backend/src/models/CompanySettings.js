import mongoose from "mongoose";

const companySettingsSchema = new mongoose.Schema(
  {
    singletonKey: { type: String, default: "company", unique: true },
    companyName: { type: String, default: "Kravi Infotech" },
    logoPath: String,
    authorizedSignaturePath: String,
    timezone: { type: String, default: "Asia/Kolkata" },
    attendancePolicy: {
      resetOpenCheckInHours: { type: Number, min: 1, max: 72, default: 24 },
    },
    leaveTypes: [
      {
        name: String,
        annualAllowance: Number,
        carryForward: { type: Boolean, default: false },
      },
    ],
    retentionPolicy: {
      auditLogMonths: { type: Number, default: 84 },
      documentMonths: { type: Number, default: 84 },
      locationMonths: { type: Number, default: 12 },
    },
  },
  { timestamps: true },
);

export const CompanySettings =
  mongoose.models.CompanySettings || mongoose.model("CompanySettings", companySettingsSchema);
