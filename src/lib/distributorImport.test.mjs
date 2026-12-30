import test from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { distributorImportHeaders, readDistributorSpreadsheet, validateDistributorImport } from "./distributorImport.mjs";

const account = { distributorCode: "D001", displayName: "Example", accountIsActive: true };
const owner = { ...account, fullName: "Owner", mobileNumber: "9876543210", emailAddress: "owner@example.com", role: "Owner" };

test("Excel template reads accounts, multiple users, and native boolean cells", () => {
  const rows = [owner, { ...owner, fullName: "Sales", mobileNumber: "9876543211", emailAddress: "sales@example.com", role: "Sales operator", isActive: false }, { distributorCode: "D002", displayName: "Account only" }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows, { header: distributorImportHeaders }), "Distributors");
  const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
  const parsed = readDistributorSpreadsheet(buffer, XLSX);
  const validated = validateDistributorImport(parsed);
  assert.equal(validated.length, 3);
  assert.ok(validated.every((row) => row.errors.length === 0));
  assert.equal(validated[1].data.isActive, false);
  assert.equal(validated[1].data.accountIsActive, true);
  assert.equal(validated[2].data.mobileNumber, "");
});

test("CSV handles quoted commas, multiline cells, and BOM", () => {
  const buffer = new TextEncoder().encode('\uFEFFdistributorCode,displayName,territory\r\nD001,"Example, Inc","North\nZone"');
  const parsed = readDistributorSpreadsheet(buffer, XLSX);
  assert.equal(parsed[0].displayName, "Example, Inc");
  assert.equal(parsed[0].territory, "North\nZone");
});

test("invalid or oversized spreadsheets fail before preview", () => {
  assert.throws(() => readDistributorSpreadsheet(new TextEncoder().encode("code,name\nD001,Example"), XLSX), /template headers/);
  assert.throws(() => readDistributorSpreadsheet(new TextEncoder().encode("distributorCode,displayName\n"), XLSX), /no data rows/);
  assert.throws(() => readDistributorSpreadsheet(new TextEncoder().encode("distributorCode,displayName,displayName\nD001,Example,Other"), XLSX), /duplicate column/);
  const csv = "distributorCode,displayName\n" + Array(2001).fill("D001,Example").join("\n");
  assert.throws(() => readDistributorSpreadsheet(new TextEncoder().encode(csv), XLSX), /at most 2000/);
});

test("repeat distributor codes support distinct users but reject conflicting accounts and duplicate identities", () => {
  assert.equal(validateDistributorImport([owner, { ...owner, mobileNumber: "9876543211", emailAddress: "sales@example.com" }])[1].errors.length, 0);
  assert.match(validateDistributorImport([owner, { ...owner, territory: "Different" }])[1].errors.join(";"), /conflict/);
  assert.match(validateDistributorImport([owner, owner])[1].errors.join(";"), /Duplicate user mobile/);
  assert.match(validateDistributorImport([owner, { ...owner, mobileNumber: "9876543211" }])[1].errors.join(";"), /Duplicate user email/);
});

test("existing emails are checked within the distributor and company records provided", () => {
  const accounts = [{ _id: "a1", distributorCode: "D001" }];
  const users = [{ distributorAccountId: "a1", mobileNumber: "9876543211", emailAddress: owner.emailAddress }];
  const result = validateDistributorImport([owner], accounts, users)[0];
  assert.equal(result.action, "Update account");
  assert.match(result.errors.join(";"), /Email already belongs/);
  assert.equal(validateDistributorImport([owner], accounts, [{ ...users[0], mobileNumber: owner.mobileNumber }])[0].errors.length, 0);
});

test("mobile and boolean validation prevents silent truncation or disabling login", () => {
  assert.equal(validateDistributorImport([{ ...owner, mobileNumber: "+91 98765 43210", loginEnabled: " No " }])[0].data.loginEnabled, false);
  assert.equal(validateDistributorImport([{ ...owner, mobileNumber: "+91 98765 43210" }])[0].data.mobileNumber, owner.mobileNumber);
  for (const mobileNumber of ["1234567890123", "987654321x", "1234"]) {
    assert.match(validateDistributorImport([{ ...owner, mobileNumber }])[0].errors.join(";"), /Mobile number/);
  }
  assert.match(validateDistributorImport([{ ...owner, mobileNumber: "" }])[0].errors.join(";"), /Mobile number is required/);
  assert.match(validateDistributorImport([{ ...owner, loginEnabled: "typo" }])[0].errors.join(";"), /loginEnabled must be/);
  assert.match(validateDistributorImport([{ ...owner, role: "Admin" }])[0].errors.join(";"), /Role must be/);
  assert.match(validateDistributorImport([null])[0].errors.join(";"), /Invalid row/);
});
