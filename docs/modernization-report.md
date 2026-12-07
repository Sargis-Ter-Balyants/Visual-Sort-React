# Visual Sort modernization report

## Product

**Visual Sort — Sorting Algorithm Playground** is an interactive tool for learning how sorting algorithms work. Run a sort on up to 400 values, adjust the pace during playback, step through individual events, and inspect the corresponding pseudocode and operation counters.

The playground includes random, nearly sorted, reverse-sorted, already-sorted, few-unique, and custom datasets. Generated datasets can be reproduced with a preset, size, and seed. The interface offers a dark default theme, light theme, and gesture-activated audio with local preferences.

**Algorithms** · Bubble Sort, Merge Sort, Heap Sort, Selection Sort, Insertion Sort, Quick Sort, Radix Sort, Counting Sort, Bucket Sort, Shell Sort, Comb Sort, Gnome Sort, Pancake Sort, Tim Sort, and Cycle Sort.

## Engineering

- Kept React 18 and migrated from Create React App and SCSS to Vite 8, strict TypeScript, and CSS design tokens. The npm lockfile went from 1,484 to 198 package entries, including development dependencies.
- Replaced asynchronous algorithms that mutated visual objects with independently replayable, lazy generators. One registry owns implementations, input requirements, complexity, stability, in-place behavior, examples of use, and pseudocode.
- Corrected Gnome Sort's single-value boundary, Bucket Sort's reference-based reconstruction, and Heap Sort's repeated heap construction. Quick Sort now uses a three-way partition and recurses into the smaller side. Tim Sort now detects natural runs and uses binary insertion, a balanced run stack, and galloping.
- Replaced partial and stale cancellation flags with generation-checked animation frames and explicit lifecycle states. Reset, algorithm changes, and dataset replacement restore a fresh frame without publishing events from a previous run.
- Replaced module-level audio initialization and repeated MP3 fetching and decoding with one gesture-activated Web Audio context. Tones are throttled and the service cleans up on unmount.
- Kept the chart in the DOM. Playback batches events within a frame budget. Unchanged value snapshots are reused, memoized bars skip unchanged props, and dense charts omit individual number elements. Canvas and Workers were deferred following the 400-value profiles.
- Added labeled native controls, keyboard focus and skip navigation, playback announcements, a text view of the current array, patterned bar states, and reduced-motion support.

## Performance

Measured with Chromium 159.0.8154.6 on macOS arm64 in a 1440 × 1000 headless window with reduced motion. Both production builds ran Bubble Sort at their highest speed on the same deterministic 400-value input. The original, at `755437e`, was sampled for five seconds. The updated profile waited for completion. Times include UI interaction and observation overhead.

| Measurement                         | Original · 400 random values | Updated · same values | Updated · 400 strictly descending values |
| ----------------------------------- | ---------------------------: | --------------------: | ---------------------------------------: |
| Wall time in sample                 |      5,041 ms, still running |   2,362 ms, completed |                      2,849 ms, completed |
| Frame interval p95                  |                      16.8 ms |               16.7 ms |                                  16.7 ms |
| Chart attribute-mutation deliveries |                        1,037 |                   121 |                                      161 |
| Browser long tasks observed         |                            0 |                     0 |                                        0 |
| MP3 fetch attempts                  |                          339 |                     0 |                                        0 |
| Key comparisons                     |                            — |                79,797 |                                   79,800 |
| Swaps                               |                            — |                39,264 |                                   79,800 |
| Processed events                    |                            — |               119,855 |                                  160,398 |

Observed attribute mutations dropped from 84,228 to 28,691 between the two profiled revisions of the updated chart. The revision removed per-bar value attributes and avoided publishing chart updates for elapsed-only changes. The original and updated samples cover different portions of the run. Frame intervals and playback times describe the visualization experience, and a CPU benchmark would need a separate measurement. The production JavaScript gzip report went from 49.76 kB to 60.21 kB. The CSS gzip report went from 0.89 kB to 4.93 kB.

To reproduce the samples, serve the original production build from commit `755437e` on port 4176 and the current production build on port 4173. The profiler reads the original app’s deterministic input and uses it as the new app’s custom dataset. Omit the original URL to profile the strictly descending fixture.

```sh
npm run profile -- http://127.0.0.1:4173/ http://127.0.0.1:4176/
npm run profile -- http://127.0.0.1:4173/
```

## Verification and build

- 24 Node tests passed. They cover all 15 algorithms, edge cases and seeded randomized datasets, event replay, known operation counts, Tim Sort's adaptive paths, input constraints, and lifecycle transitions including stale callbacks.
- 12 Playwright tests passed. The checks cover algorithm selection, preset and seed handling, custom validation, playback, persisted theme and audio settings, reduced motion, keyboard focus, and responsive layout at 360, 390, 768, 1024, 1440, and 1920 pixels. Axe found zero violations in the tested dark and light views. Test journeys reported no console or page errors.
- Generated and visually inspected the desktop, mobile, and light-mode Chromium screenshots.
- A clean installation, type checking, linting, formatting checks, and the static production build passed on Node.js 24.23.0. Use Node.js 24 LTS, `npm ci`, and `npm run build`. Serve `dist/` from a static host or use the included Vercel configuration. The app requires no backend, secrets, or data storage service.
- Delivery branch is `feature/sorting-playground`, based on `755437e`. Run `git log -1 --oneline -- docs/modernization-report.md` for the commit containing this report. Release status is local feature branch only.

## Assets and AllMighties handoff

| Catalog item           | Value                                                                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Name                   | Visual Sort                                                                                                                       |
| Category               | Developer tools · Computer science education                                                                                      |
| Short description      | Explore 15 sorting algorithms with adjustable playback, interactive datasets, live operation counts, and step-by-step pseudocode. |
| Suggested action label | Open playground                                                                                                                   |
| Source                 | [Visual-Sort-React on GitHub](https://github.com/Sargis-Ter-Balyants/Visual-Sort-React)                                           |
| Logo and favicon       | [public/logo.svg](../public/logo.svg)                                                                                             |
| Social preview         | [public/social-preview.png](../public/social-preview.png), 1200 × 630                                                             |
| Desktop preview        | [docs/screenshots/desktop-dark.png](screenshots/desktop-dark.png)                                                                 |
| Mobile preview         | [docs/screenshots/mobile-dark.png](screenshots/mobile-dark.png)                                                                   |
| Light-mode preview     | [docs/screenshots/desktop-light-step.png](screenshots/desktop-light-step.png)                                                     |
| Runtime integration    | Link to the approved static URL. The playground runs client-side and only stores theme and audio preferences.                     |

The catalog entry still needs an approved public URL. At release, use the final host for the absolute Open Graph image URL and verify the preview. Recommended follow-up is a smoke test in Safari and Firefox with a physical mobile and manual screen-reader pass. Side-by-side algorithm comparison remains deferred. AllMighties site changes, deployment, and public release remain outside this delivery.

**Input and display limits.** The UI accepts 1–400 whole numbers from −9,999 to 9,999. Radix Sort accepts non-negative values. High speeds can skip visible intermediate frames while retaining event counts. Single-step playback exposes each event individually. The UI reports completion without estimating a percentage before the end of a lazy stream.
