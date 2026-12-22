
import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/auth.routes";
import { env } from "./config/env";
import healthRoutes from "./routes/health.routes";
import userRoutes from "./routes/user.routes";
import userManagementRoutes from "./routes/user-management.routes";
import dashboardRoutes from "./routes/dashboard.routes";
import scanRoutes from "./routes/scan.routes";
import adminRoutes from "./routes/admin.routes";
import chatRoutes from "./routes/chat.routes";
import searchRoutes from "./routes/search.routes";
import notificationRoutes from "./routes/notification.routes";

const app = express();

app.disable("x-powered-by");

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    credentials: true,
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

app.use("/api", apiLimiter);
app.use("/api/users", userRoutes);
app.use("/api/admin/users", userManagementRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/scans", scanRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/", (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: "Welcome to Sclaria API",
  });
});

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "API endpoint not found",
  });
});

app.use(
  (
    error: Error & { status?: number; type?: string },
    _req: Request,
    res: Response,
    _next: NextFunction
  ) => {
    if (error.type === "entity.too.large" || error.status === 413) {
      res.status(413).json({
        success: false,
        message: "Request payload exceeds the maximum allowed size.",
      });
      return;
    }

    if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
      res.status(400).json({
        success: false,
        message: "Malformed JSON request body.",
      });
      return;
    }

    console.error("API error:", error.message);

    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
);

export default app;
