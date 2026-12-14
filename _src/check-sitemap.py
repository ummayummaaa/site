"""Read the local sitemap, a local Wrangler preview or the published site. No uploads."""
import argparse
import re
import subprocess
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import URLError
from urllib.request import HTTPRedirectHandler, build_opener
from urllib.robotparser import RobotFileParser

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "https://ioanniskotidis.com"
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
SEARCH_BOTS = ("Googlebot", "Bingbot", "OAI-SearchBot")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.translations = {}
        self.language = None
        self.blocked = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html":
            self.language = a.get("lang")
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href"))
        if tag == "link" and a.get("rel") == "alternate" and "hreflang" in a:
            self.translations[a["hreflang"]] = a.get("href")
        if tag == "meta":
            if a.get("http-equiv", "").lower() == "refresh":
                self.blocked = True
            if a.get("name", "").lower() in {"robots", "googlebot", "bingbot"}:
                if re.search(r"\b(noindex|none)\b", a.get("content", ""), re.I):
                    self.blocked = True


def check(base):
    subprocess.run(["node", "_src/build.mjs", "--check"], cwd=ROOT, check=True)
    opener = build_opener(NoRedirect)
    opener.addheaders = [("User-Agent", "Mozilla/5.0 (compatible; IoannisKotidis Sitemap Verifier/1.0)")]

    def read(path, *types):
        if base is None:
            file = ROOT / path.lstrip("/")
            return (file / "index.html" if path.endswith("/") else file).read_bytes()
        try:
            with opener.open(base + path, timeout=20) as response:
                headers = response.headers
                if response.status != 200 or headers.get_content_type() not in types:
                    raise ValueError(f"{path}: HTTP {response.status}, {headers.get_content_type()}")
                if re.search(r"\b(noindex|none)\b", ",".join(headers.get_all("X-Robots-Tag", [])), re.I):
                    raise ValueError(f"{path}: X-Robots-Tag")
                return response.read()
        except URLError as exc:
            raise ValueError(f"{base}{path}: {exc}") from exc

    xml = read("/sitemap.xml", "application/xml", "text/xml")
    root = ET.fromstring(xml)
    if root.tag != NS + "urlset" or not 1 <= len(root) <= 50000 or len(xml) > 52428800:
        raise ValueError("Invalid sitemap root or size")
    if xml != (ROOT / "sitemap.xml").read_bytes():
        raise ValueError("Served sitemap differs from the local build")
    urls = [entry.findtext(NS + "loc", "") for entry in root]
    if len(set(urls)) != len(urls) or any(entry.tag != NS + "url" for entry in root):
        raise ValueError("Duplicate URL or invalid sitemap entry")

    robots = RobotFileParser()
    robots.parse(read("/robots.txt", "text/plain").decode("utf-8-sig").splitlines())
    if robots.site_maps() != [ORIGIN + "/sitemap.xml"]:
        raise ValueError("Missing or inconsistent sitemap in robots.txt")

    pages = {}
    for url in urls:
        if not re.fullmatch(re.escape(ORIGIN) + r"/(?:[a-z0-9-]+/)*", url):
            raise ValueError(f"Unexpected URL: {url}")
        for bot in SEARCH_BOTS:
            if not robots.can_fetch(bot, url):
                raise ValueError(f"Blocked by robots.txt for {bot}: {url}")
        page = Page()
        path = url[len(ORIGIN):]
        page.feed(read(path, "text/html").decode("utf-8"))
        page.close()
        if page.blocked or page.canonicals != [url]:
            raise ValueError(f"Check canonical, robots or redirect: {url}")
        pages[url] = page
        print("OK", path)

    for url, page in pages.items():
        if url == ORIGIN + "/hospitals/":
            continue
        if page.translations.get(page.language) != url or "x-default" not in page.translations:
            raise ValueError(f"Missing self or x-default hreflang: {url}")
        for lang, target in page.translations.items():
            if target not in pages or pages[target].translations != page.translations:
                raise ValueError(f"Inconsistent hreflang: {url} -> {target}")
            if lang != "x-default" and pages[target].language != lang:
                raise ValueError(f"Incorrect language for {target}")
    print(f"OK: {len(urls)} URLs, sitemap.xml, robots.txt, canonical, hreflang")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--port", type=int, help="Local Wrangler port on 127.0.0.1")
    mode.add_argument("--live", action="store_true", help="Read ioanniskotidis.com after publication")
    args = parser.parse_args()
    base = ORIGIN if args.live else f"http://127.0.0.1:{args.port}" if args.port else None
    try:
        check(base)
    except (ValueError, OSError, ET.ParseError, subprocess.CalledProcessError) as error:
        raise SystemExit(str(error))
