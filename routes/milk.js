const express = require("express");
const {
  addMilkEntry,
  getMilkEntries,
  deleteMilkEntry,
  settleMilkForMonth,
  getMilkSettlementStatus,
} = require("../controllers/milkController");
const auth = require("../middleware/auth");
const router = express.Router();

router.use(auth);

router.post("/", addMilkEntry);
router.get("/", getMilkEntries);
router.delete("/:id", deleteMilkEntry);
router.post("/settle", settleMilkForMonth);
router.get("/settlements", getMilkSettlementStatus);

module.exports = router;
