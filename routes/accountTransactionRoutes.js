const express = require("express");
const router = express.Router();
const {
  createTransaction,
  getAccountTransactions,
  addSalaryTransaction,
  getRecentTransactions,
} = require("../controllers/accountTransactionController");

const auth = require("../middleware/auth");

router.use(auth); // Apply authentication middleware to all routes

router.post("/", createTransaction);
router.get("/", getAccountTransactions);
router.post("/salary", addSalaryTransaction);
router.get("/recent", getRecentTransactions);

module.exports = router;
