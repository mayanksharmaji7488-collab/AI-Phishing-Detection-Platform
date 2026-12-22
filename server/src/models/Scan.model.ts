import mongoose, { Document, Schema } from "mongoose";

export type ScanType = "url" | "email";
export type RiskLevel = "Low" | "Medium" | "High";
export type ScanClassification =
  | "Safe"
  | "Suspicious"
  | "Malicious"
  | "Phishing"
  | "Unknown";

export interface IScanIndicator {
  code: string;
  label: string;
  severity: "low" | "medium" | "high";
  weight: number;
  detail: string;
}

export interface IScan extends Document {
  userId: mongoose.Types.ObjectId;
  type: ScanType;
  target: string;
  normalizedTarget?: string;
  riskScore: number;
  riskLevel: RiskLevel;
  classification: ScanClassification;
  summary?: string;
  reasons?: string[];
  indicators?: IScanIndicator[];
  processingStatus: "completed" | "failed";
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const scanIndicatorSchema = new Schema<IScanIndicator>(
  {
    code: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    severity: { type: String, enum: ["low", "medium", "high"], required: true },
    weight: { type: Number, required: true },
    detail: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const scanSchema = new Schema<IScan>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ["url", "email"],
      required: true,
    },
    target: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    normalizedTarget: {
      type: String,
      required: false,
      trim: true,
      maxlength: 2048,
    },
    riskScore: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    riskLevel: {
      type: String,
      enum: ["Low", "Medium", "High"],
      required: true,
    },
    classification: {
      type: String,
      enum: ["Safe", "Suspicious", "Malicious", "Phishing", "Unknown"],
      required: true,
    },
    summary: {
      type: String,
      required: false,
      trim: true,
      maxlength: 500,
    },
    reasons: {
      type: [String],
      required: false,
    },
    indicators: {
      type: [scanIndicatorSchema],
      required: false,
    },
    processingStatus: {
      type: String,
      enum: ["completed", "failed"],
      default: "completed",
      required: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      required: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

scanSchema.index({ userId: 1, createdAt: -1 });
scanSchema.index({ userId: 1, type: 1, createdAt: -1 });
scanSchema.index({ type: 1, createdAt: -1 });
scanSchema.index({ createdAt: -1 });

const Scan =
  mongoose.models.Scan || mongoose.model<IScan>("Scan", scanSchema);

export default Scan;
