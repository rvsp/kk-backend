const Category = require("../models/Category");
const defaultCategories = [
  {
    name: "Salary",
    type: "income",
    color: "#6C5CE7",
    isSystem: true,
    subcategories: [
      { name: "Monthly Salary" },
      { name: "Annual Bonus" },
      { name: "Incentives" },
      { name: "Overtime" },
      { name: "Leave Encashment" },
    ],
  },
  {
    name: "Business & Freelance",
    type: "income",
    color: "#00B894",
    isSystem: true,
    subcategories: [
      { name: "Business Profit" },
      { name: "Freelance Projects" },
      { name: "Consultancy" },
      { name: "Side Hustle" },
    ],
  },
  {
    name: "Investments & Assets",
    type: "income",
    color: "#FD79A8",
    isSystem: true,
    subcategories: [
      { name: "Dividends" },
      { name: "Stock Market" },
      { name: "Mutual Funds" },
      { name: "Fixed Deposit Interest" },
      { name: "Rental Income" },
      { name: "PF/PPF/EPF" },
    ],
  },
  {
    name: "Gifts & Others",
    type: "income",
    color: "#74B9FF",
    isSystem: true,
    subcategories: [
      { name: "Cash Gifts" },
      { name: "Prize/Lottery" },
      { name: "Other Income" },
    ],
  },
  {
    name: "Groceries",
    type: "expense",
    color: "#FFB347",
    isSystem: true,
    subcategories: [
      { name: "Cleaning & Household Supplies" },
      { name: "Eggs & Meat" },
      { name: "Vegetables" },
      { name: "Fruits" },
      { name: "Dairy Products" },
      { name: "Snacks and Beverages" },
      { name: "Personal Toiletries" },
      { name: "Others" },
    ],
  },
  {
    name: "Food & Dining",
    type: "expense",
    color: "#FF6B6B",
    isSystem: true,
    subcategories: [
      { name: "Restaurants" },
      { name: "Cafes" },
      { name: "Food Delivery" },
      { name: "Snacks & Sweets" },
    ],
  },
  {
    name: "Transport",
    type: "expense",
    color: "#4ECDC4",
    isSystem: true,
    subcategories: [
      { name: "Fuel" },
      { name: "Taxi/Auto" },
      { name: "Metro/Train" },
      { name: "Bus" },
      { name: "Vehicle Service & Repairs" },
      { name: "Toll/Parking" },
    ],
  },
  {
    name: "Bills & Utilities",
    type: "expense",
    color: "#9af38eff",
    isSystem: true,
    subcategories: [
      { name: "Electricity" },
      { name: "Water Bill" },
      { name: "Internet/Broadband" },
      { name: "Mobile Recharge" },
      { name: "Gas" },
      { name: "DTH/Cable TV" },
      { name: "EMI" },
      { name: "Property Tax" },
      { name: "Home/Vehicle Insurance" },
    ],
  },
  {
    name: "Healthcare",
    type: "expense",
    color: "#DDA0DD",
    isSystem: true,
    subcategories: [
      { name: "Medicines" },
      { name: "Doctor Visits" },
      { name: "Lab Tests/Diagnostics" },
      { name: "Health Insurance" },
      { name: "Hospitalization" },
    ],
  },
  {
    name: "Personal Care",
    type: "expense",
    color: "#E17055",
    isSystem: true,
    subcategories: [
      { name: "Salon/Spa" },
      { name: "Cosmetics" },
      { name: "Grooming" },
      { name: "Fitness/Gym" },
      { name: "Skincare" },
      { name: "Hygiene" },
      { name: "Child Care" },
    ],
  },
  {
    name: "Entertainment & Recreation",
    type: "expense",
    color: "#96CEB4",
    isSystem: true,
    subcategories: [
      { name: "Movies" },
      { name: "Streaming/OTT" },
      { name: "Events/Concerts" },
      { name: "Toys/Games" },
      { name: "Kid's Activities" },
    ],
  },
  {
    name: "Shopping",
    type: "expense",
    color: "#5F82E4",
    isSystem: true,
    subcategories: [
      { name: "Clothing/Footwear" },
      { name: "Electronics" },
      { name: "Home Appliances" },
      { name: "Stationery/Books" },
      { name: "Gifts" },
      { name: "Others" },
    ],
  },
  {
    name: "Household",
    type: "expense",
    color: "#62cb38",
    isSystem: true,
    subcategories: [
      { name: "Cleaning Supplies" },
      { name: "Maintenance/Repairs" },
      { name: "Furniture/Appliances" },
      { name: "Rent" },
      { name: "Domestic Help" },
      { name: "Others" },
    ],
  },
  {
    name: "Education",
    type: "expense",
    color: "#a76de9",
    isSystem: true,
    subcategories: [
      { name: "Tuition Fee" },
      { name: "Books & Supplies" },
      { name: "School/College Fee" },
      { name: "Coaching/Training" },
    ],
  },
  {
    name: "Donations & Charity",
    type: "expense",
    color: "#d97e60",
    isSystem: true,
    subcategories: [
      { name: "Temple/Religious" },
      { name: "NGO/Charity" },
      { name: "Others" },
    ],
  },
  {
    name: "Other",
    type: "both",
    color: "#f9c846",
    isSystem: true,
    subcategories: [{ name: "Miscellaneous" }],
  },
];

const seedCategories = async () => {
  try {
    // Check if categories already exist
    const existingCategories = await Category.countDocuments({
      isSystem: true,
    });

    if (existingCategories === 0) {
      await Category.insertMany(defaultCategories);
      console.log("Default categories seeded successfully");
    } else {
      console.log("Default categories already exist");
    }
  } catch (error) {
    console.error("Error seeding categories:", error);
  }
};

module.exports = { seedCategories, defaultCategories };
