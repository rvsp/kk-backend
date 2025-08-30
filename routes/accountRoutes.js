const express = require("express");
const {
  createAccount,
  getAccounts,
  getAccountConsolidatedSummary,
  // deleteAccount,
} = require("../controllers/accountController");
const auth = require("../middleware/auth");

const router = express.Router();

router.use(auth); // Apply auth middleware to all routes

router.get("/", getAccounts);
router.post("/", createAccount);
router.get("/acc-consolidated", getAccountConsolidatedSummary);
// router.delete("/:id", deleteAccount);

module.exports = router;
