const ExcelJS = require("exceljs");
const moment = require("moment");
const Trip = require("../models/Trip");
const Expense = require("../models/Expense");
const { addReportHeader, setResponseHeaders } = require("../utils/helpers");

const createTrip = async (req, res) => {
  try {
    const householdId = req.user.householdId;
    const { title, purpose, startDate, endDate, budget, notes } = req.body;
    if (!title || !startDate || !endDate) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const trip = await Trip.create({
      householdId,
      title,
      purpose,
      startDate,
      endDate,
      budget: budget || 0,
      notes: notes || "",
      createdBy: req.user._id,
    });
    res.status(201).json(trip);
  } catch (err) {
    console.error("createTrip error:", err);
    res.status(500).json({ error: "Failed to create trip" });
  }
};

const updateTrip = async (req, res) => {
  try {
    const { id } = req.params;
    const update = req.body;
    const trip = await Trip.findByIdAndUpdate(id, update, { new: true });
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    res.json(trip);
  } catch (err) {
    console.error("updateTrip error:", err);
    res.status(500).json({ error: "Failed to update trip" });
  }
};

const deleteTrip = async (req, res) => {
  try {
    const { id } = req.params;
    await Trip.findByIdAndDelete(id);
    // Optionally: unlink tripId from expenses
    await Expense.updateMany({ tripId: id }, { $set: { tripId: null } });
    res.json({ success: true });
  } catch (err) {
    console.error("deleteTrip error:", err);
    res.status(500).json({ error: "Failed to delete trip" });
  }
};

const listTrips = async (req, res) => {
  try {
    const householdId = req.user.householdId;
    const trips = await Trip.find({ householdId })
      .sort({ startDate: -1 })
      .lean();

    // Get trip IDs
    const tripIds = trips.map((t) => t._id);

    // Fetch expenses for these trips
    const expenses = await Expense.aggregate([
      { $match: { householdId, tripId: { $in: tripIds }, type: "expense" } },
      { $group: { _id: "$tripId", totalSpent: { $sum: "$amount" } } },
    ]);

    // Map expenses to a dictionary for quick lookup
    const expenseMap = expenses.reduce((acc, e) => {
      acc[e._id.toString()] = e.totalSpent;
      return acc;
    }, {});

    // Add spent & remaining to trips
    const tripsWithStats = trips.map((t) => {
      const spent = expenseMap[t._id.toString()] || 0;
      const remaining = (t.budget || 0) - spent;
      return {
        ...t,
        spent,
        remaining,
      };
    });

    res.json(tripsWithStats);
  } catch (err) {
    console.error("listTrips error:", err);
    res.status(500).json({ error: "Failed to fetch trips" });
  }
};

const getTrip = async (req, res) => {
  try {
    const { id } = req.params;
    const trip = await Trip.findById(id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });
    res.json(trip);
  } catch (err) {
    console.error("getTrip error:", err);
    res.status(500).json({ error: "Failed to get trip" });
  }
};

const getTripSummary = async (req, res) => {
  try {
    const householdId = req.user.householdId;
    const month = parseInt(req.query.month);
    const year = parseInt(req.query.year);

    if (!householdId || !month || !year) {
      return res.status(400).json({ error: "Missing required params" });
    }

    const startOfMonth = new Date(year, month - 1, 1);
    const endOfMonth = new Date(year, month, 0, 23, 59, 59);

    // ✅ Proper query object
    const query = {
      householdId,
      // Trip overlaps with the month
      startDate: { $lte: endOfMonth },
      endDate: { $gte: startOfMonth },
    };

    const trips = await Trip.find(query);
    const tripIds = trips.map((t) => t._id);

    const expenses = await Expense.find({
      householdId,
      tripId: { $in: tripIds },
      date: { $gte: startOfMonth, $lte: endOfMonth },
      type: "expense",
    });

    const summary = trips.map((trip) => {
      const spent = expenses
        .filter((e) => e.tripId.toString() === trip._id.toString())
        .reduce((sum, e) => sum + e.amount, 0);
      const remaining = trip.budget - spent;
      const spentPercent =
        trip.budget > 0 ? ((spent / trip.budget) * 100).toFixed(1) : 0;

      let status = "onTrack";
      if (remaining < 0) status = "overBudget";
      else if (trip.budget > 0 && spent / trip.budget >= 0.8)
        status = "nearLimit";

      return {
        tripId: trip._id,
        tripName: trip.title,
        budgeted: trip.budget,
        spent,
        remaining,
        spentPercent,
        status,
        startDate: trip.startDate,
        endDate: trip.endDate,
      };
    });

    res.json(summary);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch trip summary" });
  }
};

const exportTripReport = async (req, res) => {
  try {
    const { id } = req.params;
    const trip = await Trip.findById(id);
    if (!trip) return res.status(404).json({ error: "Trip not found" });

    const expenses = await Expense.find({
      householdId: trip.householdId,
      tripId: trip._id,
    }).populate("accountId", "name");

    if (!expenses.length) {
      return res.status(404).json({ error: "No expenses found" });
    }

    const totalAmount = expenses.reduce((s, e) => s + (e.amount || 0), 0);
    const reportGeneratedAt = moment().format("YYYY-MM-DD HH:mm:ss");
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Trip Report");
    const reportPeriod = `${moment(trip.startDate).format(
      "DD MMM YYYY"
    )} - ${moment(trip.endDate).format("DD MMM YYYY")}`;
    const title = trip.title;

    addReportHeader(sheet, title, reportPeriod, reportGeneratedAt, [
      [`Purpose: ${trip.purpose || "-"}`],
      [`Budget: ${trip.budget ? "₹" + trip.budget.toFixed(2) : "-"}`],
      [`Total Spent: ₹${totalAmount.toFixed(2)}`],
    ]);

    // sheet.addRows([]);

    sheet
      .addRow([
        "SNo",
        "Date",
        "Category",
        "Amount (₹)",
        "Account",
        "Description",
      ])
      .eachCell((cell) => {
        cell.font = { bold: true, color: { argb: "FFFFFFFF" } }; // White text
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FF1F4E78" }, // Dark blue background
        };
        cell.alignment = { vertical: "middle", horizontal: "center" };
      });

    // add data rows
    expenses.forEach((e, i) => {
      sheet.addRow([
        i + 1,
        moment(e.date).format("DD-MM-YYYY"),
        e.category || e.type || "-",
        e.amount ? e.amount.toFixed(2) : "0.00",
        e.accountId?.name || "-",
        e.description || e.note || "-",
      ]);
    });

    sheet.eachRow((row) => (row.height = 18));

    setResponseHeaders(res, `${trip.title}_Trip_Report.xlsx`);
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("exportTripReport error:", err);
    res.status(500).json({ error: "Failed to generate trip report" });
  }
};

module.exports = {
  createTrip,
  updateTrip,
  deleteTrip,
  listTrips,
  getTrip,
  getTripSummary,
  exportTripReport,
};
