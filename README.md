# Poshak (पोशाक) — Desi Outfit Stylist PWA

A mobile-installable outfit stylist application. Your closet is stored as CSV text on your device; you choose per-request whether AI (**Gemini** free tier via Google AI Studio or **Claude** via Anthropic) picks the outfit or the app's own built-in styling rules do.

## Key Features

- 👕 **Poshak (पोशाक)**: Authentic Desi-styled wardrobe manager & outfit stylist.
- 📱 **Native Apple iOS / iPhone UI/UX Design System**: Complete Apple Human Interface Guidelines (HIG) aesthetic featuring frosted acrylic materials (`-webkit-backdrop-filter: blur(28px) saturate(190%)`), system fonts (`-apple-system`, `SF Pro`), native 51×31px iOS toggle switches with spring physics, tactile haptic active scale feedback (`scale(0.97)`), and full safe-area insets (`env(safe-area-inset-*)`) avoiding notches, home indicators, and the Dynamic Island.
- 🎨 **OLED Space Black & Cupertino Light Color Scheme**: Tailored dual iOS palette with true pitch-black OLED dark mode (`#000000`, `rgba(28,28,30,0.85)`) and Cupertino clean ceramic light mode (`#F2F2F7`, `rgba(255,255,255,0.88)`), accented with vibrant Apple HIG tones (Emerald `#30D158`, Amber `#FFD60A`, Purple `#BF5AF2`, System Blue `#0A84FF`, Rose `#FF375F`, and Red `#FF453A`).
- 🧭 **iOS Frosted Tabbar & SF Glyphs**: Bottom glass navigation dock with custom vector SF-style glyph icons (Closet hanger, Today wand/sparkles, Review checklist/analytics, Settings gear) with per-tab tinting and bounce micro-interactions.
- 📱 **Standalone Mobile PWA & Offline App**: Run directly as a single-file application (`atelier-standalone.html`) or install as a PWA on iOS (Safari) and Android (Chrome) with full offline Service Worker caching.
- 🏷️ **18 Granular Clothing Categories**: Full support for specific items including `Casual Shirt`, `Formal Shirt`, `T-Shirt / Polo`, `Kurta`, `Formal Trousers`, `Chinos`, `Jeans`, `Shorts`, `Pyjamas`, `Dress`, `Saree / Ethnic Set`, `Jacket / Blazer`, `Nehru Jacket / Dupatta`, `Formal Shoes / Loafers`, `Sneakers`, `Juttis / Sandals`, `Watch / Belt`, `Jewelry / Bags`.
- 📊 **Style Confidence Scorecard & Sub-Scores**: Transparent percentage meter breakdown displaying overall outfit match (e.g. `88% Match`), Color Harmony, Mood Fit, and Weather Suitability.
- 💡 **Detailed Item-by-Item Rationale & SOP Engine**: Provides individual explanations for *why* each piece was selected for the specific weather, formality, and mood context, alongside expanded Color Story, Weather Suitability, and Mood Fit rationales.
- 🌗 **Light / Dark Mode Toggle**: Instant header sun/moon switch with role-based design tokens, `prefers-color-scheme` auto-detection, and local storage persistence.
- 🎨 **Category Color System**: Dedicated color palette per category applied to card borders, pill selectors, and result lists.
- 🔍 **Tap-to-Enlarge Image Lightbox & Original-Size Storage**: Uploaded photos are stored at full original image resolution and quality; tap any photo thumbnail to view full-resolution garment photos with backdrop/Escape dismissal.
- 📱 **2-Column Closet Grid & Slide-up Bottom Sheet**: Decluttered closet view with 2-column item grid, header `+ Add piece` button, and floating `+` action button that slides open a smooth bottom sheet for adding or editing pieces.
- 🎲 **Outfit Variety Engine ("Get another look")**: Tapping "Get my look" / "Get another look" repeatedly produces distinct, high-quality outfits using top-3 shortlisting, `score^3` weighted random selection, and recent-exclusion history per weather/mood/occasion context.
- 🎨 **Pattern Matching & Color Harmony SOP**: Scores HSL hue relationships (analogous, complementary, neutrals), mood targets, formality fit, and enforces pattern rules (max 1 busy pattern like Striped/Plaid/Floral among main garments).
- 🤖 **AI Stylist Mode (Gemini Free Tier & Claude)**: Choose between **Gemini** (Google AI Studio free-tier API key, `gemini-helium` default or `gemini-3.5-flash-lite`, via the Interactions API `/v1/interactions` with `store: false`) and **Claude** (`claude-3-5-sonnet-latest`) in Settings. Keys are stored locally in browser storage and used only when online.
- 🔍 **Review Closet Tab (Scenario Readiness & Gap Engine)**: Dedicated Review tab with AI/Rule-based toggle that analyzes total closet inventory, evaluates readiness scores across 5 scenarios (Professional, Casual, Ethnic, Summer, Winter), and recommends missing clothing items with exact matching colors.
- 🔄 **Disabled Accidental Refresh & Settings Reload**: Pull-to-refresh overscroll and keyboard reload shortcuts (F5 / Ctrl+R) are disabled to prevent accidental state resets; explicit **"Refresh App"** button provided in the Settings tab.
- 🧠 **100% Offline Photo Intelligence**: Zero-network local image analysis engine (`color-utils.js`) using squared-distance K-Means++ background-ring-excluded color clustering, optimized Sobel gradient pattern detection, aspect ratio & hue heuristics to pre-fill item color, pattern, category chip, title, and description automatically from an uploaded photo.
- 👤 **Personal Profile, Body Type & Complexion Styling**: Upload a portrait/selfie in Settings to analyze skin tone depth (standard dermatological ITA° with normalized CIELAB $L^*$), warm/cool undertones, body shape silhouettes (Inverted Triangle, Rectangle, Hourglass, Pear, Oval) via edge-contrast silhouette boundary analysis, and personal color season 100% offline, displaying dynamic tailored personal fit scorecards for every outfit.
- 👑 **Luxury Brand Emblem & Large Clear Drawing Logo**: Prominent 54px high-visibility golden clothes hanger & royal kurta line drawing icon on a bright light background (#FAF8F5 / #FFFFFF container); supports 3 selectable style presets (Royal Emerald & Gold, Modern Minimal, Desi Heritage Arch) in Settings with clean contrast across light & dark themes.
- 📊 **CSV Import/Export in Settings**: Export or import your closet as RFC4180-compliant CSV data at any time directly from the Settings tab with safe non-destructive confirmation.

## Running on Mobile (With or Without Internet)

### Option 1: Zero-Server Offline File (`atelier-standalone.html`) — Recommended for offline mobile use
1. Copy [`atelier-standalone.html`](file:///c:/Users/USER/Documents/atelier-pwa/atelier-pwa/atelier-standalone.html) to your mobile phone (via USB, AirDrop, email, or local file manager).
2. Open `atelier-standalone.html` in Chrome or Safari.
3. It works **100% offline with zero server requirements** and never shows network connection errors.

### Option 2: Local HTTP / HTTPS Server & PWA
Modern mobile browsers (Chrome / Safari) require **HTTPS** (or `localhost` / free HTTPS hosting like GitHub Pages, Vercel, or Netlify) to register offline PWA Service Workers:

```bash
cd atelier-pwa
npx serve .
```

- Open the printed `http://localhost:PORT` or `https://<YOUR_DOMAIN>` link in your browser.
- **Android (Chrome)**: Menu (⋮) → "Add to Home screen."
- **iOS (Safari)**: Share icon → "Add to Home Screen."

## Standalone Build Automation

To keep `atelier-standalone.html` automatically synchronized with `index.html`, `styles.css`, `color-utils.js`, `csv-utils.js`, `outfit-engine.js`, and `app.js`, run:

```bash
node scripts/build-standalone.js
```

## Files

| File | Purpose |
|---|---|
| `index.html` | App shell — Poshak header, Closet (with 2-col grid & sheet form), Today, Review, Settings (AI provider selector for Gemini/Claude, stylist profile, CSV backup), Theme Switch, Lightbox |
| `atelier-standalone.html` | **Single-file standalone bundle**: Complete HTML + CSS + JS in 1 file compiled automatically via `scripts/build-standalone.js` |
| `styles.css` | Design system, role-based CSS tokens, light/dark themes, bottom sheet, FAB, scorecard, and lightbox styling |
| `color-utils.js` | **100% Offline Photo Intelligence**: Squared-distance K-Means++ dominant color extraction, optimized Sobel pattern detection, normalized ITA° skin tone analysis, boundary silhouette body type analysis |
| `app.js` | UI wiring, theme engine, 18-category system, bottom sheet controls, lightbox, scorecard, dynamic personal fit match, Gemini/Claude provider switching, closet CRUD |
| `csv-utils.js` | Reads/writes closet as CSV (parsing with standalone CR support, hex sanitization, header normalization, UTF-8 BOM, download) |
| `outfit-engine.js` | Outfit engines: `buildRuleBasedOutfit()` (shortlisting, formality SOP, personal fit calculations, scorecards), plus multi-provider AI helpers supporting **Gemini** (`generativelanguage.googleapis.com/v1/interactions`) and **Claude** (`api.anthropic.com/v1/messages`) for `requestAiOutfit()`, `requestAiClosetReview()`, `requestAiItemFields()`, and `analyzePersonalProfileAi()` |
| `scripts/build-standalone.js` | Build automation script to generate `atelier-standalone.html` using whitespace-tolerant regex |
| `manifest.json` | PWA install metadata (`Poshak — Outfit Stylist`, standalone display mode, maskable icons) |
| `sw.js` | Service worker — precaches app shell including `logo.png` (`poshak-v22`) with offline fetch fallback and bypasses both Gemini and Anthropic API hosts |
| `icons/` | App icons (192x192, 512x512, and 54px header logo) for home screen installation and app branding |

## Data model (one CSV row per item)

```
id,name,description,category,pattern,size,hex,photo
1,Navy chinos,"Slim fit, cotton twill",Chinos,Solid,32,#2e3a55,"data:image/jpeg;base64,..."
```

Export/Import buttons on the Closet tab read and write this exact format.
