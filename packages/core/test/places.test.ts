import { describe, expect, it } from "vitest";
import { canonicalPlace, countryOf, rightToWorkCovers } from "../src/index";
import { RIGHT_TO_WORK_CHOICES } from "../src/scoring/places";

describe("right to work (work-eligibility D1)", () => {
  it("EU/EEA covers EU and EEA states, by name or inside a place, and not the UK", () => {
    for (const place of ["Germany", "Norway", "Madrid, Spain", "EU", "Europe", "Liechtenstein"])
      expect(rightToWorkCovers(place, ["EU/EEA"]), place).toBe(true);
    for (const place of ["UK", "United Kingdom", "London, UK", "Switzerland", "US"])
      expect(rightToWorkCovers(place, ["EU/EEA"]), place).toBe(false);
  });

  it("keeps old lists working: EU means EU/EEA", () => {
    expect(rightToWorkCovers("Norway", ["EU"])).toBe(true);
    expect(canonicalPlace("EEA")).toBe("EU/EEA");
  });

  it("covers only listed places", () => {
    expect(rightToWorkCovers("United Kingdom", ["EU/EEA", "UK"])).toBe(true);
    expect(rightToWorkCovers("Switzerland", ["Switzerland"])).toBe(true);
    expect(rightToWorkCovers("Canada", ["EU/EEA", "US"])).toBe(false);
  });

  it("finds the country of a free-text place", () => {
    expect(countryOf("Lisbon, Portugal")).toBe("Portugal");
    expect(countryOf("Valencia, España")).toBe("Spain");
    expect(countryOf("London, United Kingdom")).toBe("UK");
    expect(countryOf("San Francisco, CA")).toBeNull();
    expect(countryOf("Remote")).toBeNull();
  });
});

describe("Switzerland is a right-to-work region (target-companies 2.3)", () => {
  it("is one of the choices in the profile", () => {
    expect(RIGHT_TO_WORK_CHOICES).toContain("Switzerland");
  });
});
