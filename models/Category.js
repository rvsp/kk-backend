const { string } = require("joi");
const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["expense", "income", "both"],
      default: "expense",
    },
    description: {
      type: String,
      maxlength: 200,
    },
    color: {
      type: String,
      required: true,
    },
    isSystem: {
      type: Boolean,
      default: false,
    },
    subcategories: [
      {
        name: {
          type: String,
          trim: true,
        },
      },
    ],

    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    }, // or omit for global
  },
  {
    timestamps: true,
  }
);

// ✅ Indexes
categorySchema.index({ userId: 1 }); // list categories for a user
categorySchema.index({ userId: 1, name: 1 }, { unique: true }); // unique category names per user
categorySchema.index({ userId: 1, type: 1 }); // filter by income/expense

module.exports = mongoose.model("Category", categorySchema);
