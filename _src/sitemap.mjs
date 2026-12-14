import { readFile } from 'node:fs/promises';
import worker from './legacy-worker.mjs';
import { absoluteUrl, escapeHtml } from './seo.mjs';

// The site's HTML templates use quoted attributes.
function blockedMeta(tag) {
  if (/\shttp-equiv\s*=\s*["']refresh["']/i.test(tag)) return true;
  return /\sname\s*=\s*["'](?:robots|googlebot|bingbot)["']/i.test(tag) &&
    /\scontent\s*=\s*["'][^"']*\b(?:noindex|none)\b/i.test(tag);
}

// Only pages in this build and the separately maintained map are public targets.
// Scanning all HTML would also pick up archived pages and legacy redirects.
export async function buildSitemap(pages) {
  const targets = new Map(pages);
  const mapPath = '/hospitals/';
  if (targets.has(mapPath)) throw new Error(`Duplicate sitemap path: ${mapPath}`);
  targets.set(mapPath, await readFile(new URL('../hospitals/index.html', import.meta.url), 'utf8'));

  const robots = await readFile(new URL('../robots.txt', import.meta.url), 'utf8');
  const pointers = robots.split(/\r?\n/).filter(line => /^\s*sitemap\s*:/i.test(line));
  if (pointers.length !== 1 || pointers[0].trim() !== `Sitemap: ${absoluteUrl('/sitemap.xml')}`) {
    throw new Error('Check the sitemap address in robots.txt');
  }

  const entries = [];
  for (const path of [...targets.keys()].sort()) {
    const url = absoluteUrl(path);
    const head = targets.get(path).split(/<\/head>/i, 1)[0];
    const canonical = (head.match(/<link\b[^>]*>/gi) || []).filter(tag => /\srel\s*=\s*["']canonical["']/i.test(tag));
    if (canonical.length !== 1 || canonical[0].match(/\shref\s*=\s*["']([^"']+)["']/i)?.[1] !== url) {
      throw new Error(`Expected one self-referencing canonical URL: ${url}`);
    }
    if ((head.match(/<meta\b[^>]*>/gi) || []).some(blockedMeta)) {
      throw new Error(`Page is marked noindex or redirects: ${url}`);
    }
    // Exercise the same routing code as Cloudflare without making an HTTP request.
    const redirect = await worker.fetch(new Request(url), { ASSETS: { fetch: () => null } });
    if (redirect) throw new Error(`Worker intercepts a sitemap URL: ${url}`);
    entries.push(`  <url><loc>${escapeHtml(url)}</loc></url>`);
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    ''
  ].join('\n');
  return { xml, count: entries.length };
}
