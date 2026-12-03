import multer from "multer";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";

const allowedTypes = new Set(["application/pdf", "image/png", "image/jpeg"]);

export const uploadDocument = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!allowedTypes.has(file.mimetype)) {
      return cb(new HttpError(400, "Only PDF, PNG, and JPEG files are allowed"));
    }
    return cb(null, true);
  },
});
