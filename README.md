# Visual Sort

Visual Sort is a sorting algorithm playground for students, educators, and developers. Compare keys, watch values move, or step through one event at a time with synchronized pseudocode.

![Visual Sort desktop workspace with Bubble Sort ready to play](docs/screenshots/desktop-dark.png)

[Mobile screenshot](docs/screenshots/mobile-dark.png) · [Light theme with a paused Quick Sort step](docs/screenshots/desktop-light-step.png) · [Modernization report](docs/modernization-report.md)

## What you can do

- Run any of 15 algorithms with 1–400 values. Play, pause, resume, stop, reset, replay, or step through one event.
- Generate random, nearly sorted, reverse-sorted, already-sorted, or few-unique datasets. Apply a seed to reproduce a generated dataset for a given preset and size.
- Enter custom integers from −9,999 to 9,999 using spaces or commas. Radix Sort accepts non-negative integers.
- Follow comparisons, swaps, writes, pivots, active ranges, and finalized positions on the chart. View the current array as text.
- Read the implementation-specific guide or highlight the current pseudocode instruction. Inspect key comparisons, swaps, displayed-array writes, event count, and active playback time.
- Switch between dark and light themes. Enable synthesized tones and set the volume. Theme and audio preferences are stored locally.

## Supported algorithms

Bubble Sort, Merge Sort, Heap Sort, Selection Sort, Insertion Sort, Quick Sort, Radix Sort, Counting Sort, Bucket Sort, Shell Sort, Comb Sort, Gnome Sort, Pancake Sort, Tim Sort, and Cycle Sort.

## Local development

Use Node.js 24 LTS with `.nvmrc`. Supported versions are 22.18+ within 22.x, 24.x, and 26.x.

```sh
npm ci
npm run dev
```

Vite normally serves the app at `http://localhost:5173`. The stack uses React 18, strict TypeScript, Vite 8, native Web Audio, and plain CSS with custom properties. React and React DOM are the only production dependencies declared directly.

| Command                | Purpose                                                              |
| ---------------------- | -------------------------------------------------------------------- |
| `npm test`             | Node tests for algorithm correctness, replay, datasets, and playback |
| `npm run test:e2e`     | Playwright journeys against a production build, including axe checks |
| `npm run typecheck`    | Strict TypeScript checks                                             |
| `npm run lint`         | ESLint and React Hooks rules                                         |
| `npm run format:check` | Prettier verification                                                |
| `npm run format`       | Apply Prettier formatting                                            |
| `npm run build`        | Type-check and create `dist/`                                        |
| `npm run preview`      | Serve `dist/` for local verification                                 |

Install Chromium once with `npx playwright install chromium` before running the browser tests. With the production preview running, regenerate the checked-in screenshots and social preview with `npm run screenshots -- http://localhost:4173/`.

## Architecture

| Module                   | Responsibility                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------- |
| `src/algorithms/`        | Deterministic generators and the registry of implementation, pseudocode, complexity, and input metadata |
| `src/engine/playback.ts` | Run lifecycle, one animation-frame scheduler, event reduction, and statistics                           |
| `src/engine/audio.ts`    | Gesture-activated Web Audio, pitched tones, volume, and resource cleanup                                |
| `src/datasets.ts`        | Seeded presets, limits, and custom input parsing                                                        |
| `src/ui/`                | Configuration, visualization, statistics, and algorithm guide                                           |
| `src/styles/styles.css`  | Theme tokens, responsive layout, chart states, and motion preferences                                   |

The event stream works on a private copy of the input. `compare` includes both operands and their array positions when they still exist in the displayed array. `swap` and `write` are the mutations the controller applies. `inspect`, `pivot`, `range`, and `sorted` convey what the algorithm is doing. `complete` ends the run. Events select pseudocode lines through stable identifiers. At fast speeds, the last event in a frame supplies the current highlight.

The playback controller publishes snapshots through React's external-store API. It reuses the value array between frames with no displayed writes, and it applies a count and time budget per animation frame. At low rates it publishes individual events. Stopping preserves the visible frame. Reset and replay start from the original dataset. Changing datasets or algorithms invalidates the current run. Hiding the tab pauses playback.

A swap accounts for two displayed-array writes. Auxiliary buffer updates are outside that counter. **Operations** counts every consumed event except completion. Elapsed time counts active playback and excludes pauses. It measures animation playback. Completion is reported when the generator emits its completion event.

Tim Sort detects natural runs, extends short runs with stable binary insertion, balances its run stack, and gallops with a fixed threshold of seven. Complexity refers to the selected algorithm and excludes the playback engine's input copy and view state. [Tim Sort design reference](https://github.com/python/cpython/blob/main/Objects/listsort.txt)

## Static hosting

Build with `npm ci` and `npm run build`, then serve the contents of `dist/`. The application uses relative assets and has no backend, accounts, or environment secrets. For Vercel, use the repository root, the Vite preset, and Node.js 24. The checked-in configuration specifies installation, build, and output paths. [Vercel’s Vite documentation](https://vercel.com/docs/frameworks/frontend/vite)

After a public hostname is approved, set the Open Graph image to the absolute hosted URL in `index.html` and verify the resulting preview. The app includes the SVG logo and favicon, description, Open Graph tags, and a 1200 × 630 social image.

## Known limitations

- The playground visualizes one algorithm at a time.
- High playback speeds group intermediate events between paint frames. Step mode exposes each event individually.
- The 400-value view prioritizes the overall pattern. Open **Array values** to read the exact numbers.
- Automated browser and accessibility verification covers Chromium. Physical device, manual assistive-technology, and public deployment verification remain open.
