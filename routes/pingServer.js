const express = require("express");
const router = express.Router();

router.get("/", (req, res) => {
  res.status(200).json({ message: "Server is running!" });
});

router.get("/render-test", (req, res) => {
  res.status(200).json({ message: "App Ready!!!" });
});

module.exports = router;
