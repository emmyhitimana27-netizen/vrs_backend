const express = require("express");
const router = express.Router();
const { getReport } = require("../controllers/reportController");
const { isAuthenticated } = require("../middleware/auth");

router.use(isAuthenticated);
router.get("/", getReport);

module.exports = router;