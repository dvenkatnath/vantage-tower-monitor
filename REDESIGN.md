# Vantage redesign

## What changed
- New look: ground-control screen at dusk. Inter / Inter Tight, signal orange for the aircraft, mint for "cleared", red for findings. Light and dark both work.
- New 3D scene, one per site: Colombo rooftop among lit offices, Galle lattice on the harbour, Kandy lattice on a hill above the lake, Jaffna lattice among palmyra palms, Nuwara Eliya guyed mast with stays on a misty ridge. Blinking red aviation light on every mast.
- Each job now shows in the scene: camera cone (visual), heat palette with hot radio units (thermal), cyan lidar scan climbing the mast (twin), labelled hazard pins (climb check), azimuth rays with one sector off plan (crown audit), rain, gusts and lightning (monsoon), AI boxes with confidence (exception review), the CAASL approved flight volume (Sri Lanka rules). Drone has nav lights, strobes and a flight trail.
- Narration: 9 chapters (new: Sri Lanka rules). Each chapter names the selected site. Spoken sentence by sentence with live word-highlighted subtitles; voice picker, speed (0.9–1.3×), voice off still runs timed captions. Space plays/pauses, arrow keys step chapters.
- Below the stage: case KPIs, time and cost bars, gain meters, live altitude trace with the mast top marked, year of findings, the CAASL permit steps and TRCSL mast rules for the chosen site, sortie log, and "use your own figures" per site.

## Files
- `standalone/` — open `index.html` directly (keep `three.min.js` beside it). Replaces `artifacts/vantage.html`.
- `app-src/src/` — drop into the Grok/TanStack workspace, replacing the files of the same name:
  - `components/dashboard.tsx`, `components/tower-scene.tsx`, `components/tower-engine.ts` (new), `lib/narrator.ts` (new)
  - `data/intel.ts`, `styles.css`, `routes/index.tsx`, `routes/__root.tsx` (fonts only)
  - recharts and lucide-react are no longer used by this page (charts are plain SVG); they can stay installed.
- Checked: `tsc --noEmit` passes in the workspace and `npm run dev` serves the page; narration auto-advances.

Sample figures are a demonstration, not a live feed. Rules summary is public-source, not legal advice.
