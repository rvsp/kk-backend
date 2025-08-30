const express = require("express");
const auth = require("../middleware/auth");
const {
  getDashboardSummary,
  expenseSummaryStat,
} = require("../controllers/dashboardController");
const router = express.Router();

// GET /dashboard/summary
router.use(auth); // Apply authentication middleware to all routes in this file

router.get("/summary", getDashboardSummary);
router.get("/expense-summary", expenseSummaryStat);

module.exports = router;
