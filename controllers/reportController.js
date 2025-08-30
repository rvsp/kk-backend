const ExcelJS = require("exceljs");
const moment = require("moment");
const Expense = require("../models/Expense");
const AccountTransaction = require("../models/AccountTransaction");
const MilkSettlement = require("../models/MilkSettlement");
const MilkDelivery = require("../models/MilkDelivery");
const budgetService = require("../services/budgetService");
const { addReportHeader, setResponseHeaders } = require("../utils/helpers");

const getDateRange = (month, year) => {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);
  return { start, end };
};

const exportMonthlyReport = async (req, res) => {
  try {
    const { month, year, accountId, categoryId } = req.query;
    const { _id: userId, householdId } = req.user;
    if (!householdId || !month || !year) {
      return res.status(400).json({ error: "Missing required params" });
    }

    const query = { householdId };
    if (accountId) query.accountId = accountId;
    if (categoryId) query.categoryId = categoryId;

    const { start, end } = getDateRange(month, year);
    query.date = { $gte: start, $lte: end };

    const entries = await Expense.find(query).populate("accountId", "name");
    if (!entries.length) {
      return res.status(404).json({ error: "No expenses found" });
    }

    const reportPeriod = `${moment(start).format("DD MMM YYYY")} - ${moment(
      end
    ).format("DD MMM YYYY")}`;
    const reportGeneratedAt = moment().format("YYYY-MM-DD HH:mm:ss");

    let totalAmount = 0;
    const categoryTotals = {};

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Monthly Report");

    addReportHeader(
      sheet,
      "Monthly Expense Report",
      reportPeriod,
      reportGeneratedAt
    );

    // Table headers
    sheet
      .addRow([
        "SNO",
        "Date",
        "Category",
        "Amount (₹)",
        "Description",
        "Account",
      ])
      .eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; // White text
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF1F4E78" }, // Dark blue background
        };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      });

    // Table data
    entries.forEach((entry, i) => {
      const amount = parseFloat(entry.amount || 0);
      totalAmount += amount;
      categoryTotals[entry.category || "-"] =
        (categoryTotals[entry.category || "-"] || 0) + amount;

      sheet.addRow([
        i + 1,
        moment(entry.date).format("DD-MM-YYYY"),
        entry.category || "-",
        amount.toFixed(2),
        entry.description || "-",
        entry.accountId?.name || "-",
      ]);
    });

    sheet
      .addRow(["Total Amount", "", "", parseFloat(totalAmount.toFixed(2))])
      .eachCell((cell) => {
        cell.font = { bold: true };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD9D9D9" }, // Light gray background
        };
      });

    // Second sheet: Category Summary
    const summarySheet = workbook.addWorksheet("Category Summary");
    addReportHeader(
      summarySheet,
      "Expense Summary by Category",
      reportPeriod,
      reportGeneratedAt
    );

    summarySheet.addRow(["Category", "Total Amount (₹)"]).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; // White text
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" }, // Dark blue background
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });

    let summaryTotal = 0;
    Object.entries(categoryTotals).forEach(([category, amount]) => {
      summarySheet.addRow([category, amount.toFixed(2)]);
      summaryTotal += amount;
    });

    summarySheet
      .addRow(["Total Amount", parseFloat(summaryTotal.toFixed(2))])
      .eachCell((cell) => {
        cell.font = { bold: true };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD9D9D9" }, // Light gray background
        };
      });

    setResponseHeaders(res, `MonthlyReport_${month}_${year}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("Excel report generation error:", err);
    res.status(500).json({ error: "Failed to generate Excel report" });
  }
};

const exportBudgetSummary = async (req, res) => {
  try {
    const householdId = req.user.householdId;
    const month = parseInt(req.query.month);
    const year = parseInt(req.query.year);

    if (!householdId || !month || !year) {
      return res.status(400).json({ error: "Missing required params" });
    }

    const summary = await budgetService.getBudgetSummary(
      householdId,
      month,
      year
    );

    if (!summary.length) {
      return res.status(404).json({ error: "No summary could be generated." });
    }

    const { start, end } = getDateRange(month, year);
    const reportPeriod = `${moment(start).format("DD MMM YYYY")} - ${moment(
      end
    ).format("DD MMM YYYY")}`;
    const reportGeneratedAt = moment().format("YYYY-MM-DD HH:mm:ss");

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Budget Summary");

    // Add report header
    addReportHeader(sheet, "Budget Summary", reportPeriod, reportGeneratedAt);

    // Add table header with styling
    const headerRow = sheet.addRow([
      "Category",
      "Subcategory",
      "Budgeted (₹)",
      "Spent (₹)",
      "Remaining (₹)",
      "Spent %",
      "Status",
    ]);

    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; // White text
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" }, // Dark blue background
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });

    // Add data rows
    summary.forEach((row) => {
      const percent = row.budgeted
        ? ((row.spent / row.budgeted) * 100).toFixed(1) + "%"
        : "0%";

      sheet.addRow([
        row.category,
        row.subcategory || "-",
        row.budgeted,
        row.spent,
        row.remaining,
        percent,
        row.status,
      ]);
    });

    // Totals row with styling
    const totalBudgeted = summary.reduce((sum, r) => sum + r.budgeted, 0);
    const totalSpent = summary.reduce((sum, r) => sum + r.spent, 0);
    const totalRemaining = summary.reduce((sum, r) => sum + r.remaining, 0);

    const totalsRow = sheet.addRow([
      "TOTAL",
      "",
      `Budgeted (₹): ${totalBudgeted}`,
      `Spent (₹): ${totalSpent}`,
      `Remaining (₹): ${totalRemaining}`,
      `Spent: ${
        totalBudgeted > 0
          ? ((totalSpent / totalBudgeted) * 100).toFixed(1) + "%"
          : "0%"
      }`,
      "",
    ]);

    totalsRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFD9D9D9" }, // Light gray background
      };
    });

    // Send the Excel file
    setResponseHeaders(res, `budget-summary-${month}-${year}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("Error exporting budget summary:", err);
    res.status(500).json({ error: "Server error" });
  }
};

const exportTransactions = async (req, res) => {
  try {
    const { month, year } = req.query;
    const householdId = req.user.householdId;
    if (!householdId || !month || !year) {
      return res.status(400).json({ error: "Missing required params" });
    }

    const query = { householdId };
    const { start, end } = getDateRange(month, year);
    query.date = { $gte: start, $lte: end };

    const transactions = await AccountTransaction.find(query).populate(
      "relatedExpenseId accountId toAccountId fromAccountId"
    );
    if (!transactions.length) {
      return res.status(404).json({ error: "No Transactions Found" });
    }

    const totalAmount = transactions.reduce(
      (sum, t) => sum + (t.amount || 0),
      0
    );
    const reportPeriod = `${moment(start).format("DD MMM YYYY")} - ${moment(
      end
    ).format("DD MMM YYYY")}`;
    const reportGeneratedAt = moment().format("YYYY-MM-DD HH:mm:ss");

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Account Transactions");
    addReportHeader(
      sheet,
      "Account Transactions Report",
      reportPeriod,
      reportGeneratedAt,
      [
        ["Total Transactions:", transactions.length],
        ["Total Amount:", `₹${totalAmount.toFixed(2)}`],
      ]
    );

    sheet
      .addRow([
        "SNO",
        "Date",
        "Type",
        "From Account",
        "To Account",
        "Amount (₹)",
        "Description",
      ])
      .eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF1F4E78" },
        };
      });

    transactions.forEach((t, index) => {
      sheet.addRow([
        index + 1,
        moment(t.date).format("DD-MM-YYYY"),
        t.type || "-",
        t.fromAccountId?.name || "-",
        t.toAccountId?.name || "-",
        t.amount ? t.amount.toFixed(2) : "0.00",
        t.note || "-",
      ]);
    });

    setResponseHeaders(res, `Account_Transactions_${month}_${year}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("Error generating transaction report:", err);
    res.status(500).json({ error: "Failed to generate transaction report" });
  }
};

const exportMilkSummary = async (req, res) => {
  try {
    const { month, year } = req.query;
    const householdId = req.user.householdId;
    if (!householdId || !month || !year) {
      return res.status(400).json({ error: "Missing required params" });
    }

    const query = { householdId };
    const { start, end } = getDateRange(month, year);
    query.date = { $gte: start, $lte: end };

    const delivery = await MilkDelivery.find(query);

    if (!delivery.length) {
      return res.status(404).json({ error: "No Delivery Found" });
    }

    const milkSettlement = await MilkSettlement.find(query);

    const isCurrentMonthSettled = milkSettlement.some(
      (m) => m.year === filters.year && m.month === filters.month + 1
    );

    const totalQuantity = delivery.reduce((sum, e) => sum + e.quantity, 0);
    const totalCost = delivery.reduce((sum, e) => sum + e.quantity * e.rate, 0);
    const reportPeriod = `${moment(start).format("DD MMM YYYY")} - ${moment(
      end
    ).format("DD MMM YYYY")}`;
    const reportGeneratedAt = moment().format("YYYY-MM-DD HH:mm:ss");

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Account Transactions");
    addReportHeader(
      sheet,
      "Milk Tracker Report",
      reportPeriod,
      reportGeneratedAt,
      [
        ["Total Transactions:", delivery.length],
        ["Total Quantity:", `${totalQuantity.toFixed(2)}L`],
        ["Total Amount:", `₹${totalCost.toFixed(2)}`],
        [
          "Settlement Status:",
          `${isCurrentMonthSettled ? "Settled" : "Not Settled"}`,
        ],
      ]
    );

    sheet.addRow(["SNO", "Date", "Quantity", "Rate (₹)"]).eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF1F4E78" },
      };
    });

    delivery.forEach((t, i) => {
      sheet.addRow([
        i + 1,
        moment(t.date).format("DD-MM-YYYY"),
        t.quantity || "-",
        t.rate ? (t.quantity * t.rate).toFixed(2) : 0,
      ]);
    });

    setResponseHeaders(res, `Milk_Monthly_Report_${month}_${year}.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("Error generating transaction report:", err);
    res.status(500).json({ error: "Failed to generate transaction report" });
  }
};

module.exports = {
  exportMonthlyReport,
  exportBudgetSummary,
  exportTransactions,
  exportMilkSummary,
};
