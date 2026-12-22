import { Router } from "express";
import {
  authenticate,
  authorizePermission,
} from "../middleware/auth.middleware";
import { PERMISSIONS } from "../constants/rbac";
import {
  listScans,
  getScanById,
  exportScans,
  scanUrl,
  scanEmail,
} from "../controllers/scan.controller";

const router = Router();

router.use(authenticate);

router.post(
  "/url",
  authorizePermission(PERMISSIONS.SCAN_CREATE),
  scanUrl
);

router.post(
  "/email",
  authorizePermission(PERMISSIONS.EMAIL_ANALYZE),
  scanEmail
);

router.get(
  "/",
  authorizePermission(PERMISSIONS.SCAN_READ_OWN),
  listScans
);

router.get(
  "/export",
  authorizePermission(PERMISSIONS.DATA_EXPORT_ALL),
  exportScans
);

router.get(
  "/:id",
  authorizePermission(PERMISSIONS.SCAN_READ_OWN),
  getScanById
);

export default router;
