const mongoose = require("mongoose");

const milkSettlementSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  month: { type: Number, required: true }, // 1 - 12
  year: { type: Number, required: true },
  totalLiters: { type: Number, required: true },
  totalAmount: { type: Number, required: true },
  settledAt: { type: Date, default: Date.now },
  expenseId: { type: mongoose.Schema.Types.ObjectId, ref: "Expense" },
  householdId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Household",
    required: true,
  },
});

milkSettlementSchema.index({ userId: 1, year: 1, month: 1 }, { unique: true });

module.exports = mongoose.model("MilkSettlement", milkSettlementSchema);
