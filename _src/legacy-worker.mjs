const articlePaths = new Map([
  ["ear", "/articles/ear-pain-while-on-vacation/"],
  ["antibiotics", "/articles/how-to-buy-antibiotics-in-greece/"]
]);

function legacyDestination(url) {
  const path = url.pathname;
  if (path === "/articles/article.html" || path === "/articles/article" || path === "/articles/article/") {
    const destination = articlePaths.get(url.searchParams.get("topic")) ?? "/articles/";
    if (url.searchParams.has("topic")) url.searchParams.delete("topic");
    return destination;
  }
  if (path === "/articles/how-to-buy-antibiotics-in-greece.html" || path === "/articles/how-to-buy-antibiotics-in-greece") {
    return articlePaths.get("antibiotics");
  }
  if (/^\/index\.[2-7](?:\.html|\/)?$/.test(path)) return "/";
  return null;
}

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    const destination = legacyDestination(url);
    if (!destination || !["GET", "HEAD"].includes(request.method)) return env.ASSETS.fetch(request);

    return new Response(null, {
      status: 301,
      headers: { Location: destination + url.search }
    });
  }
};
