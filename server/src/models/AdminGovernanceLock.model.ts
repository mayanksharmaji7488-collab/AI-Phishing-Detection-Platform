import { Schema, model, models } from "mongoose";

const adminGovernanceLockSchema = new Schema(
  {
    _id: {
      type: String,
      default: "global-admin-governance",
    },
    revision: {
      type: Number,
      default: 0,
    },
  },
  {
    versionKey: false,
  }
);

const AdminGovernanceLock =
  models.AdminGovernanceLock ||
  model("AdminGovernanceLock", adminGovernanceLockSchema);

export default AdminGovernanceLock;