const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    userName: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    pin: { type: String },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    householdId: { type: mongoose.Schema.Types.ObjectId, ref: "Household" },

    role: {
      type: String,
      enum: ["admin", "editor", "viewer"],
      default: "viewer",
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// userSchema.pre("save", async function (next) {
//   if (!this.isModified("pin")) return next();

//   try {
//     const salt = await bcrypt.genSalt(10);
//     this.pin = await bcrypt.hash(this.pin, salt);
//     next();
//   } catch (error) {
//     next(error);
//   }
// });

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// userSchema.methods.comparePin = async function (candidatePin) {
//   return await bcrypt.compare(candidatePin, this.pin);
// };

module.exports = mongoose.model("User", userSchema);
