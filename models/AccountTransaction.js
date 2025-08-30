const mongoose = require("mongoose");

const accountTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
    },
    amount: {
      type: Number,
      min: 0,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
    },
    fromAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
    },
    toAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
    },
    note: {
      type: String,
    },
    date: {
      type: Date,
      default: Date.now,
    },

    relatedExpenseId: { type: mongoose.Schema.Types.ObjectId, ref: "Expense" },
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Household",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

accountTransactionSchema.index({ userId: 1, type: 1, date: 1 }); // for dashboard/statistics queries
accountTransactionSchema.index({ accountId: 1, date: 1 }); // for account-based reports
accountTransactionSchema.index({ fromAccountId: 1, toAccountId: 1, date: 1 }); // for transfers
module.exports = mongoose.model("AccountTransaction", accountTransactionSchema);
