const mongoose = require("mongoose");

const expenseSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    category: {
      type: String,
    },
    subcategory: {
      type: String,
    },
    type: {
      type: String,
      required: true,
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    accountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Account",
      required: false, // or true if mandatory
    },
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Household",
      required: true,
    },
    tripId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Trip",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

expenseSchema.index({ userId: 1, type: 1, date: 1 }); // for dashboard summary
expenseSchema.index({ category: 1, subcategory: 1 }); // for subcategory stats
expenseSchema.index({ userId: 1, category: 1 }); // optional: improves summary by category
expenseSchema.index({ userId: 1, accountId: 1 }); // optional: improves user by account

module.exports = mongoose.model("Expense", expenseSchema);
