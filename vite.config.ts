import { cp } from 'node:fs/promises'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  // Driver pg + adaptateur Prisma 7 : rester hors du bundle SSR.
  ssr: {
    external: ['@prisma/client', '@prisma/adapter-pg', 'pg', 'prisma'],
  },
  plugins: [
    devtools(),
    tailwindcss(),
    tanstackStart({
      pages: [
        { path: '/' },
        { path: '/skills' },
        { path: '/collections' },
        { path: '/commands' },
        { path: '/getting-started' },
        { path: '/mcp-docs' },
        { path: '/mentions-legales' },
        { path: '/confidentialite' },
      ],
      prerender: {
        enabled: true,
        crawlLinks: false,
        autoStaticPathsDiscovery: true,
        failOnError: false,
      },
    }),
    nitro({
      preset: 'vercel',
      hooks: {
        async compiled(nitro) {
          const src = join(nitro.options.rootDir, 'public/catalog/skills')
          const dest = join(nitro.options.output.serverDir, 'public/catalog/skills')
          await cp(src, dest, { recursive: true })
        },
      },
    }),
    viteReact(),
  ],
})

export default config
