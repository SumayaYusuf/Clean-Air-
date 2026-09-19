import { fetchOpportunities } from 'src/api';
import { createSlug } from 'src/utils/slug';

export async function GET(context: { site?: URL }) {
  // No CMS is connected yet, so an unreachable API yields an empty sitemap
  // rather than a 500. Base URL comes from `site` in astro.config.mjs.
  const base = (context.site?.href ?? 'http://localhost:4321/').replace(/\/$/, '');

  let items: any[] = [];
  try {
    const data = await fetchOpportunities();
    items = data?.data ?? [];
  } catch (error) {
    console.error('Error fetching opportunities for sitemap:', error);
    items = [];
  }

  const urls = items
    .map((item: any) => {
      return `
    <url>
        <loc>${base}/opportunities/${createSlug(item.title)}</loc>
    </url>`;
    })
    .join('');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset
    xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
    xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
    ${urls}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml',
    },
  });
}
