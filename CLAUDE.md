# CLAUDE.md — Working notes for AI assistants on the Poshak repo

This file is context for Claude (or any AI assistant) working in this repo. Read it before
making changes. Keep it and `README.md` in sync with the code — see "Update rule" at the bottom.

## What this is

Poshak (पोशाक) is a mobile-installable PWA outfit stylist. No backend, no build tooling required
to run it — it's vanilla HTML/CSS/JS. The user's closet is stored as CSV text in `localStorage`;
outfit picks come from either an AI provider (**Gemini** via Google AI Studio's Interactions API or **Claude** via the Anthropic API — user's own key, called client-side) or a local
deterministic rule-based engine.

## File map

| File | Role |
|---|---|
| `index.html` | App shell (multi-file dev version) — loads `styles.css`, `color-utils.js`, `csv-utils.js`, `outfit-engine.js`, `app.js` as separate files |
| `atelier-standalone.html` | **Generated file** — same app, everything inlined into one HTML file for offline/zero-server use |
| `styles.css` | Native Apple iOS / iPhone UI/UX styling: Human Interface Guidelines (HIG) tokens, OLED Space Black (`#000000`) and Cupertino Light (`#F2F2F7`) palettes, frosted acrylic glass (`backdrop-filter: blur(28px) saturate(190%)`), SF Pro typography, native 51×31px iOS switch toggles, capsule segmented chips, safe-area insets (`env(safe-area-inset-*)`), and haptic active scale feedback |
| `color-utils.js` | **100% Offline Photo Intelligence**: Squared-distance K-Means++ dominant color extraction, optimized Sobel pattern detection, local category & title/description pre-fill heuristics, normalized CIELAB $L^*$ `analyzeSkinTone()` (ITA°), multi-row boundary-contrast `analyzeBodyType()`, and `analyzePersonalProfile()` |
| `app.js` | UI wiring: SF-style SVG tabs, capsule chips, bottom sheet, closet CRUD, photo handling, personal stylist profile management, Gemini/Claude AI provider switching, theme toggle with system preference detection, lightbox, calls into `outfit-engine.js`. Consumes the outfit object by field names (`pick_ids`, `persona`, `harmony_score`, `mood_score`, `weather_score`, `overall_score`, `confidence`, `item_justifications`, `color_story`, `weather_fit`, `mood_fit`, `personal_fit_score`, `personal_fit_text`, `engine_provider`). |
| `csv-utils.js` | RFC4180-compliant CSV parse/serialize with standalone CR support, hex sanitization, `downloadCsv()` |
| `outfit-engine.js` | **v2, config/registry-driven.** The outfit engines: `buildRuleBasedOutfit()`, `analyzeClosetReadiness()`, plus multi-provider AI callers (`requestAiOutfit()`, `requestAiClosetReview()`, `requestAiItemFields()`, `analyzePersonalProfileAi()`) supporting **Gemini** (`POST https://generativelanguage.googleapis.com/v1/interactions`, default `gemini-helium`, optional `gemini-3.5-flash-lite`, `store: false`, `thinking_level: 'minimal'`, omitting `Api-Revision` header so browser CORS preflight succeeds from `localhost` and `file://`) and **Claude** (`api.anthropic.com/v1/messages`). Resilient JSON extraction and clear API/429 error reporting. |
| `scripts/build-standalone.js` | Node script that regenerates `atelier-standalone.html` from the source files. Uses whitespace-tolerant regexes and throws if a source tag isn't found — see "Standalone build" below. |
| `manifest.json` | PWA manifest with iOS standalone display settings and icons |
| `sw.js` | Service worker — precaches app shell including `logo.png`, versioned by `CACHE_NAME` (`poshak-v23`), bypassing `api.anthropic.com` and `generativelanguage.googleapis.com` |
| `icons/` | App icons and logo emblem (`logo.png`, `icon-192.png`, `icon-512.png`) featuring high-visibility 54px clear vector drawing golden hanger & kurta motif on a light background |
| `.agents/rules/readme.md` | Standing rule: any code change must be reflected in README + this context file |

## Critical invariant: two copies of the app must stay in sync

`atelier-standalone.html` is **not** hand-edited — it's built from `index.html` + `styles.css` +
`color-utils.js` + `csv-utils.js` + `outfit-engine.js` + `app.js` via:

```bash
node scripts/build-standalone.js
```

**Whenever you edit any of those six source files, you must re-run this script afterward**,
or the standalone build will silently drift out of date. If Node isn't available in the
environment, at minimum flag to the user that the standalone file needs regenerating.

`build-standalone.js` now throws an error (rather than silently no-op'ing) if it can't find the
`<link rel="stylesheet">` tag or the four `<script src>` tags in `index.html` to replace — this
was previously an exact-whitespace string match that failed silently on reformatting and shipped
a stale "standalone" file that still pointed at external `.js`/`.css` files. If you ever see that
error, `index.html`'s `<head>`/script-tag markup has drifted from what the regex expects; update
either `index.html` back to the expected tags or the regex in `build-standalone.js`, not both
independently.

## Data model

One wardrobe item = one CSV row, columns in this exact order (see `CSV_COLUMNS` in
`csv-utils.js`):

```
id,name,description,category,pattern,size,hex,photo
```

- `category` is one of the 18 granular categories in `CATEGORIES` (`app.js`) — legacy broad
  categories (`Top`, `Bottom`, `Dress`, `Outerwear`, `Shoes`, `Accessory`) still parse correctly
  via the `CATEGORY_ROLES` registry in `outfit-engine.js` (see below).
- `pattern` is one of: `Solid`, `Striped`, `Plaid`, `Floral`, `Textured`. `Striped`/`Plaid`/`Floral`
  are treated as "busy" patterns (`BUSY_PATTERNS` in `outfit-engine.js`) and the rule engine
  enforces at most one busy pattern among main garments (Top/Bottom/Dress/Outerwear/Ethnic Wear)
  per outfit.
- `photo` is a base64 data URL, preserving full original image resolution and quality before storage.
- Items also carry a legacy `cat` alias mirroring `category` — some older code paths read `cat`
  as a fallback. Keep both fields in sync when creating/editing items.
- Local storage keys: `poshak_csv` (wardrobe CSV; falls back to reading legacy `atelier_csv` if
  present), `poshak_ai_provider` (`'gemini'`/`'anthropic'`), `poshak_gemini_api_key` (Google AI Studio key), `poshak_gemini_model` (`'gemini-helium'`/`'gemini-3.5-flash-lite'`), `poshak_api_key` (Anthropic key), `poshak_theme` (`'light'`/`'dark'`), `poshak_logo_style` (`'royal'`/`'minimal'`/`'heritage'`), `poshak_user_profile` (user personal skin tone, undertone, body shape, and color season profile).

## The outfit-reasoning engine (v2)

`outfit-engine.js` was refactored to be **config/registry-driven** and to produce **dynamic,
combination-aware reasoning** instead of static per-category templates. Before editing this
file, understand these three layers:

1. **`ENGINE_CONFIG`** — every tunable number lives here: `shortlistWeights` (mood/color/formality
   weights used when scoring candidates within a role), `scoreWeights` (harmony/mood/weather
   weights used to roll up the outfit-level scorecard), `confidence` (overall-score cutoffs for
   high/medium/low), `shortlistSize` (top-N candidates per role), `pickBiasExponent` (how greedy
   the weighted-random pick is toward the best-scoring candidate). Change engine behavior by
   editing this object, not by hunting for magic numbers throughout the functions.

2. **Registries, not hardcoded switches** — `MOOD_PROFILES`, `WEATHER_RULES`, and
   `CATEGORY_ROLES` are plain objects that the scoring functions read from. Add to them via
   `registerMoodProfile(name, target)`, `registerWeatherCondition(bucket, weatherName)`, and
   `registerCategoryRole(categoryName, role)` — these can be called from anywhere (e.g. a future
   settings screen) without editing `moodFitScore()`, `getSopRole()`, etc. All three, plus
   `ENGINE_CONFIG`, `buildRuleBasedOutfit`, and `requestAiOutfit`, are exposed on
   `window.PoshakOutfitEngine` for exactly this kind of external extension.

3. **Dynamic reasoning generation** — `generateItemJustification()` no longer returns a
   templated sentence per role. For each picked item it: converts its hex to HSL and names a
   hue family (`hueFamilyName`) and depth (`describeDepth`); finds the *actual* best-matching
   companion piece among the other real picks (`findCompanion`) and describes their real color
   relationship (`hueRelationLabel`); reports its real computed mood-fit percentage
   (`moodFitScore`); and compares its real formality (`getItemFormality`) against the context's
   target formality (`getContextFormality`). Sentence openers are chosen deterministically per
   item id from a small phrase bank (`pickVariant`) so multiple items in one outfit don't read
   as the same template with nouns swapped in. `buildColorStory()`, `buildWeatherFit()`, and
   `buildMoodFit()` do the equivalent at the outfit level — they name the two pieces with the
   best/worst pairwise harmony (`findHarmonyExtremes`) and the piece most responsible for the
   mood score, and report the real numeric sub-scores rather than only a qualitative band.

   **If you add a new role, category, or mood, also extend the relevant phrase banks /
   registries** (`OPENERS` in `generateItemJustification`, `MOOD_PROFILES`, `CATEGORY_ROLES`) —
   the scoring math will work with defaults, but the reasoning text quality depends on these.

Both engines return the same shape, now including `engine_version` (`ENGINE_VERSION`, currently
`'2.1.0'`) and `engine_source` (`'rules'` or `'ai'`, plus `engine_provider` and `engine_model` for AI results), so `renderResult()` in `app.js` can render
either identically and future code can distinguish outfits produced by different engine
versions. **If you change the returned object's shape, update the AI prompt's JSON schema
description in `requestAiOutfit()` *and* `renderResult()` in `app.js`, which expects those exact
keys.**

The AI path's prompt (`requestAiOutfit`) explicitly instructs Claude to ground its reasoning in
the real picked pieces (name a companion item, cite real hex/tone, vary sentence structure)
rather than return generic boilerplate — keep this instruction if you edit the prompt, since it's
what keeps AI-mode reasoning as specific as rule-based mode's.

## Service worker / cache versioning

`sw.js` precaches `SHELL_FILES` under `CACHE_NAME = 'poshak-v23'`. **Bump this version string**
any time you change any precached file (HTML/CSS/JS/manifest/icons), or returning users will keep
getting stale cached assets. The fetch handler explicitly never intercepts `api.anthropic.com` or
`generativelanguage.googleapis.com` calls — don't add caching for those origins.

## Conventions / gotchas

- No build step for the multi-file version — `index.html` just loads plain `<script>` tags in
  order: `color-utils.js`, `csv-utils.js`, `outfit-engine.js`, `app.js`.
- No frameworks, no bundler, no `node_modules` at runtime (Node is only used to run the
  standalone-build script).
- API keys (`poshak_gemini_api_key` and `poshak_api_key`) are stored in plaintext in `localStorage`
  and sent only to `generativelanguage.googleapis.com` or `api.anthropic.com`. This (plus Gemini's
  free-tier training notice and `store: false` setting) is called out to the user in Settings —
  don't quietly change that storage/transmission behavior without preserving/updating that disclosure.
- Keep `styles.css` and the inlined `<style>` block in `atelier-standalone.html` identical (the
  build script handles this — don't hand-edit the inlined copy).
- `outfit-engine.js` top-level `const`s (`ENGINE_CONFIG`, `MOOD_PROFILES`, etc.) are plain script
  globals, not ES module exports — both `index.html` (separate `<script src>`) and
  `atelier-standalone.html` (inlined `<script>`) rely on script-order execution, same as before.
  `window.PoshakOutfitEngine` is set defensively (`typeof window !== 'undefined'`) so the file
  also loads cleanly under Node for testing (see next point).
- To sanity-check `outfit-engine.js` changes outside the browser, run it in a Node `vm` context
  (top-level `const`s aren't `module.exports`'d, so a plain `require()` won't expose them):
  ```js
  const vm = require('vm');
  const sandbox = { console, window: {} };
  vm.createContext(sandbox);
  vm.runInContext(require('fs').readFileSync('outfit-engine.js', 'utf8'), sandbox);
  sandbox.buildRuleBasedOutfit(wardrobe, ctx, []);
  ```

## Update rule (from `.agents/rules/readme.md`)

Any code change in this repo must be followed by updating `README.md` and this `CLAUDE.md` file
so they accurately describe current behavior — feature list, file map, data model, known
limitations, and next steps should never fall out of sync with the actual code.
