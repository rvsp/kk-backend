// models/Household.js
const mongoose = require("mongoose");

const householdSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    members: [
      {
        userId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        role: {
          type: String,
          enum: ["admin", "editor", "viewer"],
          default: "viewer",
        },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Household", householdSchema);
