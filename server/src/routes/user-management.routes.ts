import { Router } from "express";

import {
  updateUserRole,
  updateUserStatus,
} from "../controllers/user-management.controller";

import {
  authenticate,
  authorize,
} from "../middleware/auth.middleware";

const router = Router();

router.use(authenticate);
router.use(authorize("Admin"));

router.patch("/:id/role", updateUserRole);
router.patch("/:id/status", updateUserStatus);

export default router;