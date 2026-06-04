const express = require("express");
const router = express.Router();
const {
  register,
  login,
  logout,
  getMe,
  getAllUsers,
  deleteUser,
  publicRecoverPassword,
  selfChangePassword,
} = require("../controllers/authController");
const { isAuthenticated, isAdmin } = require("../middleware/auth");

// ✅ FULLY PUBLIC - no session needed
router.post("/register", register);
router.post("/login", login);
router.post("/recover-password", publicRecoverPassword); // ← no middleware

// PROTECTED - logged in users
router.post("/logout", isAuthenticated, logout);
router.get("/me", getMe);
router.put("/change-password", isAuthenticated, selfChangePassword);

// ADMIN only
router.get("/users", isAuthenticated, isAdmin, getAllUsers);
router.delete("/users/:id", isAuthenticated, isAdmin, deleteUser);

module.exports = router;