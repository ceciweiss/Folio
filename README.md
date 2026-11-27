# Folio — an AI ebook creator for creators with a community

> **Live prototype and versions.** Vercel serves `prototype/index.html`: the final, single-file build of the prototype (27 Nov 2026). The `src/` folder is the latest exported source snapshot, from earlier the same day. It does not yet include the last polish pass: the "Your book is ready" moment, the reworked Design panel (theme dropdown, Shuffle theme, Remove design), the reviewer panel in the header and the neutral interface palette. Run the source locally with `npm install` and `npm run dev`.


Folio is a desktop web prototype that takes a first-time creator from a rough idea to a designed ebook they can share. It was built for the Contrast "Product Design Builder" home assignment.

The AI is simulated, as the brief allows. Every "AI" decision is a readable rule in `src/content/`, so the experience is deterministic and every state can be reviewed.

## The flow

| Step | Screen | What the creator does |
|---|---|---|
| — | Landing | One screen that says what Folio does, with three steps and "Try an example". |
| Idea | Describe your idea | Writes one sentence, speaks it, or adds notes. Live "We understood" tags show topic, audience, theme and goal. When notes are attached, the creator chooses how much the AI may change them. |
| Idea | A few quick questions | Shown only when something important is missing. At most 3 questions. Each is skippable, and the assumptions are visible. Styled as a safeguard, not as an error. |
| Title | Pick a title | Three suggestions shown as rows, or the creator writes their own. A live cover preview updates as they choose. |
| Outline | Here's the plan | Optional. The creator can rename, reorder (drag or arrow buttons), remove (with Undo) or add chapters. |
| Draft | Writing your book | Copy changes for each chapter and for how the notes are used, and each chapter shows a source tag. A live preview shows the chapter being written and then the cover. |
| Draft | Living document | Writing and design on one screen. Chapter navigation is on the left. The editable spread is in the middle, with layout and template controls. The assistant chat is on the right. Every change has a summary and Undo. Selecting text shows a toolbar with "Ask AI to change", "Another version", Simpler, Shorter and Warmer. Each page has an "Ask AI to change this page" button. The chat also writes another version of a chapter. A first-look checklist guides the creator through the cover, the chapter plan and one full chapter. |
| Cover | Your cover | A simple cover editor in three parts. **Image:** "New illustration" draws a new scene in the browser (`components/CoverScene.tsx`: theme elements placed by a seed, in one of three compositions, inked in the style's technique), or "Upload photo" with an optional two-ink duotone that matches the theme. **Layout:** Image top, Image bottom, Full image, Arch, Type only. **Theme:** the style library ranked by the brief's mood, plus "Generate" for a new palette and type pairing. "Change one thing" (folded) reads a request (`content/coverAsk.ts`) and maps each phrase to one parameter. Versions are kept. |
| — | Preview and export | A real paginated preview. Real PDF and EPUB downloads. Optional cover and "About me · Join my circle" page. |
| — | Share | Copy link, WhatsApp, email and a reader view. A launch kit with a story image (1080×1920 PNG) and a caption. |

## Failure states

Use the **Test failures** switch at the bottom left. Each switch fails the next attempt once.

| Failure | How Folio recovers |
|---|---|
| Upload fails | The error card has Try again, "Paste the text instead" and "Choose another file". The idea is kept. |
| Writing stops halfway | The finished chapters are kept. Retry continues from the chapter that failed. The creator can also edit the brief or go back to the outline. |
| Saving fails | The change stays on the device, a "Not saved" status appears, and an error banner offers Retry. |
| Cover version fails | The current cover is kept, and the creator can try again. |
| Export fails | The book and the export settings are kept. The creator can try again or switch to EPUB. |
| Unclear input | Type only "tarot" to see the focused questions. In the assistant, a vague request gets a clarifying reply with suggestions. |

## Design system

The tokens in `src/styles/tokens.css` mirror the Figma variables:

- Primitives, then semantic tokens with Light and Dark modes.
- Spacing (4 px base), radius, stroke, effects and motion.

Typography:

- Instrument Serif for editorial moments only.
- Space Grotesk for the UI.
- IBM Plex Mono for metadata.

Book pages always stay paper-coloured. They support three templates: Pen, Riso and Kraft.

## Run

```bash
npm install
npm run dev          # local
npm run build        # production build in dist/ (Vercel)
npm run build:single # one self-contained index.html in dist-single/
```

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, select **Add New → Project** and import the repository. `vercel.json` tells Vercel to publish the prebuilt `prototype/` folder as is, with no install or build step.
3. Deploy. Routing is hash-based (`#/editor`), so no rewrites are needed.

To deploy the source build instead, delete `vercel.json`: Vercel then detects Vite, runs `npm run build` and publishes `dist`.

## Structure

```
src/
  content/   simulated AI: brief analysis, titles, outline, chapters, assistant
  components/ design-system components, cover art, book rendering
  screens/   one file per step
  lib/       pagination, PDF / EPUB / story export
  styles/    tokens.css, app.css, book.css
```
