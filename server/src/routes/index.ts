import { Router } from "express";
import * as auth from "../controllers/auth.controller";
import * as users from "../controllers/user.controller";
import * as plans from "../controllers/plan.controller";
import * as memberships from "../controllers/membership.controller";
import * as attendance from "../controllers/attendance.controller";
import * as dashboard from "../controllers/dashboard.controller";
import * as audits from "../controllers/audit.controller";
import { authenticate, authorize } from "../middleware/auth";
import { authLimiter } from "../middleware/rateLimit";
import { validate } from "../middleware/validate";
import * as v from "../validators";

const router = Router();
const staff = authorize("admin", "manager");
const anyStaff = authorize("admin", "manager", "trainer");

// ---------------- Auth ----------------
router.post(
  "/auth/register",
  authLimiter,
  validate({ body: v.registerSchema }),
  auth.register,
);
router.post(
  "/auth/login",
  authLimiter,
  validate({ body: v.loginSchema }),
  auth.login,
);
router.post("/auth/refresh", auth.refresh);
router.post("/auth/logout", auth.logout);
router.post(
  "/auth/forgot-password",
  authLimiter,
  validate({ body: v.forgotSchema }),
  auth.forgotPassword,
);
router.post(
  "/auth/reset-password",
  authLimiter,
  validate({ body: v.resetSchema }),
  auth.resetPassword,
);
router.post(
  "/auth/verify-email",
  authLimiter,
  validate({ body: v.verifyEmailSchema }),
  auth.verifyEmail,
);

router.get("/auth/me", authenticate, auth.me);
router.patch(
  "/auth/me",
  authenticate,
  validate({ body: v.updateProfileSchema }),
  auth.updateMe,
);
router.post(
  "/auth/resend-verification",
  authenticate,
  authLimiter,
  auth.resendVerification,
);
router.post(
  "/auth/change-password",
  authenticate,
  authLimiter,
  validate({ body: v.changePasswordSchema }),
  auth.changePassword,
);
router.get("/auth/sessions", authenticate, auth.listSessions);
router.delete(
  "/auth/sessions/:id",
  authenticate,
  validate({ params: v.idParam }),
  auth.revokeSession,
);

// Everything below requires a signed-in user
router.use(authenticate);

// ---------------- Dashboard ----------------
router.get("/dashboard", dashboard.getDashboard);

// ---------------- Users ----------------
router.get(
  "/users",
  anyStaff,
  validate({ query: v.userListQuery }),
  users.listUsers,
);
router.get("/users/export/csv", staff, users.exportMembersCsv);
router.post(
  "/users",
  staff,
  validate({ body: v.createUserSchema }),
  users.createUser,
);
router.get(
  "/users/:id",
  anyStaff,
  validate({ params: v.idParam }),
  users.getUser,
);
router.patch(
  "/users/:id",
  staff,
  validate({ params: v.idParam, body: v.updateUserSchema }),
  users.updateUser,
);
router.delete(
  "/users/:id",
  authorize("admin"),
  validate({ params: v.idParam }),
  users.deleteUser,
);

// ---------------- Plans ----------------
router.get("/plans", plans.listPlans);
router.post(
  "/plans",
  staff,
  validate({ body: v.createPlanSchema }),
  plans.createPlan,
);
router.patch(
  "/plans/:id",
  staff,
  validate({ params: v.idParam, body: v.updatePlanSchema }),
  plans.updatePlan,
);
router.delete(
  "/plans/:id",
  authorize("admin"),
  validate({ params: v.idParam }),
  plans.deletePlan,
);

// ---------------- Memberships ----------------
router.get(
  "/memberships",
  validate({ query: v.membershipListQuery }),
  memberships.listMemberships,
);
router.post(
  "/memberships",
  staff,
  validate({ body: v.createMembershipSchema }),
  memberships.createMembership,
);
router.patch(
  "/memberships/:id/cancel",
  staff,
  validate({ params: v.idParam }),
  memberships.cancelMembership,
);

// ---------------- Attendance ----------------
router.get(
  "/attendance",
  validate({ query: v.attendanceListQuery }),
  attendance.listAttendance,
);
router.get("/attendance/status", attendance.myStatus);
router.post(
  "/attendance/check-in",
  validate({ body: v.checkSchema }),
  attendance.checkIn,
);
router.post(
  "/attendance/check-out",
  validate({ body: v.checkSchema }),
  attendance.checkOut,
);

// ---------------- Audit log ----------------
router.get(
  "/audit-logs",
  authorize("admin"),
  validate({ query: v.auditListQuery }),
  audits.listAuditLogs,
);

export default router;
