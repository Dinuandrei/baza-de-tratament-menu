import type { Locale } from "@/lib/i18n";

/**
 * Portion sizes ("330 ml", "200 g", "1 buc") are the one localized field that
 * must NOT go through a machine translator: a model happily turns "330 ml" into
 * prose, or keeps an older number it saw in the prompt. So the amount is copied
 * verbatim and only the unit is mapped locally — here, in one place, shared by
 * the publish webhook and the studio backfill script.
 */
export type ServingUnit = "ml" | "g" | "buc";

/** How each language writes the unit on the menu. */
const UNITS: Record<Locale, Record<ServingUnit, string>> = {
  ro: { ml: "ml", g: "g", buc: "buc" },
  en: { ml: "ml", g: "g", buc: "pc" },
  bg: { ml: "мл", g: "г", buc: "бр" },
  sr: { ml: "мл", g: "г", buc: "ком" },
  uk: { ml: "мл", g: "г", buc: "шт" },
};

/**
 * Every spelling that means the same unit. Needed for the comparison, not for
 * the output: an existing "330 мл" against a Romanian "330 ml" is already right
 * and must not be rewritten just because the letters differ.
 */
const ALIASES: Record<ServingUnit, readonly string[]> = {
  ml: ["ml", "мл"],
  g: ["g", "gr", "г", "гр"],
  buc: ["buc", "buc.", "bucata", "bucată", "pc", "pcs", "бр", "бр.", "ком", "шт", "шт."],
};

const UNIT_KEYS = Object.keys(ALIASES) as ServingUnit[];

export type ParsedServing = {
  /** The number exactly as typed, so "0,5 l" keeps its comma. */
  amount: string;
  /** A known unit id, or the raw unit text when it is not one we map. */
  unit: ServingUnit | string;
};

/** "<number><space><unit>" — the shape every portion on the menu has. */
const SERVING = /^(\d+(?:[.,]\d+)?)\s*(\S.*)$/;

export function parseServing(value: string | null | undefined): ParsedServing | null {
  const text = (value ?? "").trim();
  if (text === "") return null;
  const match = text.match(SERVING);
  if (!match) return null;
  const raw = match[2].trim();
  const lookup = raw.toLowerCase();
  return {
    amount: match[1],
    unit: UNIT_KEYS.find((key) => ALIASES[key].includes(lookup)) ?? raw,
  };
}

/** "330" vs "330,0" vs "330.0" are the same portion; the text is the owner's call. */
function comparableAmount(amount: string): string {
  const value = Number(amount.replace(",", "."));
  return Number.isFinite(value) ? String(value) : amount;
}

export function sameServing(a: ParsedServing | null, b: ParsedServing | null): boolean {
  if (!a || !b) return false;
  return comparableAmount(a.amount) === comparableAmount(b.amount) && a.unit === b.unit;
}

/** Same portion, written the way `locale` writes it. Undefined when there is nothing to write. */
export function formatServing(
  source: string | null | undefined,
  locale: Locale,
): string | undefined {
  const text = (source ?? "").trim();
  if (text === "") return undefined;
  const parsed = parseServing(text);
  if (!parsed) return text; // free-form ("un pahar mare"): copy as-is, never guess
  const unit = UNITS[locale][parsed.unit as ServingUnit] ?? parsed.unit;
  return `${parsed.amount} ${unit}`;
}

/**
 * The value to store for one locale, or `undefined` when it must be left alone.
 *
 * This is what makes a portion edit reach all five languages. It rewrites a
 * locale when the amount or the unit really differ from the Romanian source, and
 * also when the spelling belongs to another language — the dataset carried bg/sr
 * "330 ml" next to a correct uk "330 мл", because comparing unit *ids* (ml == мл)
 * cannot see the difference. Either way the rewrite settles: the next run finds
 * exactly what `formatServing` would write and leaves it alone, so the loop the
 * webhook creates terminates by itself, and a hand-written "un pahar" survives.
 */
export function servingPatchFor(
  source: string | null | undefined,
  current: string | null | undefined,
  locale: Locale,
): string | undefined {
  const from = (source ?? "").trim();
  if (from === "") return undefined;
  const wanted = parseServing(from);
  if (!wanted) return undefined; // the source is prose: nothing to derive from it

  const existing = (current ?? "").trim();
  if (existing === "") return formatServing(from, locale);

  const have = parseServing(existing);
  if (!have) return undefined; // a human wrote this locale by hand

  const rendered = formatServing(from, locale);
  if (!sameServing(wanted, have)) return rendered;
  return existing === rendered ? undefined : rendered;
}
