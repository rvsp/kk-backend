const Category = require("../models/Category");
const Joi = require("joi");

const getCategory = async (req, res) => {
  try {
    const categories = await Category.find(
      {},
      { name: 1, type: 1, subcategories: 1, color: 1, type: 1 }
    ).sort({ name: 1 });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

module.exports = {
  getCategory,
};
