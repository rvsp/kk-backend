const jwt = require("jsonwebtoken");
const axios = require("axios");
const UAParser = require("ua-parser-js");
const Joi = require("joi");
const User = require("../models/User");
const LoginAttempt = require("../models/LoginAttempt");
const Household = require("../models/HouseHold");
const { hasEditPermission } = require("../utils/helpers");
const { sendLoginAlertMail } = require("../utils/mailer");

const reverseGeocode = async (lat, lon) => {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`;
    const { data } = await axios.get(url, {
      headers: { "User-Agent": "YourAppName/1.0" }, // required by OSM
    });
    const cCode = data.address.country_code;

    return {
      city:
        data.address.city || data.address.town || data.address.village || null,
      region: data.address.state || null,
      country: data.address.country || null,
      countryCode: cCode.toUpperCase() || null,
      displayName: data.display_name || null,
      lat,
      lon,
    };
  } catch (err) {
    console.error("Reverse geocode failed:", err.message);
    return { city: null, region: null, country: null, lat, lon };
  }
};

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "1h" });
};

const registerSchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().required(),
  userName: Joi.string().required(),
  password: Joi.string().min(6).required(),
});

const loginSchema = Joi.object({
  userName: Joi.string().required(),
  password: Joi.string(),
  pin: Joi.string(),
  clientLocation: Joi.object().required(),
}).xor("password", "pin");

const register = async (req, res) => {
  try {
    const { error } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: error.details[0].message });
    }

    const { name, userName, email, password } = req.body;

    const existingUserName = await User.findOne({ userName });
    if (existingUserName) {
      return res.status(400).json({ message: "User Name already exists" });
    }

    const existingUserEmail = await User.findOne({ email });
    if (existingUserEmail) {
      return res.status(400).json({ message: "Email is already exists" });
    }

    const user = new User({ name, userName, email, password });
    await user.save();

    const token = generateToken(user._id);
    const household = await Household.findById(user.householdId);

    res.status(201).json({
      message: "User created successfully",
      token,
      user: {
        id: user._id,
        name: user.name,
        userName: user.userName,
        email: user.email,
        role: user.role,
        householdId: user.householdId,
      },
      household,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

const login = async (req, res) => {
  try {
    const { userName, password, clientLocation } = req.body;

    const userAgent = req.headers["user-agent"];
    let ip = req.headers["x-forwarded-for"] || req.connection.remoteAddress;
    if (ip.includes(",")) {
      ip = ip.split(",")[0].trim();
    }
    if (ip.startsWith("::ffff:")) {
      ip = ip.replace("::ffff:", "");
    }

    let locationData = {};
    if (clientLocation || (clientLocation.lat && clientLocation.lon)) {
      locationData = await reverseGeocode(
        clientLocation.lat,
        clientLocation.lon
      );
      locationData.accuracy = clientLocation.accuracy;
    } else {
      // fallback only to lat/lon null if clientLocation not available
      locationData = {
        city: null,
        region: null,
        country: null,
        countryCode: null,
        displayName: null,
        lat: null,
        lon: null,
      };
    }

    // ---- Parse user agent ----
    const parser = new UAParser(userAgent);
    const uaResult = parser.getResult();
    const platformInfo = {
      os: `${uaResult.os.name || ""} ${uaResult.os.version || ""}`.trim(),
      browser: `${uaResult.browser.name || ""} ${
        uaResult.browser.version || ""
      }`.trim(),
      device: uaResult.device.model || "Desktop",
    };

    // ---- Validate input ----
    const { error } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({ message: error.details[0].message });
    }

    const user = await User.findOne({ userName });
    let isMatch = false;
    if (user) {
      isMatch = await user.comparePassword(password);
    }

    // ---- Unauthorized login attempt ----
    if (!user || !isMatch) {
      await LoginAttempt.create({
        householdId: user?.householdId || null,
        userId: user?._id || null,
        userName,
        email: user?.email || null,
        ip,
        location: locationData,
        device: platformInfo,
        note: "Invalid password",
        success: false,
      });

      if (process.env.ADMIN_EMAIL && process.env.GMAIL_PASS) {
        await sendLoginAlertMail(process.env.ADMIN_EMAIL, {
          userName,
          success: false,
          location: {
            ...locationData,
            source: `${platformInfo.os}, ${platformInfo.browser}, ${platformInfo.device}`,
            ip,
          },
          createdAt: new Date(),
        });
      }

      return res.status(400).json({ message: "Invalid Credentials!!" });
    }

    // ---- Successful login ----
    const token = generateToken(user._id);
    const household = await Household.findById(user.householdId);

    await LoginAttempt.create({
      householdId: user.householdId,
      userId: user._id,
      userName,
      email: user.email,
      ip,
      location: locationData,
      device: platformInfo,
      success: true,
    });

    return res.json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        userName: user.userName,
        email: user.email,
        role: user.role,
        householdId: user.householdId,
      },
      household,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const changePassword = async (req, res) => {
  const userId = req.user.id;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ message: "Both fields are required" });
  }
  try {
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch)
      return res.status(400).json({ message: "Incorrect current password" });

    user.password = newPassword;
    await user.save();

    return res.json({ message: "Password updated successfully" });
  } catch (err) {
    console.error("Change password error:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

const getAttempts = async (req, res) => {
  try {
    const { householdId } = req.params;

    // ✅ only admin should see this
    if (!hasEditPermission(req.user.role)) {
      return res.status(403).json({ message: "Permission denied" });
    }

    const attempts = await LoginAttempt.find().sort({ timestamp: -1 }).limit(5);

    res.json(attempts);
  } catch (err) {
    console.error("fetch login attempts error:", err);
    res.status(500).json({ error: "Failed to fetch login attempts" });
  }
};

module.exports = { register, login, changePassword, getAttempts };
