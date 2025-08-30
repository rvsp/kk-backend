const express = require("express");
const { getCategory } = require("../controllers/categoryController");
const auth = require("../middleware/auth");
const router = express.Router();

router.use(auth); // Apply auth middleware to all routes

router.get("/", getCategory);

module.exports = router;
