import dotenv from "dotenv";
import mongoose from "mongoose";
import { z } from "zod";

import User from "../models/User.model";

dotenv.config();

const emailSchema = z.string().trim().email().max(254);

async function bootstrapAdmin(): Promise<void> {
  const emailArgument = process.argv[2];

  if (!emailArgument) {
    throw new Error(
      "Usage: npm run bootstrap:admin -- user@example.com"
    );
  }

  const parsedEmail = emailSchema.safeParse(emailArgument);
  if (!parsedEmail.success) {
    throw new Error("Invalid email address provided.");
  }

  const email = parsedEmail.data.toLowerCase();
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not configured.");
  }

  try {
    await mongoose.connect(mongoUri);

    // One-time bootstrap safeguard: do not run if an Admin already exists.
    const existingAdmin = await User.findOne({ role: "Admin" }).select(
      "_id email"
    );

    if (existingAdmin) {
      throw new Error(
        "Admin bootstrap is disabled: an Admin account already exists."
      );
    }

    const user = await User.findOne({ email });

    if (!user) {
      throw new Error(
        "No account exists with this email. Register the account first."
      );
    }

    if (user.status !== "active") {
      throw new Error(
        "Disabled accounts cannot be promoted to Admin."
      );
    }

    user.role = "Admin";
    await user.save();

    console.log("--------------------------------");
    console.log("Admin bootstrap successful.");
    console.log(`Email: ${user.email}`);
    console.log(`Role: ${user.role}`);
    console.log("--------------------------------");
  } finally {
    await mongoose.disconnect();
  }
}

bootstrapAdmin().catch((error: unknown) => {
  console.error("Admin bootstrap failed:");

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});