const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail", // Gmail SMTP
  auth: {
    user: process.env.GMAIL_USER, // your gmail
    pass: process.env.GMAIL_PASS, // app password, not actual Gmail password!
  },
});

async function sendLoginAlertMail(to, attempt) {
  const subject = attempt.success
    ? `✅ Login Success - ${attempt.userName}`
    : `❌ Login Failed`;

  const html = `
    <h3>Expense Tracker Login Alert</h3>
    <p><b>User:</b> ${attempt.userName}</p>
    <p><b>Status:</b> ${attempt.success ? "Success" : "Failed"}</p>
    <p><b>Time:</b> ${new Date(attempt.createdAt).toLocaleString()}</p>
    ${
      attempt.location
        ? `
      <p><b>Location Source:</b> ${attempt.location.source || "unknown"}</p>
      <p><b>IP:</b> ${attempt.location.ip || "-"}</p>
      <p><b>Display Name:</b> ${attempt.location.displayName}</p>
      <p><b>Coordinates:</b> ${attempt.location.lat}, ${
            attempt.location.lon
          }</p>
      <p>
      <a
      href ="https://www.openstreetmap.org/?mlat=${attempt.location.lat}&mlon=${
            attempt.location.lon
          }#map=15/${attempt.location.lat}/${attempt.location.lon}"
        target="_blank"
        rel="noreferrer"
        className="text-blue-500 underline text-xs"
      >
        View Map
      </a>
      </p>
    `
        : "<p>No location data available</p>"
    }
  `;

  await transporter.sendMail({
    from: `"Expense Tracker" <${process.env.GMAIL_USER}>`,
    to,
    subject,
    html,
  });
}

module.exports = { sendLoginAlertMail };
