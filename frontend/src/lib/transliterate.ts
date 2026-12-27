import Sanscript from "@indic-transliteration/sanscript";

const SCRIPTS: Record<string, string> = {
  as: "assamese",
  bn: "bengali",
  gu: "gujarati",
  hi: "devanagari",
  kn: "kannada",
  ml: "malayalam",
  mr: "devanagari",
  ne: "devanagari",
  or: "oriya",
  pa: "gurmukhi",
  sa: "devanagari",
  si: "sinhala",
  ta: "tamil",
  te: "telugu",
};

/** Not Urdu: its spelling leaves out vowels, so letters cannot simply be exchanged. */
export const canTransliterate = (languageCode: string) => Object.hasOwn(SCRIPTS, languageCode);

/** Languages that usually drop the final "a" sound: "bhaarat" is भारत, not भारत्. */
const DROPS_FINAL_A = new Set(["as", "bn", "gu", "hi", "mr", "ne", "or", "pa"]);

/** Turns a word typed in English letters into the language's script, or returns null if it does not apply. */
export function transliterate(word: string, languageCode: string): string | null {
  const script = SCRIPTS[languageCode];
  const [, letters, punctuation] = word.match(/^([a-z]+)([.,!?;:)"']*)$/i) ?? [];
  if (!script || !letters) return null;

  // Capitals inside a word pick a different sound (T is ट, t is त). A capital first letter is just habit.
  let roman = letters[0].toLowerCase() + letters.slice(1);
  if (DROPS_FINAL_A.has(languageCode)) {
    // People type "mera" and "hindi" for the long final vowels in मेरा and हिन्दी.
    if (/[^aeiou]a$/i.test(roman)) roman = `${roman.slice(0, -1)}A`;
    else if (/[^aeiou]i$/i.test(roman)) roman = `${roman.slice(0, -1)}I`;
    else if (/[^aeiou]$/i.test(roman)) roman += "a";
  }
  const result = Sanscript.t(roman, "itrans", script);
  // Letters without an equivalent are left as they are; a half-converted word helps nobody.
  return /[a-z]/i.test(result) ? null : result + punctuation;
}
