# The Golden Set — DesiCrew twentieth-year activation (mock)

Astro + TypeScript. No server; everything runs in the browser.

## Run it
    npm install
    npm run dev        # http://localhost:4321
    npm run build      # output in dist/

## Deploy
Import the repo in Vercel. It detects Astro; no settings needed.
The site tells search engines not to index it (robots.txt and a meta tag).

## Where things are
- `src/pages/index.astro` — the screens.
- `src/lib/annotator.ts` — the annotation tool: touch input and the reveal.
- `src/data/tasks.ts` — the tasks, their copy, and where the invented marks sit.
- `public/placeholders/` — drawn stand-in images.

## Swapping in a real image
1. Put the image in `public/` at 4:5 (for example 1600 x 2000).
2. In `src/data/tasks.ts`, point `image` at it, set `imageIsPlaceholder` to false,
   and update `truth` so the invented marks sit on the fingertips or vehicles.
   Coordinates are on an 800 x 1000 grid.

## Mock only
Other people's marks are invented. Nothing is saved or sent.

## The journey
Prologue (kit photos, leadership mock only) > why > two tasks with reveals > payoff > name > stand-in twentieth-year page.
Add `?from=kit` to the address to skip the prologue, as a recipient holding the real kit would.

## Still placeholders
- All five images (three kit shots, the hand, the road).
- The DesiCrew wordmark and the "20" (swap for the real logo files).
- The trivia lines.
- The twentieth-year page, apart from the golden set section.
