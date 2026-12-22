import mongoose from "mongoose";
import Notification, { type NotificationType } from "../models/Notification.model";

export interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  eventKey?: string;
}

export async function createUserNotification(
  params: CreateNotificationParams
): Promise<boolean> {
  // Notifications are noncritical side effects. In particular, do not queue a
  // Mongoose operation while the application is shutting down or while an
  // isolated HTTP test is intentionally running without a database connection.
  // Queued writes are what previously produced 10-second buffering timeouts.
  if (mongoose.connection.readyState !== 1) {
    return false;
  }

  try {
    if (params.eventKey) {
      await Notification.updateOne(
        { userId: params.userId, eventKey: params.eventKey },
        {
          $setOnInsert: {
            userId: params.userId,
            type: params.type,
            title: params.title,
            message: params.message,
            link: params.link,
            read: false,
            eventKey: params.eventKey,
          },
        },
        { upsert: true }
      );
      return true;
    }

    await Notification.create({
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link,
      read: false,
    });
    return true;
  } catch (error) {
    // Notification failures should not break core scanning or governance flows.
    console.error(
      "Notification error:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return false;
  }
}
