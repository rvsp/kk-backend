const Budget = require("../models/Budget");
const Expense = require("../models/Expense");

async function getBudgetSummary(householdId, month, year) {
  const jsMonth = month - 1;
  const startOfMonth = new Date(year, jsMonth, 1, 0, 0, 0);
  const endOfMonth = new Date(year, jsMonth + 1, 0, 23, 59, 59);

  const budgets = await Budget.find({ householdId, month: jsMonth, year });

  const expenses = await Expense.find({
    householdId,
    date: { $gte: startOfMonth, $lte: endOfMonth },
    type: "expense",
  });

  return budgets.map((b) => {
    // Match only by category
    const matchingExpenses = expenses.filter((e) => e.category === b.category);

    const spent = matchingExpenses.reduce((sum, e) => sum + e.amount, 0);
    const remaining = b.amount - spent;

    let status = "onTrack";
    if (remaining < 0) status = "overBudget";
    else if (b.amount > 0 && spent / b.amount >= 0.8) status = "nearLimit";

    return {
      category: b.category,
      subcategory: b.subcategory || null, // Still returned for display, but not matched
      budgeted: b.amount,
      spent,
      remaining,
      status,
    };
  });
}

module.exports = {
  getBudgetSummary,
};
