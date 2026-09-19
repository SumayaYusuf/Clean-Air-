import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import { defineConfig, envField } from 'astro/config';
import net0Integration from './toolbar/integration.ts';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
export default defineConfig({
  // TODO: switch to 'https://clearairchildcare.org' once the domain is registered.
  site: 'http://localhost:4321',
  output: 'server',
  env: {
    schema: {
      // `context: 'client'` because src/api/index.ts is isomorphic: it is pulled into
      // the browser bundle via VolunteerOpenRoles.tsx (client:load). The value is
      // inlined at build time from `.env` and is public anyway.
      API_BASE_URL: envField.string({
        context: 'client',
        access: 'public',
        default: 'https://api.cms.clearairchildcare.org',
      }),
      // Secrets: read at runtime from the Worker env. Set with `wrangler secret put`,
      // and mirror them in `.dev.vars` for local dev. Read via `getSecret('NAME')`.
    },
  },
  i18n: {
    defaultLocale: 'en',
    locales: ['es', 'en'],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    net0Integration,
    sitemap({
      customSitemaps: [
        'http://localhost:4321/blogs/sitemap.xml',
        'http://localhost:4321/opportunities/sitemap.xml',
        'http://localhost:4321/events/sitemap.xml',
      ],
    }),
    [icon()],
    react(),
  ],
  adapter: cloudflare({
    imageService: 'compile',
    platformProxy: {
      enabled: true,
    },
  }),
  vite: {
    resolve: {
      alias: {
        '@layouts': '/src/layouts',
        '@components': '/src/components',
        '@assets': '/src/assets',
        '@i18n': '/src/i18n',
        '@styles': '/src/styles',
        '@pages': '/src/pages',
      },
    },
  },
});
