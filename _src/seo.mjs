const origin = 'https://ioanniskotidis.com';
export const siteLanguages = ['en', 'el', 'ru'];

export function absoluteUrl(path) {
  return new URL(path, origin).href;
}

export function localizedPath(lang, path) {
  if (!siteLanguages.includes(lang)) throw new Error(`Unsupported language: ${lang}`);
  return lang === 'en' ? path : `/${lang}${path}`;
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export function seoHead({ lang, path, title, description, languages = siteLanguages, image, type = 'website' }) {
  if (!title?.trim() || !description?.trim() || !languages.includes(lang)) {
    throw new Error(`Missing metadata for ${lang} ${path}`);
  }

  const canonical = absoluteUrl(localizedPath(lang, path));
  const fallback = languages.includes('en') ? 'en' : languages[0];
  const ogLocale = { en: 'en_GB', el: 'el_GR', ru: 'ru_RU' };
  const tags = [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    ...languages.map(locale =>
      `<link rel="alternate" hreflang="${locale}" href="${escapeHtml(absoluteUrl(localizedPath(locale, path)))}">`
    ),
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(absoluteUrl(localizedPath(fallback, path)))}">`,
    `<meta property="og:type" content="${escapeHtml(type)}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    `<meta property="og:locale" content="${ogLocale[lang]}">`,
    ...languages.filter(locale => locale !== lang).map(locale =>
      `<meta property="og:locale:alternate" content="${ogLocale[locale]}">`
    )
  ];
  if (image) tags.push(`<meta property="og:image" content="${escapeHtml(absoluteUrl(image))}">`);
  return tags.join('\n  ');
}
