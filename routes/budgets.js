const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth");

const {
  createOrUpdateBudget,
  getBudgets,
  getBudgetSummary,
  deleteBudget,
  checkBudgetStatus,
} = require("../controllers/budgetController");

// All routes require authentication
router.use(auth);
// Create or update a budget
router.post("/", createOrUpdateBudget);
// Get all budgets for a month/year
router.get("/", getBudgets);
// Delete a budget
router.delete("/:id", deleteBudget);
// Get budget summary
router.get("/summary", getBudgetSummary);
// get budget to check
router.get("/check", checkBudgetStatus);

module.exports = router;
