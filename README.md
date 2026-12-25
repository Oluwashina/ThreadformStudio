# Threadform Studio

Threadform Studio is a browser-based fashion illustration workspace. It is designed for illustrators and designers who need a project home, a drawing canvas, croquis references, palettes, moodboards, and saved variations.

## Repository status

This project started as an empty workspace. The application is a Next.js App Router studio with TypeScript, Tailwind CSS, shadcn/ui, React Konva, Zustand, and Supabase-ready persistence.

## Architecture

The studio is split into modules so drawing, project management, and persistence stay independent:

- `src/components/dashboard` — project home and creation
- `src/components/editor` — illustration workspace chrome
- `src/components/moodboard` — freeform inspiration board
- `src/lib/canvas` — document defaults, geometry, import, export
- `src/lib/croquis` — original figure templates
- `src/lib/persistence` — local IndexedDB adapter and Supabase adapter
- `src/lib/export` — PNG export, with SVG/PDF reserved for later
- `src/stores/editor-store.ts` — canvas document, layers, history, tools
- `src/lib/ai` — optional future assistant interface, unused by the drawing engine

High-frequency pointer movement updates Konva nodes directly. Zustand is updated when a stroke, transform, or layer edit is committed.

## Persistence

If `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, the studio uses Supabase Auth, Postgres, and Storage. Apply `supabase/schema.sql` first.

If those keys are absent, the studio runs in labeled local mode and saves projects in IndexedDB so the editor remains usable.

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## First-milestone workflow

1. Enter the studio
2. Create a project
3. Draw with brush or eraser
4. Add a layer or reference image
5. Wait for autosave, then reopen the project

## Palette suggestions

The Color panel can suggest a fashion palette from a short mood, fabric, or collection prompt. Suggestions stay optional until you add them to the project palette.

If `OPENAI_API_KEY` is set, the studio asks that model for colors. `OPENAI_BASE_URL` and `OPENAI_MODEL` can point the same route at another OpenAI-compatible API. If no key is set, the studio returns labeled local palette suggestions so the feature still works in this browser.

AI features should stay behind `src/lib/ai` and should not own canvas state or drawing input.
