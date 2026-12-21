
import { Router, Request, Response } from "express";
import { getDatabaseStatus } from "../config/database";

const router = Router();

router.get("/", (_req: Request, res: Response) => {
  const database = getDatabaseStatus();
  const healthy = database === "connected";

  return res.status(healthy ? 200 : 503).json({
    success: healthy,
    message: healthy ? "Sclaria API is healthy" : "Database unavailable",
    data: {
      application: "Sclaria AI Phishing Detection Platform",
      database,
      environment: process.env.NODE_ENV || "development",
      timestamp: new Date().toISOString(),
    },
  });
});

export default router;
