
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
} from "../controllers/auth.controller";

import { authenticate } from "../middleware/auth.middleware";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

const registrationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many registration attempts. Please try again later.",
  },
});

router.post("/register", registrationLimiter, register);

router.post("/login", loginLimiter, login);

router.get("/me", authenticate, getProfile);

router.patch("/profile", authenticate, updateProfile);

router.patch("/password", authenticate, changePassword);

export default router;
