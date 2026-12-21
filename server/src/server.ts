
import "dotenv/config";

import http from "http";
import app from "./app";
import { connectDatabase } from "./config/database";
import { env } from "./config/env";

const server = http.createServer(app);

async function startServer(): Promise<void> {
  try {
    await connectDatabase();

    server.listen(env.PORT, "0.0.0.0", () => {
      console.log("------------------------------------");
      console.log(" SCLARIA API SERVER STARTED");
      console.log("------------------------------------");
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log(`Port: ${env.PORT}`);
      console.log(`API: http://localhost:${env.PORT}`);
      console.log(`Health: http://localhost:${env.PORT}/api/health`);
      console.log("------------------------------------");
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

function shutdown(signal: string): void {
  console.log(`${signal} received. Shutting down...`);

  server.close(async () => {
    try {
      const mongoose = await import("mongoose");
      await mongoose.default.disconnect();
      console.log("MongoDB disconnected.");
      process.exit(0);
    } catch (error) {
      console.error("Shutdown error:", error);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10000).unref();
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

void startServer();
