# Nuxt for WordPress

Static frontend generated with Nuxt 3 + TypeScript + Pinia + Tailwind CSS, backed by a headless WordPress REST API.

It is customized for `nazcasolution.com`, though the static-generation and WordPress REST patterns apply generally.

## Requirements

- Node.js `>= 22` (see `.nvmrc`)
- `pnpm` (`>= 10` / `12.x`)

## Setup

```bash
pnpm install
```

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
NUXT_PUBLIC_API_BASE=https://example.com/wp-json/wp/v2/
NUXT_API_KEY=your-wp-application-password
NUXT_PUBLIC_GTAG_CONFIG=G-XXXXXXXXXX
```

## Development

Start the dev server on `http://localhost:3000`:

```bash
pnpm dev
```

## Quality Checks

```bash
pnpm lint
pnpm typecheck
```

## Production (Static Generation)

Generate the static site into `.output/public`:

```bash
pnpm generate
```

Preview the generated build locally:

```bash
pnpm preview
```
