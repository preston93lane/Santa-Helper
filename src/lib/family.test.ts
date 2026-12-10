import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanSignup, dayPickToISO } from "./family.ts";

test("family sign-up dates and cleanup", () => {
  assert.equal(dayPickToISO({ month: 3, day: 15, year: null }), "2000-03-15");
  assert.equal(dayPickToISO({ month: 2, day: 29, year: null }), "2000-02-29");
  assert.equal(dayPickToISO({ month: 2, day: 30, year: null }), null);
  assert.equal(dayPickToISO({ month: 11, day: 2, year: 1985 }), "1985-11-02");
  assert.equal(dayPickToISO({ month: 4, day: null, year: null }), null);
  const rows = cleanSignup([
    { name: "  Mary   Lane ", phone: "(555) 123-4567", birthday: { month: 3, day: 15, year: null }, anniversary: { month: null, day: null, year: null } },
    { name: "", phone: "555", birthday: { month: 1, day: 1, year: null }, anniversary: { month: null, day: null, year: null } },
    { name: "Kid", phone: "", birthday: { month: 7, day: 4, year: 2018 }, anniversary: { month: 6, day: 12, year: null } },
  ]);
  assert.deepEqual(rows, [
    { name: "Mary Lane", phone: "5551234567", birthday: "2000-03-15", anniversary: null },
    { name: "Kid", phone: null, birthday: "2018-07-04", anniversary: "2000-06-12" },
  ]);
});
