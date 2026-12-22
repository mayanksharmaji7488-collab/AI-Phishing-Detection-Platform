
import { Request, Response, NextFunction } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/User.model";
import { env } from "../config/env";
import { getRolePermissions } from "../constants/rbac";
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} from "../validators/auth.validator";
import { recordAuditLog } from "../utils/audit";
import { createUserNotification } from "../utils/notification";

function generateToken(userId: string): string {
  return jwt.sign(
    { sub: userId },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"],
      algorithm: "HS256",
    }
  );
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  );
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid registration details.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    const { name, email, password } = validation.data;

    const existingUser = await User.findOne({ email }).select("_id");

    if (existingUser) {
      res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: "User",
    });

    const token = generateToken(user._id.toString());

    res.status(201).json({
      success: true,
      message: "Registration successful.",
      token,
      expiresIn: env.JWT_EXPIRES_IN,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
      return;
    }

    next(error);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid login details.",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    const { email, password } = validation.data;

    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
      return;
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
      return;
    }

    if (user.status !== "active") {
      res.status(403).json({
        success: false,
        message: "Your account is disabled.",
      });
      return;
    }

    const token = generateToken(user._id.toString());

    res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      expiresIn: env.JWT_EXPIRES_IN,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

export function getProfile(
  req: Request,
  res: Response
): void {
  if (!req.authUser) {
    res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
    return;
  }

  res.status(200).json({
    success: true,
    user: req.authUser,
    permissions: getRolePermissions(req.authUser.role),
  });
}

export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const validation = updateProfileSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid profile details.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const updated = await User.findByIdAndUpdate(
      req.authUser.id,
      { $set: { name: validation.data.name } },
      { new: true, runValidators: true }
    ).select("_id name email role status");

    if (!updated || updated.status !== "active") {
      res.status(401).json({
        success: false,
        message: "Account is unavailable.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Display name updated successfully.",
      user: {
        id: updated._id.toString(),
        name: updated.name,
        email: updated.email,
        role: updated.role,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const validation = changePasswordSchema.safeParse(req.body);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message:
          validation.error.issues[0]?.message || "Invalid password details.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const user = await User.findById(req.authUser.id).select("+passwordHash");
    if (!user || user.status !== "active") {
      res.status(401).json({
        success: false,
        message: "Account is unavailable.",
      });
      return;
    }

    const matches = await bcrypt.compare(
      validation.data.currentPassword,
      user.passwordHash
    );
    if (!matches) {
      res.status(400).json({
        success: false,
        message: "Current password is incorrect.",
      });
      return;
    }

    user.passwordHash = await bcrypt.hash(validation.data.newPassword, 12);
    await user.save();

    void recordAuditLog({
      req,
      action: "PASSWORD_CHANGED",
      targetType: "User",
      targetId: req.authUser.id,
      outcome: "success",
    });

    void createUserNotification({
      userId: req.authUser.id,
      type: "security_event",
      title: "Password Updated",
      message: "Your account password was changed successfully.",
      link: "/settings",
    });

    res.status(200).json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch (error) {
    next(error);
  }
}

