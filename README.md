# Katariah's Website

A Morrowind-themed personal site built with [Next.js](https://nextjs.org) (App Router).

```sh
npm install
npm run dev     # http://localhost:3000
npm run build   # static site in out/ (copy its contents to the web server)
```

- `src/app/`: one folder per route (`page.tsx`), plus `layout.tsx` and `globals.css`
- `src/components/`: shared UI: `Window` (frame + title bar), `Panel` (page window with banners), `MapNav`, `Dialogue`, `Inventory`, `Tooltip`, …
- `src/components/ui/`: building blocks: `Button` (link or button with the Morrowind frame) and `Frame` (thin gold-bordered box; `scroll` gives it the Morrowind scrollbar)
- `src/lib/locations.ts`: every page and the Vvardenfell town it sits at (drives the nav and the map)
- `public/`: Morrowind UI textures, fonts, and photos, served from `/`
- `src/assets/cat_photos/`: pet photos, imported by `src/app/pets/page.tsx` so `next/image` can blur-preview them (static export serves them unresized). To add one: drop it in that folder and add an `import` + entry in the page.

Colours in `globals.css` are the game's own UI palette from `Morrowind.ini`. Body text uses [Pelagiad](https://github.com/Isaskar/Pelagiad) (SIL OFL 1.1, licence in `public/fonts/`).
- `legacy/`: the original static HTML version, kept for reference

## Music page (ListenBrainz)

The Music page shows what I'm listening to via [ListenBrainz](https://listenbrainz.org). Sign in there with a MusicBrainz account, then connect Spotify under Settings > Connect services. Reading listens needs no API key, only the username. Create `.env.local`:

```sh
NEXT_PUBLIC_LISTENBRAINZ_USER=your_listenbrainz_username
```

Set the same variable as a GitHub Actions secret for the deploy. Without it the page shows a short "coming soon" note. Top track stats are recalculated about once a day, so they lag behind Now Playing.
