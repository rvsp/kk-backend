const Category = require("../models/Category");
const Expense = require("../models/Expense");
const Account = require("../models/Account");
const AccountTransaction = require("../models/AccountTransaction");
const { hasEditPermission } = require("../utils/helpers");
const Joi = require("joi");

const validateExpense = async (data) => {
  const categories = await Category.find({}).select("name");
  const allowedCategories = categories.map((cat) => cat.name);

  const schema = Joi.object({
    amount: Joi.number().positive().required(),
    description: Joi.string().required(),
    category: Joi.string()
      .valid(...allowedCategories)
      .required(),
    subcategory: Joi.string().optional(),
    date: Joi.date().optional(),
    accountId: Joi.string().required(),
    tripId: Joi.any().optional(),
  });

  return schema.validateAsync(data);
};

// Get expenses (with filters)
const getExpenses = async (req, res) => {
  try {
    let {
      categoryId,
      accountId,
      tripId,
      startDate,
      endDate,
      search,
      skip = 0,
      limit = 10,
      isViewByTrip = false,
    } = req.query;
    const userId = req.user._id;
    const householdId = req.user.householdId;

    const query = { householdId };

    if (categoryId) query.categoryId = categoryId;

    if (accountId) query.accountId = accountId;

    if (tripId) query.tripId = tripId;

    if (search) {
      query.description = { $regex: search, $options: "i" };
    }

    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    if (isViewByTrip) limit = 0;

    const expenses = await Expense.find(query)
      .sort({ createdAt: -1 })
      .skip(parseInt(skip))
      .limit(parseInt(limit))
      .populate("accountId tripId");

    const totalCount = await Expense.countDocuments(query);

    res.json({ expenses, totalCount });
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: "Failed to fetch expenses", error: err.message });
  }
};

// Create expense and deduct from account
const createExpense = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    if (!req.body.tripId || req.body.tripId === "") req.body.tripId = null;

    await validateExpense(req.body);

    const { category, subcategory, amount, accountId, description } = req.body;
    const categoryDoc = await Category.findOne({
      name: category,
      $or: [{ userId }, { isSystem: true }],
    });
    if (!categoryDoc)
      return res.status(400).json({ message: "Invalid category" });

    const isSubValid = subcategory
      ? categoryDoc.subcategories.some((sub) => sub.name === subcategory)
      : true;
    if (!isSubValid)
      return res.status(400).json({ message: "Invalid subcategory" });

    const account = await Account.findOne({ _id: accountId, userId });
    if (!account) return res.status(404).json({ message: "Account not found" });

    if (account.balance < amount) {
      return res.status(400).json({ message: "Insufficient account balance" });
    }

    const session = await Expense.startSession();
    session.startTransaction();

    try {
      const expense = new Expense({
        ...req.body,
        type: categoryDoc.type,
        categoryId: categoryDoc._id,
        category: categoryDoc.name,
        userId,
        date: req.body.date || new Date(),
        householdId,
      });

      await expense.save({ session });

      account.balance -= amount;
      await account.save({ session });

      // Log account transaction
      const transaction = new AccountTransaction({
        userId,
        householdId,
        type: "expense",
        amount,
        fromAccountId: accountId,
        note: description,
        relatedExpenseId: expense._id,
      });

      await transaction.save({ session });

      await session.commitTransaction();
      session.endSession();

      res.status(201).json(expense);
    } catch (err) {
      console.error("Error::", err);
      await session.abortTransaction();
      session.endSession();
      throw err;
    }
  } catch (err) {
    if (err.isJoi) {
      console.error("JOI Error::", err);
      return res.status(400).json({ message: err.details[0].message });
    }
    console.error("Error creating expense:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Update an expense (does not handle balance correction)
const updateExpense = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }
    await validateExpense(req.body);

    const { category, subcategory, amount, accountId, description, tripId } =
      req.body;

    const categoryDoc = await Category.findOne({
      name: category,
      $or: [{ userId }, { isSystem: true }],
    });
    if (!categoryDoc)
      return res.status(400).json({ message: "Invalid category" });

    if (!req.body.tripId) req.body.tripId = null;

    const isSubValid = subcategory
      ? categoryDoc.subcategories.some((sub) => sub.name === subcategory)
      : true;
    if (!isSubValid)
      return res.status(400).json({ message: "Invalid subcategory" });

    const expense = await Expense.findOne({ _id: req.params.id, userId });
    if (!expense) return res.status(404).json({ message: "Expense not found" });

    const oldAmount = expense.amount;
    const oldAccountId = expense.accountId.toString();
    const newAccountId = accountId;

    // Handle account balance change
    const session = await Expense.startSession();
    session.startTransaction();

    try {
      // Refund old amount to old account
      const oldAccount = await Account.findOne({
        _id: oldAccountId,
        userId,
      }).session(session);
      if (!oldAccount) throw new Error("Old account not found");

      oldAccount.balance += oldAmount;
      await oldAccount.save({ session });

      // Deduct new amount from new account
      const newAccount = await Account.findOne({
        _id: newAccountId,
        userId,
      }).session(session);
      if (!newAccount) throw new Error("New account not found");

      if (newAccount.balance < amount) {
        throw new Error("Insufficient balance in new account");
      }

      newAccount.balance -= amount;
      await newAccount.save({ session });

      // Update the expense record
      expense.category = category;
      expense.subcategory = subcategory;
      expense.amount = amount;
      expense.accountId = newAccountId;
      expense.type = categoryDoc.type;
      expense.description = description;
      expense.date = req.body.date || expense.date;
      expense.householdId = householdId;
      expense.tripId = tripId ? tripId : null;

      const updatedExpense = await expense.save({ session });

      // Log transaction
      if (oldAmount !== amount || oldAccountId !== newAccountId) {
        const transactionLog = new AccountTransaction({
          userId,
          type: "adjustment",
          amount,
          fromAccountId: newAccountId,
          note: `Updated expense: ${description}`,
          relatedExpenseId: expense._id,
          householdId,
        });
        await transactionLog.save({ session });
      }

      await session.commitTransaction();
      session.endSession();

      res.json(updatedExpense);
    } catch (err) {
      await session.abortTransaction();
      session.endSession();
      console.error("Transaction failed:", err);
      res.status(400).json({ message: err.message });
    }
  } catch (err) {
    if (err.isJoi)
      return res.status(400).json({ message: err.details[0].message });
    console.error("Error updating expense:", err);
    res.status(500).json({ message: "Server error" });
  }
};

// Delete expense and refund account
const deleteExpense = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;

    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    const expense = await Expense.findOne({
      _id: req.params.id,
      userId,
    });

    if (!expense) {
      return res.status(404).json({ message: "Expense not found" });
    }

    const account = await Account.findOne({
      _id: expense.accountId,
      userId,
    });

    const session = await Expense.startSession();
    session.startTransaction();

    try {
      if (account) {
        account.balance += expense.amount;
        await account.save({ session });

        // Record the adjustment transaction
        const adjustmentTx = new AccountTransaction({
          userId,
          householdId,
          type: "adjustment",
          amount: expense.amount,
          fromAccountId: account._id,
          note: `Refund from deleted expense: ${expense.description}`,
          relatedExpenseId: expense._id,
        });

        await adjustmentTx.save({ session });
      }

      await Expense.deleteOne({ _id: req.params.id }).session(session);

      await session.commitTransaction();
      session.endSession();

      res.json({ message: "Expense deleted successfully" });
    } catch (err) {
      await session.abortTransaction();
      session.endSession();
      console.error("Transaction failed:", err);
      res.status(400).json({ message: err.message });
    }
  } catch (err) {
    console.error("Error deleting expense:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getExpenses,
  createExpense,
  updateExpense,
  deleteExpense,
};
