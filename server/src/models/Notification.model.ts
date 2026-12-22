import mongoose, { Document, Schema } from "mongoose";

export type NotificationType =
  | "scan_completed"
  | "suspicious_url"
  | "malicious_url"
  | "suspicious_email"
  | "malicious_email"
  | "security_event"
  | "admin_event";

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  eventKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "scan_completed",
        "suspicious_url",
        "malicious_url",
        "suspicious_email",
        "malicious_email",
        "security_event",
        "admin_event",
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    link: {
      type: String,
      required: false,
      trim: true,
      maxlength: 200,
    },
    read: {
      type: Boolean,
      default: false,
      required: true,
    },
    eventKey: {
      type: String,
      required: false,
      trim: true,
      maxlength: 160,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });
notificationSchema.index(
  { userId: 1, eventKey: 1 },
  { unique: true, sparse: true }
);

const Notification =
  mongoose.models.Notification ||
  mongoose.model<INotification>("Notification", notificationSchema);

export default Notification;
