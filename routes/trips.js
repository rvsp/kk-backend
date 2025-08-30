// routes/trips.js
const express = require("express");
const router = express.Router();
const {
  createTrip,
  deleteTrip,
  exportTripReport,
  getTrip,
  getTripSummary,
  listTrips,
  updateTrip,
} = require("../controllers/tripController");
const auth = require("../middleware/auth"); // your auth middleware

router.use(auth); // protect all routes

router.get("/", listTrips);
router.get("/summary", getTripSummary);
router.get("/:id", getTrip);
router.post("/", createTrip);
router.put("/:id", updateTrip);
router.delete("/:id", deleteTrip);

// // download trip excel
router.get("/:id/report", exportTripReport);

module.exports = router;
