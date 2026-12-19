import express from "express";
import { initializeDatabase } from "./db/database.js";
import { executeTool, toolDefinitions } from "./tools/registry.js";
import { AppError } from "./utils/errors.js";
import type { Caller } from "./middleware/authorize.js";
import fs from "node:fs";
import path from "node:path";
import { seedDatabase } from "./db/seed.js";

const app = express();
const db = initializeDatabase();
const ACTION_LOG_PATH = path.resolve(process.cwd(), "actions_log.jsonl");

app.use(express.json());

app.get("/tools", (_req, res) => {
  res.json({ ok: true, data: toolDefinitions });
});

app.post("/tools/:tool_name", (req, res) => {
  try {
    const { caller_id, role, args } = req.body ?? {};

    if (
      typeof caller_id !== "string" ||
      !["teen", "parent", "coach"].includes(role) ||
      !args ||
      typeof args !== "object" ||
      Array.isArray(args)
    ) {
      throw new AppError(
        "invalid_request",
        "caller_id, a valid role, and an args object are required.",
      );
    }

    const caller: Caller = { caller_id, role };
    const data = executeTool(db, req.params.tool_name, caller, args);

    if (data === undefined) {
      throw new AppError("not_found", "Tool not found.");
    }

    res.json({ ok: true, data });
  } catch (error) {
    if (error instanceof AppError) {
      const status = {
        forbidden: 403,
        not_found: 404,
        invalid_request: 400,
        needs_clarification: 409,
      }[error.code];

      return res.status(status).json({
        ok: false,
        error: { code: error.code, message: error.message },
      });
    }

    console.error(error);

    return res.status(500).json({
      ok: false,
      error: {
        code: "invalid_request",
        message: "An unexpected error occurred.",
      },
    });
  }
});

app.post("/reset", (_req, res) => {
  try {
    seedDatabase(db);

    fs.writeFileSync(ACTION_LOG_PATH, "", "utf8");

    res.json({
      ok: true,
      message: "Data reset successfully.",
    });
  } catch (error) {
    console.error("Reset failed:", error);

    res.status(500).json({
      ok: false,
      error: {
        code: "invalid_request",
        message: "Unable to reset data.",
      },
    });
  }
});

export default app;
