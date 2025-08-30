const Account = require("../models/Account");
const AccountTransaction = require("../models/AccountTransaction");
const { hasEditPermission } = require("../utils/helpers");

// Create Deposit or Transfer
const createTransaction = async (req, res) => {
  const session = await Account.startSession();
  session.startTransaction();

  try {
    const { type, amount, fromAccountId, toAccountId, note, date } = req.body;
    const userId = req.user._id;
    const householdId = req.user.householdId;

    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    if (!["deposit", "transfer", "investment"].includes(type)) {
      await session.abortTransaction();
      return res.status(400).json({ message: "Invalid transaction type" });
    }

    let fromAccount = null;
    let toAccount = null;

    // Deposit
    if (type === "deposit") {
      if (!toAccountId) {
        await session.abortTransaction();
        return res
          .status(400)
          .json({ message: "To account is required for deposit" });
      }

      toAccount = await Account.findOne({ _id: toAccountId, userId }).session(
        session
      );
      if (!toAccount) {
        await session.abortTransaction();
        return res.status(404).json({ message: "To account not found" });
      }

      toAccount.balance += amount;
      await toAccount.save({ session });
    }

    // Transfer / Investment (handled the same way internally)
    if (["transfer", "investment"].includes(type)) {
      if (!fromAccountId || !toAccountId) {
        await session.abortTransaction();
        return res
          .status(400)
          .json({ message: "From and To accounts are required" });
      }

      if (fromAccountId === toAccountId) {
        await session.abortTransaction();
        return res
          .status(400)
          .json({ message: "Cannot transfer to the same account" });
      }

      fromAccount = await Account.findOne({
        _id: fromAccountId,
        userId,
      }).session(session);
      toAccount = await Account.findOne({ _id: toAccountId, userId }).session(
        session
      );

      if (!fromAccount || !toAccount) {
        await session.abortTransaction();
        return res.status(404).json({ message: "Invalid account(s)" });
      }

      if (fromAccount.balance < amount) {
        await session.abortTransaction();
        return res
          .status(400)
          .json({ message: "Insufficient balance in source account" });
      }

      fromAccount.balance -= amount;
      toAccount.balance += amount;

      await fromAccount.save({ session });
      await toAccount.save({ session });
    }

    // Record transaction
    const transaction = new AccountTransaction({
      userId,
      type,
      amount,
      fromAccountId: fromAccountId || null,
      toAccountId: toAccountId || null,
      note,
      date,
      householdId,
    });

    await transaction.save({ session });

    await session.commitTransaction();
    session.endSession();

    return res.status(201).json({
      message:
        type === "investment"
          ? "Investment recorded successfully"
          : "Transaction successful",
      transaction,
    });
  } catch (err) {
    console.error("Transaction error:", err);
    await session.abortTransaction();
    session.endSession();
    return res.status(500).json({
      message: "Transaction failed",
      error: err.message,
    });
  }
};

const getAccountTransactions = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    const { month, year, type, limit = 10, page = 1 } = req.query;
    const query = { householdId };

    if (type) query.type = type;

    if (year && !month) {
      const start = new Date(year, 0, 1);
      const end = new Date(year, 11, 31, 23, 59, 59, 999);
      query.date = { $gte: start, $lte: end };
    } else if (month && !year) {
      return res
        .status(400)
        .json({ message: "Year is required when month is provided." });
    } else if (month && year) {
      const start = new Date(year, month, 1);
      const end = new Date(year, parseInt(month) + 1, 0, 23, 59, 59, 999);
      query.date = { $gte: start, $lte: end };
    }

    const total = await AccountTransaction.countDocuments(query);

    const transactions = await AccountTransaction.find(query)
      .populate("relatedExpenseId accountId toAccountId fromAccountId")
      .sort({ date: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({ transactions, total });
  } catch (err) {
    console.error("Error in getAllTransactions:", err);
    res.status(500).json({ message: "Failed to fetch account transactions" });
  }
};

const addSalaryTransaction = async (req, res) => {
  const session = await Account.startSession();
  session.startTransaction();

  try {
    const { accountId, amount, note, date } = req.body;
    const userId = req.user._id;
    const householdId = req.user.householdId;

    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    if (!accountId || !amount) {
      await session.abortTransaction();
      return res
        .status(400)
        .json({ message: "Account and amount are required" });
    }

    const account = await Account.findOne({ _id: accountId, userId }).session(
      session
    );

    if (!account) {
      await session.abortTransaction();
      return res.status(404).json({ message: "Account not found" });
    }

    // Update account balance
    account.balance += amount;
    await account.save({ session });

    // Create salary transaction
    const transaction = new AccountTransaction({
      userId,
      type: "salary",
      amount,
      accountId,
      note,
      date: date || new Date(),
      householdId,
    });

    await transaction.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({
      message: "Salary recorded successfully",
      transaction,
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    console.error("Salary transaction error:", error);
    res
      .status(500)
      .json({ message: "Failed to record salary", error: error.message });
  }
};

const getRecentTransactions = async (req, res) => {
  try {
    const { month, year } = req.query;
    const householdId = req.user.householdId;

    const start = new Date(parseInt(year), parseInt(month) - 1, 1, 0, 0, 0, 0);
    const end = new Date(parseInt(year), parseInt(month), 0, 23, 59, 59, 999);
    const query = { householdId };

    query.date = { $gte: start, $lte: end };
    const recentTransactions = await AccountTransaction.find(query)
      .sort({ createdAt: -1 })
      .limit(2)
      .populate("fromAccountId toAccountId accountId");
    res.json(recentTransactions);
  } catch (err) {
    console.error("Failed to fetch recent transactions:", err);
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  createTransaction,
  getAccountTransactions,
  addSalaryTransaction,
  getRecentTransactions,
};
