# Nuxt Minimal Starter

Look at the [Nuxt documentation](https://nuxt.com/docs/getting-started/introduction) to learn more.

## Setup

Make sure to install dependencies:

```bash
# npm
npm install

# pnpm
pnpm install

# yarn
yarn install

# bun
bun install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
# npm
npm run dev

# pnpm
pnpm dev

# yarn
yarn dev

# bun
bun run dev
```

## Production

Build the application for production:

```bash
# npm
npm run build

# pnpm
pnpm build

# yarn
yarn build

# bun
bun run build
```

Locally preview production build:

```bash
# npm
npm run preview

# pnpm
pnpm preview

# yarn
yarn preview

# bun
bun run preview
```

Check out the [deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.
"# meowtube" 

## 網站節慶布景

在「後台 → 網站布景」可搜尋、篩選及預覽 50 種西方節慶布景。
以網站進站密碼解鎖後即可套用到全站。選擇「經典深色」可恢復預設。
訪客重新整理頁面時會讀取已發布的布景。

先在 Supabase 套用 `supabase/migrations/20261211000000_site_theme.sql`。
將以下值設定在 Vercel Production 環境後重新部署。

- `NUXT_THEATER_PASSWORD` 使用至少 16 字元的私有隨機密碼，取代原本的日期密碼。
- `NUXT_THEATER_SESSION_KEY` 使用獨立、至少 32 字元的隨機值。更換進站密碼時一併輪替此值，讓既有登入失效。
- `NUXT_THEME_SUPABASE_SECRET_KEY` 使用此 Supabase 專案的 `sb_secret_…` 金鑰。僅供 Nuxt 伺服器使用。

進站後的登入有效時間為 8 小時。知道進站密碼的人可套用全站布景。
