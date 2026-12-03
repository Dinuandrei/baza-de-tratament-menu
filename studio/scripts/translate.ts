/**
 * Fills the missing Bulgarian, Serbian and Ukrainian text on every product, using Azure AI
 * Translator.
 *
 *   cd studio
 *   AZURE_TRANSLATOR_KEY=… AZURE_TRANSLATOR_REGION=westeurope \
 *     npx sanity exec scripts/translate.ts --with-user-token
 *
 * Add DRY_RUN=1 to see exactly what would be sent, without calling Azure and
 * without writing anything.
 *
 * Idempotent: a locale is only touched when it is empty or still holds the
 * Romanian text verbatim (see needsTranslation). A real translation is never
 * byte-identical to the source, so re-running never overwrites human work — and
 * the second run is a no-op.
 */
import { getCliClient } from "sanity/cli";
import { BRANDS } from "../../src/lib/translate";
import {
  descriptionHash,
  ingredientsHash,
  nameHash,
  needsTranslation,
  sourceHash,
  TARGET_LOCALES,
} from "../../src/lib/translation-source";
import type { Locale } from "../../src/lib/i18n";

const client = getCliClient({ apiVersion: "2024-03-27" });
const DRY_RUN = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";

// Read the key from ../.env.local (repo root) when it is not already in the
// environment, so the secret never ends up in the shell history. Run this from
// the studio/ directory — the path is relative to it.
try {
  process.loadEnvFile("../.env.local");
} catch {
  // No .env.local yet (or an older Node) — the env vars below still work.
}

/**
 * Both adapters share one contract, so the engine is an env choice.
 * Google Cloud Translation is not an option here: it rejects API keys outright
 * (v2 and v3 both answer 401), so the Google path is Gemini.
 */
const PROVIDER: "azure" | "gemini" =
  process.env.TRANSLATE_PROVIDER === "gemini" ||
  (!process.env.AZURE_TRANSLATOR_KEY &&
    (process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY))
    ? "gemini"
    : "azure";

async function loadTranslator() {
  if (PROVIDER === "gemini") {
    const { translateTexts } = await import("../../src/lib/translate-gemini");
    return translateTexts;
  }
  const { translateTexts } = await import("../../src/lib/translate");
  return translateTexts as (texts: string[], to: string, from?: string) => Promise<string[]>;
}

type Doc = {
  _id: string;
  name?: Partial<Record<Locale, string>>;
  description?: Partial<Record<Locale, string>>;
  ingredients?: Partial<Record<Locale, string[]>>;
  serving?: Partial<Record<Locale, string>>;
  translationSource?: {
    _type?: string;
    hash?: string;
    nameHash?: string;
    descriptionHash?: string;
    ingredientsHash?: string;
    at?: string;
    provider?: string;
    status?: string;
  } | null;
};

type Job = {
  id: string;
  locale: Locale;
  name?: string;
  description?: string;
  ingredients?: string[];
};

const ALL_LOCALES: Locale[] = ["ro", ...TARGET_LOCALES];

type CategoryDoc = {
  _id: string;
  title?: Partial<Record<Locale, string>>;
  note?: Partial<Record<Locale, string>>;
};

type CategoryJob = { id: string; locale: Locale; title?: string; note?: string };

const QUERY = `*[_type == "menuItem"] | order(orderRank asc) {
  _id, name, description, ingredients, serving, translationSource
}`;

const CATEGORY_QUERY = `*[_type == "category"] | order(orderRank asc) { _id, title, note }`;

/** Proper nouns are capitalised; models occasionally render them lowercase. */
const capitalize = (value: string) =>
  value.trim() === "" ? value : value.trim().charAt(0).toUpperCase() + value.trim().slice(1);

/**
 * Portion strings are a number plus a unit ("330 ml", "1 buc"). A machine
 * translator turns them into prose, so the unit is mapped locally instead.
 */
const SERVING_UNITS: Record<Locale, Record<string, string>> = {
  ro: { ml: "ml", g: "g", buc: "buc" },
  en: { ml: "ml", g: "g", buc: "pc" },
  bg: { ml: "мл", g: "г", buc: "бр" },
  sr: { ml: "мл", g: "г", buc: "ком" },
  uk: { ml: "мл", g: "г", buc: "шт" },
};

function servingText(source: string | undefined, locale: Locale): string | undefined {
  const value = (source ?? "").trim();
  if (!value) return undefined;
  const match = value.match(/^(\d+(?:[.,]\d+)?)\s*([A-Za-zăâîșț]+)$/i);
  if (!match) return value;
  const unit = SERVING_UNITS[locale][match[2].toLowerCase()] ?? match[2];
  return `${match[1]} ${unit}`;
}

async function main() {
  const docs = await client.fetch<Doc[]>(QUERY);
  console.log(`${docs.length} products, targets: ${TARGET_LOCALES.join(", ")}`);

  // Names: a document that already carries a name in all five languages was
  // either seeded with brands (identical on purpose) or translated by a human.
  // Record a fingerprint for it instead of translating, so a rename in Studio
  // gets translated later while the approved names stay as they are.
  const adopt = docs.filter(
    (doc) =>
      !doc.translationSource?.nameHash &&
      ALL_LOCALES.every((locale) => (doc.name?.[locale] ?? "").trim() !== ""),
  );

  if (adopt.length > 0 && !DRY_RUN) {
    const transaction = client.transaction();
    for (const doc of adopt) {
      transaction.patch(doc._id, (patch) =>
        patch.set({
          translationSource: {
            ...(doc.translationSource ?? {}),
            _type: "translationSource",
            nameHash: nameHash(doc),
          },
        }),
      );
    }
    await transaction.commit();
    console.log(`Name fingerprints recorded for ${adopt.length} products (no translation).`);
  }

  const jobs: Job[] = [];
  for (const doc of docs) {
    for (const locale of TARGET_LOCALES) {
      const nameMissing = (doc.name?.ro ?? "").trim() !== "" && !(doc.name?.[locale] ?? "").trim();
      const servingMissing =
        (doc.serving?.ro ?? "").trim() !== "" && !(doc.serving?.[locale] ?? "").trim();
      if (!nameMissing && !servingMissing && !needsTranslation(doc, locale)) continue;
      jobs.push({
        id: doc._id,
        locale,
        // Only a genuinely empty name is translated: one that merely equals the
        // Romanian is a brand ("Bucur Lager") and must stay untouched.
        ...(nameMissing ? { name: doc.name?.ro } : {}),
        ...(needsTranslation({ description: doc.description }, locale)
          ? { description: doc.description?.ro }
          : {}),
        ...(needsTranslation({ ingredients: doc.ingredients }, locale)
          ? { ingredients: doc.ingredients?.ro }
          : {}),
      });
    }
  }

  // Categories power the section headings; the product webhook never sees them.
  const categories = await client.fetch<CategoryDoc[]>(CATEGORY_QUERY);
  const categoryJobs: CategoryJob[] = [];
  for (const category of categories) {
    for (const locale of TARGET_LOCALES) {
      const titleMissing =
        (category.title?.ro ?? "").trim() !== "" && !(category.title?.[locale] ?? "").trim();
      const noteSource = category.note?.ro ?? "";
      const note = category.note?.[locale]?.trim() ?? "";
      const noteMissing = noteSource.trim() !== "" && (note === "" || note === noteSource.trim());
      if (!titleMissing && !noteMissing) continue;
      categoryJobs.push({
        id: category._id,
        locale,
        ...(titleMissing ? { title: category.title?.ro } : {}),
        ...(noteMissing ? { note: noteSource } : {}),
      });
    }
  }

  if (jobs.length === 0 && categoryJobs.length === 0) {
    console.log("Nothing to translate — every locale already has real text.");
    return;
  }

  const names = jobs.filter((job) => job.name).length;
  const strings = jobs.filter((job) => job.description).length;
  const lists = jobs.filter((job) => job.ingredients).length;
  const entries = jobs.reduce((sum, job) => sum + (job.ingredients?.length ?? 0), 0);
  console.log(
    `To translate: ${names} names, ${strings} descriptions, ${lists} ingredient lists (${entries} entries), ` +
      `${categoryJobs.length} category fields`,
  );

  if (DRY_RUN) {
    for (const job of jobs.slice(0, 6)) {
      console.log(`\n[dry] ${job.id} -> ${job.locale}`);
      if (job.name) console.log(`  name: ${job.name}`);
      if (job.description) console.log(`  desc: ${job.description}`);
      if (job.ingredients) console.log(`  ing : ${job.ingredients.join(" · ")}`);
    }
    if (jobs.length > 6) console.log(`\n[dry] …and ${jobs.length - 6} more jobs.`);
    for (const job of categoryJobs.slice(0, 4)) {
      console.log(`\n[dry] ${job.id} -> ${job.locale}`);
      if (job.title) console.log(`  title: ${job.title}`);
      if (job.note) console.log(`  note : ${job.note}`);
    }
    if (categoryJobs.length > 4) console.log(`\n[dry] …and ${categoryJobs.length - 4} more category jobs.`);
    console.log(`\nBrands protected from translation: ${BRANDS.length}`);
    console.log("Dry run — nothing was sent, nothing was written.");
    return;
  }

  // One request per locale keeps the batches tight and the retries simple.
  const translateTexts = await loadTranslator();
  console.log(`Provider: ${PROVIDER}`);
  let written = 0;
  for (const locale of TARGET_LOCALES) {
    const localeJobs = jobs.filter((job) => job.locale === locale);
    if (localeJobs.length === 0) continue;

    const named = localeJobs.filter((job) => job.name);
    const nameResults =
      named.length > 0
        ? await translateTexts(named.map((job) => job.name as string), locale)
        : [];

    const descriptions = localeJobs.filter((job) => job.description);
    const descriptionResults = await translateTexts(
      descriptions.map((job) => job.description as string),
      locale,
    );

    const withIngredients = localeJobs.filter((job) => job.ingredients);
    const flat = withIngredients.flatMap((job) => job.ingredients as string[]);
    const flatResults = flat.length > 0 ? await translateTexts(flat, locale) : [];

    // Re-slice the flat results back into per-product lists.
    const listsById = new Map<string, string[]>();
    let cursor = 0;
    for (const job of withIngredients) {
      const count = (job.ingredients as string[]).length;
      listsById.set(job.id, flatResults.slice(cursor, cursor + count));
      cursor += count;
    }

    const patches = new Map<string, Record<string, string | string[]>>();
    const touch = (id: string) => {
      const existing = patches.get(id) ?? {};
      patches.set(id, existing);
      return existing;
    };

    // Write the locale as a PATH (`description.bg`), never by re-sending the whole
    // object. Spreading a snapshot read at the start of the script would write the
    // other locale's old value back and silently undo the previous pass — that is
    // exactly what happened on the first run: sr's patch restored bg to Romanian.
    named.forEach((job, index) => {
      touch(job.id)[`name.${locale}`] = capitalize(nameResults[index] ?? "");
    });

    descriptions.forEach((job, index) => {
      touch(job.id)[`description.${locale}`] = descriptionResults[index];
    });

    for (const [id, list] of listsById) {
      touch(id)[`ingredients.${locale}`] = list;
    }

    // Serving sizes are units, not prose: map them locally, no provider call.
    for (const job of localeJobs) {
      const doc = docs.find((entry) => entry._id === job.id);
      const serving = servingText(doc?.serving?.ro, locale);
      if (serving) touch(job.id)[`serving.${locale}`] = serving;
    }

    const transaction = client.transaction();
    for (const [id, set] of patches) {
      const doc = docs.find((entry) => entry._id === id);
      transaction.patch(id, (patch) =>
        patch.set({
          ...set,
          translationSource: {
            _type: "translationSource",
            hash: sourceHash(doc ?? {}),
            nameHash: nameHash(doc ?? {}),
            // Same per-field fingerprints the webhook uses, so a later publish
            // does not retranslate what this run already did.
            descriptionHash: descriptionHash(doc ?? {}),
            ingredientsHash: ingredientsHash(doc ?? {}),
            at: new Date().toISOString(),
            provider: PROVIDER,
            status: "ok",
          },
        }),
      );
    }

    const result = await transaction.commit({ visibility: "async" });
    written += patches.size;
    console.log(
      `${locale}: ${descriptions.length} descriptions, ${withIngredients.length} lists, ` +
        `${patches.size} products patched` +
        (result?.transactionId ? ` — ${result.transactionId}` : ""),
    );
  }

  console.log(`\nProducts: ${written} documents updated.`);

  written += await translateCategories(categoryJobs, translateTexts);
  console.log(`\nDone. ${written} documents updated in total.`);
}

/**
 * Categories are section headings (title) plus an optional note. They have no
 * translationSource document type, so only the localized paths are written.
 */
async function translateCategories(
  jobs: CategoryJob[],
  translateTexts: (texts: string[], to: Locale, from?: Locale) => Promise<string[]>,
): Promise<number> {
  let written = 0;
  for (const locale of TARGET_LOCALES) {
    const localeJobs = jobs.filter((job) => job.locale === locale);
    if (localeJobs.length === 0) continue;

    const titled = localeJobs.filter((job) => job.title);
    const titleResults =
      titled.length > 0 ? await translateTexts(titled.map((job) => job.title as string), locale) : [];

    const noted = localeJobs.filter((job) => job.note);
    const noteResults =
      noted.length > 0 ? await translateTexts(noted.map((job) => job.note as string), locale) : [];

    const patches = new Map<string, Record<string, string>>();
    const touch = (id: string) => {
      const existing = patches.get(id) ?? {};
      patches.set(id, existing);
      return existing;
    };

    titled.forEach((job, index) => {
      touch(job.id)[`title.${locale}`] = capitalize(titleResults[index] ?? "");
    });
    noted.forEach((job, index) => {
      touch(job.id)[`note.${locale}`] = noteResults[index];
    });

    const transaction = client.transaction();
    for (const [id, set] of patches) transaction.patch(id, (patch) => patch.set(set));
    await transaction.commit({ visibility: "async" });
    written += patches.size;
    console.log(`${locale}: ${patches.size} categories patched`);
  }
  return written;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
