const express = require("express");
const router = express.Router();
const {
  exportMonthlyReport,
  exportBudgetSummary,
  exportTransactions,
  exportMilkSummary,
} = require("../controllers/reportController");
const auth = require("../middleware/auth");

router.use(auth);

router.get("/monthly", exportMonthlyReport);
router.get("/budget-summary", exportBudgetSummary);
router.get("/transactions", exportTransactions);
router.get("/milk-summary", exportMilkSummary);

module.exports = router;
