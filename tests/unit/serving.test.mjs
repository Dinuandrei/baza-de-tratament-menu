/**
 * Portion sizes across the five languages.
 *
 * The rule under test: the amount comes from the Romanian field and the unit is
 * mapped locally, so changing "200 ml" to "330 ml" in the Studio must reach
 * every language — and a value that is already right must not be rewritten.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatServing, parseServing, sameServing, servingPatchFor } from "@/lib/serving";
import { locales } from "@/lib/i18n";

describe("parseServing", () => {
  it("splits the amount from the unit", () => {
    assert.deepEqual(parseServing("330 ml"), { amount: "330", unit: "ml" });
    assert.deepEqual(parseServing("330ml"), { amount: "330", unit: "ml" });
    assert.deepEqual(parseServing("  200 g  "), { amount: "200", unit: "g" });
  });

  it("knows the translated spellings of the same unit", () => {
    assert.equal(parseServing("330 мл")?.unit, "ml");
    assert.equal(parseServing("200 г")?.unit, "g");
    for (const spelling of ["1 buc", "1 шт", "1 ком", "1 бр", "1 pc"]) {
      assert.equal(parseServing(spelling)?.unit, "buc", spelling);
    }
  });

  it("keeps the amount as typed", () => {
    assert.equal(parseServing("0,5 l")?.amount, "0,5");
    assert.equal(parseServing("0.5 l")?.amount, "0.5");
  });

  it("returns null for text with no portion in it", () => {
    for (const value of ["", "   ", null, undefined, "un pahar mare", "ml 330"]) {
      assert.equal(parseServing(value), null, String(value));
    }
  });
});

describe("formatServing", () => {
  it("writes the unit in the target language", () => {
    assert.equal(formatServing("330 ml", "ro"), "330 ml");
    assert.equal(formatServing("330 ml", "en"), "330 ml");
    assert.equal(formatServing("330 ml", "bg"), "330 мл");
    assert.equal(formatServing("330 ml", "sr"), "330 мл");
    assert.equal(formatServing("330 ml", "uk"), "330 мл");
    assert.equal(formatServing("1 buc", "uk"), "1 шт");
    assert.equal(formatServing("1 buc", "en"), "1 pc");
    assert.equal(formatServing("200 g", "bg"), "200 г");
  });

  it("leaves an unmapped unit and a free-form portion alone", () => {
    assert.equal(formatServing("0,5 l", "uk"), "0,5 l");
    assert.equal(formatServing("un pahar mare", "uk"), "un pahar mare");
  });

  it("has nothing to write when the source is empty", () => {
    assert.equal(formatServing("", "uk"), undefined);
    assert.equal(formatServing(null, "uk"), undefined);
  });
});

describe("sameServing", () => {
  it("ignores the spelling of the unit and the form of the number", () => {
    assert.equal(sameServing(parseServing("330 ml"), parseServing("330 мл")), true);
    assert.equal(sameServing(parseServing("330 ml"), parseServing("330,0 ml")), true);
  });

  it("notices a different amount or a different unit", () => {
    assert.equal(sameServing(parseServing("330 ml"), parseServing("200 мл")), false);
    assert.equal(sameServing(parseServing("120 ml"), parseServing("120 г")), false);
    assert.equal(sameServing(parseServing("330 ml"), null), false);
  });
});

describe("servingPatchFor", () => {
  it("fills a locale that has no portion yet", () => {
    assert.equal(servingPatchFor("330 ml", undefined, "uk"), "330 мл");
    assert.equal(servingPatchFor("330 ml", "   ", "uk"), "330 мл");
  });

  it("repairs a stale value — the reported bug (330 ml in ro, 200 мл in uk)", () => {
    assert.equal(servingPatchFor("330 ml", "200 мл", "uk"), "330 мл");
    assert.equal(servingPatchFor("330 ml", "200 ml", "en"), "330 ml");
  });

  it("rewrites when only the unit changed", () => {
    assert.equal(servingPatchFor("120 g", "120 мл", "uk"), "120 г");
  });

  it("does not touch a value that is already correct", () => {
    assert.equal(servingPatchFor("330 ml", "330 мл", "uk"), undefined);
    assert.equal(servingPatchFor("330 ml", "330 ml", "en"), undefined);
  });

  it("rewrites a unit written in the wrong script, then stays quiet", () => {
    // The live dataset carried bg/sr "330 ml" beside a correct uk "330 мл": the
    // amount matched, so comparing unit ids said "done" and the menu showed two
    // spellings of the same portion depending on the language.
    assert.equal(servingPatchFor("330 ml", "330 ml", "bg"), "330 мл");
    assert.equal(servingPatchFor("330 ml", "330 ml", "sr"), "330 мл");
    assert.equal(servingPatchFor("1 buc", "1 buc", "en"), "1 pc");
    assert.equal(servingPatchFor("1 buc", "1 buc", "bg"), "1 бр");
    // Spacing too: "330ml" is what one document still has.
    assert.equal(servingPatchFor("330 ml", "330ml", "ro"), "330 ml");
    assert.equal(servingPatchFor("330 ml", "330ml", "en"), "330 ml");
    // ...and the second pass is a no-op, or the webhook would loop forever.
    assert.equal(servingPatchFor("330 ml", "330 мл", "bg"), undefined);
  });

  it("never rewrites a hand-written portion", () => {
    assert.equal(servingPatchFor("330 ml", "o cană mare", "ro"), undefined);
  });

  it("does nothing without a Romanian source", () => {
    assert.equal(servingPatchFor("", "200 мл", "uk"), undefined);
    assert.equal(servingPatchFor(undefined, "200 мл", "uk"), undefined);
    assert.equal(servingPatchFor("un pahar", "200 мл", "uk"), undefined);
  });

  it("is stable: applying its own result is a no-op", () => {
    // The webhook writes its own output, which triggers the webhook again. If the
    // second pass produced a different string the loop would never settle.
    for (const locale of locales) {
      const once = servingPatchFor("330 ml", "200 мл", locale);
      assert.equal(servingPatchFor("330 ml", once, locale), undefined, locale);
    }
  });
});
