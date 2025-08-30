const Budget = require("../models/Budget");
const Expense = require("../models/Expense");
const { hasEditPermission } = require("../utils/helpers");
const budgetService = require("../services/budgetService");

// Create or update a budget
const createOrUpdateBudget = async (req, res) => {
  try {
    const { category, subcategory, amount, month, year } = req.body;
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    const filter = {
      householdId: req.user.householdId,
      category,
      subcategory: subcategory || null,
      month,
      year,
    };

    const update = {
      $set: {
        amount,
        createdBy: req.user._id,
      },
    };

    const options = { upsert: true, new: true, setDefaultsOnInsert: true };

    const budget = await Budget.findOneAndUpdate(filter, update, options);

    res.status(200).json({ budget });
  } catch (err) {
    console.error("Create/Update Budget Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Get budgets for a specific month/year
const getBudgets = async (req, res) => {
  try {
    const { month, year } = req.query;

    const budgets = await Budget.find({
      householdId: req.user.householdId,
      ...(month && { month }),
      ...(year && { year }),
    });

    res.status(200).json({ budgets });
  } catch (err) {
    console.error("Get Budgets Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete a budget
const deleteBudget = async (req, res) => {
  try {
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    const budget = await Budget.findOneAndDelete({
      _id: req.params.id,
      householdId: req.user.householdId,
    });

    if (!budget) return res.status(404).json({ message: "Budget not found" });

    res.json({ message: "Budget deleted" });
  } catch (err) {
    console.error("Delete Budget Error:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Summary comparison: budget vs expenses
const getBudgetSummary = async (req, res) => {
  try {
    const { month, year } = req.query;
    const summary = await budgetService.getBudgetSummary(
      req.user.householdId,
      parseInt(month),
      parseInt(year)
    );
    res.json(summary);
  } catch (err) {
    console.error("Failed to get budget summary:", err);
    res.status(500).json({ error: "Server error" });
  }
};
const checkBudgetStatus = async (req, res) => {
  try {
    const householdId = req.user.householdId;
    const { category, subcategory, amount, date } = req.query;

    if (!category || !amount || !date) {
      return res
        .status(400)
        .json({ error: "Missing category, amount, or date" });
    }

    const parsedAmount = parseFloat(amount);
    const expenseDate = new Date(date);
    const month = expenseDate.getMonth() + 1; // budget stores 1–12
    const year = expenseDate.getFullYear();

    // Get the matching budget
    const budget = await Budget.findOne({
      householdId,
      category,
      subcategory: subcategory || null,
      month: month - 1,
      year,
    });

    if (!budget) {
      return res.status(200).json({ status: "noBudget" });
    }

    // Calculate start/end of month
    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    // Get total spent for this category/subcategory in the month
    const matchingExpenses = await Expense.find({
      householdId,
      category,
      subcategory: subcategory || null,
      type: "expense",
      date: { $gte: startOfMonth, $lte: endOfMonth },
    });

    const spent = matchingExpenses.reduce((sum, e) => sum + e.amount, 0);
    const projectedTotal = spent + parsedAmount;
    const remaining = budget.amount - spent;

    let status = "onTrack";
    let overBy = 0;

    if (projectedTotal > budget.amount) {
      status = "overBudget";
      overBy = projectedTotal - budget.amount;
    } else if (projectedTotal / budget.amount >= 0.8) {
      status = "nearLimit";
    }

    res.json({
      category,
      subcategory: subcategory || null,
      budgeted: budget.amount,
      spent,
      remaining,
      status,
      overBy,
    });
  } catch (err) {
    console.error("Failed to check budget status:", err);
    res.status(500).json({ error: "Server error" });
  }
};

module.exports = {
  getBudgetSummary,
  getBudgets,
  deleteBudget,
  createOrUpdateBudget,
  checkBudgetStatus,
};
