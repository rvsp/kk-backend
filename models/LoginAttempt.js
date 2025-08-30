const mongoose = require("mongoose");

const loginAttemptSchema = new mongoose.Schema({
  householdId: { type: mongoose.Schema.Types.ObjectId, ref: "Household" },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  email: String,
  userName: String,
  ip: String,
  location: {
    city: String,
    region: String,
    country: String,
    countryCode: String,
    displayName: String,
    lat: Number,
    lon: Number,
    accuracy: Number,
  },
  device: {
    os: String,
    browser: String,
    device: String,
  },
  success: Boolean,
  note: String,
  timestamp: { type: Date, default: Date.now },
});

module.exports = mongoose.model("LoginAttempt", loginAttemptSchema);
