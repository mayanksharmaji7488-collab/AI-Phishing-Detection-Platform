import { Router } from "express";
import {
  authenticate,
  authorizePermission,
} from "../middleware/auth.middleware";
import { PERMISSIONS } from "../constants/rbac";
import { listAuditLogs } from "../controllers/admin.controller";

const router = Router();

router.use(authenticate);
router.use(authorizePermission(PERMISSIONS.SECURITY_MANAGE));

router.get("/audit-logs", listAuditLogs);

export default router;
