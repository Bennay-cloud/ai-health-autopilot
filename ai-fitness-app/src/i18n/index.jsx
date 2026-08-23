import React, { createContext, useContext, useState, useCallback } from 'react';
import de from './de.js';
import en from './en.js';

// ── Translation registry ───────────────────────────────────────────
const TRANSLATIONS = { de, en };
const STORAGE_KEY  = 'nurtureai_language';
const SUPPORTED    = ['de', 'en'];

// ── Detect browser language ────────────────────────────────────────
function detectBrowserLanguage() {
  const lang = navigator.language || navigator.languages?.[0] || 'de';
  const primary = lang.split('-')[0].toLowerCase();
  return SUPPORTED.includes(primary) ? primary : 'de';
}

// ── Resolve stored/initial language ───────────────────────────────
export function resolveInitialLanguage() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'auto') return detectBrowserLanguage();
  if (SUPPORTED.includes(stored)) return stored;
  return null; // null = first-launch, show selection screen
}

export function persistLanguage(lang) {
  localStorage.setItem(STORAGE_KEY, lang);
}

// ── t() — nested key lookup with interpolation ─────────────────────
// Usage: t('auth.login')  or  t('outcome.of_recommended', { n: 45 })
export function buildT(lang) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.de;

  return function t(key, params) {
    const parts = key.split('.');
    let val = dict;
    for (const p of parts) {
      if (val == null) break;
      val = val[p];
    }
    if (val == null) {
      // Fallback to German if key missing in target language
      let fb = TRANSLATIONS.de;
      for (const p of parts) { if (fb == null) break; fb = fb[p]; }
      val = fb ?? key;
    }
    if (Array.isArray(val)) return val;
    if (typeof val === 'object' && val !== null) return val;
    if (typeof val !== 'string') return key;
    if (!params) return val;
    // Replace {param} placeholders
    return val.replace(/\{(\w+)\}/g, (_, k) => (params[k] !== undefined ? params[k] : `{${k}}`));
  };
}

// ── Intl formatters ───────────────────────────────────────────────

export function formatDate(date, lang, options = {}) {
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  return new Intl.DateTimeFormat(locale, options).format(
    date instanceof Date ? date : new Date(date)
  );
}

export function formatCurrency(amount, lang, currency = 'EUR') {
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
}

export function formatNumber(value, lang, options = {}) {
  const locale = lang === 'de' ? 'de-DE' : 'en-GB';
  return new Intl.NumberFormat(locale, options).format(value);
}

// ── Language Context ───────────────────────────────────────────────

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => resolveInitialLanguage() || 'de');

  const setLanguage = useCallback((lang) => {
    persistLanguage(lang === 'auto' ? detectBrowserLanguage() : lang);
    setLanguageState(lang === 'auto' ? detectBrowserLanguage() : lang);
  }, []);

  const t       = useCallback(buildT(language), [language]);
  const locale  = language === 'de' ? 'de-DE' : 'en-GB';
  const country = language === 'de' ? 'DE'    : 'GB';

  const value = {
    language,
    setLanguage,
    t,
    locale,
    country,
    formatDate:     (d, opts)    => formatDate(d, language, opts),
    formatCurrency: (n, cur)     => formatCurrency(n, language, cur),
    formatNumber:   (n, opts)    => formatNumber(n, language, opts),
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return ctx;
}

// ── Language payload for backend requests ──────────────────────────
// Attach to every AI request body so backend generates text in the right language
export function languagePayload(language) {
  return {
    language,
    locale:  language === 'de' ? 'de-DE' : 'en-GB',
    country: language === 'de' ? 'DE'    : 'GB',
  };
}
