import { deepStrictEqual, throws } from "node:assert/strict";
import { test } from "node:test";
import { fieldArgs } from "./board_io.ts";

const fields = [
  {
    id: "FS",
    name: "Status",
    options: [
      { id: "T", name: "Todo" },
      { id: "D", name: "Done" },
    ],
  },
  {
    id: "FP",
    name: "Priority",
    options: [
      { id: "C", name: "Critical" },
      { id: "L", name: "Low" },
    ],
  },
  { id: "FD", name: "Due Date" },
];

test("field and option names are checked against the live schema", () => {
  deepStrictEqual(fieldArgs({ field: "Priority", value: "Low" }, fields), [
    "--field-id",
    "FP",
    "--single-select-option-id",
    "L",
  ]);
  deepStrictEqual(fieldArgs({ field: "Priority", value: null }, fields), [
    "--field-id",
    "FP",
    "--clear",
  ]);
  throws(
    () => fieldArgs({ field: "Priority", value: "P0" }, fields),
    /Priority has no "P0". Use: Critical, Low/,
  );
  throws(
    () => fieldArgs({ field: "Signal", value: "Active" }, fields),
    /no single-select field named "Signal".*Use: Status, Priority/,
  );
  throws(
    () => fieldArgs({ field: "Due Date", value: "2026-01-01" }, fields),
    /no single-select field named "Due Date"/,
  );
});
