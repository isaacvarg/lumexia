import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { coaFooterLines, resolveCoaCompany } from "./branding";

const base = {
  name: "Base Co",
  phone: "555-0100",
  email: "base@example.com",
  addressStreet1: "1 Base St",
  addressStreet2: "Unit 2",
  addressCity: "Basetown",
  addressState: "CA",
  addressZipcode: "90001",
};

describe("COA branding", () => {
  it("uses the company details when no COA details are set", () => {
    const company = resolveCoaCompany({ ...base, coaName: "", coaPhone: "  " });
    assert.deepEqual(company, base);
    assert.deepEqual(coaFooterLines(company), [
      "Base Co | 1 Base St Unit 2, Basetown, CA 90001",
      "555-0100 | base@example.com",
    ]);
  });

  it("never mixes company details into a COA override", () => {
    const company = resolveCoaCompany({ ...base, coaName: "Other Co", coaEmail: "qa@other.example" });
    assert.deepEqual(coaFooterLines(company), ["Other Co", "qa@other.example"]);
  });

  it("prints no footer lines when nothing is configured", () => {
    assert.deepEqual(coaFooterLines(resolveCoaCompany({})), []);
  });
});
