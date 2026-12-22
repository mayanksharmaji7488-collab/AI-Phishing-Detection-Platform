import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";

import User from "../models/User.model";
import AdminGovernanceLock from "../models/AdminGovernanceLock.model";
import { recordAuditLog } from "../utils/audit";
import { createUserNotification } from "../utils/notification";

import { userIdSchema } from "../validators/user.validator";
import {
  updateUserRoleSchema,
  updateUserStatusSchema,
} from "../validators/user-management.validator";

type OperationResult = {
  status: number;
  body: Record<string, unknown>;
};

async function runProtectedAdminChange(
  operation: (
    session: mongoose.ClientSession
  ) => Promise<OperationResult>
): Promise<OperationResult> {
  // Ensure the singleton lock document exists before starting a transaction.
  await AdminGovernanceLock.updateOne(
    { _id: "global-admin-governance" },
    { $setOnInsert: { revision: 0 } },
    { upsert: true }
  );

  const session = await mongoose.startSession();

  let result: OperationResult = {
    status: 500,
    body: {
      success: false,
      message: "The operation could not be completed.",
    },
  };

  try {
    await session.withTransaction(async () => {
      // Serialize sensitive Admin governance changes.
      await AdminGovernanceLock.findOneAndUpdate(
        { _id: "global-admin-governance" },
        { $inc: { revision: 1 } },
        { new: true, session }
      );

      result = await operation(session);
    });

    return result;
  } finally {
    await session.endSession();
  }
}

function validateTargetId(req: Request, res: Response): string | null {
  const validation = userIdSchema.safeParse(req.params);

  if (!validation.success) {
    res.status(400).json({
      success: false,
      message: "Invalid user ID.",
    });

    return null;
  }

  return validation.data.id;
}

export async function updateUserRole(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const targetId = validateTargetId(req, res);
    if (!targetId) return;

    const validation = updateUserRoleSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid role.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const actorId = req.authUser?.id;

    if (!actorId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const result = await runProtectedAdminChange(async (session) => {
      const target = await User.findById(targetId).session(session);

      if (!target) {
        return {
          status: 404,
          body: {
            success: false,
            message: "User not found.",
          },
        };
      }

      if (target._id.toString() === actorId) {
        return {
          status: 403,
          body: {
            success: false,
            message: "You cannot change your own role.",
          },
        };
      }

      const newRole = validation.data.role;

      if (
        target.role === "Admin" &&
        target.status === "active" 
      ) {
        const activeAdminCount = await User.countDocuments({
          role: "Admin",
          status: "active",
        }).session(session);

        if (activeAdminCount <= 1) {
          return {
            status: 409,
            body: {
              success: false,
              message: "The last active Admin cannot be demoted.",
            },
          };
        }
      }

      const previousRole = target.role;
      target.role = newRole;
      await target.save({ session });

      await recordAuditLog({
        req,
        action: "USER_ROLE_UPDATED",
        targetType: "User",
        targetId: target._id.toString(),
        outcome: "success",
        details: {
          targetEmail: target.email,
          previousRole,
          newRole,
        },
        session,
      });

      return {
        status: 200,
        body: {
          success: true,
          message: "User role updated successfully.",
          user: {
            id: target._id.toString(),
            name: target.name,
            email: target.email,
            role: target.role,
            status: target.status,
          },
        },
      };
    });

    if (result.status === 200) {
      void createUserNotification({
        userId: targetId,
        type: "admin_event",
        title: "Account Role Updated",
        message: `Your account role was updated to ${validation.data.role}.`,
        link: "/settings",
      });
    }

    res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
}

export async function updateUserStatus(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const targetId = validateTargetId(req, res);
    if (!targetId) return;

    const validation = updateUserStatusSchema.safeParse(req.body);

    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid account status.",
        errors: validation.error.flatten(),
      });
      return;
    }

    const actorId = req.authUser?.id;

    if (!actorId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const result = await runProtectedAdminChange(async (session) => {
      const target = await User.findById(targetId).session(session);

      if (!target) {
        return {
          status: 404,
          body: {
            success: false,
            message: "User not found.",
          },
        };
      }

      if (
        target._id.toString() === actorId &&
        validation.data.status === "disabled"
      ) {
        return {
          status: 403,
          body: {
            success: false,
            message: "You cannot disable your own account.",
          },
        };
      }

      if (
        target.role === "Admin" &&
        target.status === "active" &&
        validation.data.status === "disabled"
      ) {
        const activeAdminCount = await User.countDocuments({
          role: "Admin",
          status: "active",
        }).session(session);

        if (activeAdminCount <= 1) {
          return {
            status: 409,
            body: {
              success: false,
              message: "The last active Admin cannot be disabled.",
            },
          };
        }
      }

      const previousStatus = target.status;
      target.status = validation.data.status;
      await target.save({ session });

      await recordAuditLog({
        req,
        action: "USER_STATUS_UPDATED",
        targetType: "User",
        targetId: target._id.toString(),
        outcome: "success",
        details: {
          targetEmail: target.email,
          previousStatus,
          newStatus: target.status,
        },
        session,
      });

      return {
        status: 200,
        body: {
          success: true,
          message: "User account status updated successfully.",
          user: {
            id: target._id.toString(),
            name: target.name,
            email: target.email,
            role: target.role,
            status: target.status,
          },
        },
      };
    });

    res.status(result.status).json(result.body);
  } catch (error) {
    next(error);
  }
}