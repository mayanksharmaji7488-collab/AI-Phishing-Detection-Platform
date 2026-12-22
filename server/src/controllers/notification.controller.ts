import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import Notification from "../models/Notification.model";

const notificationIdSchema = z
  .object({
    id: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid notification ID."),
  })
  .strict();

export async function listNotifications(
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

    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.authUser.id })
        .select("_id type title message link read createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .limit(25)
        .lean(),
      Notification.countDocuments({ userId: req.authUser.id, read: false }),
    ]);

    res.status(200).json({
      success: true,
      notifications,
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationAsRead(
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

    const validation = notificationIdSchema.safeParse(req.params);
    if (!validation.success) {
      res.status(400).json({
        success: false,
        message: "Invalid notification ID.",
      });
      return;
    }

    const notification = await Notification.findById(validation.data.id);
    if (!notification) {
      res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
      return;
    }

    if (notification.userId.toString() !== req.authUser.id) {
      res.status(403).json({
        success: false,
        message: "You do not have permission to modify this notification.",
      });
      return;
    }

    if (!notification.read) {
      notification.read = true;
      await notification.save();
    }

    res.status(200).json({
      success: true,
      message: "Notification marked as read.",
    });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsAsRead(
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

    await Notification.updateMany(
      { userId: req.authUser.id, read: false },
      { $set: { read: true } }
    );

    res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
    });
  } catch (error) {
    next(error);
  }
}
