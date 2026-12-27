import { create } from "zustand";

export interface Language {
  code: string;
  /** In English, for the AI model. */
  name: string;
  /** As its own speakers write it, for menus. */
  nativeName: string;
  /** For dates, best first. Browsers do not know every language. */
  locales: string[];
}

/** English text → the same text in the chosen language. Empty for English. */
export type Messages = Record<string, string>;

const language = (code: string, name: string, nativeName: string, locales = [`${code}-IN`]): Language => ({
  code,
  name,
  nativeName,
  locales: locales.map((locale) => `${locale}-u-nu-latn`), // The same digits everywhere in the app
});

export const LANGUAGES = [
  language("en-IN", "English", "English", ["en-IN"]),
  language("as", "Assamese", "অসমীয়া"),
  language("bn", "Bengali", "বাংলা"),
  language("gu", "Gujarati", "ગુજરાતી"),
  language("hi", "Hindi", "हिन्दी"),
  language("kn", "Kannada", "ಕನ್ನಡ"),
  language("ml", "Malayalam", "മലയാളം"),
  language("mr", "Marathi", "मराठी"),
  language("ne", "Nepali", "नेपाली", ["ne-NP"]),
  language("or", "Odia", "ଓଡ଼ିଆ"),
  language("pa", "Punjabi", "ਪੰਜਾਬੀ"),
  language("sa", "Sanskrit", "संस्कृतम्", ["sa-IN", "hi-IN"]),
  language("si", "Sinhala", "සිංහල", ["si-LK"]),
  language("ta", "Tamil", "தமிழ்"),
  language("te", "Telugu", "తెలుగు"),
  language("ur", "Urdu", "اردو", ["ur-IN", "ur-PK"]),
];

export const LANGUAGE_COOKIE = "bharatdocs-language";
export const findLanguage = (code?: string) => LANGUAGES.find((one) => one.code === code) ?? LANGUAGES[0];
export const direction = ({ code }: Language) => (code === "ur" ? "rtl" : "ltr");
export const htmlLanguage = ({ code }: Language) => code.split("-")[0];

/** Each language is its own file, downloaded only when it is chosen. */
export const loadMessages = async ({ code }: Language): Promise<Messages> =>
  code === "en-IN" ? {} : (await import(`../translations/${code}.json`)).default;

export interface LanguageState {
  language: Language;
  messages: Messages;
}

/** One choice for the whole app: the words on screen, and what typing in a document turns into. */
export const useLanguageStore = create<LanguageState>(() => ({ language: LANGUAGES[0], messages: {} }));

let latest = "";
export async function setLanguage(language: Language) {
  latest = language.code;
  const messages = await loadMessages(language);
  if (latest !== language.code) return; // Another one was chosen in the meantime.
  document.cookie = `${LANGUAGE_COOKIE}=${language.code}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = htmlLanguage(language);
  document.documentElement.dir = direction(language);
  useLanguageStore.setState({ language, messages });
}
