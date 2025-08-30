const express = require("express");
const {
  register,
  login,
  changePassword,
  getAttempts,
} = require("../controllers/authController");
const auth = require("../middleware/auth");
const router = express.Router();

// router.post("/register", register);
router.post("/login", login);
router.post("/change-password", auth, changePassword);
router.get("/attempts", auth, getAttempts);

module.exports = router;
