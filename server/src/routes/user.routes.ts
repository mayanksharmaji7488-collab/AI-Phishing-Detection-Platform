
import { Router } from "express";

import {
  listUsers,
  getUserById,
} from "../controllers/user.controller";

import {
  authenticate,
  authorizePermission,
} from "../middleware/auth.middleware";

import { PERMISSIONS } from "../constants/rbac";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  authorizePermission(PERMISSIONS.USERS_READ_ALL),
  listUsers
);

router.get(
  "/:id",
  authorizePermission(PERMISSIONS.USERS_READ_ALL),
  getUserById
);

export default router;
