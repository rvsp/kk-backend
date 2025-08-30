const mongoose = require("mongoose");

const milkSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    date: { type: Date, default: Date.now },
    quantity: { type: Number, default: 0 },
    rate: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    note: String,
    householdId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Household",
      required: true,
    },
  },
  { timestamps: true }
);

milkSchema.index({ userId: 1 });
milkSchema.index({ userId: 1, date: 1 });

module.exports = mongoose.model("MilkDelivery", milkSchema);
