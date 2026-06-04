const express = require("express");
const router = express.Router();
const {
  getAllVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
} = require("../controllers/vehicleController");
const {
  isAuthenticated,
  isAdmin,
  isAdminOrStaff,
} = require("../middleware/auth");

router.use(isAuthenticated);

router.get("/", getAllVehicles);
router.get("/:plate", getVehicleById);
router.post("/", isAdminOrStaff, createVehicle);
router.put("/:plate", isAdminOrStaff, updateVehicle);

// Admin only
router.delete("/:plate", isAdmin, deleteVehicle);

module.exports = router;