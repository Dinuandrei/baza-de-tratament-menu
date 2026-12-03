export const locales = ["ro", "en", "bg", "sr", "uk"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ro";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** How each language names itself on the picker. */
export const localeLabels: Record<Locale, string> = {
  ro: "Română",
  en: "English",
  bg: "Български",
  sr: "Српски",
  uk: "Українська",
};

/** Native <html lang> / hreflang codes. */
export const localeHtmlLang: Record<Locale, string> = {
  ro: "ro",
  en: "en",
  bg: "bg",
  sr: "sr",
  uk: "uk",
};

export const t = {
  chooseLanguage: {
    ro: "Alege limba",
    en: "Choose language",
    bg: "Изберете език",
    sr: "Изаберите језик",
    uk: "Оберіть мову",
  },
  seeMenu: {
    ro: "Vezi meniul",
    en: "See the menu",
    bg: "Вижте менюто",
    sr: "Погледајте мени",
    uk: "Переглянути меню",
  },
  continueAs: {
    ro: "Continuă",
    en: "Continue",
    bg: "Продължи",
    sr: "Настави",
    uk: "Продовжити",
  },
  menu: {
    ro: "Meniul",
    en: "Menu",
    bg: "Меню",
    sr: "Мени",
    uk: "Меню",
  },
  language: {
    ro: "Limba",
    en: "Language",
    bg: "Език",
    sr: "Језик",
    uk: "Мова",
  },
  /** <meta name="description"> — Romanian used to leak into every locale. */
  metaDescription: {
    ro: "Meniul digital #baza_de_tratament: cafea, băuturi calde, long drinks, bere și mâncare. Cinci limbi, prețuri cu TVA inclus.",
    en: "The #baza_de_tratament digital menu: coffee, hot drinks, long drinks, beer and food. Five languages, VAT-inclusive prices.",
    bg: "Дигиталното меню на #baza_de_tratament: кафе, топли напитки, лонг дринкове, бира и храна. Пет езика, цени с включено ДДС.",
    sr: "Дигитални мени #baza_de_tratament: кафа, топли напици, лонг дринкови, пиво и храна. Пет језика, цене са укљученим ПДВ-ом.",
    uk: "Цифрове меню #baza_de_tratament: кава, гарячі напої, лонг-дрінки, пиво та їжа. П'ять мов, ціни з ПДВ.",
  },
  /** Landmark name for the language switcher, so a screen reader hears it per locale. */
  languageLabel: {
    ro: "Limba meniului",
    en: "Menu language",
    bg: "Език на менюто",
    sr: "Језик менија",
    uk: "Мова меню",
  },
  pricesNote: {
    ro: "Prețurile sunt în lei, cu TVA inclus.",
    en: "Prices are in lei (RON), VAT included.",
    bg: "Цените са в леи (RON), с включено ДДС.",
    sr: "Цене су у лејима (RON), са укљученим ПДВ-ом.",
    uk: "Ціни в леях (RON), з ПДВ.",
  },
  priceOnRequest: {
    ro: "preț la cerut",
    en: "ask",
    bg: "при заявка",
    sr: "на упит",
    uk: "на запит",
  },
  details: {
    ro: "Vezi detalii",
    en: "See details",
    bg: "Вижте детайли",
    sr: "Види детаље",
    uk: "Детальніше",
  },
  close: {
    ro: "Închide",
    en: "Close",
    bg: "Затвори",
    sr: "Затвори",
    uk: "Закрити",
  },
  back: {
    ro: "Schimbă limba",
    en: "Change language",
    bg: "Смяна на езика",
    sr: "Промени језик",
    uk: "Змінити мову",
  },
  na: {
    ro: "fără alcool",
    en: "no alcohol",
    bg: "безалкохолно",
    sr: "без алкохола",
    uk: "безалкогольне",
  },
  spicy: {
    ro: "picant",
    en: "spicy",
    bg: "лютиво",
    sr: "љуто",
    uk: "гостре",
  },
  ingredients: {
    ro: "Ingrediente",
    en: "Ingredients",
    bg: "Съставки",
    sr: "Састојци",
    uk: "Інгредієнти",
  },
  noIngredients: {
    ro: "Nu există ingrediente listate.",
    en: "No ingredients listed.",
    bg: "Няма посочени съставки.",
    sr: "Нема наведених састојака.",
    uk: "Інгредієнти не вказані.",
  },
  allergens: {
    ro: "Alergeni",
    en: "Allergens",
    bg: "Алергени",
    sr: "Алергени",
    uk: "Алергени",
  },
  noAllergens: {
    ro: "Nu conține alergeni cunoscuți.",
    en: "Does not contain known allergens.",
    bg: "Не съдържа известни алергени.",
    sr: "Не садржи познате алергене.",
    uk: "Не містить відомих алергенів.",
  },
  nutrition: {
    ro: "Valori nutriționale",
    en: "Nutritional values",
    bg: "Хранителни стойности",
    sr: "Нутритивне вредности",
    uk: "Харчова цінність",
  },
  noNutrition: {
    ro: "Nu există informații nutriționale.",
    en: "No nutritional information available.",
    bg: "Няма информация за хранителните стойности.",
    sr: "Нема података о нутритивним вредностима.",
    uk: "Немає інформації про харчову цінність.",
  },
  calories: {
    ro: "Calorii",
    en: "Calories",
    bg: "Калории",
    sr: "Калорије",
    uk: "Калорії",
  },
  fat: {
    ro: "Grăsimi",
    en: "Fat",
    bg: "Мазнини",
    sr: "Масти",
    uk: "Жири",
  },
  saturatedFat: {
    ro: "din care saturate",
    en: "of which saturates",
    bg: "от които наситени",
    sr: "од чега засићене",
    uk: "з них насичені",
  },
  carbohydrates: {
    ro: "Carbohidrați",
    en: "Carbohydrates",
    bg: "Въглехидрати",
    sr: "Угљени хидрати",
    uk: "Вуглеводи",
  },
  sugar: {
    ro: "din care zaharuri",
    en: "of which sugars",
    bg: "от които захари",
    sr: "од чега шећери",
    uk: "з них цукри",
  },
  protein: {
    ro: "Proteine",
    en: "Protein",
    bg: "Белтъци",
    sr: "Протеини",
    uk: "Білки",
  },
  salt: {
    ro: "Sare",
    en: "Salt",
    bg: "Сол",
    sr: "Со",
    uk: "Сіль",
  },
  serving: {
    ro: "Porție",
    en: "Serving",
    bg: "Порция",
    sr: "Порција",
    uk: "Порція",
  },
  abv: {
    ro: "Alcool",
    en: "Alcohol",
    bg: "Алкохол",
    sr: "Алкохол",
    uk: "Алкоголь",
  },
  perServing: {
    ro: "valori per porție",
    en: "per serving",
    bg: "за порция",
    sr: "по порцији",
    uk: "на порцію",
  },
  allergenNote: {
    ro: "Spune personalului dacă ai o alergie — preparatele se fac în aceeași bucătărie.",
    en: "Tell the staff about any allergy — dishes are prepared in the same kitchen.",
    bg: "Уведомете персонала при алергия — храната се приготвя в обща кухня.",
    sr: "Обавестите особље о алергијама — јела се припремају у истој кухињи.",
    uk: "Повідомте персоналу про алергію — страви готують на спільній кухні.",
  },
} satisfies Record<string, Record<Locale, string>>;
