const hasEditPermission = (role) => ["admin", "editor"].includes(role);

const addReportHeader = (sheet, title, period, generatedAt, extraInfo = []) => {
  sheet.addRow([title]).font = { bold: true };
  sheet.addRow(["Time Period:", period]);
  sheet.addRow(["Report Generated At:", generatedAt]);

  extraInfo.forEach(([label, value]) => sheet.addRow([label, value]));

  sheet.addRow([]); // gap before table
};

const setResponseHeaders = (res, filename) => {
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename=${filename}`);
};

module.exports = { hasEditPermission, addReportHeader, setResponseHeaders };
