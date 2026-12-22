
import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import mongoose from "mongoose";

import User, { UserRole } from "../models/User.model";
import { env } from "../config/env";

import {
  hasPermission,
  type Permission,
} from "../constants/rbac";
import { recordAuditLog } from "../utils/audit";

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const token = authorization.slice(7).trim();

    if (!token || token.length > 8192) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
      return;
    }

    const decoded = jwt.verify(
      token,
      env.JWT_SECRET,
      { algorithms: ["HS256"] }
    ) as JwtPayload;

    if (
      typeof decoded.sub !== "string" ||
      !mongoose.Types.ObjectId.isValid(decoded.sub)
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
      return;
    }

    const user = await User.findById(decoded.sub).select(
      "_id name email role status"
    );

    if (!user || user.status !== "active") {
      res.status(401).json({
        success: false,
        message: "Account is unavailable.",
      });
      return;
    }

    req.authUser = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    };

    next();
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.TokenExpiredError
    ) {
      res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token.",
      });
      return;
    }

    next(error);
  }
}

export function authorize(...allowedRoles: UserRole[]) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      void recordAuditLog({
        req,
        action: "UNAUTHORIZED_ACCESS_ATTEMPT",
        targetType: "Route",
        targetId: `${req.method} ${req.originalUrl}`,
        outcome: "denied",
        details: { requiredRoles: allowedRoles },
      });

      res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
      return;
    }

    next();
  };
}


export function authorizePermission(permission: Permission) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.authUser) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!hasPermission(req.authUser.role, permission)) {
      void recordAuditLog({
        req,
        action: "UNAUTHORIZED_ACCESS_ATTEMPT",
        targetType: "Route",
        targetId: `${req.method} ${req.originalUrl}`,
        outcome: "denied",
        details: { requiredPermission: permission },
      });

      res.status(403).json({
        success: false,
        message: "You do not have permission to access this resource.",
      });
      return;
    }

    next();
  };
}