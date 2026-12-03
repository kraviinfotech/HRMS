import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { uploadDocument } from "../src/middleware/upload.js";
import { documentRoutes } from "../src/routes/documentRoutes.js";

describe("document upload permissions", () => {
  it("rejects employee uploads before processing the file", async () => {
    const app = express();
    app.use((req, _res, next) => {
      req.user = { _id: "employee-user", role: "employee", employee: { _id: "employee-id" } };
      next();
    });
    app.use("/api/documents", documentRoutes);
    app.use(errorHandler);

    const response = await request(app)
      .post("/api/documents/employee-id")
      .attach("file", Buffer.from("employee document"), "document.pdf");

    expect(response.status).toBe(403);
  });

  it("keeps uploaded document bytes in memory instead of writing them to disk", async () => {
    const app = express();
    app.post("/upload", uploadDocument.single("file"), (req, res) => {
      res.json({ hasBuffer: Buffer.isBuffer(req.file.buffer), hasPath: Boolean(req.file.path) });
    });

    const response = await request(app)
      .post("/upload")
      .attach("file", Buffer.from("%PDF-1.7"), { filename: "document.pdf", contentType: "application/pdf" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ hasBuffer: true, hasPath: false });
  });
});
