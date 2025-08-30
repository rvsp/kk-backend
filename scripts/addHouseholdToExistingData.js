// scripts/addHouseholdToExistingData.js
const mongoose = require("mongoose");
const User = require("../models/User");
const Household = require("../models/HouseHold");
const Account = require("../models/Account");
const Expense = require("../models/Expense");
const AccountTransaction = require("../models/AccountTransaction");
const MilkTracker = require("../models/MilkDelivery");
const MilkSettlement = require("../models/MilkSettlement");

async function setupSharedHousehold() {
  const MONGODB_URI =
    "mongodb+srv://spkrithikkumar05_db_user:sBuJOzjcXCaQsWX7@kk-tracker.42rtyly.mongodb.net/?retryWrites=true&w=majority&appName=kk-tracker";
  await mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  console.log("✅ Connected to MongoDB");

  // 👉 Step 1: Find the 2 users
  const existingUser1 = await User.findOne({
    email: "spkrithikkumar05@gmail.com",
  }); // admin
  const existingUser2 = await User.findOne({
    email: "mail@gmail.com",
  }); // editor

  if (existingUser1 || existingUser2) {
    console.error(
      "❌ One or both users already exist. Please use fresh emails or delete existing users."
    );
    return process.exit(1);
  }

  const user1 = new User({
    name: "name",
    userName: "name",
    email: "mail@gmail.com",
    password: "*******",
    role: "admin",
  });

  // const user2 = new User({
  //   name: "name",
  //   userName: "user-name",
  //   email: "mail@mail.com",
  //   password: "",
  //   role: "viewer",
  // });

  await user1.save();
  // await user2.save();
  console.log("✅ Users created and passwords hashed");

  // Step 2: Create shared household
  const household = new Household({
    name: `${user1.name}'s Family`,
    members: [
      { userId: user1._id, role: "admin" },
      // ...(user2 ? [{ userId: user2._id, role: "viewer" }] : []),
    ],
  });

  await household.save();
  console.log("✅ Household created:", household._id);

  // Step 3: Update users with householdId
  user1.householdId = household._id;
  // user2.householdId = household._id;

  await user1.save();
  // await user2.save();

  console.log("✅ Users updated with householdId");

  const updateModels = async (Model, label) => {
    const res = await Model.updateMany(
      { userId: user1._id },
      { $set: { householdId: household._id } }
    );
    console.log(`🔄 ${label} updated: ${res.modifiedCount}`);
  };

  await updateModels(Account, "Accounts");
  await updateModels(Expense, "Expenses");
  await updateModels(AccountTransaction, "Transactions");
  await updateModels(MilkTracker, "MilkTracker");
  await updateModels(MilkSettlement, "MilkSettlement");

  console.log("🎉 Migration complete");
  process.exit();
}

setupSharedHousehold().catch((err) => {
  console.error("❌ Migration error:", err);
  process.exit(1);
});
