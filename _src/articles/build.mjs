import { readFile, readdir } from "node:fs/promises";
import { absoluteUrl, escapeHtml, localizedPath, seoHead, siteLanguages } from "../seo.mjs";

const catalogPath = "/articles/";
const publications = new URL("./publications/", import.meta.url);
const labels = await readJson(new URL("./labels.json", import.meta.url));

async function readJson(url) {
  return JSON.parse(await readFile(url, "utf8"));
}

function layout({ lang, path, alternateLanguages, head, stylesheet, content, bodyClass }) {
  const words = labels[lang];
  const home = localizedPath(lang, "/");
  const links = alternateLanguages.map((alternate) => {
    const active = alternate === lang;
    const href = localizedPath(alternate, path);
    const className = active ? "lang-btn active" : "lang-btn";
    const current = active ? ' aria-current="page"' : "";
    return `<a class="${className}" href="${href}" lang="${alternate}" hreflang="${alternate}"${current}>${alternate.toUpperCase()}</a>`;
  });

  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${head}
  ${stylesheet}
  <script src="/assets/page.js" defer></script>
  <script defer src="/assets/opt-in-analytics-v1.js"></script>
</head>
<body${bodyClass ? ` class="${bodyClass}"` : ""}>
  <header>
    <div class="container nav">
      <a class="brand" href="${home}">
        <strong id="doctor-name">${escapeHtml(words.doctorName)}</strong>
        <span id="doctor-title">${escapeHtml(words.doctorTitle)}</span>
      </a>
      <div class="nav-right">
        <nav class="languages" aria-label="${words.language}">
          ${links.join("\n          ")}
        </nav>
        <a class="call-small" href="tel:+306974521498" id="header-call">${escapeHtml(words.call)}</a>
      </div>
    </div>
  </header>

  <main>
    <div class="container">
      ${content}
    </div>
  </main>

  <footer>
    <div class="container">© <span id="year">2026</span> Ioannis Kotidis</div>
    <div id="analytics-options"></div>
  </footer>
</body>
</html>
`;
}

function renderCatalog(lang, articles) {
  const words = labels[lang];
  const catalog = words.catalog;
  const cards = articles.filter((article) => article.translations[lang]).map((article) => {
    const copy = article.translations[lang];
    const image = article.media?.hero;
    const cover = image ? `<div class="list-card-media">
              <img src="${escapeHtml(image.src)}" alt="" width="${image.width}" height="${image.height}" loading="lazy" decoding="async" />
            </div>` : "";
    return `<li>
          <a class="list-card" href="${localizedPath(lang, article.path)}" aria-labelledby="card-${article.slug}">
            ${cover}
            <div class="list-card-copy">
              <h2 id="card-${article.slug}">${escapeHtml(copy.cardTitle || copy.title)}</h2>
              <p>${escapeHtml(copy.cardSummary || copy.intro)}</p>
              <span class="list-more">${escapeHtml(catalog.read)} <span aria-hidden="true">→</span></span>
            </div>
          </a>
        </li>`;
  });
  const emergencyText = escapeHtml(catalog.emergencyText).replace(/\b(112|166)\b/g, '<a href="tel:$1">$1</a>');

  return layout({
    lang,
    path: catalogPath,
    bodyClass: "catalog-page",
    alternateLanguages: siteLanguages,
    head: seoHead({
      lang,
      path: catalogPath,
      title: `${catalog.title} — ${words.doctorName}`,
      description: catalog.description
    }),
    stylesheet: `<link rel="stylesheet" href="/articles/article.css" />
  <link rel="stylesheet" href="/articles/articles-list.css" />`,
    content: `<a class="back-link" href="${localizedPath(lang, "/")}#information" id="back-link">${escapeHtml(catalog.back)}</a>
      <div class="list-hero">
        <h1 id="page-title">${escapeHtml(catalog.title)}</h1>
        <p id="page-intro">${escapeHtml(catalog.intro)}</p>
      </div>
      <ul class="article-list" id="article-list" role="list">
        ${cards.join("\n        ")}
      </ul>
      <aside class="list-note" aria-labelledby="emergency-title">
        <h2 id="emergency-title">${escapeHtml(catalog.emergency)}</h2>
        <p id="emergency-text">${emergencyText}</p>
      </aside>`
  });
}

function figure(image, { alt, caption, position }) {
  const hero = position === "hero";
  const id = (name) => hero ? ` id="hero-${name}"` : "";
  return `<figure class="article-media ${position}-media"${id("media")}>
          <img${id("image")} src="${escapeHtml(image.src)}" alt="${escapeHtml(alt)}" width="${image.width}" height="${image.height}" />
          <figcaption${id("caption")}>${escapeHtml(caption)}</figcaption>
        </figure>`;
}

function renderSections(article, copy) {
  const longForm = Boolean(article.media?.hero);
  const wrapper = longForm ? 'div class="prose-section"' : "ul";
  const wrapperTag = longForm ? "div" : "ul";
  const itemTag = longForm ? "p" : "li";

  return copy.sections.map((section, index) => {
    const paragraphs = section.paragraphs.map((text) => `<${itemTag}>${escapeHtml(text)}</${itemTag}>`);
    if (section.link) {
      paragraphs.push(`<${itemTag}><a class="action" href="${escapeHtml(section.link.href)}">${escapeHtml(section.link.label)}</a></${itemTag}>`);
    }

    const block = `<section class="content-block">
              <h2>${escapeHtml(section.title)}</h2>
              <${wrapper}>
                ${paragraphs.join("\n                ")}
              </${wrapperTag}>
            </section>`;
    const inline = article.media?.inline;
    if (inline?.afterSection === index + 1) {
      const image = figure(inline, { alt: copy.inlineAlt, caption: copy.inlineCaption, position: "inline" });
      return `${block}\n            ${image}`;
    }
    return block;
  }).join("\n            ");
}

function articleHead(lang, article, alternateLanguages) {
  const copy = article.translations[lang];
  const title = `${copy.title} — ${labels[lang].doctorName}`;
  const description = copy.description || copy.intro;
  const image = article.media?.hero?.src;
  const mainEntityOfPage = absoluteUrl(localizedPath(lang, article.path));
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: copy.title,
    description,
    ...(image && { image: absoluteUrl(image) }),
    datePublished: article.datePublished,
    dateModified: article.dateModified,
    author: {
      "@type": "Person",
      name: labels[lang].doctorName,
      url: absoluteUrl(localizedPath(lang, "/"))
    },
    mainEntityOfPage,
    inLanguage: lang
  };

  return `${seoHead({
    lang,
    path: article.path,
    title,
    description,
    languages: alternateLanguages,
    image,
    type: "article"
  })}
  ${image ? '<meta name="twitter:card" content="summary_large_image" />\n  ' : ""}<script type="application/ld+json">${JSON.stringify(structuredData).replaceAll("<", "\\u003c")}</script>`;
}

function renderArticle(lang, article, alternateLanguages) {
  const words = labels[lang];
  const copy = article.translations[lang];
  const home = localizedPath(lang, "/");
  const hero = article.media?.hero;
  const heroFigure = hero ? figure(hero, { alt: copy.heroAlt, caption: copy.heroCaption, position: "hero" }) : "";
  const sources = article.sources.map(({ label, href }) => `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${escapeHtml(label)} ↗</a>`);
  const pharmacyHref = article.pharmacyHref || `${home}#pharmacies`;

  return layout({
    lang,
    path: article.path,
    alternateLanguages,
    head: articleHead(lang, article, alternateLanguages),
    stylesheet: '<link rel="stylesheet" href="/articles/article.css?v=20261108" />',
    content: `<a class="back-link" href="${localizedPath(lang, catalogPath)}" id="back-link">${escapeHtml(words.back)}</a>

      <article class="article-shell${hero ? " long-form" : ""}">
        <div class="article-hero">
          <h1 id="article-title">${escapeHtml(copy.title)}</h1>
          <p class="article-intro" id="article-intro">${escapeHtml(copy.intro)}</p>
          ${heroFigure}
        </div>

        <div class="article-body">
          <div class="content-grid" id="content-grid">
            ${renderSections(article, copy)}
          </div>

          <div class="emergency-panel">
            <strong id="emergency-title">${escapeHtml(words.emergencyTitle)}</strong>
            <span id="emergency-text">${escapeHtml(words.emergencyText)}</span>
          </div>

          <div class="actions">
            <a class="action primary" href="tel:+306974521498" id="call-doctor">${escapeHtml(copy.callDoctor || words.callDoctor)}</a>
            <a class="action" href="${escapeHtml(pharmacyHref)}" id="pharmacy-link">${escapeHtml(words.pharmacy)}</a>
            <a class="action danger" href="tel:112" id="emergency-link">${escapeHtml(words.emergency)}</a>
          </div>

          <p class="note" id="medical-note">${escapeHtml(words.note)}</p>

          <div class="sources">
            <strong id="sources-title">${escapeHtml(words.sources)}</strong>
            <div class="source-links" id="source-links">
              ${sources.join("\n              ")}
            </div>
          </div>
        </div>
      </article>`
  });
}

export async function buildArticles() {
  const filenames = (await readdir(publications)).filter((name) => name.endsWith(".json")).sort();
  const articles = await Promise.all(filenames.map(async (name) => {
    const slug = name.slice(0, -".json".length);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      throw new Error(`Invalid article filename: ${name}`);
    }
    const article = await readJson(new URL(name, publications));
    if (article.draft || article.published === false || article.noindex ||
        (article.status && article.status !== "published")) {
      throw new Error(`Move unpublished material to _drafts/: ${name}`);
    }
    const translated = Object.keys(article.translations);
    if (!translated.length || translated.some((lang) => !siteLanguages.includes(lang))) {
      throw new Error(`Article must provide one or more supported languages: ${name}`);
    }
    for (const lang of translated) {
      const copy = article.translations[lang];
      if (!copy?.title?.trim() || !copy.sections?.some(section => section.paragraphs?.some(p => p.trim()))) {
        throw new Error(`Missing article title or text: ${name} (${lang})`);
      }
    }
    return { ...article, slug, path: `${catalogPath}${slug}/` };
  }));

  const cardOrder = (article) => article.order ?? Number.MAX_SAFE_INTEGER;
  articles.sort((first, second) => cardOrder(first) - cardOrder(second));

  const pages = new Map();
  for (const lang of siteLanguages) {
    pages.set(localizedPath(lang, catalogPath), renderCatalog(lang, articles));
  }
  for (const article of articles) {
    const alternateLanguages = siteLanguages.filter((lang) => article.translations[lang]);
    for (const lang of alternateLanguages) {
      pages.set(localizedPath(lang, article.path), renderArticle(lang, article, alternateLanguages));
    }
  }
  return pages;
}
