import translations from './translations.json' with { type: 'json' };

const preferenceKey = 'lang';

function supportedLanguage(value) {
  const language = value?.toLowerCase().split('-')[0];
  return language === 'pt' || language === 'en' ? language : undefined;
}

function savedLanguage() {
  try {
    return supportedLanguage(window.localStorage.getItem(preferenceKey));
  } catch {
    return undefined;
  }
}

const urlLanguage = typeof window === 'undefined' ? undefined :
  supportedLanguage(new URL(window.location.href).searchParams.get(preferenceKey));

export const currentLanguage = urlLanguage ??
  (typeof window === 'undefined' ? undefined : savedLanguage()) ??
  supportedLanguage(globalThis.navigator?.language) ?? 'en';

export const locale = currentLanguage === 'pt' ? 'pt-BR' : 'en-US';

export function t(key, values = {}) {
  const entry = translations[key];
  const message = entry?.[currentLanguage] ?? entry?.pt ?? key;
  return message.replace(/\{(\w+)\}/g, (placeholder, name) =>
    Object.hasOwn(values, name) ? String(values[name]) : placeholder
  );
}

export function changeLanguage(value) {
  const language = supportedLanguage(value);
  if (!language || language === currentLanguage) return;

  const url = new URL(window.location.href);
  try {
    window.localStorage.setItem(preferenceKey, language);
    url.searchParams.delete(preferenceKey);
  } catch {
    url.searchParams.set(preferenceKey, language);
  }

  // Reload the interface and its OWS descriptor in the same language.
  window.location.assign(url.href);
}

export function localizeDocument() {
  document.documentElement.lang = currentLanguage;
  document.title = t('app.title');
  for (const attribute of ['aria-label', 'title']) {
    const marker = 'data-i18n-' + attribute;
    document.querySelectorAll('[' + marker + ']').forEach((element) => {
      element.setAttribute(attribute, t(element.getAttribute(marker)));
    });
  }
}
