// Blog posts have been removed from the site, so this sitemap intentionally
// lists no URLs. The endpoint is kept so the reference in astro.config.mjs
// (`customSitemaps`) keeps resolving instead of 404ing.
export async function GET() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>

<urlset
    xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
    xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml',
    },
  });
}
