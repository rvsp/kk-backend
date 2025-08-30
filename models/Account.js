// models/Account.js
const mongoose = require("mongoose");

const accountSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      default: "bank",
    },
    balance: {
      type: Number,
      default: 0,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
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

accountSchema.index({ userId: 1 }); // list all accounts of user
accountSchema.index({ userId: 1, name: 1 }, { unique: true }); // ensure unique account name per user

module.exports = mongoose.model("Account", accountSchema);
