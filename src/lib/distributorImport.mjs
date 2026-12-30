export const distributorImportHeaders = [
  "distributorCode", "displayName", "erpCustomerName", "territory", "preferredWarehouse",
  "fullName", "mobileNumber", "emailAddress", "role", "loginEnabled", "isActive", "accountIsActive",
];
export const distributorImportLimit = 2000;

const text = (value) => String(value ?? "").trim();
const roles = new Map(["Owner", "Sales operator", "Accounts viewer", "Read only"].map((role) => [role.toLowerCase(), role]));
const accountFields = ["displayName", "erpCustomerName", "territory", "preferredWarehouse", "accountIsActive"];

function booleanValue(value, name, errors, fallback = true) {
  const normalized = text(value).toLowerCase();
  if (!normalized) return fallback;
  if (["true", "1", "yes"].includes(normalized)) return true;
  if (["false", "0", "no"].includes(normalized)) return false;
  errors.push(`${name} must be true or false (yes/no or 1/0 also accepted)`);
  return fallback;
}

export function validateDistributorImport(rows, accounts = [], users = []) {
  const existingCodes = new Set(accounts.map((account) => account.distributorCode));
  const accountCodes = new Map(accounts.map((account) => [String(account._id), account.distributorCode]));
  const seenAccounts = new Map(), seenMobiles = new Set(), seenEmails = new Set();
  return rows.map((raw, index) => {
    const errors = [];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { rowNumber: index + 2, data: {}, errors: ["Invalid row"], action: "Invalid row" };
    }
    const phone = text(raw.mobileNumber || raw.mobile).replace(/[\s()+-]/g, "");
    const mobileNumber = /^(91|0091)\d{10}$/.test(phone) ? phone.slice(-10) : phone;
    const row = {
      displayName: text(raw.displayName || raw.distributorName),
      distributorCode: text(raw.distributorCode).toUpperCase(),
      erpCustomerName: text(raw.erpCustomerName), territory: text(raw.territory),
      preferredWarehouse: text(raw.preferredWarehouse), fullName: text(raw.fullName || raw.ownerName),
      mobileNumber, emailAddress: text(raw.emailAddress || raw.email).toLowerCase(),
      role: roles.get(text(raw.role).toLowerCase()) || text(raw.role) || "Read only",
      loginEnabled: booleanValue(raw.loginEnabled, "loginEnabled", errors),
      isActive: booleanValue(raw.isActive, "isActive", errors),
    };
    // Older templates used isActive for both the account and its user.
    row.accountIsActive = booleanValue(raw.accountIsActive, "accountIsActive", errors, row.isActive);
    if (!row.displayName) errors.push("Distributor name is required");
    if (!row.distributorCode) errors.push("Distributor code is required");
    if (mobileNumber && !/^\d{10}$/.test(mobileNumber)) errors.push("Mobile number must contain 10 digits, optionally prefixed with +91");
    if (!mobileNumber && (row.fullName || row.emailAddress || text(raw.role))) errors.push("Mobile number is required for a distributor user");
    if (row.emailAddress && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.emailAddress)) errors.push("Email is invalid");
    if (!roles.has(row.role.toLowerCase())) errors.push("Role must be Owner, Sales operator, Accounts viewer, or Read only");
    const previous = seenAccounts.get(row.distributorCode);
    if (previous && accountFields.some((field) => previous[field] !== row[field])) errors.push("Account details conflict with another row for this distributor code");
    seenAccounts.set(row.distributorCode, row);
    if (mobileNumber) {
      const mobileKey = `${row.distributorCode}:${mobileNumber}`;
      if (seenMobiles.has(mobileKey)) errors.push("Duplicate user mobile for this distributor in upload");
      seenMobiles.add(mobileKey);
      if (row.emailAddress) {
        const emailKey = `${row.distributorCode}:${row.emailAddress}`;
        if (seenEmails.has(emailKey)) errors.push("Duplicate user email for this distributor in upload");
        seenEmails.add(emailKey);
        if (users.some((user) => accountCodes.get(String(user.distributorAccountId)) === row.distributorCode && text(user.emailAddress).toLowerCase() === row.emailAddress && user.mobileNumber !== mobileNumber)) {
          errors.push("Email already belongs to another user in this distributor account");
        }
      }
    }
    return { rowNumber: index + 2, data: row, errors, action: existingCodes.has(row.distributorCode) ? "Update account" : "Create account" };
  });
}

export function readDistributorSpreadsheet(buffer, XLSX) {
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The file contains no worksheet");
  const range = XLSX.utils.decode_range(sheet["!ref"] || "A1");
  if (range.e.r - range.s.r > distributorImportLimit) throw new Error(`Upload at most ${distributorImportLimit} rows at a time`);
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: true, blankrows: false });
  const headings = (matrix.shift() || []).map((value) => text(value).replace(/^\uFEFF/, ""));
  if (!headings.includes("distributorCode") || !headings.some((value) => ["displayName", "distributorName"].includes(value))) {
    throw new Error("Use the template headers: distributorCode and displayName are required");
  }
  const named = headings.filter(Boolean);
  if (new Set(named).size !== named.length) throw new Error("The file contains duplicate column headers");
  const rows = matrix.map((values) => Object.fromEntries(headings.filter(Boolean).map((key) => [key, values[headings.indexOf(key)] ?? ""])));
  if (!rows.length) throw new Error("The file contains no data rows");
  return rows;
}
