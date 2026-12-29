import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { formatDate, formatMonthYear } from "./utils";

const originalTimeZone = process.env.TZ;

beforeAll(() => {
  process.env.TZ = "America/Denver";
});

afterAll(() => {
  if (originalTimeZone === undefined) {
    delete process.env.TZ;
  } else {
    process.env.TZ = originalTimeZone;
  }
});

describe("absolute date formatting", () => {
  it("keeps activity dates on their UTC calendar day across server and client", () => {
    expect(formatDate("2026-12-29T01:00:00.000Z")).toBe("Dec 29, 2026");
  });

  it("keeps month labels on their UTC month across server and client", () => {
    expect(formatMonthYear("2026-01-01T01:00:00.000Z")).toBe("Jan 2026");
  });
});
