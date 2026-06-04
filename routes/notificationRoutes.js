const express = require("express");
const router = express.Router();
const {
  getNotifications,
  getUnreadCount,
  sendRentalRequest,
  approveRentalRequest,
  rejectRentalRequest,
  markAsRead,
  getSettings,
  updateSettings,
} = require("../controllers/notificationController");
const { isAuthenticated, isAdmin, isAdminOrStaff } = require("../middleware/auth");

router.use(isAuthenticated);

router.get("/", getNotifications);
router.get("/unread-count", getUnreadCount);
router.post("/rental-request", sendRentalRequest);
router.put("/mark-read/:id", markAsRead);

// Admin/Staff only
router.put("/approve/:id", isAdminOrStaff, approveRentalRequest);
router.put("/reject/:id", isAdminOrStaff, rejectRentalRequest);

// Settings - Admin only
router.get("/settings", isAdmin, getSettings);
router.put("/settings", isAdmin, updateSettings);

module.exports = router;