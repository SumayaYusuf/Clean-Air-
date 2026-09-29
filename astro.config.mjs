import { fileURLToPath } from 'node:url';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import icon from 'astro-icon';
import { defineConfig, envField } from 'astro/config';
import net0Integration from './toolbar/integration.ts';
import cloudflare from '@astrojs/cloudflare';
import path from 'node:path';

const projectRoot = path.resolve(fileURLToPath(new URL('.', import.meta.url))).toLowerCase();
const isInsideProject = (p) => {
  const abs = path.resolve(p).toLowerCase();
  return abs === projectRoot || abs.startsWith(projectRoot + path.sep);
};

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
    server: {
      watch: {
        // Dev only. On Windows the watcher has repeatedly wandered up to the
        // drive root and died on locked system files (EBUSY on
        // C:\DumpStack.log.tmp, C:\hiberfil.sys). Never watch outside the project.
        ignored: [(p) => !isInsideProject(p)],
      },
    },
    resolve: {
      // Resolved from this file rather than written as '/src/...'. A leading
      // slash is an absolute path, so on Windows those aliases pointed at
      // C:\src\... and sent Vite's file watcher crawling the drive root,
      // where it hit a locked system file and killed `astro dev` with
      // "EBUSY: resource busy or locked, lstat 'C:\DumpStack.log.tmp'".
      alias: {
        '@layouts': fileURLToPath(new URL('./src/layouts', import.meta.url)),
        '@components': fileURLToPath(new URL('./src/components', import.meta.url)),
        '@assets': fileURLToPath(new URL('./src/assets', import.meta.url)),
        '@i18n': fileURLToPath(new URL('./src/i18n', import.meta.url)),
        '@styles': fileURLToPath(new URL('./src/styles', import.meta.url)),
        '@pages': fileURLToPath(new URL('./src/pages', import.meta.url)),
      },
    },
  },
});
