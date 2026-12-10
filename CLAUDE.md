# myPage

My personal site, and a home for small, fun and useful mini apps (Quotes, Weather, …).
Astro 5, static output, served by nginx in Docker behind a shared Caddy.

## Principles
- Every app is small, useful or fun, and works without accounts or API keys
  (free, keyless APIs like Open-Meteo are fine).
- File structure matters as much as the code. Follow the layout below exactly;
  if something doesn't fit, discuss the structure before writing the code.
- No dependencies besides Astro. Plain TypeScript, Astro components and CSS.
  Ask before adding anything else.
- No automated tests. Check changes by building the site and using the page in a browser.
- Test only in Docker. Every build, run and check happens in a container
  (the commands below).
- No npm on the host. `npm`, `npx` and `node` only ever run inside a Docker container;
  never install them on the host or run them there.
- Small files that each do one thing. Their names say what they do.

## Layout
```
src/
  pages/<app>.astro          Thin page: Layout + the app's components + one script import
  components/<app>/*.astro   Markup and scoped styles only, one component per section of the page
  lib/<app>/*.ts             Pure logic (parsing, API calls, formatting, drawing). No page DOM lookups
  scripts/<app>.ts           Wiring: find elements, handle events, call lib, render
  data/*.json                Static data (projects.json, quotes.json)
  layouts/Layout.astro       Shared shell, theme tokens, global .button / .tag
  components/Header|Footer   Site-wide components only at the top level of components/
```

Every app uses all four places, even when a folder holds a single file.

A big app with several tools may use `scripts/<app>/` instead of `scripts/<app>.ts`:
`index.ts` (shared wiring, imported by the page) plus one file per tool.
components/ and lib/ stay one file per tool. Clock is the example.
Weather and Quotes are the reference; copy their shape.

## Conventions
- Scripts find elements by `data-<app>="name"` hooks, not classes or ids.
- Colors come from the CSS variables in Layout.astro; everything must look right
  in light and dark mode. No hard-coded colors except error red.
- Components render a static shell (with `hidden` for empty states); scripts fill it in.
- Format dates and numbers with `Intl` in the visitor's locale.
- Remember small preferences in localStorage, under keys prefixed with the app name (`weather-units`).
- Accessible by default: labels on inputs, `aria-live` for status text, keyboard works.
- Each file starts with a one-line comment saying what it is for, if the name doesn't say it all.

## Adding a new app
1. Create the files following the layout above.
2. Add an entry to src/data/projects.json with `"page": "/<app>/"`. The Projects page is
   the app index; the header nav stays About · Projects · Contact.
3. Build, open the page in light and dark mode, and try the edge cases by hand.
4. Commit as one change: "Add <app> page".

## Build and run
node/npm are not installed on the host, on purpose. Everything runs in Docker:
- Build check: `docker build -t mypage .` (runs `astro build`)
- Try the built site: `docker run --rm -p 8080:80 mypage`, then open http://localhost:8080
- Quick logic checks: run a throwaway script in `node:22-alpine` (Node 22 runs .ts files
  with `--experimental-strip-types`); don't commit it.
- Dev server: `docker run --rm -it -v "$PWD":/app -w /app -p 4321:4321 node:22-alpine sh -c "npm install && npx astro dev --host"`
- Deploy: `docker compose up -d --build` (needs the external `proxy` network)

## Git
- Imperative, specific commit subjects ("Add weather page", "Move quote generator to its own /quotes page").
- One app or one concern per commit.
