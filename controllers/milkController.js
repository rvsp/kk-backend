const MilkDelivery = require("../models/MilkDelivery");
const MilkSettlement = require("../models/MilkSettlement");
const Expense = require("../models/Expense");
const Category = require("../models/Category");
const { hasEditPermission } = require("../utils/helpers");
const Joi = require("joi");

// Validate input
const validateMilkEntry = (data) => {
  const schema = Joi.object({
    date: Joi.date().required(),
    quantity: Joi.number().required(),
    rate: Joi.number().required(),
    note: Joi.string().optional(),
  });

  return schema.validateAsync(data);
};

// Create new milk delivery entry
const addMilkEntry = async (req, res) => {
  try {
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }
    const { error } = validateMilkEntry(req.body);
    if (error) {
      console.error("Validation error:", error);
      return res.status(400).json({ message: error.details[0].message });
    }
    const { date, quantity, rate, note } = req.body;
    const userId = req.user._id;
    const householdId = req.user.householdId;
    const amount = quantity * rate;
    const newEntry = new MilkDelivery({
      userId,
      date,
      quantity,
      rate,
      amount,
      note,
      householdId,
    });

    await newEntry.save();
    res.status(201).json(newEntry);
  } catch (err) {
    console.error("Error creating milk entry:", err);
    res.status(500).json({ message: "Failed to add milk entry" });
  }
};

// Get milk entries (with optional month/year filter)
const getMilkEntries = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    const { month, year, limit = 10, page = 1 } = req.query;
    const query = { householdId };

    if (month && year) {
      const start = new Date(year, month, 1);
      const end = new Date(year, parseInt(month) + 1, 0, 23, 59, 59);
      query.date = { $gte: start, $lte: end };
    } else if (year) {
      const start = new Date(year, 0, 1);
      const end = new Date(year, 11, 31, 23, 59, 59);
      query.date = { $gte: start, $lte: end };
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [entries, totalCount] = await Promise.all([
      MilkDelivery.find(query)
        .sort({ date: -1 })
        .skip(skip)
        .limit(Number(limit)),
      MilkDelivery.countDocuments(query),
    ]);

    res.json({ entries, totalCount });
  } catch (err) {
    console.error("Error fetching milk entries:", err);
    res.status(500).json({ message: "Failed to fetch entries" });
  }
};

// Delete milk entry
const deleteMilkEntry = async (req, res) => {
  try {
    const userId = req.user._id;
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }
    const entry = await MilkDelivery.findOneAndDelete({
      _id: req.params.id,
      userId,
    });

    if (!entry) {
      return res.status(404).json({ message: "Milk entry not found" });
    }

    res.json({ message: "Milk entry deleted" });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Error deleting entry", error: err.message });
  }
};

const settleMilkForMonth = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    const { year, month } = req.body;
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);
    const monthName = new Date(year, month - 1).toLocaleString("en-us", {
      month: "short",
    });

    const existing = await MilkSettlement.findOne({ userId, year, month });
    if (existing) {
      return res.status(400).json({ error: "This Month already settled" });
    }

    const deliveries = await MilkDelivery.find({
      userId,
      date: { $gte: start, $lte: end },
    });

    const totalLiters = deliveries.reduce((sum, d) => sum + d.quantity, 0);
    const totalAmount = deliveries.reduce((sum, d) => sum + d.amount, 0);

    if (totalAmount === 0) {
      return res.status(400).json({ error: "No milk entries to settle." });
    }

    const categoryId = await Category.findOne({
      name: "Food & Dining",
    });

    // Create expense record
    const exp = await Expense.create({
      userId,
      amount: totalAmount,
      description: `Milk Settlement for -${monthName}, ${year}`,
      categoryId: categoryId._id,
      type: categoryId.type,
      category: categoryId.name,
      subcategory: "Groceries",
      date: end,
      householdId,
    });
    await exp.save();

    const settlement = new MilkSettlement({
      userId,
      year,
      month,
      totalLiters,
      totalAmount,
      expenseId: exp._id,
      householdId,
    });
    await settlement.save();

    res.json({ message: "Settlement done", settlement });
  } catch (err) {
    console.error("Settle milk month error:", err);
    res.status(500).json({ error: "Failed to settle month" });
  }
};

const getMilkSettlementStatus = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    const settlements = await MilkSettlement.find({ householdId });

    res.json({ settledMonths: settlements });
  } catch (err) {
    console.error("Fetch settlement status error:", err);
    res.status(500).json({ error: "Failed to fetch settlement status" });
  }
};

module.exports = {
  addMilkEntry,
  getMilkEntries,
  deleteMilkEntry,
  settleMilkForMonth,
  getMilkSettlementStatus,
};
