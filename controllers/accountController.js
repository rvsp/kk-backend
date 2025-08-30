const Account = require("../models/Account");
const { hasEditPermission } = require("../utils/helpers");
const Joi = require("joi");

const validateAccount = (data) => {
  const schema = Joi.object({
    name: Joi.string().required(),
    type: Joi.string().required(),
    balance: Joi.number().min(0).required(),
    note: Joi.string().optional(),
    date: Joi.date().optional(),
  });
  return schema.validate(data);
};
// Create account
const createAccount = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;

    const { error } = validateAccount(req.body);

    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    if (error) {
      return res.status(400).json({ message: error.details[0].message });
    }

    const newAccount = new Account({ ...req.body, userId, householdId });
    await newAccount.save();

    res.status(201).json(newAccount);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Error creating account", error: err.message });
  }
};

// Get all accounts for user
const getAccounts = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;
    const accounts = await Account.find({ householdId }).sort({ name: 1 });

    res.json(accounts);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Error fetching accounts", error: err.message });
  }
};

// Account Summary
const getAccountConsolidatedSummary = async (req, res) => {
  try {
    const userId = req.user._id;
    const householdId = req.user.householdId;

    const accounts = await Account.find({ householdId });

    const summary = accounts.map((acc) => ({
      _id: acc._id,
      name: acc.name,
      type: acc.type,
      balance: acc.balance,
    }));

    res.json(summary);
  } catch (err) {
    res
      .status(500)
      .json({ message: "Failed to fetch summary", error: err.message });
  }
};

module.exports = {
  createAccount,
  getAccounts,
  getAccountConsolidatedSummary,
};
