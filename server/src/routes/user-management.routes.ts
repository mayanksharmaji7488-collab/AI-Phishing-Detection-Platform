import { Router } from "express";

import {
  updateUserRole,
  updateUserStatus,
} from "../controllers/user-management.controller";

import {
  authenticate,
  authorizePermission,
} from "../middleware/auth.middleware";
import { PERMISSIONS } from "../constants/rbac";

const router = Router();

router.use(authenticate);
router.use(authorizePermission(PERMISSIONS.USERS_MANAGE));

router.patch("/:id/role", updateUserRole);
router.patch("/:id/status", updateUserStatus);

export default router;