import { readFile } from 'node:fs/promises';
import { escapeHtml, localizedPath, seoHead } from '../seo.mjs';
import { translations } from './copy.mjs';

const portrait = '/assets/ioannis-kotidis-portrait.jpg';
const languageNames = { en: 'English', el: 'Ελληνικά', ru: 'Русский' };
const details = {
  en: {
    pageTitle: 'Ioannis Kotidis — Medical Doctor in Athens',
    pageDescription: 'Doctor home and hotel visits in Athens. Medical assistance for adults, children and tourists in Greek, English and Russian.',
    languageSwitcher: 'Language switcher',
    mapTitle: 'Map of Athens and Attica',
    email: 'Email',
    carouselLabel: 'Article carousel',
    previousArticle: 'Previous article',
    nextArticle: 'Next article',
    chooseArticle: 'Choose an article',
    carouselItem: 'Article'
  },
  el: {
    pageTitle: 'Ιωάννης Κοτίδης — Ιατρός στην Αθήνα',
    pageDescription: 'Ιατρικές επισκέψεις κατ’ οίκον και σε ξενοδοχεία στην Αθήνα. Ιατρική βοήθεια για ενήλικες, παιδιά και τουρίστες στα ελληνικά, αγγλικά και ρωσικά.',
    languageSwitcher: 'Επιλογή γλώσσας',
    mapTitle: 'Χάρτης της Αθήνας και της Αττικής',
    email: 'Email',
    carouselLabel: 'Εναλλαγή άρθρων',
    previousArticle: 'Προηγούμενο άρθρο',
    nextArticle: 'Επόμενο άρθρο',
    chooseArticle: 'Επιλέξτε άρθρο',
    carouselItem: 'Άρθρο'
  },
  ru: {
    pageTitle: 'Иоаннис Котидис — врач в Афинах',
    pageDescription: 'Вызов врача на дом и в отель в Афинах. Медицинская помощь взрослым, детям и туристам на русском, греческом и английском языках.',
    languageSwitcher: 'Выбор языка',
    mapTitle: 'Карта Афин и Аттики',
    email: 'Электронная почта',
    carouselLabel: 'Карусель статей',
    previousArticle: 'Предыдущая статья',
    nextArticle: 'Следующая статья',
    chooseArticle: 'Выбрать статью',
    carouselItem: 'Статья'
  }
};

const featuredArticles = [
  {
    path: '/articles/how-to-buy-antibiotics-in-greece/',
    photo: '/assets/antibiotics-greece-v1.jpg',
    title: 'antibiotics_title',
    summary: 'antibiotics_text'
  },
  {
    path: '/articles/ear-pain-while-on-vacation/',
    photo: '/assets/article-ear-carousel-v1.jpg',
    title: 'article2_title',
    summary: 'article2_text',
    titleId: 'ear-pain-link-title'
  }
];

function renderHome(template, lang) {
  const copy = { ...translations[lang], ...details[lang], lang };
  const languageLinks = Object.entries(languageNames).map(([language, name]) => {
    const active = language === lang ? ' active' : '';
    const current = active ? ' aria-current="page"' : '';
    return `<a class="lang-btn${active}" href="${localizedPath(language, '/')}" lang="${language}" hreflang="${language}" aria-label="${name}"${current}>${language.toUpperCase()}</a>`;
  }).join('\n          ');

  const articleCards = featuredArticles.map((article, index) => {
    const loading = index === 0 ? 'eager' : 'lazy';
    const title = escapeHtml(copy[article.title]);
    const titleId = article.titleId ? ` id="${article.titleId}"` : '';
    return `<a class="article-link" href="${localizedPath(lang, article.path)}">
              <img class="article-photo" src="${article.photo}" loading="${loading}" decoding="async" alt="${title}" />
              <strong${titleId}>${title}</strong>
              <span class="article-summary">${escapeHtml(copy[article.summary])}</span>
              <span class="article-more">${escapeHtml(copy.read_more)}</span>
            </a>`;
  }).join('\n            ');

  const carouselDots = featuredArticles.map((article, index) => {
    const label = `${copy.carouselItem} ${index + 1}: ${copy[article.title]}`;
    return `<button type="button" class="carousel-dot" aria-label="${escapeHtml(label)}"></button>`;
  }).join('\n              ');

  const markup = {
    seo: seoHead({
      lang, path: '/', title: copy.pageTitle, description: copy.pageDescription, image: portrait
    }),
    languageLinks,
    articleCards,
    carouselDots
  };
  copy.catalogPath = localizedPath(lang, '/articles/');

  return template.replace(/\{\{\{(\w+)\}\}\}|\{\{(\w+)\}\}/g, (_, htmlKey, textKey) => {
    if (htmlKey && Object.hasOwn(markup, htmlKey)) return markup[htmlKey].trimStart();
    if (textKey && Object.hasOwn(copy, textKey)) return escapeHtml(copy[textKey]);
    throw new Error(`Missing homepage field for ${lang}: ${htmlKey || textKey}`);
  });
}

export async function buildHome() {
  const template = await readFile(new URL('./page.html', import.meta.url), 'utf8');
  return new Map(Object.keys(translations).map((lang) => [
    localizedPath(lang, '/'), renderHome(template, lang)
  ]));
}
