# Sketchpad

A phone-first piano sketchpad for a producer learning piano: pick a key, play
chords and scales, build a loop, practise short lessons on the piano, with
suggested fingering and a printable sheet. One React file (`sketchpad.jsx`),
built into one self-contained HTML page, installable to the home screen.

| Where | What |
|---|---|
| `sketchpad.jsx` | The app: the screens and the sound. The music logic is imported from the modules below |
| `core/` | The **reusable assets**: 19 pure modules (naming chords from notes, voicing, harmony, bass, figures, fingering, the sheet, playback arithmetic …), each with its own requirements, interface and tests; start at `core/README.md` (`D-096`) |
| `sketchpad/` | The three modules that belong to Sketchpad alone: levels and tabs, the guide, the lessons |
| `sketchpad.feature` | Every behaviour as a Gherkin scenario, tagged `@auto` or `@manual` |
| `DESIGN.md`, `REQUIREMENTS.md`, `USE_CASES.md` | Why, what and for whom; decisions are `D-nnn` |
| `FEATURES.md`, `PLAYTEST.md`, `DONE.md` | Status, the manual test script, the definition of done |
| `tests/`, `tools/` | Tests, mutation testing, the DoD gates, the build |
| `site/`, `proto/` | App icons; prototypes agreed before building |
| `j6/` | The **J-6 Explorer**, a second app for the Roland J-6: `j6.mjs` (engine, search), `sets.mjs` (the 100 chord sets, imported by `tools/j6-import.mjs`), `labels.mjs` (reads the manual's chord labels), `progression.mjs`, `playback.mjs`, `sheet.mjs`, `app.jsx` (the page). It shares Sketchpad's theory, piano and sound (`D-086`, `D-087`) |

# Running the tests

```bash
node --test tests/*.test.mjs core/tests/*.test.mjs   # run everything (or: npm test)
node tools/core-check.mjs                            # the asset checks, C1–C4
node tools/mutate.mjs                                # check the tests themselves
node tools/check-done.mjs                            # every automated gate (incl. G15, sound: needs Playwright)
npm run sound                                        # does sound come out, under a phone's touch rules?
node tools/layout-check.mjs                          # is the screen laid out as asked? (gate G16)
node tools/instrument-check.mjs                      # do the instruments sound different? (gate G17)
```

**No build step.** The theory is modules (`core/`, `sketchpad/`) that the app, the
J-6 page and the tests all import, so the tests run against the code that ships
and there is no generated copy to go stale (`D-096`; before that, the theory was
cut out of `sketchpad.jsx` and tested as a generated module).

**Why tooling lives in `tools/`, not `tests/`.** `node --test tests/` treats
every file in the directory as a test file, which would execute the mutator.
Keep helpers out of the runner's path and pass the glob explicitly.

## What's covered

| Suite | Checks | What it protects |
|---|---|---|
| `theory.test.mjs` | 407 | Scales, chords, analysis, figures, key roles, naming, lessons, typed chord names |
| `j6.test.mjs` | 39 | J-6 Explorer: all 100 sets and the manual's spellings, data validation and its pinned errors, spelling, numerals, key, transpose, search |
| `site.test.mjs` | 8 | The installable site: manifest, iOS tags, offline cache, updates, and the J-6 app beside it (`D-076`, `D-087`) |
| `traceability.test.mjs` | 6 | That the feature file and the tests still describe the same product |
| `core/tests/*.test.mjs` | 184 | The reusable assets, one test per requirement in `core/REQUIREMENTS.md`, plus the architecture and contract tests (`D-096`) |
| `sketchpad/tests/*.test.mjs` | 20 | Sketchpad's own modules: levels and tabs, the guide, the lessons |

Scenarios tagged `@manual` in `sketchpad.feature` cover sound, timing and
legibility. Those cannot be asserted here and are checked by hand on a phone.

## Mutation testing

Passing tests prove nothing until you've seen them fail. `tools/mutate.mjs`
breaks the theory on purpose — one change at a time — and reports whether the
suite noticed. **225 mutants, all killed.** Two of those mutants only die because
of tests written specifically after an earlier run found them surviving.

Add a mutant whenever you add a feature. A mutant that reports `SKIP` has gone
stale against refactored code and needs rewriting, not deleting.

Current state: 664 automated checks, all passing.

## Before calling anything done

```bash
node tools/check-done.mjs
```

Runs the ten automated gates from `DONE.md` — suite, mutation score, stale
mutants, requirement traceability, theory purity, colour tokens, change-log
freshness, decision citation — and prints a verdict. The manual and judgement
gates in `DONE.md` still need a person.

# Putting it on your phones (`D-076`)

The app is one HTML file. To install it on an iPhone or iPad it has to live on
a website, because iOS will not run a downloaded HTML file.

**Build it** (Node 22):

```bash
npm install
npm run build     # build/sketchpad-app.html, the whole app in one file
npm run site      # dist/, the installable site: index.html, sw.js, manifest, icons; J-6 Explorer in dist/j6/
```

**Publish it with GitHub Pages.** `.github/workflows/pages.yml` runs the tests,
builds the site and publishes it on every push to `main`. Once, in the
repository on github.com: Settings → Pages → Source: **GitHub Actions**. The
site is then at `https://<user>.github.io/<repo>/`, and the J-6 Explorer at
`https://<user>.github.io/<repo>/j6/`.

On a free GitHub plan, Pages needs the repository to be **public**.

**Install:** open the site in **Safari** → Share → **Add to Home Screen**.
Open it once with a network; after that it works in flight mode. Anyone with the
link can do the same; no account is needed.

**Update:** push to `main`. Each phone picks up the new version the next time
the app is opened with a network, and uses it from the open after that.

## Browse progressions

Choose **Produce → Chords** and scroll to **Progressions**. Filter by genre,
mood, complexity and step count. Tap a chord to hear it. **Load loop** puts
the complete sequence into the loop editor, where **Play loop** repeats it.
When a loop already exists, **Replace current loop** replaces its contents.
The original eight-pad chord sets are still available below the browser.

The 120 entries use the current tonic and mode. An asterisk marks borrowed
tones. Complexity counts distinct pitches within an octave in the largest
chord. Mood tags are suggestions. **Scales** includes Egyptian, Yo and both
diminished patterns in either mode.

The standalone build embeds `progressions.json`. To refresh or check it,
follow the progression library instructions in Doinua's `docs/labs/README.md`.
