const express = require("express");
const router = express.Router();
const {
  getAllCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
} = require("../controllers/customerController");
const {
  isAuthenticated,
  isAdmin,
  isAdminOrStaff,
} = require("../middleware/auth");

// All routes require login
router.use(isAuthenticated);

// Admin and staff can view and create/update
router.get("/", getAllCustomers);
router.get("/:id", getCustomerById);
router.post("/", isAdminOrStaff, createCustomer);
router.put("/:id", isAdminOrStaff, updateCustomer);

// Admin only can delete
router.delete("/:id", isAdmin, deleteCustomer);

module.exports = router;