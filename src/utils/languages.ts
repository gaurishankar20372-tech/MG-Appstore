export interface WorldLanguage {
  code: string;
  name: string;
  nativeName: string;
  dir: "ltr" | "rtl";
  region: string;
}

export const WORLD_LANGUAGES: WorldLanguage[] = [
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", dir: "ltr", region: "India" },
  { code: "en", name: "English", nativeName: "English", dir: "ltr", region: "Global" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", dir: "ltr", region: "India & Asia" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", dir: "ltr", region: "India" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", dir: "ltr", region: "India" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", dir: "ltr", region: "India" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", dir: "ltr", region: "India" },
  { code: "ur", name: "Urdu", nativeName: "اردو", dir: "rtl", region: "India & Asia" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ", dir: "ltr", region: "India" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", dir: "ltr", region: "India" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", dir: "ltr", region: "India" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ", dir: "ltr", region: "India" },
  { code: "as", name: "Assamese", nativeName: "অসমীয়া", dir: "ltr", region: "India" },
  { code: "ne", name: "Nepali", nativeName: "नेपाली", dir: "ltr", region: "India & Asia" },
  { code: "sa", name: "Sanskrit", nativeName: "संस्कृतम्", dir: "ltr", region: "India" },
  { code: "sd", name: "Sindhi", nativeName: "سنڌي", dir: "rtl", region: "India & Asia" },
  { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr", region: "Europe & Americas" },
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr", region: "Europe & Global" },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl", region: "Middle East & Africa" },
  { code: "pt", name: "Portuguese", nativeName: "Português", dir: "ltr", region: "Europe & Americas" },
  { code: "de", name: "German", nativeName: "Deutsch", dir: "ltr", region: "Europe" },
  { code: "ru", name: "Russian", nativeName: "Русский", dir: "ltr", region: "Europe & Asia" },
  { code: "ja", name: "Japanese", nativeName: "日本語", dir: "ltr", region: "Asia" },
  { code: "ko", name: "Korean", nativeName: "한국어", dir: "ltr", region: "Asia" },
  { code: "zh-CN", name: "Chinese (Simplified)", nativeName: "简体中文", dir: "ltr", region: "Asia" },
  { code: "zh-TW", name: "Chinese (Traditional)", nativeName: "繁體中文", dir: "ltr", region: "Asia" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", dir: "ltr", region: "Asia" },
  { code: "ms", name: "Malay", nativeName: "Bahasa Melayu", dir: "ltr", region: "Asia" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe", dir: "ltr", region: "Europe & Middle East" },
  { code: "it", name: "Italian", nativeName: "Italiano", dir: "ltr", region: "Europe" },
  { code: "fa", name: "Persian", nativeName: "فارسی", dir: "rtl", region: "Middle East" },
  { code: "th", name: "Thai", nativeName: "ไทย", dir: "ltr", region: "Asia" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", dir: "ltr", region: "Asia" },
  { code: "tl", name: "Filipino / Tagalog", nativeName: "Filipino", dir: "ltr", region: "Asia" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands", dir: "ltr", region: "Europe" },
  { code: "pl", name: "Polish", nativeName: "Polski", dir: "ltr", region: "Europe" },
  { code: "uk", name: "Ukrainian", nativeName: "Українська", dir: "ltr", region: "Europe" },
  { code: "sv", name: "Swedish", nativeName: "Svenska", dir: "ltr", region: "Europe" },
  { code: "no", name: "Norwegian", nativeName: "Norsk", dir: "ltr", region: "Europe" },
  { code: "da", name: "Danish", nativeName: "Dansk", dir: "ltr", region: "Europe" },
  { code: "fi", name: "Finnish", nativeName: "Suomi", dir: "ltr", region: "Europe" },
  { code: "el", name: "Greek", nativeName: "Ελληνικά", dir: "ltr", region: "Europe" },
  { code: "he", name: "Hebrew", nativeName: "עברית", dir: "rtl", region: "Middle East" },
  { code: "cs", name: "Czech", nativeName: "Čeština", dir: "ltr", region: "Europe" },
  { code: "ro", name: "Romanian", nativeName: "Română", dir: "ltr", region: "Europe" },
  { code: "hu", name: "Hungarian", nativeName: "Magyar", dir: "ltr", region: "Europe" },
  { code: "bg", name: "Bulgarian", nativeName: "Български", dir: "ltr", region: "Europe" },
  { code: "sk", name: "Slovak", nativeName: "Slovenčina", dir: "ltr", region: "Europe" },
  { code: "hr", name: "Croatian", nativeName: "Hrvatski", dir: "ltr", region: "Europe" },
  { code: "sr", name: "Serbian", nativeName: "Српски", dir: "ltr", region: "Europe" },
  { code: "sl", name: "Slovenian", nativeName: "Slovenščina", dir: "ltr", region: "Europe" },
  { code: "lt", name: "Lithuanian", nativeName: "Lietuvių", dir: "ltr", region: "Europe" },
  { code: "lv", name: "Latvian", nativeName: "Latviešu", dir: "ltr", region: "Europe" },
  { code: "et", name: "Estonian", nativeName: "Eesti", dir: "ltr", region: "Europe" },
  { code: "ca", name: "Catalan", nativeName: "Català", dir: "ltr", region: "Europe" },
  { code: "gl", name: "Galician", nativeName: "Galego", dir: "ltr", region: "Europe" },
  { code: "eu", name: "Basque", nativeName: "Euskara", dir: "ltr", region: "Europe" },
  { code: "ga", name: "Irish", nativeName: "Gaeilge", dir: "ltr", region: "Europe" },
  { code: "cy", name: "Welsh", nativeName: "Cymraeg", dir: "ltr", region: "Europe" },
  { code: "is", name: "Icelandic", nativeName: "Íslenska", dir: "ltr", region: "Europe" },
  { code: "sq", name: "Albanian", nativeName: "Shqip", dir: "ltr", region: "Europe" },
  { code: "mk", name: "Macedonian", nativeName: "Македонски", dir: "ltr", region: "Europe" },
  { code: "bs", name: "Bosnian", nativeName: "Bosanski", dir: "ltr", region: "Europe" },
  { code: "be", name: "Belarusian", nativeName: "Беларуская", dir: "ltr", region: "Europe" },
  { code: "ka", name: "Georgian", nativeName: "ქართული", dir: "ltr", region: "Europe & Asia" },
  { code: "hy", name: "Armenian", nativeName: "Հայերեն", dir: "ltr", region: "Europe & Asia" },
  { code: "az", name: "Azerbaijani", nativeName: "Azərbaycan", dir: "ltr", region: "Asia" },
  { code: "kk", name: "Kazakh", nativeName: "Қазақша", dir: "ltr", region: "Asia" },
  { code: "uz", name: "Uzbek", nativeName: "Oʻzbek", dir: "ltr", region: "Asia" },
  { code: "ky", name: "Kyrgyz", nativeName: "Кыргызча", dir: "ltr", region: "Asia" },
  { code: "tg", name: "Tajik", nativeName: "Тоҷикӣ", dir: "ltr", region: "Asia" },
  { code: "tk", name: "Turkmen", nativeName: "Türkmen", dir: "ltr", region: "Asia" },
  { code: "mn", name: "Mongolian", nativeName: "Монгол", dir: "ltr", region: "Asia" },
  { code: "si", name: "Sinhala", nativeName: "සිංහල", dir: "ltr", region: "Asia" },
  { code: "my", name: "Burmese", nativeName: "မြန်မာ", dir: "ltr", region: "Asia" },
  { code: "km", name: "Khmer", nativeName: "ខ្មែរ", dir: "ltr", region: "Asia" },
  { code: "lo", name: "Lao", nativeName: "ລາວ", dir: "ltr", region: "Asia" },
  { code: "ps", name: "Pashto", nativeName: "پښتو", dir: "rtl", region: "Asia" },
  { code: "ku", name: "Kurdish", nativeName: "Kurdî", dir: "ltr", region: "Middle East" },
  { code: "sw", name: "Swahili", nativeName: "Kiswahili", dir: "ltr", region: "Africa" },
  { code: "am", name: "Amharic", nativeName: "አማርኛ", dir: "ltr", region: "Africa" },
  { code: "ha", name: "Hausa", nativeName: "Hausa", dir: "ltr", region: "Africa" },
  { code: "yo", name: "Yoruba", nativeName: "Yorùbá", dir: "ltr", region: "Africa" },
  { code: "ig", name: "Igbo", nativeName: "Igbo", dir: "ltr", region: "Africa" },
  { code: "zu", name: "Zulu", nativeName: "isiZulu", dir: "ltr", region: "Africa" },
  { code: "xh", name: "Xhosa", nativeName: "isiXhosa", dir: "ltr", region: "Africa" },
  { code: "af", name: "Afrikaans", nativeName: "Afrikaans", dir: "ltr", region: "Africa" },
  { code: "so", name: "Somali", nativeName: "Soomaali", dir: "ltr", region: "Africa" },
  { code: "mg", name: "Malagasy", nativeName: "Malagasy", dir: "ltr", region: "Africa" },
  { code: "rw", name: "Kinyarwanda", nativeName: "Ikinyarwanda", dir: "ltr", region: "Africa" },
  { code: "sn", name: "Shona", nativeName: "chiShona", dir: "ltr", region: "Africa" },
  { code: "ny", name: "Chichewa", nativeName: "Chichewa", dir: "ltr", region: "Africa" },
  { code: "st", name: "Sesotho", nativeName: "Sesotho", dir: "ltr", region: "Africa" },
  { code: "eo", name: "Esperanto", nativeName: "Esperanto", dir: "ltr", region: "Global" },
  { code: "la", name: "Latin", nativeName: "Latina", dir: "ltr", region: "Global" },
  { code: "mi", name: "Maori", nativeName: "Māori", dir: "ltr", region: "Oceania" },
  { code: "sm", name: "Samoan", nativeName: "Gagana Samoa", dir: "ltr", region: "Oceania" },
  { code: "haw", name: "Hawaiian", nativeName: "ʻŌlelo Hawaiʻi", dir: "ltr", region: "Oceania" },
  { code: "mt", name: "Maltese", nativeName: "Malti", dir: "ltr", region: "Europe" },
  { code: "lb", name: "Luxembourgish", nativeName: "Lëtzebuergesch", dir: "ltr", region: "Europe" },
  { code: "jw", name: "Javanese", nativeName: "Basa Jawa", dir: "ltr", region: "Asia" },
  { code: "su", name: "Sundanese", nativeName: "Basa Sunda", dir: "ltr", region: "Asia" },
  { code: "ceb", name: "Cebuano", nativeName: "Cebuano", dir: "ltr", region: "Asia" },
  { code: "ht", name: "Haitian Creole", nativeName: "Kreyòl Ayisyen", dir: "ltr", region: "Americas" },
];

export function findWorldLanguage(code: string | null | undefined): WorldLanguage {
  const clean = (code || "").trim().toLowerCase();
  const exact = WORLD_LANGUAGES.find((l) => l.code.toLowerCase() === clean);
  if (exact) return exact;

  if (clean) {
    return {
      code: clean,
      name: clean.toUpperCase(),
      nativeName: clean.toUpperCase(),
      dir: /^(ar|he|fa|ur|ps|sd|yi|ckb)/.test(clean) ? "rtl" : "ltr",
      region: "Global",
    };
  }

  return WORLD_LANGUAGES[0];
}

export function detectSourceLang(text: string): "hi" | "en" {
  return /[\u0900-\u097F]/.test(text) ? "hi" : "en";
}
