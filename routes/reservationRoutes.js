const express = require("express");
const router = express.Router();
const {
  getAllReservations,
  getReservationById,
  createReservation,
  updateReservation,
  deleteReservation,
} = require("../controllers/reservationController");
const {
  isAuthenticated,
  isAdmin,
  isAdminOrStaff,
} = require("../middleware/auth");

router.use(isAuthenticated);

router.get("/", getAllReservations);
router.get("/:id", getReservationById);
router.post("/", isAdminOrStaff, createReservation);
router.put("/:id", isAdminOrStaff, updateReservation);

// Admin only
router.delete("/:id", isAdmin, deleteReservation);

module.exports = router;