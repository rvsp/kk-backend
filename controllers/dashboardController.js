const Account = require("../models/Account");
const AccountTransaction = require("../models/AccountTransaction");
const Expense = require("../models/Expense");

const getDashboardSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    let { month, year } = req.query;

    const now = new Date();
    month = parseInt(month) || now.getMonth() + 1;
    year = parseInt(year) || now.getFullYear();

    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);
    const endOfPrevMonth = new Date(year, month - 1, 0, 23, 59, 59);

    // 1. Total Account Balance
    const accounts = await Account.find({ householdId });
    const totalBalance = accounts.reduce((sum, a) => sum + a.balance, 0);

    // 2. Aggregated Salary and Investment
    const [summaryData] = await AccountTransaction.aggregate([
      { $match: { householdId } },
      {
        $facet: {
          salaryThisMonth: [
            {
              $match: {
                type: "salary",
                date: { $gte: startOfMonth, $lte: endOfMonth },
              },
            },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
          salaryUntilNow: [
            { $match: { type: "salary", date: { $lte: endOfMonth } } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
          salaryBeforeMonth: [
            { $match: { type: "salary", date: { $lte: endOfPrevMonth } } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
          investmentThisMonth: [
            {
              $match: {
                type: "investment",
                date: { $gte: startOfMonth, $lte: endOfMonth },
              },
            },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
          investmentUntilNow: [
            { $match: { type: "investment", date: { $lte: endOfMonth } } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
          investmentBeforeMonth: [
            { $match: { type: "investment", date: { $lte: endOfPrevMonth } } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
        },
      },
    ]);

    // 3. Aggregated Expenses
    const [expenseData] = await Expense.aggregate([
      { $match: { householdId } },
      {
        $facet: {
          expensesThisMonth: [
            { $match: { date: { $gte: startOfMonth, $lte: endOfMonth } } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
          expensesUntilNow: [
            { $match: { date: { $lte: endOfMonth } } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
          expensesBeforeMonth: [
            { $match: { date: { $lte: endOfPrevMonth } } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ],
        },
      },
    ]);

    // Extract values safely
    const salary = summaryData.salaryThisMonth[0]?.total || 0;
    const investment = summaryData.investmentThisMonth[0]?.total || 0;
    const expenses = expenseData.expensesThisMonth[0]?.total || 0;

    const netThisMonth = salary - investment - expenses;

    const carryForwardFromLastMonth =
      (summaryData.salaryBeforeMonth[0]?.total || 0) -
      (expenseData.expensesBeforeMonth[0]?.total || 0) -
      (summaryData.investmentBeforeMonth[0]?.total || 0);

    const carryForward =
      (summaryData.salaryUntilNow[0]?.total || 0) -
      (expenseData.expensesUntilNow[0]?.total || 0) -
      (summaryData.investmentUntilNow[0]?.total || 0);

    // 4. Monthly Chart (last 3 months)
    const chartStartDate = new Date(year, month - 3, 1);
    const chartEndDate = endOfMonth;

    const salaryChart = await AccountTransaction.aggregate([
      {
        $match: {
          householdId,
          type: "salary",
          date: { $gte: chartStartDate, $lte: chartEndDate },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$date" } },
          total: { $sum: "$amount" },
        },
      },
    ]);

    const expenseChart = await Expense.aggregate([
      {
        $match: {
          householdId,
          date: { $gte: chartStartDate, $lte: chartEndDate },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$date" } },
          total: { $sum: "$amount" },
        },
      },
    ]);

    const investmentChart = await AccountTransaction.aggregate([
      {
        $match: {
          householdId,
          type: "investment",
          date: { $gte: chartStartDate, $lte: chartEndDate },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$date" } },
          total: { $sum: "$amount" },
        },
      },
    ]);

    // 5. Merge salary, expense, and investment chart
    const chartMap = {};
    salaryChart.forEach(({ _id, total }) => {
      chartMap[_id] = { salary: total, expense: 0, investment: 0 };
    });
    expenseChart.forEach(({ _id, total }) => {
      if (!chartMap[_id])
        chartMap[_id] = { salary: 0, expense: 0, investment: 0 };
      chartMap[_id].expense = total;
    });
    investmentChart.forEach(({ _id, total }) => {
      if (!chartMap[_id])
        chartMap[_id] = { salary: 0, expense: 0, investment: 0 };
      chartMap[_id].investment = total;
    });

    const monthlyChart = Object.entries(chartMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, value]) => {
        const [yr, mo] = key.split("-");
        return {
          label: new Date(yr, mo - 1).toLocaleString("default", {
            month: "short",
            year: "2-digit",
          }),
          salary: value.salary,
          expense: value.expense,
          investment: value.investment,
        };
      });

    // ✅ Final response
    res.json({
      totalBalance,
      totalSalary: salary,
      totalExpenses: expenses,
      investment,
      netThisMonth,
      carryForward,
      carryForwardFromLastMonth,
      monthlyChart,
    });
  } catch (err) {
    console.error("Dashboard summary error:", err);
    res.status(500).json({ error: "Failed to fetch dashboard summary" });
  }
};

// Aggregate: summary by income/expense - not used
const expenseSummaryStat = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    const { month, year } = req.query;

    let dateFilter = {};
    if (month && year) {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0, 23, 59, 59);
      dateFilter = { date: { $gte: start, $lte: end } };
    }

    const data = await Expense.aggregate([
      {
        $match: {
          householdId,
          type: "expense",
          ...dateFilter,
        },
      },
      {
        $group: {
          _id: "$category",
          total: { $sum: "$amount" },
        },
      },
      {
        $sort: { total: -1 },
      },
    ]);

    const formatted = data.map((d) => ({
      category: d._id,
      amount: d.total,
    }));

    res.json(formatted);
  } catch (err) {
    console.error("Error loading summary:", err);
    res.status(500).json({ message: "Error loading summary" });
  }
};

module.exports = {
  getDashboardSummary,
  expenseSummaryStat,
};
