const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
require("dotenv").config();
const { seedCategories } = require("./seeders/defaultCategories");

const app = express();

// Connect to database
connectDB();

// Seeders
seedCategories();

const allowedOrigins = [
  "http://localhost:3000", // Dev frontend
  "https://venki-persl.vercel.app/", // Your Vercel domain
];

app.use(cors());

// Middleware
// app.use(
//   cors({
//     origin: function (origin, callback) {
//       if (!origin || allowedOrigins.includes(origin)) {
//         callback(null, true);
//       } else {
//         callback(new Error("Not allowed by CORS"));
//       }
//     },
//     credentials: true, // if using cookies/auth headers
//   })
// );

app.use(express.json());

// Routes
app.use("/api", require("./routes/pingServer"));
app.use("/api/auth", require("./routes/auth"));
app.use("/api/expenses", require("./routes/expenses"));
app.use("/api/categories", require("./routes/categories"));
app.use("/api/milk", require("./routes/milk"));
app.use("/api/reports", require("./routes/reportRoutes"));
app.use("/api/accounts", require("./routes/accountRoutes"));
app.use(
  "/api/account-transactions",
  require("./routes/accountTransactionRoutes")
);
app.use("/api/dashboard", require("./routes/dashboard"));
app.use("/api/budgets", require("./routes/budgets"));
app.use("/api/trips", require("./routes/trips"));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: "Something went wrong!" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
