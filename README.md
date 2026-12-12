# Degree Tracker

An unofficial planning tool that shows Calvin University students where they stand on the Calvin Core, their majors, and their minors, using the Academic Progress export from Workday. CS 396/398 senior project, built on Prof. Ken Arnold's [Calvin Core Annotator](https://github.com/kcarnold/calvin-core).

- **App:** https://calvin26-27-seniorproject.github.io/DegreeTracker_2.0/
- **Project site** (vision, team, report, presentations): https://calvin26-27-seniorproject.github.io/DegreeTracker_2.0/about.html

This README is for developers. `CLAUDE.md` has the detailed design notes (requirement rules, data formats, and why things work the way they do).

## What the app does

A student exports Academic Progress from Workday (Student › Student Center › View My Academic Progress › Excel) and drops the `.xlsx` file into the app. Pasting the page's text also works.

- **Overview:** a donut and a summary box for the Calvin Core and each major and minor, on one page.
- **Calvin Core:** the tool's own check of every Core requirement against the student's entry-year catalog, compared with Workday's status. Disagreements are shown, not hidden.
- **Major / Minor tabs:** one tab per program on the record. BCS, CS+, and Nursing get the tool's own check from hand-checked files; every other program shows Workday's requirements, with the courses they name as course rows.
- **What if:** add or remove majors and minors and see how the student's courses would count.
- **Course rows:** "Also listed for" chips (other requirements a course appears under), sections from the saved course schedule, and **+ Plan** to see what a planned course would complete.
- **Show grades:** grades are hidden until the student turns them on.

**Privacy:** everything runs in the browser. The page's Content-Security-Policy blocks network requests (`connect-src 'none'`), so student data can't leave the page, and nothing is saved. Catalog, program, and schedule data are collected ahead of time and bundled into the page. Results are labeled unofficial; Workday is the official record.

## Getting started

Requires Node.js (and Python for the local server).

```powershell
npm install
npm run dev     # builds, then serves docs/ at http://localhost:8000
```

The app needs http, not `file://`, because of its CSP. On Windows, `.\dev.ps1` does the same as `npm run dev`.

## Build and test

```powershell
npm run build              # → docs/app.js, dist/extension.js, dist/bookmarklet.js, docs/bookmarklet.js, docs/overlap-view.js, docs/test-cases.html
npm test                   # unit tests (node:test) + integration harness
npm run test:unit          # unit tests only
npm run test:integration   # integration harness only
```

Commit the rebuilt `docs/app.js` with source changes: GitHub Pages serves `docs/` as is.

Test layers:

1. **Parsing** (`test/test-parsing.js`, `test/test-xlsx.js`): Workday pastes and the `.xlsx` export.
2. **Requirement logic** (`test/test-logic.js`, `test/test-opportunities.js`, `test/test-workday-status.js`): `analyze()` with real catalog data.
3. **Programs** (`test/test-programs.js`, `test/test-program-files.js`, `test/test-catalog-years.js`, `test/test-workday-courses.js`, `test/test-whatif.js`, `test/test-course-uses.js`).
4. **Catalog fidelity** (`test/test-catalog-claims.js`, `test/test-catalog-snapshot.js`, `test/test-app-fidelity.js`): the app never claims more than the catalog says, and generated data matches a fresh generation.
5. **Integration** (`test/run-test.js`): full pipeline with transcript snapshots.

Student transcripts for local testing go in `test/fixtures/` (gitignored). The committed sample export, `test/fixtures/academic-progress-sample.xlsx`, is scrubbed with `test/scrub-progress-xlsx.py`.

## Data and how to update it

All data is generated ahead of time and committed. The app makes no requests at run time.

| Data | Source | Update with |
|---|---|---|
| Calvin Core requirements (`catalog/`) | Catalog Core page HTML, saved from a real browser (the catalog's bot check blocks scripts) | `npm run generate-catalog -- <catoid>` |
| Every catalog program (`programs/<year>/.../program.json`, `programs/index.json`) | The catalog's widget API (`catalog.calvin.edu/widget-api`) | `npm run generate-programs` (rate-limited; don't run casually), then `npm run generate-course-index` and `npm run generate-whatif-programs` |
| Hand-checked programs (`programs/.../<id>-<catoid>.json`) | Each program's catalog page, read and checked by hand | Edit the file and the course list in `test/test-program-files.js` |
| Course sections and hours (`schedule/`) | Calvin Course Search exports, saved by hand once per term | `npm run generate-schedule` |

A new catalog year needs all of the above for that year (see `CLAUDE.md`). Tests fail when generated files are out of date.

**Planned:** requirement rules built from the Workday rule sets the Registrar uses. Raw Workday reports stay private; only rows for programs of study get published.

## Project structure

```
src/
  app.js           ← app entry: state, file/paste input, tabs, plan, What if
  app-render.js    ← app rendering (Overview, Core, programs, What if); testable in jsdom
  parse.js         ← Workday input parsers (.xlsx rows, pasted Academic Progress/History)
  xlsx.js          ← reads the .xlsx export in the browser (fflate + DOMParser)
  core.js          ← requirement logic: analyze(), catalog years, program checks
  course-uses.js   ← "Also listed for": where else each course is listed
  catalog-parse.js ← catalog Core page → requirement blocks
  catalog-courses.js ← generated union of course lists across catalogs (don't edit)
  motion.js        ← animations and the loading skeleton
  test-case.js     ← de-identified test case for bug reports
  render.js, ui.js, main.js, bookmarklet-entry.js ← catalog-page extension and bookmarklet
catalog/           ← saved Core page HTML + generated JSON
programs/          ← every catalog program (generated) + hand-checked program files
schedule/          ← saved course-search exports + generated sections.json
docs/              ← GitHub Pages: the app (index.html), project site (about.html), materials/, generated bundles
test/              ← node:test suites, generators, integration harness
build.js           ← esbuild config
```

## Frameworks and tools

No UI framework: the app, extension, and bookmarklet are plain JavaScript (ES modules), HTML, and CSS that use the DOM directly.

| Used for | What |
|---|---|
| Language | JavaScript (ES modules), HTML, CSS |
| Bundling | [esbuild](https://esbuild.github.io/) (`build.js`) |
| Reading Workday .xlsx exports | [fflate](https://github.com/101arrowz/fflate) and the browser's `DOMParser` (`src/xlsx.js`) |
| Tests | Node's built-in test runner (`node:test`, `node:assert`) |
| DOM in tests | [jsdom](https://github.com/jsdom/jsdom) |
| Browser extension | WebExtension Manifest (`manifest.json`; Chrome, Edge, Firefox) |
| Hosting | GitHub Pages (`docs/`) |
| Local preview | Python's `http.server` |

## Other tools in this repository

These come from the original Calvin Core Annotator and share `src/core.js`.

### Catalog extension and bookmarklet

Annotates the catalog's Core Program page in place:

- https://catalog.calvin.edu/content.php?catoid=25&navoid=803 (2026–27 catalog)
- https://catalog.calvin.edu/content.php?catoid=24&navoid=780 (2025–26 catalog)

When the page loads, the extension adds a collapsed Calvin Core Annotator panel above the catalog content; paste Workday Academic Progress or Academic History into it.

Load the extension locally (run `npm run build` first; the manifest points to `dist/extension.js`):

- **Chrome or Edge:** open `chrome://extensions` or `edge://extensions`, turn on Developer mode, click Load unpacked, and select this folder.
- **Firefox:** open `about:debugging`, click This Firefox, click Load Temporary Add-on, and select `manifest.json`. Temporary add-ons unload when Firefox restarts.

Bookmarklet: after `npm run build`, make a bookmark whose URL is `javascript:` followed by the contents of `dist/bookmarklet.js`, and click it on the catalog page. The hosted install page is `docs/bookmarklet.html`; its bookmarklet loads `bookmarklet.js` from the hosted site, so deploying a new `docs/bookmarklet.js` updates it without users replacing the bookmark.

### Program Overlap Viewer

A separate script for catalog program pages (`preview_program.php`): source `overlap_view.js`, install page `docs/overlap.html`, bundle `docs/overlap-view.js` (built by `npm run build`).
