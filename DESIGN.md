# Sketchpad — Design

**What it is:** a phone-first web app for a producer who is learning piano and theory while making beats.
**The loop it serves:** pick a key → see chords worth playing → hear them → sketch a progression → understand why it works.
**Companions:** `USE_CASES.md` (what the user does) · `REQUIREMENTS.md` (what must be true) · `sketchpad.feature` (how it is checked) · `DONE.md` (when a change is finished).

---

## 1. Product

A sketchpad that explains itself. Not a DAW, ~~not a course,~~ not a performance instrument. It now has short lessons, but they are played, not read, and the reason for each step still arrives after the sound (`D-073`).

**Three ways in** (`D-072`). *Explore* — play with one chord and every dial on it. *Learn* — short lessons practised on the piano. *Create* — the sketchbook: build a loop and take it away on paper. A mode changes what is in front of you and in what order; it never owns a feature.

**Primary user.** Produces music, beginner on piano. Knows "my beat is in C# minor" but not what a submediant is. Wants theory as an explanation of something already heard.

**Success test.** On a phone, in under a minute: choose a key, tap chords, hear them, put four in a loop, press play, and read one sentence saying why they belong together.

**Not in scope.** Accounts, cloud sync, MIDI in or out, notation, real-time playability.

---

## 2. Architecture

Four layers, dependencies pointing down only.

```
ui/       React components — render state, emit intents
state/    one store: key, selection, progression, transport
audio/    Tone.js wrapper — performs a plan, owns its voices
theory/   pure functions — no React, no audio, no DOM, no randomness
data/     scales, chord sets, patterns, dictionary
```

**The rule that matters:** `theory/` is pure. It lives in modules (`core/`, and `sketchpad/` for what is Sketchpad's alone) that the app, the J-6 Explorer and the tests all import, so there is exactly one copy and it is the one that runs (`D-096`; it used to ship inside `sketchpad.jsx` between `THEORY:START` and `THEORY:END` markers and be extracted for testing, which `D-020` describes).

**Why it matters:** every bug class that could not be tested got fixed by moving the *decision* out of the audio layer and into a pure function — scheduling, voice budget, tab fallback. The pattern is in §5.

### Core types

```ts
type Midi = number;          // 21..108, C4 = 60
type PitchClass = number;    // 0..11, C = 0

KeyContext  { tonicPc, mode: "major"|"minor", scaleId }
ScaleDef    { id, name, iv[], mode, mood, tags[] }
Chord       { id, rootPc, sym, full, notes: Midi[], degreeIndex, roman }
Pattern     { id, name, kind: "bass"|"melody", styles[], steps: {p,d,r}[] }
ChordSet    { id, name, mode, slots: [offset, quality][], progression: number[] }
BarEvent    { voice: "chord"|"bass"|"riff", notes: Midi[], at, dur, vel }
```

### Two visual channels on the piano

| Channel | Carries | Matched on |
|---|---|---|
| **Fill** (clay) | harmony: sounding, selected chord, notes in the loop | the actual note |
| **Marker** (teal dot) | palette: home note, scale notes | the pitch class |

A chord is a voicing; a scale is a palette. That difference in kind is why the two channels match differently.

---

## 3. Settled decisions

Recorded once, not worth re-arguing.

| ID | Decision | Why |
|---|---|---|
| D-001 | Web app (PWA), not native | One codebase for phone and desktop; no app store |
| D-002 | Phone-first, ~380px portrait; responsive up | Stated use is a phone in one hand |
| D-003 | React + Vite + Tone.js; theory as data | Types and data catch note-math errors |
| D-004 | No backend, no accounts | Zero cost, zero privacy surface |
| D-005 | Static host on a subdomain, not inside WordPress | Avoids theme and plugin conflicts |
| D-006 | Notes are MIDI numbers internally; names are a display layer | Spelling changes touch one module |
| D-007 | A chord is a label plus an explicit voicing | Voicing is most of why a chord sounds good |
| D-008 | In-Key mode and Set mode feed one chord grid | Beginner and genre paths don't compete |
| D-009 | One instrument behind an interface | Adding a sound is data, not surgery |
| D-010 | One bar per chord, 4–8 slots | Simplest thing that supports the core loop |
| D-011 | Explanation is reactive and never modal | Theory follows the sound, never precedes it |
| D-012 | Beginner / Producer modes; beginner default | One content model, two rendering levels |
| D-013 | No MIDI export in v1 | Data model already fits it when wanted |
| D-014 | Chord-set content is ours; the J-6 is a structural reference only | Their tables are their content |
| D-015 | Session state survives reload; no saved projects | Losing a sketch to a reload is the hated failure |
| D-018 | Bone palette; colours named by role, never by colour | A light ground leaves room for more roles |
| D-019 | Note naming is pluggable; letters and fixed-do ship | A third system is an array, not logic |
| D-020 | ~~Tests are extracted from the shipped theory block~~ **Replaced by `D-096`**: the theory is modules that the tests import | One copy of the theory, and it is the live one — still true, by a simpler means |
| D-021 | Behaviour is specified in Gherkin before it is asserted | The shared artefact between intent and test |
| D-022 | Rhythm is sixteenth-note steps; no swing, no tuplets | Coarse enough to reason about, fine enough for the genres |
| D-026 | Scenario/test traceability is enforced, not trusted | It rotted within one session when it was not |
| D-027 | Tests are validated by mutation, not by passing | Two assertions here passed while testing nothing |
| D-030 | Notes are short by default; ~~mute is a standing state~~ *(the mute and silence buttons were removed, `D-106`)* | Silence stops what sounds now; mute is a mode |
| D-032 | ~~The build step runs before the tests~~ **Replaced by `D-096`**: there is no generated module to go stale | A stale module once produced 70 green false passes; with none generated, it cannot happen |

---

## 4. Decisions worth reading

The ones that carry a lesson rather than a preference.

### D-016 — Two visual channels

Chord and scale were competing for one channel — the key's fill — so one always hid the other. Split them: **fill** carries harmony, a **dot** carries the scale. A key can now say both things at once, and the informative combinations read without instruction: accent with a dot is a safe chord tone; accent without one is the interesting note from outside the scale.

### D-017 — Voices must always be releasable

Loop chords were held for a full bar with no explicit release, so they accumulated and rang forever. Three rules, all mandatory: a scheduled note is always shorter than the gap before the next; stopping the transport also releases held voices; and a **Silence** control exists at all times that kills sound without destroying the user's work. Every audio path added since has had to satisfy all three.

### D-023 — Figures are authored rhythm plus generated pitch

Authored patterns are musical but don't transpose; generated rules transpose but sound generic. So split them. A **pattern** carries rhythm and intent — "root here, chord tone on the and-of-2, approach the next chord at the end" — and never names a pitch. **Rules** resolve each intent against the current chord, the next chord and the scale. One pattern works in every key and still sounds like its genre. Adding a style means writing steps, not code.

The generator being pure is what caught the "Rising line" pattern shipping with undirected motion — it did not rise, and its description was a lie. Hence the `stepUp` / `stepDown` roles, and a test that a named shape holds.

### D-024 — Randomness is seeded, never ambient

Variation comes from a seed held in state; "suggest again" increments it. No `Math.random` in the theory layer. Every figure is reproducible from `(pattern, chord, next chord, scale, seed)`, so it can be asserted, reported in a bug, and later saved.

### D-025 — Harmony is judged against the key, melody against the palette

`explainChord` compared chord tones to whichever scale was selected. But minor pentatonic and blues are *subsets* of the key offered as melodic palettes, so selecting one made the ordinary ♭VI chord report as "outside the scale" — a confident, fluent, false explanation.

Two questions, answered separately: *is this chord in the key?* is harmonic and always judged against the parent scale. *Are all its notes in my palette?* is melodic and mentioned gently. The word "scale" was doing two jobs and hiding a bug.

**Why it survived two sessions:** every test used natural minor, where the parent scale and the palette are the same object. The suite never varied the thing that mattered.

### D-028 — Done is defined, and measured

Two failures reached the product with no gate noticing, and neither was a coding error. `DONE.md` defines gates across requirements, documentation, tests, code, manual verification and judgement; `tools/check-done.mjs` measures the eleven a machine can judge.

Two clauses earn their place. **DoD-16:** anything that varies — key, scale, seed, naming — must be varied in at least one test. **The refactor rule:** if the mutation score moves, it was not a refactor. The judgement gates stay explicitly human; no script will answer "does it sound good, or merely correct?"

### D-029 — Sharp keys are grey, not black

Near-black sharps forced a second dark variant of every colour and still read weakly. A warm mid-grey means both key types are light and one colour language covers the whole keyboard. The dot rule changed from *which key type* to *how saturated is the fill*. Less like a real piano; the keyboard here is a diagram of harmony, not a photograph.

### D-031 — A bar is planned before it is played

Reported as: sound keeps running on, then everything goes silent. Four defects. Durations were built by string arithmetic and handed to a text parser. Nothing bounded a note against its neighbour. Polyphony was capped below the worst case, and exceeding it throws *inside the transport callback* with no `try/catch`, ending playback for the session. And mobile browsers suspend the audio context without resuming.

`planBar` is now a pure function returning events with times and durations **in seconds**, where no voice holds two notes at once and every note is clamped to end — with an audible gap — before its successor. The audio layer only performs the plan.

**The lesson:** two earlier fixes treated symptoms because the defect lived in a layer nothing could test. Making the schedule a pure value is what let the tests reach it.

### D-033 — A chord is lit as a voicing, not as a set of pitch classes

Chords are stored as explicit voicings and then lit by pitch class, so every octave of every chord tone lit at once. The fill channel now matches the actual note; the marker stays pitch-class based. Three lit keys instead of nine, and the user can read a voicing off the keyboard at the right octave.

### D-034 — A struck voice, and a mix

"Notes are very long" persisted after two rounds of shortening durations, because the length was never coming from the durations. The envelope held at 8% for as long as the note lasted, and a 1.4s reverb tail sat under everything. **Sustain 0** and a short room fixed what duration changes could not. Velocity moved into `planBar` — chords quieter than bass and riff — so the mix is a property of the plan and is checked like anything else.

### D-035 — The theory layer covers chords as objects of study

Added: a **chord dictionary** of fifteen qualities on any root with formula and description; **inversions**; **bass options** ranked root → fifth → third → seventh → passing; **bass transitions** (direct, scale walk, fifth approach, chromatic); and **chord sets** of eight slots plus a progression, authored in C and transposed.

Ninths forced a real fix: `voice()` was fed pitch-class-reduced intervals, so a ninth became a second beside the root. `stackAscending` stacks upward instead.

**A test taught me something here.** I asserted every chord set starts on the tonic. The ii–V–I set correctly does not. The assumption was mine, not the data's.

### D-036 — Five tabs, one persistent context

The single column had reached the point where the piano was pushed off screen by the thing it illustrated. Key and piano stay pinned; five tabs below, each answering one question. Every tab reads the same selected chord and scale, so moving between them changes the question, not the state.

### D-037 — The audio chain is the simplest thing that can sound, and it reports on itself

After the restructure the app went silent, and I could not reproduce it — the build environment has no audio device. I formed a theory from reading library source and it was wrong.

So: strip the chain to one synth straight to the speaker, and make the app *say* what it is doing — context state, current voice, the actual error if construction failed, and a **test sound** button that plays one note through the same path as everything else. If that note sounds and the app does not, the fault is not the chain.

The audio layer is the one part of this project that cannot be unit tested. It gets the next best thing: it reports its own state to the person who can observe it.

### D-038 — The app owns its voices

Silence after about thirty notes — and thirty is not a round number by accident, the polyphony limit was 32. Voices were allocated and never returned. A voice rejoins the library's pool only when a silence callback fires, and with `sustain: 0` two stops are scheduled for the same oscillator; somewhere in there the callback stops arriving.

So stop borrowing the pool. One synth per note, destroyed when the note is finished. What remains is a **budget**, and a budget is arithmetic: `voiceLifetime`, `reapVoices` and `allocatable`, with eight scenarios and three mutants including a simulated eight-bar loop that fails if voices accumulate. Under pressure the app now drops a note rather than going silent forever, which is the right way round. The live voice count is on screen, and a **reset audio** control exists so nobody has to reload.

### D-039 — Two silent failures: a moved API and a missing fallback

Tone 15 moved the transport behind an accessor. `Tone.Transport` still resolves to an object, so nothing threw — but `scheduleRepeat` was `undefined` and the loop scheduled nothing, silently. The most dangerous shape of API change.

Separately, the Bass tab required an explicitly *selected* chord, so a loop built with the "add" button left it empty — telling someone who had picked four chords to pick a chord. `activeChordFor` falls through: selection, then the playing bar, then the loop's first chord, then home.

**What connects them:** both failed quietly. A checked API returning `undefined` and an empty state giving no reason are the same bug in different clothes. Where the app cannot do something, it now says what it could not do.

---

> **Note.** `D-040` to `D-059` were written at the time but never reached this file: every insert used an anchor that did not match, and the duplicate guard saw the change-log mention and skipped in silence. They were reconstructed on 2026-09-13, and gate **G13** now fails when a decision is cited without being written. Some detail from the originals is lost; what follows is what each decided and why.

### D-040 — Instruments are data, not code

Four presets, each a row of data: voice kind, envelope, volume, release, and whether echo suits it. The `release` field feeds the voice budget (`D-038`), so a long tail is accounted for rather than leaked, and a test asserts the declared release matches the envelope's.

### D-041 — One echo, one switch

A `FeedbackDelay` sits permanently in the chain with its wet level at zero when off, because adding and removing nodes while notes are in flight loses them. Settings are fixed per instrument; there are no knobs. Bounds are tested: it can neither drown the dry signal nor run away.

### D-042 — Voicings, the J-6 lesson applied

Voicings were first-class in the data model from the start and every chord still appeared in one arrangement. `voicingsFor` returns close, open (drop-2), spread, rootless and shell. The chosen arrangement is what sounds *and* what the piano lights, because the arrangement is the chord rather than a decoration of it.

### D-043 — Our own loop scheduler

The library transport failed silently twice and could not be reproduced here. A `setInterval` tick asks `barsToSchedule` which bars fall inside a lookahead window. Third time this project took a decision back from a library in order to test it.

### D-044 — Theory that answers back

Four teaching functions, each named after the question the user is asking: `suggestScaleFor` (a foreign chord belongs to a scale you have not chosen), `harmonizeSteps` (building a chord out of the scale, lit on the piano), `voiceLeading` (what holds, what moves, measured), `suggestNextChords` (ranked by how harmony behaves). The dictionary also began playing in close position, because through a rootless arrangement a major and a minor triad sound far more alike than they are.

### D-045 — The piano is an instrument, not just a diagram

Holding a key sustains; pressed notes live in a separate map from timed voices so a finger cannot be reaped out from under itself. Four octaves in a scrollable strip.

### D-046 — The palette follows the scale you chose, and labels hold still

Choosing Dorian changed the notes and the mood text and left the chord palette showing natural-minor chords. Any seven-note scale is now harmonised directly. Separately, note labels moved when a marker dot appeared; both are absolutely positioned now, because a label that shifts because of data is unreadable at a glance.

### D-047 — The piano is an input device, not only a display

`identifyChord` returns **every** reading, ranked, rather than picking one: `E G# B C#` genuinely is both `E6` and `C#m7/E`. It lives in its own tab, because selecting and playing are opposite behaviours on the same control and a mode toggle is a thing to mis-set. Arpeggios and `smoothestVoicing` came in alongside.

### D-048 — Your own material, and intention as a way in

A selection saved from Find becomes an object that behaves like anything built in, with the voicing kept **as played**. `harmonizeIntervals` was split out so a seven-note scale someone invented harmonises into its own chords. The Scales tab leads with an intention — producers think "something soulful", not "Dorian".

### D-049 — A reading pass before the first play test

Three bugs found by re-reading rather than running: a saved scale never lit the piano, tapping a voicing played the previous one, and a held key never stopped if you changed tab. All three lived in the component, which is the layer with no tests.

### D-050 — The guide is content, not decoration

A "How to use" tab whose sections are **data**, with a test asserting every tab has one. A new tab therefore cannot ship undocumented.

### D-051 — The two-sentence cap was a rule nobody checked

`D-011` capped beginner explanations at two sentences. Measured: 1,728 of 2,520 broke it. Fixed by rewriting the copy — role descriptions became phrases rather than sentences — and now asserted. A constraint that lives only in prose is an intention.

### D-052 — Several fingers at once

`setSounding` replaced the set on every press, so a second finger unlit the first. Bookkeeping moved into `heldAfterDown` / `heldAfterUp`, with a ninth finger refused rather than stealing a voice. The keys also had to take `touch-action: none`, or a second finger reads as a pan.

### D-053 — A finger that rolls across the keys

A touch is implicitly captured by the element it started on, so a key can never learn a finger arrived. `slideTo` works out what should sound given where the fingers are — pressing the new note, releasing the old, and not releasing one another finger still holds.

### D-054 — The browser was taking the finger away

`touch-action` is intersected down the ancestor chain, so the scroll strip could not live inside a keyboard marked `none`. The strip became a sibling. This fixed a real problem and the glissando still did nothing, which was the signal that the approach was wrong.

### D-055 — Geometry instead of the DOM, and listeners on the window

Both earlier attempts depended on `elementFromPoint`, pointer capture and event retargeting all behaving — three assumptions in a layer with no tests. `keyAtPosition` makes the question arithmetic, and events come from the window.

### D-056 — Three ideas from the comparison worth having

The **melody guide** (lands well / moves through / pulls, over the current chord), **what changed** (only the moved notes ringed and named), and **how adventurous** (one slider from the plain triads of the key to borrowed and chromatic colour, each marked with a reason).

### D-057 — A sheet you can take away from the device

The opposite of MIDI export. HTML rather than PDF, because the print dialogue gives paper, PDF and copy-paste from one implementation. Diagrams rather than chord names, since nothing on paper can be tapped and a name tells the player nothing they did not know.

### D-058 — Levels, because the first impression was a menu

The old Beginner/Producer toggle changed how things were described and never what was shown. Three levels — Start, Produce, Study — that **only ever add**, with a test that `UC-00` is completable at the simplest one.

### D-059 — Extended chords, and the spacing that makes them

A minor eleventh stacked in thirds is mud; in fourths it is the sound people mean. Eleven new qualities, each carrying a **signature voicing** beside its formula. A test of mine was wrong about music: the classic `m11` shape drops the 9th on purpose, so the rule is to keep the root and the extension the chord is *named* for.

---

### D-060 — Defaults, and chords that follow the keyboard

It opened in C# minor because that is the key in the original brief; for anyone else that is an odd first impression. It opens in **C major** now, with **major offered before minor**.

**Shifting the octave moved the picture and left the sound behind.** Chords were pinned to C3 whatever the keyboard showed — invisible by reading, because the lighting and the audio were each individually correct. `voice` now takes a base octave and every chord source threads it through.

### D-061 — Rooms, not just an echo

One basic delay was the whole effects chain, which is most of why everything sounded dry and small. The chain is now **voice → delay → reverb → out**, both always present and at zero when off, since swapping nodes while notes are in flight loses them. Four spaces — Dry, Room, Hall, Cave — each a named setting rather than a knob.

### D-062 — Recorded sound, because synthesis was the problem

Reported: it sounds like a toy, and the Rhodes sounds like a marimba.

**The Rhodes diagnosis was specific and useful.** A Rhodes is a struck tine: the bell lives in the *attack*, and what follows is close to a sine with a long tail. My preset kept the bell ringing for the whole note, which is the recipe for a marimba. The modulation envelope now dies in 120ms while the carrier decays over three seconds.

A sampled grand piano was added alongside. A test needed revising rather than satisfying: "only the pad sustains, everything else is zero" was right when every voice was a plain triangle, but a real Rhodes has a *tail*. A pad sustains above 0.4; anything struck stays at or below 0.1.

### D-063 — A crash that showed nothing at all

`Cannot access 'samplerFor' before initialization`, and the app never appeared. A dependency array is evaluated where it is written, so naming a `const` declared further down throws during the first render and nothing mounts.

**Gate G12** now scans every `useCallback` dependency array for a name defined later in the file. What did not catch it: 305 passing tests, twelve green gates and a clean build — all of which look at the theory layer or the documents. The shell needs *static* checks, since it cannot have behavioural ones here.

### D-064 — The piano that could never finish loading

Three faults, compounding. The record of "we are loading this" was written **after** the sampler was constructed, so when files are already cached `onload` fired during construction, wrote into an entry that did not exist, threw, was swallowed, and left nothing recorded — rebuilding the sampler on every note, for ever.

Not-loaded also meant **silent**, which is indistinguishable from broken. And nothing ever gave up. Now: record first, play through a named **stand-in** synth until the recordings arrive, and give up out loud after twelve seconds.

**An instrument that cannot sound is not an instrument.** Every sampled preset must name a stand-in, it must be a synth rather than another download, and it must decay at a similar rate.

### D-065 — Voicings were being derived from the last voicing

Reported: the big extended chords all sound similar. A plain logic error — choosing an arrangement **rewrote the chord's notes**, so the next list was computed from the previous choice. After two or three picks they had all converged.

Arrangements now derive from the chord's canonical close position, and a chord carries the octave it was built in rather than having it guessed from its current shape.

Underneath that, a musical fault: Open was a drop-2, which opens a four-note chord but leaves a six-note thirteenth just as crowded. Five notes and up now drop two.

### D-066 — A pool of voices instead of a new one per note

Reported: after a while the audio scrambles and slows down, and reset does not help. Every note built a fresh synth, wired it through delay and reverb, and disposed of it a second later — hundreds of nodes a minute.

A fixed pool per instrument is built once and reused. **Reset** now genuinely rebuilds it, since releasing notes is no use when the graph itself is the problem.

**A mutant that took two attempts to kill:** removing the free-voice check still passed, because the voice finishing soonest is also free whenever any voice is. The difference is *which* free voice, and allocation that depends on history cannot be reasoned about.

### D-067 — Recorded sound is offered, not assumed

The sample host is blocked in this environment, so the piano never arrives. Making it the default meant opening the app to silence. The grand is still there and still loads where it can, but **the instrument the app opens with must never depend on a download.**

### D-068 — Rolling a chord, so you can hear the notes in it

Six notes struck together are one sound, and a wide thirteenth becomes a wash. Spreading the same notes over a fraction of a second makes each audible while the chord still arrives as a chord.

Three settings: Together, Roll (45ms a note), Slow roll (110ms). Not an arpeggio — the notes overlap and sustain together, only their attacks are staggered. The spread is capped at half the note's length, so **the roll never outlasts the note it belongs to**.

---

---

### D-069 — The recordings travel with the app

Fetching samples from another site failed wherever that site is not on the page's allow-list, which is silence for a first-time user (`D-067`). The fix is not a better host: it is not to need one.

Seven notes — C2, F#2, C3, F#3, C4, F#4, C5 — are embedded directly in the file as data URIs. Mono, 22 kHz, 2.6 seconds with a short fade, about 11 kB each: **100 kB of base64 in total**, against an app that was already 183 kB. Nothing is downloaded, it works offline, and the grand piano can be the default again.

**Why seven and not four or fifteen.** Every note is within three semitones of a real recording, so nothing is stretched far enough to sound obviously wrong. A test asserts that spacing rather than the count, because the count is not the thing that matters.

**Credit.** These are the Salamander Grand Piano recordings by Alexander Holm, under CC-BY 3.0 — someone else's work, shipped inside the product, under a licence that requires attribution. The credit is shown in the app beside the instrument, is in the guide, and is asserted by a test so it cannot be quietly dropped. **I could not reach the licence file from this environment to re-read it; that should be verified against the source before publishing anywhere public.**

The stand-in is kept even though nothing is downloaded now, because decoding can fail where downloading cannot.

---

### D-071 — The samples did not cover the keyboard, and the test said they did

`R-230` claimed every note was within a few semitones of a real recording. It was false, and the scenario named as verifying it did not check it.

Seven recordings spanned C2 to C5 — 36 semitones. The keyboard is four octaves wide and its scroll went up to midi 84, so the playable range was midi 24 to 132. Everything above C5 was the C5 recording sped up: an octave at C6, two at C7, four times playback rate, a 2.7-second note collapsed to 0.67. Thin and plinky, not a piano. Basslines made it worse at the other end, sitting at the chord root minus 24, below the lowest recording.

The test measured the gaps *between* samples and asserted they were at most six semitones. That is a true statement about the list, and it says nothing about the keyboard. This is `D-025` again in a new place: a property checked in isolation from the thing that varies. The sample list was the only input; the range it had to cover was never part of the test.

Two changes. The set is now thirteen recordings, every six semitones from C1 to C7, taken from the same Salamander library at a single velocity layer so the loudness does not step between them. And the coverage question moved into pure functions — `stretchAt`, `worstStretch`, `PIANO_RANGE` — which walk the real range note by note. The octave clamp is derived from the same constants rather than typed in, so widening the sample span widens the keyboard and there is nothing separate to remember.

The duplicate check had the same shape of flaw. It compared the first 64 characters of each payload, which is the mp3 header — it carries the duration and nothing about the sound. The old samples had different durations, so it passed; encoding thirteen notes to the same length made it fail, correctly, for a set with no duplicates in it. It now compares the audio.

**Cost.** The file grows from about 280 kB to about 377 kB. Loaded once, then offline forever, so this is the right trade.

**Not fixed here.** The keyboard window is 48 semitones and the span is 72, so the scroll range is now midi 24 to 48. The default position is 48, which means the octave-up arrow starts at its limit; it is disabled rather than silently inert. Whether the default should move down is a separate question.

**Still open.** Basslines at root minus 24 land at C1 to B1, where almost all the energy is in one narrow band around 80–160 Hz with no upper harmonics to give the ear pitch. That reads as mud on a phone, and it is a placement decision rather than a sample defect. A fix belongs in `bassOptions`, not in the recordings.

### D-070 — Embedding was not enough: it still went through fetch

The recordings were inside the app (`D-069`) and the status line still said the piano had not arrived. Embedding removed the *remote* request; it did not remove the request.

Handing the audio library a `data:` URI still makes it call `fetch`, and a page whose policy restricts where requests may go blocks a data URI as readily as a website. The bytes were sitting in memory and the app was asking permission to go and get them.

**The fix is to decode them ourselves.** `atob` to bytes, `decodeAudioData` to audio buffers, and the sampler is constructed from buffers rather than URLs. No request of any kind.

**What is testable here and what is not.** Decoding needs an audio device, which this environment does not have, so the checks cover the part that is arithmetic: every sample separates cleanly into a payload, holds a plausible number of bytes, is valid base64, **begins with an MPEG frame**, and is distinct from the others. That last one matters most — a truncated or wrongly encoded embed decodes to nothing and looks exactly like a network failure, which is precisely the confusion this bug caused.

**The pattern, for the fourth time.** Three earlier fixes failed because they depended on something in the shell that could not be observed from here: pointer capture, the library transport, a voice pool. This is the same shape. The reliable move has been to stop asking an outside system for something and do it in code that can be checked.

### D-072 — Three modes by intent: Explore, Learn, Create

**Context.** Mapping the main scenario onto the tabs showed one pass of `UC-00` visiting seven tabs, returning to Chords and Scales twice each. The tabs are named after theory — chords, scales, bass — while what the user actually does is one of three things, in his own words: *explore* ("just play with chords, open, close, 7th, all variants"), *learn* ("learn music, with theory on it, while playing"), and *create* ("just a sketchbook with extra output, a paper version as we have").

**Decision.** Organise the app by intent, not by subject.

| Mode | The piano is | Starts from | When you stop touching it |
|---|---|---|---|
| Explore | an instrument | one chord | it waits |
| Learn | a teacher's hand, showing and checking | a lesson | it tells you what's next |
| Create | a readout you copy from | your sketch | the loop keeps playing |

**The rule that stops three modes becoming three apps:** a mode never owns a feature. Anything you hear in any mode goes to the sketchbook in one tap. A mode changes what is foregrounded, the order things come in, and what happens when you pause.

**What it replaces.** `UC-00` stays as the Create scenario. Start / Produce / Study (`D-058`) gate by *difficulty*, which is the wrong axis: it put anything educational at Study, behind the create toolkit, when learning has the fewest prerequisites of all. The levels go when the modes are built; until then Learn is reachable from Start (`D-073`). Difficulty moves into lesson order in Learn and into folded-away dials in Explore.

**Order of work.** Learn first, because it was asked for and because it proves the one-tap rule (a lesson's progression goes to the loop). Explore next: it needs no new theory, only the scattered dials gathered around one chord. Create last, because its missing half is saving, which is the sketch code on paper and then `UC-33`.

### D-073 — Lessons you practise on the piano, judged note by note

**Context.** The user wanted help learning chords and scales and practising them: "mini lessons, where then I practise the lesson in the piano." The app already held a dozen lessons' worth of material (harmonisation, voice leading, borrowed chords, inversions) with no order and no thread, and "quizzes" had been ruled out as "not a course" (`D-011`).

**Decision.** A Learn tab of ten short lessons — the home note, the major and minor scales, the minor pentatonic, the first chord, major to minor, the three main chords, the four-chord loop, inversions and sevenths — each two to four steps, each step asking for something to be *played*. The app listens to the piano and answers every note.

Four choices carry the weight:

1. **Lessons are data and are built for any key.** `buildLesson(id, root)` produces the steps from the same `harmonize` and `scalePcs` the rest of the app uses, so every lesson works in all twelve keys and a lesson's chords are exactly the Chords tab's chords. When one is finished, "again in G" moves the key one step round the circle of fifths — the key that differs by one note, and the natural next place to practise.
2. **Judging is a pure function.** `practiceNote(target, attempt, midi)` is the part a learner has to trust, so it lives in the theory layer and is tested like the rest. A chord can be played in any order, in any octave, one note at a time or together; a scale must go in order and in the direction asked; an inversion also needs the named note at the bottom. The strongest test feeds every step's own demonstration back into the checker, in every lesson and every key: the answer the app shows must be one the app accepts.
3. **A slip costs nothing and still teaches.** A wrong note is never added and never resets the attempt; it is named, along with the note that was wanted, so the mistake itself teaches a name. Slips are counted and shown at the end, so a sloppy run is visible without being punished.
4. **The reason comes after the sound.** A step's prompt says what to play; its *why* only appears once it has been played. That keeps `D-011` — theory follows the sound — inside a lesson, so this reverses "not a course" without reversing the principle behind it.

**While a lesson is open, the piano only shows the lesson.** Scale dots would give a scale step away before it was played, and the loop's colours would compete, so both are hidden; the home dot stays. "Show me" lights and plays the answer; "Hint" lights only the next note needed; the notes already right are marked.

**What had to change.** `R-190` capped Start at four tabs. Learn is the one a beginner needs most, and the levels are going (`D-072`), so the cap is five until they do. The guide's first line no longer says "it is not a course."

**Verified in the shell for the first time.** Chromium is available in this environment, so the Learn tab was driven headless: 21 checks clicking the real keyboard and reading what the app said back. The component shell has never had behavioural checks before; this one is not yet part of the gate run.

**Known and not fixed.** ~~Notes are spelled with sharps everywhere (`D-006`), so "C minor" reads C D D# F G G# A# rather than C D E♭ F G A♭ B♭.~~ Fixed the same day (`D-074`). A finger sliding chromatically up the keys will complete a scale step, because wrong notes cost nothing; the slip count shows it.

### D-074 — Notes spelled the way the key writes them, and a chord that vanished

**Context.** The first lessons taught note names, and every black key was a sharp, so the C minor scale was taught as C D D# F G G# A#. That is wrong in a way that matters: a learner who reads "D#" in C minor has been taught a name no score will ever show them. A search while fixing it found two more faults of the same family. Four explanations — Build it, voice leading, Find, and the smoothest-voicing note — read straight from the sharp letter names and ignored the naming layer entirely, so they never spoke Do-Re-Mi either. And the chord table listed the formula `0,2,5,7` twice: once wrongly as sus2 and once as sus4(9). In an object literal the second silently wins, so sus2 was not in the table at all, and C D G was only named through a lower-ranked fallback.

**Decision.** A naming system can now be a *spelling for one key*, built by `spelling(system, tonic, mode)`. Plain `"letters"` and `"solfege"` still work and still spell with sharps, so nothing that relied on them moved. The rule for a key, in order:

1. The key leans flat or sharp by its side of the circle: F, B♭, E♭, A♭, D♭ and C lean flat, the rest sharp; a minor key follows the major it shares its notes with.
2. Every note of the key takes its scale degree's letter, and so do the common alterations — ♭3 ♭6 ♭7 ♯4 in major, the raised 6th and 7th, major 3rd and ♭2 in minor. That is what makes the borrowed chords right: in G major, which leans sharp, G minor's third is still B♭; in A minor the leading note is G#, not A♭.
3. A white key is never written with an accidental. Where the letter rule would need E#, B#, F♭ or C♭, the plain name is used instead. Only two keys in the picker hit this in their own scale — F# major and D# minor, which show F for E# — plus the minor third of D♭ and A♭ in the major-to-minor lesson, which reads E and B.

This is `D-019` doing what it promised: a new spelling is arrays and a table, not logic scattered through the app. The key buttons use it too — the black key between D and E reads E♭ in major and D# in minor. Each lesson carries its own spelling, so a C minor lesson says E♭ even while the app is set to C major, and its feedback says the same.

**The sus2 fix is one character wide and the test is the lesson.** The table now lists sus2 as `0,2,7`. The regression test does not check the behaviour, which the fallback happened to mask. It reads the table's source and fails on any formula listed twice, because a duplicate key is not an error in JavaScript and nothing else would ever notice.

**What the mutants found.** Fixing sus2 revived a survivor elsewhere: the preference for reading a chord in root position had only ever been tested by accident, through sus2's lower rank. Readings are listed starting from the lowest note, so root position wins every tie anyway, and only its score shows the preference is deliberate — the test now asserts the score. A second survivor showed the lesson-spelling test only used C, where C major's spelling already writes C minor's flats; it now checks C# minor too.

**What it does not do.** Every note has one spelling per key, so a chromatic passing note outside the key's usual alterations takes the key's direction even where a musician would spell it the other way. That is the honest limit of "one name per key", short of spelling every note from the chord it sits in.

### D-075 — Feedback that teaches a way of finding the note

**Context.** The lessons judged every note, but a wrong note was answered with the right one: "The note you want is D." That tells you the answer once and teaches nothing for the next key. The learner asked for "feedback on how to think": the habits a teacher passes on — count the keys, take every other note, look for the black-key landmark — so that the next mistake can be fixed without help.

**Decision.** Four pure functions, all in the theory layer and all spelled through the lesson's own key (`D-074`):

1. **`diagnoseSlip`** reads *which kind* of mistake it was, and answers in keys you can count. For a scale: you skipped a note (named, with the step to it), you missed by one key ("from E it's a half step up, which lands on F, not F#"), or you never started on the home note. For a chord: a scale note the chord skips ("C, skip D, E, skip F, G"), a wrong interval ("E♭ is 3 keys above C; the major third is 4 keys up, at E"), or, as a fallback, the chord's counts from the root.
2. **`hintMethod`** is the first rung of a two-step hint. The first press says *how* to find the next note without naming it; the second lights it. A right note resets the ladder. A test checks every step of every lesson in every key, so the method never gives the note away.
3. **A take-away rule on every step**, shown when the step is done: one or two sentences that work in any key ("Every major chord is 4 + 3"). Rules that state a count are *claims about the notes*, so a test checks every count against the chord in all twelve keys. A rule that lies is worse than no rule.
4. **`chordShape`**: a finished major or minor triad names its white/black pattern and the other chords of the same quality that share it. C, F and G are one shape; D, E and A another; B major is its own. This is how pianists actually remember triads.

`keyLandmark` gives each of the twelve notes its own place among the black keys ("the first of the three black keys"). It is used wherever the answer is a single note.

**What it does not do.** It diagnoses one note at a time. It does not notice a pattern across attempts ("you always play the third too high") and it does not adapt the lesson. Both need memory across sessions, which nothing in the app has yet.

### D-076 — Installed from a link, working offline, updating itself

**Context.** The app existed as one HTML file and a private page on claude.ai. Neither works for the actual use: two people, each with an iPhone and an iPad, opening it from the home screen next to an instrument. iOS will not run a downloaded HTML file — Files shows a preview that runs no script — and a private page needs a Claude sign-in and a network. `UC-31` had been first in the Next table since the start, blocking persistence and everything after it.

**Decision.** Package the same single file as a small static website that installs as an app. `tools/package-site.mjs` takes the built page and three icons and adds:

1. **A manifest and the iOS tags**, so Add to Home Screen gives a Sketchpad icon that opens full screen, without Safari's bars.
2. **A service worker** that caches every file the site ships, cache first. That is what makes it open with no network.
3. **A version that is a fingerprint of the files.** Any change to any shipped file makes a new `sw.js`. The browser checks `sw.js` when the app opens, fetches the new files past the HTTP cache, switches over, and deletes the old cache and no other. The page already open is never reloaded under the player; the new version is what opens next time. An unchanged upload keeps its version, so nothing is downloaded again.

The app is not changed for this, except for one line (below). The artifact page stays a single file, with no service worker.

**Hosting is the user's, and static.** Any static host works. The instructions use GitHub Pages because it can be set up from an iPad in Safari, is free, and its link can be sent to anyone. There is still no server, account or telemetry of Sketchpad's own (`R-003`). The site is public to anyone who has the link.

**Sound with the silent switch on.** Safari mutes web audio when the iPhone's switch is on silent, which for an instrument reads as broken. Safari 16.4+ lets a page declare itself a playback app, as GarageBand is, and the audio start now does so where the property exists. It is untestable off a device, so it is a manual scenario.

**How it is tested.** The generated service worker is run for real in a sandbox with a fake cache and network. Install it, cut the network, open the app; upload a new version, open again, check which page loads; check other caches survive. The mutator now also breaks the packager (ten mutants), so "works offline" cannot quietly stop being true. A headless Chromium run serves the site, installs the worker, goes offline and reloads the real app. What neither can check is Safari itself, so installing on the devices is a manual scenario.

**What it does not do.** It does not save anything: that is `UC-33`, which this unblocks. *Updated 2026-10-05:* updates no longer need uploading by hand. `npm run site` builds the site from the repository, and a GitHub Actions workflow tests and publishes it on every push to `main`.

### D-077 — Typing chord names, and a numeral that was the wrong case

**Context.** Entering a song meant tapping every note of every chord in Find: about twenty taps for four chords, each with a chance of a wrong note. Charts already write songs as names, "Am7 F#m7 Dm7 G7sus4". The learner tried this with *Seven Days in Sunny June* and asked for names or buttons instead.

**Decision.** A text box in the Progression tab reads chord names and shows what it understood before anything joins the loop.

1. **The vocabulary is the dictionary.** A name is read only if the dictionary can voice it, and a typed chord gets exactly the dictionary's notes. There is one source of truth, so a typed Fmaj7 sounds like a picked one.
2. **Chart spellings are aliases, not rules.** CM7, CΔ7, C7M, C-7, Cø, C°7, C+, D7(4/9)… map onto dictionary names through one table. A capital M is major and a small m is minor, so the box never capitalises or autocorrects.
3. **Refuse, never guess.** An unknown name is shown in red with a reason and, when one is close, a suggestion ("Did you mean Cmaj7?"). While any name is refused, nothing can be added. A guessed chord in a loop you trust is worse than a question.
4. **Slash chords** put the bass just under the chord. A line tolerates the separators charts use: spaces, commas, bar lines and dashes.
5. **Buttons for the awkward keys.** # ♭ m 7 maj7 m7 sus4 dim / and space, because they sit two keyboards deep on a phone.
6. **It answers the question that prompted it.** The typed chords show the keys that hold them, as Find does. When none does, as for this song's verse, it says so and suggests one section at a time.

Two chord types the song needed were missing: **7sus4 and 9sus4**. They are now in the dictionary and the chord table, so G C D F over G reads as G7sus4 in Find too.

**A bug the tests found.** Numerals were lowercased for any chord name starting with *m*, which includes *maj7*. With seventh chords on, C major's I and IV showed as i and iv. The existing tests only checked triads. Minor now means m not followed by aj.

**What it does not do.** It does not split a song into sections with their own keys, and it does not read text that isn't chord names (lyrics, bar numbers). Both were discussed and deliberately left for later.

### D-078 — Finger numbers: chords by rule, scales by table, never checked

**Context.** The app showed which keys to press, but not how. Fingering is what a teacher corrects first. A learner who plays C major 1-2-3-4-5-1-2-3 runs out of fingers, and one who plays every chord with the same fingers gets stuck on inversions. The learner asked for help with finger positions. A prototype (`proto/fingering-prototype.svg`) and a draft spec were agreed before any code: right and left hands, both, chords that need two hands, and the printed sheet.

**Decision.**

1. **Chords by rule.** Fingers rise with pitch in the right hand and fall in the left. Three notes: the middle finger is 3 unless the gap between it and the little finger's note is a fourth or more, then 2. That one rule gives every triad's standard fingering in every inversion: 1-3-5, 1-2-5, 1-3-5 and 5-3-1, 5-3-1, 5-2-1, as Pianote and Piano Guide Lessons teach. Four notes are 1-2-3-5 and 5-3-2-1; five use all fingers.
2. **Scales by table.** They don't follow one rule: F major, B major and the black-key scales each have their own fingering. `SCALE_FINGERING` holds the 12 major and 12 natural minor scales, one octave, both hands. Each entry was checked against two published sources, with a third where they disagreed (B♭ major right hand, G# minor). A test enforces what every standard fingering obeys: no thumb on a black key. A run with no table answer, like the pentatonic lesson, gets no suggestion rather than a guess.
3. **Hand reach is a setting, an octave by default.** The choices are a 7th, an octave, a 9th and a 10th. Hand-span research (Boyle, Boyle & Booker, via PASK) finds nearly 30% of adult women can't play an octave with even minimal comfort, and about 87% can't reach a tenth. A chord wider than the reach, or with more than five notes, is split: the left hand takes as few of the lowest notes as it can. If even that won't fit, the chord gets no numbers and the words "too wide to play as written".
4. **Two hands look different twice over.** The right hand is a solid dark disc; the left is a light disc with a purple ring, purple being the bass colour. Fill against outline carries the meaning without colour, so it still works on a black-and-white printout.
5. **Both hands** puts the bass in the left hand and the chord in the right. The bass is a slash chord's bass, or the root an octave below; the keyboard moves down to show it if it has to. A chord that needs two hands shows both, with a bracket over each hand's keys, whatever was chosen.
6. **Where it appears.**
   - *Learn:* on by itself, right hand. The lesson card says the fingering in words, including where the thumb tucks under. The piano numbers only the keys the lesson has already lit, so it never gives a note away.
   - *Elsewhere:* off until chosen, and a choice holds across tabs.
   - *Sheet:* *Show suggested fingering* prints right-hand numbers on each chord and a left-hand 5 on a single bass note. A bass riff's fingering is out of scope.
7. **Suggested, never checked.** The app knows which key went down, not which finger pressed it. Every fingering text starts "Suggested fingering", and a test checks that no feedback ever mentions fingers.

**What building it found.** The sheet's memo didn't list the new setting as a dependency, so ticking the box changed nothing. The headless run caught it, not the unit tests. Those test the sheet's data, not whether the screen redraws.

**What it does not do.** It doesn't check fingers, finger riffs or melodies, or cover two-octave scales, harmonic and melodic minor, or the modes. "Which hand plays what" across a whole loop, with the bass moving and the chord holding, is the natural next step.

### D-079 — J-6: show musician spelling, keep the manual's label underneath (formerly D-J01)

**Context.** The J-6 Explorer is a second page in this repository for the Roland J-6, a chord synthesizer whose 100 chord sets each put a 4-voice chord on each of its 12 keys. The owner's manual prints those chords as `A#M7`, `D#M7`, and once as `F#FM7`, a typo in set 19. Nobody writes B♭maj7 that way, but the user has to match the screen to the printed chart.

**Decision.** The app shows `B♭maj7`, and "manual says A#M7" appears under it. The prototype spelled every black key as a flat, so F♯m7 came out as G♭m7. Sketchpad's key-aware spelling replaces that (`D-086`).

### D-080 — J-6: match on the notes the device plays, not on chord names (formerly D-J02)

**Context.** The J-6 has 4 voices. Its "G7" in set 29 is G B F G, with no 5th.

**Decision.** A voicing counts as its chord if ~~the root sounds and~~ every note belongs to the chord. Missing tones are allowed. The piano lights the real voicing in its real octave, not an idealised chord.

*Amended 2026-10-06, when all 100 sets were imported (`D-088`):* the root may be missing too, when the voicing has three or more notes and every one of them is the chord's. Set 88 (Jazz) plays seven of its twelve chords that way, and set 86 one, as rootless voicings, the way jazz pianists leave the root to the bass. Requiring the root had flagged eight correct chords as errors. A voicing with a missing root *and* a stray note is still flagged, so set 59's "C6" still is.

### D-081 — J-6: transposition is part of the search (formerly D-J03)

**Context.** None of the sampled sets contains Dm7 G7 Cmaj7 Am7 at KEY 0, but set 47 at KEY −3 contains it exactly. A search that ignores KEY misses the best answer.

**Decision.** Search tries every KEY value by default, and the result always says which KEY to set. Ties go to the smaller transposition. **Assumption:** KEY runs from −6 to +5 and transposes up for positive values. Both stay visible in the UI until checked on the device (a manual scenario). *Updated 2026-10-07 from the manual (`D-094`):* KEY is SHIFT + [A (KEY)] and "transposes the keyboard", which is what the app models. The manual gives no range, so the range and direction are still for the device to answer. The menu's trAn (−12 to +12) is a separate transposition of the sound generator and is not modelled.

### D-082 — J-6: the manual's data is validated before use (formerly D-J04)

**Context.** Set 59 (EDM) fails validation on all 12 keys. Its printed voicings are near-copies of set 60's: "C6" is printed as F♯ B E D♯, which has no C. Set 19 has a typo in a label, and set 43 lists F3 twice in one chord.

**Decision.** Every set runs through `validateSet` before search, and ~~a set that fails is never recommended~~ a key that fails is never suggested. Errors in the manual are recorded, not silently corrected. This is also the strongest argument for capturing the voicings from the device over MIDI rather than trusting the PDF.

*Amended 2026-10-06, when all 100 sets were imported (`D-088`):* checking every key found 56 failures in 34 sets, but in all of them except set 59 it is one, two or three keys out of twelve. Leaving out every set with a failure would have thrown away a third of the J-6 for the sake of a few typos. So the unit of distrust is the key: a failing key is never suggested, and only a set where most keys fail (more than 6 of 12, which is only set 59) is left out altogether. Explore still shows a failing key, marked **!**, with the reason, and the piano shows the notes as printed.

**Known errors in the manual's chord list.** All 100 sets, checked key by key. Recorded here rather than corrected in the data, and pinned by a test (*The manual's errors are listed, and the list is pinned*), so a change to the reader or the data that moves this list fails the build. The voicing is as printed, high to low.

| Set | Key | Label | Printed | Problem |
|---|---|---|---|---|
| 59 (EDM) | all 12 | e.g. C♯ `C6` | F#3 B3 E3 D#3 | Voicings contradict their labels on every key; they look like set 60's. The whole set is left out of search |
| 1 (Pop) | C♯ | `C#M9/C` | F4 D#4 C4 C#3 | slash bass is not the lowest note |
| 2 (Pop) | G | `F/A` | F4 C4 A3 G2 | notes outside the chord: G; slash bass is not the lowest note |
| 3 (Jazz) | D♯ | `D7#9` | F#4 C#4 G3 D#3 | root not sounded; notes outside the chord: D# G C# |
| 4 (Jazz) | C♯ | `C#7#9` | D#4 B3 F3 C#3 | notes outside the chord: D# |
| 5 (Jazz) | C♯ | `C#M7` | D#4 C4 F3 C#3 | notes outside the chord: D# |
| 6 (Blues) | F | `Fm9` | G4 D#4 A3 F2 | notes outside the chord: A |
| 11 (Pop Min) | C♯ | `Gdim/C#` | G4 D#4 A#3 C#3 | notes outside the chord: D# |
| 18 (Utility) | E | `E` | B3 G3 E3 | notes outside the chord: G |
| 19 (Utility) | F♯ | `F#FM7` | F4 C#4 A#3 F#3 | the label can't be read |
| 27 (Pop/Synth) | B | `Em` | D7 B5 E5 | notes outside the chord: D |
| 32 (Pop) | A♯ | `F7/A` | F4 D#4 C3 A3 | slash bass is not the lowest note |
| 43 (Synthwave) | F | `A#/F` | F3 D4 A#3 F3 | a note is printed twice |
| 62 (EDM) | C♯ | `C#sus9` | D#4 A#3 F#3 C#3 | notes outside the chord: A# |
| 63 (EDM) | A♯ | `Bb6` | D5 G4 B3 F3 | root not sounded; notes outside the chord: B |
| 66 (Gospel/R&B) | C | `Cm7/b13` | F4 Bb3 Ab3 C3 | notes outside the chord: F |
| 68 (Lofi R&B) | A♯ | `Bbsus` | F4 D#4 D4 A#3 | notes outside the chord: D |
| 69 (Lofi R&B) | G | `G6` | E3 B2 A2 G2 | notes outside the chord: A |
| 72 (Neo Soul) | F♯ | `CM7#5` | E4 C4 G#3 G3 | notes outside the chord: G |
| 73 (Neo Soul) | F♯ | `Edim` | Db5 Bb4 G4 E4 | notes outside the chord: C# |
| 80 (Neo-Soul) | C♯ | `Db7sus` | F#4 D#4 B3 C#3 | notes outside the chord: D# |
| 80 (Neo-Soul) | G♯ | `Ab7sus` | F#4 C#4 A#3 G#3 | notes outside the chord: A# |
| 81 (Neo-Soul) | G | `Gm7b5` | C4 F3 Db3 G2 | notes outside the chord: C |
| 83 (Bossa Nova) | C♯ | `C#dim` | E5 A#4 G4 C#4 | notes outside the chord: A# |
| 83 (Bossa Nova) | D♯ | `D#dim` | B5 F#5 C5 D#4 | notes outside the chord: C B |
| 83 (Bossa Nova) | F♯ | `F#dim` | A5 D#5 C5 F#4 | notes outside the chord: D# |
| 84 (Bossa Nova) | C♯ | `C#Dim` | G5 E5 A#4 C#4 | notes outside the chord: A# |
| 84 (Bossa Nova) | D♯ | `D#Dim` | A5 F#5 C5 D#4 | notes outside the chord: C |
| 84 (Bossa Nova) | G♯ | `Abdim7` | E5 B4 F4 Ab3 | notes outside the chord: E |
| 85 (Jazz) | D | `Dm9` | E5 G4 F4 D3 | notes outside the chord: G |
| 85 (Jazz) | E | `Em9` | F#5 A4 G4 E3 | notes outside the chord: A |
| 85 (Jazz) | A | `Am9` | B5 D5 C5 A3 | notes outside the chord: D |
| 86 (Jazz) | C♯ | `Db9#11` | Bb4 F4 B3 Db3 | notes outside the chord: A# |
| 86 (Jazz) | B | `Bdim7` | G5 D5 Ab4 B3 | notes outside the chord: G |
| 87 (Jazz) | A | `Cadd9/G` | B4 E4 C4 G3 | notes outside the chord: B |
| 87 (Jazz) | B | `Asus7` | D5 B4 G4 A3 | notes outside the chord: B |
| 89 (Jazz) | D♯ | `D#dim#5` | B4 A4 F#4 D#4 | notes outside the chord: A |
| 90 (Jazz) | G♯ | `Eb7/F` | E4 B3 G#3 F3 | root not sounded; notes outside the chord: G# B E |
| 90 (Jazz) | A♯ | `A#11/F` | E4 D4 A#3 F3 | notes outside the chord: E |
| 91 (Jazz) | F♯ | `A#/D` | D4 A#3 G3 D#3 | notes outside the chord: D# G; slash bass is not the lowest note |
| 93 (Jazz) | F♯ | `A7/C` | A3 G3 E3 C#3 | slash bass is not the lowest note |
| 95 (Classical) | E | `C/G` | E5 E4 C4 G4 | slash bass is not the lowest note |
| 97 (Classical) | E | `F#/C#` | F#4 C#4 F#3 A#2 | slash bass is not the lowest note |
| 100 (Modern) | A | `AbMaj13` | E5 Bb4 G4 Ab3 | notes outside the chord: E |
| 100 (Modern) | A♯ | `AbDimM7` | G5 B4 F4 Ab3 | notes outside the chord: F |

What they look like, in kind: a label a semitone off its notes (set 3's D♯ key "D7#9" plays D♯7♯9); a chord with one note more than its name (Fm9 with an A, 7sus with a 9th, maj7 with a 9th); "dim" printed for a diminished seventh (sets 73, 83, 84); a voicing printed out of order, so the slash bass isn't lowest (sets 32, 95); and typos (19 `F#FM7`, 63 `Bb6` with a B, 43 with F3 twice).

**On `D-014`.** Sketchpad's own chord sets stay its own content. The J-6 Explorer exists to explain one instrument the owner has, so it has to carry that instrument's chord table. It is reference data about the hardware, kept in `j6/` and never mixed into Sketchpad's sets.

### D-083 — J-6: the 8th lower pad is the high C (formerly D-J05)

**Context.** The J-6 has 8 lower and 5 upper pads, but the chord list has 12 columns.

**Decision (assumption).** The high C plays the same chord as C. It is drawn that way, and dashed when C is in the answer. To be checked on the device. *2026-10-07:* the owner's photo of the panel confirms that the 8th white key is a high C (its second function is WRITE), but not which chord it plays.

### D-084 — J-6: prototype screens are drawn by code from the engine (formerly D-J06)

**Decision.** `proto/j6/build-prototype.mjs` generates `explore.svg` and `find.svg` from `j6/j6.mjs`, and they are never edited by hand. A wrong chord on a screen is then a wrong engine result, which the tests can catch.

### D-085 — One feature file for both apps

**Context.** The J-6 prototype kept its 15 scenarios in its own `PROTOTYPE.md`, outside every gate here. The traceability test reads one feature file, and the gates (G4, G10, G11) read the same one.

**Decision.** The J-6 scenarios move into `sketchpad.feature` under `Feature: J-6 …` headings, and `traceability.test.mjs` reads `tests/j6.test.mjs` as well. Teaching the gates a second feature file would have meant changing four checks for no gain. The scenarios keep their names, so `proto/j6/PROTOTYPE.md` still reads as the record of what was agreed.

### D-086 — J-6 shares Sketchpad's theory: extracted for Node, bundled from the source for the page

**Context.** The J-6 prototype had its own small chord parser and nine chord qualities, and spelled every black key as a flat, so F♯m7 showed as G♭m7. Sketchpad's theory layer already spells all 24 keys correctly (`D-074`), reads chord names in every common chart spelling (`D-077`) and writes numerals with the right case (`D-077`). That theory lives inline in `sketchpad.jsx`, between `THEORY:START` and `THEORY:END`. The tests read it as `tests/theory.mjs`, extracted from that block on every run and never committed (`D-020`, `D-032`).

**Decision.** `j6/j6.mjs` imports Sketchpad's theory, and only J-6-specific code (the adapter, the validator, the set data, the search) stays in `j6/`.

1. **In Node** (the tests, the mutator, the prototype generator) it imports the extracted `tests/theory.mjs`. Every command that runs them extracts first, so the J-6 tests also run against the theory that ships.
2. **In the page build** the same import is pointed at `sketchpad.jsx` itself, which exports the theory and the pieces the J-6 page reuses (piano, sound, colour tokens). That way the page carries one copy of the theory and of the piano recordings, not two.
3. **Not chosen: moving the theory to its own module** that `sketchpad.jsx` imports. It would have been the tidier end state, but it would move 2,800 lines out of the app and change the extraction, every gate that reads the block (G6, G7), and the mutator's target, all in a step meant to add a page. It is worth doing on its own, as a refactor whose only test is that nothing else changes.

*Updated 2026-10-07 (`D-096`): that refactor was done. Points 1 and 2 above no longer apply; both apps and the tests import the modules in `core/` directly.*

What J-6 gains: chord names in the key's own spelling (`nameInKey`), the whole chord dictionary and its aliases, and numerals for chords outside the key (♭VII7 rather than nothing). Without a key, black keys are still spelled as flats, as `D-079` says.

### D-087 — The J-6 Explorer is a second app on the same site

**Context.** The owner decided the J-6 Explorer lives in this repository as its own page, not inside `sketchpad.jsx`. It has to reach the same phones the same way Sketchpad does (`D-076`): from a link, installed to the home screen, working offline beside the hardware.

**Decision.**

1. **Built like Sketchpad.** `tools/build-app.mjs` builds both pages into single HTML files, `build/sketchpad-app.html` and `build/j6-app.html`. The J-6 page reuses Sketchpad's piano, its sound (the recorded grand piano and the warm pad) and its colour tokens, imported from `sketchpad.jsx` rather than copied (`D-086`).
2. **Published at `j6/`, as its own app.** `tools/package-site.mjs` packages each page with its own manifest, home-screen title and icon (`site/j6/`), and its own offline cache. The J-6 cache is named `j6-explorer-…`, Sketchpad's `sketchpad-…`, and each app's update only deletes its own old caches, so updating one never empties the other's offline copy. The J-6 service worker's scope is `j6/`, which takes precedence over Sketchpad's for that folder.
3. **Its own tokens extend Sketchpad's.** The J-6's black panel, LED and pads are new roles in a token block `J`, which spreads `T`. Below that block the colour gate applies as it does in `sketchpad.jsx` (G8 now reads both files).
4. **Linked one way for now.** The J-6 page links back to Sketchpad. Sketchpad has no link to the J-6 yet, because the handover's first rule was not to touch Sketchpad's UI. One line in its How to use tab would do it, once the owner agrees.
5. **The assumptions stay on screen.** Until they are checked on a J-6, the page says that the KEY range (−6 to +5), its direction, and the high C pad are assumptions (`D-081`, `D-083`), and where its chord data comes from.

**What it does not do.** ~~It carries 4 of the J-6's 100 sets. The rest wait on a transcription of the manual's chord list (`D-082`).~~ It carries all 100 sets since `D-088`. It does not talk to the J-6 over MIDI, so it can't know which set or KEY the hardware is on, or hear what was played.

### D-088 — J-6: all 100 sets, imported from the manual and read in its own spelling

**Context.** The prototype had 4 of the J-6's 100 sets, typed by hand. The handover asked for all of them, label and voicing exactly as printed, and said a label the reader can't read is a test failure, not a skip. The manual's page was blocked from this environment, so the owner saved it from Safari and uploaded it. It turned out to use 558 different labels, not the "roughly 80 spellings" expected, and to write them inconsistently: M7, maj7 and Maj7; "/9", "/11", "/#11" and "/b13" meaning an added note rather than a bass; sus9/13; (no3) and (no 3); "D# dim7" with a space; FmAdd9.

**Decision.**

1. **Imported, not typed.** `tools/j6-import.mjs` reads the saved page's one table and writes `j6/sets.mjs`: 100 sets, 1,200 keys, label and voicing as printed. Run against the same page, a second, independent parse gave identical results, and the four sets the prototype typed by hand match the import exactly. The saved page itself is not committed. It is Roland's page, and the data file records where it came from.
2. **A reader for the manual's vocabulary.** `j6/labels.mjs` turns a label into a root, a bass and the notes it allows. Sketchpad's chord-name reader (`D-077`) comes first, so a name both read means the same thing. The manual reader takes over only for what Sketchpad's refuses. Sketchpad's reader stays strict, because for typing, refusing is right. The manual's reader is the one place its spellings are allowed. A chord whose notes are in Sketchpad's dictionary takes the dictionary's name, so `CM7/9` shows as Cmaj9.
3. **Everything is read, except one typo.** 557 of 558 labels are read. The one that isn't, set 19's `F#FM7`, is a typo, and stays an error rather than a guess.
4. **Unlabelled keys are not errors.** Sets 14 to 16 are octave, fourth and fifth stacks with no chord names. They show as "—" with their notes, and search ignores them.
5. **The data drove two amendments,** both recorded where they apply: rootless voicings count (`D-080`), and the unit of distrust is the key, not the set (`D-082`).

**What it does not do.** It does not correct the manual. A key whose notes and name disagree could be named from its notes instead (Sketchpad can identify a chord from its notes, `UC-42`), but which one the J-6 actually plays is a question for the device, not the PDF.

### D-089 — J-6: a tap plays a chord; keeping it is a choice

**Context.** In Explore, every tap on a J-6 key both played the chord and added it to the progression. That suited one job, copying down a sequence just played on the hardware. It spoiled the other, trying pads to find the right chord, because every chord tried went into the progression and had to be cleared. The owner asked for two modes, one to play and one to add.

**Decision.**

1. **Tap plays.** A tap sounds the chord and shows it in Now, Piano and Key. Nothing is kept, and the tapped pad gets ~~no number,~~ only an outline as the last key tapped.
2. **"+ Add to progression"** on the Now card keeps the chord on screen.
3. **Rec** keeps every tap, in order, numbered on the pads, for copying down what was just played. *Amended the same day, from the first try:* turning Rec off made the numbers vanish from the pads, which read as the recording being thrown away. Rec now decides only whether a tap is kept. What has been kept stays in the progression and numbered on the pads, Rec on or off, until Clear (or × and Undo) removes it. It is off when the page opens (the owner's choice), because trying chords out is the commoner use and nothing should be kept by accident. When on, it is filled red with "● REC" in capitals; when off, an outline with "○ Rec". Fill, case and dot all change, so it reads without colour.
4. **A kept chord remembers its own set and KEY,** so a progression can mix sets and transpositions, and Rec doesn't need to switch off when the set changes. A chord from another set says so in the progression ("set 47 · KEY −3 · key A").
5. **Each kept chord can be played or taken out** (tap it, or ×). Undo and Clear stay.
6. **The key follows the progression** once it has chords, and only the chord on screen before that. Trying a chord no longer moves the key.
7. **Find adds a whole result** in one tap: "+ Add to progression" puts the best match's keys, in the order searched for, with their set and KEY.

The logic is a pure reducer in `j6/progression.mjs`, so it is tested without a browser. The page holds it in `useReducer` and does the sound.

**From the first try on a phone.** The × to remove a chord was cut off by the scrolling strip, and the pads cut long names off ("Cmaj7" showed as "Cmaj"). The strip now has room for each ×. A pad now sets the root on one line and the type below, in lines of at most 7 characters, broken only before a bracket, a slash, "add" or "sus" ("maj9(no3)/G" as maj9 / (no3) / /G). A test checks every key of every set, at every KEY and in every key's spelling. A headless measurement of every pad at 375 and 390 px finds none cut off.

**What building it found.** The set picker added with all 100 sets (`D-088`) pushed the panel wider than a phone, and long chord names (a 13th with "(no3)") did the same in Now. 87 of the 1,200 keys overflowed a 375 px screen. Both are fixed, and a headless sweep of every key at 375 px now finds none. That sweep is not yet a gate (see the headless exception in `DONE.md`).

### D-090 — J-6: the progression plays at a tempo, and that is all

**Context.** Play stepped through the progression at one chord a second, with no way to change it. To hear a progression as music, or play along on the J-6, it needs a tempo. The owner asked for tempo "and a couple of small options", and drew the line at a sequencer, for now. Tap tempo was offered and declined.

**Decision.** One row above the progression, four controls:

1. **Tempo**, 40–240 BPM in steps of 5, starting at 90 (60–160 until `D-117`).
2. **Each chord** lasts ½ bar, 1 bar or 2 bars, the same for every chord. Each sounds a little less than its length (92%), so chords breathe rather than smear.
3. **Loop**, on by default. Off, the progression plays once and stops by itself.
4. **Click**, off by default. On, it counts in one bar and then ticks every beat, the first of each bar stronger, so the J-6 can be played along with. The tick is a short triangle-wave blip, a second sound source beside the instrument (`D-009`); it is one note at a time and releases in 60 ms, so it cannot pile up (`D-017`).

Play becomes Play/Stop. While it plays, the chord sounding is highlighted in the progression, and its pad is outlined on the virtual J-6.

**Built on Sketchpad's scheduler.** The beats are found by `barsToSchedule` (`D-043`), the look-ahead scheduler Sketchpad's loop uses, with a beat as its unit. `j6/playback.mjs` says what each beat holds: a chord starting, a click, or the end. That is pure, so the count-in, the lengths, the loop and the accents are tested without audio. Options and the progression are read afresh on every beat, so a change while playing takes effect from the next beat.

**Not a sequencer.** No per-chord lengths, rests, steps, swing, rhythm patterns or saving. If a progression needs any of those, it is a job for Sketchpad's Create mode or a DAW.

### D-091 — J-6: the progression as a sheet, Sketchpad's, with the J-6 keys

**Context.** The progression could be seen and heard, but not taken away. The owner wanted to play progressions themselves, at a piano, and asked for Sketchpad's export with its toggle.

**Decision.** A **Sheet** card at the foot of Explore, hidden until shown, reuses Sketchpad's sheet (`D-057`): `sheetData` lays it out, `sheetAsText` writes it as text, the `Diagram` component draws the keys, and `PRINT_CSS` prints only the sheet. Its toggle is the same one, **suggested fingering** (`D-078`), off until ticked. The J-6 adds three things: each chord is drawn as the J-6's own voicing; the chord name keeps any slash bass; and every chord says where it is on the J-6 (set, KEY, key), on the sheet and at the end of the text. The sheet's scale is the one chosen to play along with (`D-092`), or the key's major scale. Nothing is new in the layout: if Sketchpad's sheet improves, so does this one.

### D-092 — J-6: two or three scales to play over the progression

**Context.** With the progression looping, the owner wanted to play notes over it on the piano, and asked to be offered "the scale we should play, like these two or three could work".

**Decision.** The Piano card offers three scales for the key the progression is in:

1. **The key's major scale.** Every note fits.
2. **Its major pentatonic.** Five notes and nothing to avoid, the easiest place to start.
3. **The relative minor's pentatonic.** The same five-note ease, darker and bluesier.

Both pentatonics lie inside the major scale, so all three sit under every chord in the key, and a test says so. A chord outside the key is named ("over B♭7 some of these notes will clash"), rather than the offer pretending to cover it. Choosing a scale puts its dots on the piano and its tonic as the home dot. The piano now spans the whole progression and holds still while it plays, lighting the chord sounding, so a melody can be played over the loop without the keys moving. Tapping a scale again turns it off.

**Not chosen: ranking every scale that fits.** Sketchpad's `fitScales` ranks ten scales, but over a diatonic progression its top answers are the same seven notes under different names (C major, D dorian, A minor…). That is more choice and no more information for someone who wants to play. Three fixed, different-sounding answers are the point.

### D-093 — J-6: a misprinted key is named from its notes

**Context.** A key marked **!** said that the manual's notes don't fit its chord name, but not what they are. The notes are what the J-6 plays if the manual is right about them, so they are worth naming.

**Decision.** `nameFromNotes` names a voicing the way the validator reads a label (`D-080`): a root that sounds, every note in the chord, missing tones allowed. A root in the bass outweighs two missing tones, because the J-6 often leaves out the fifth but keeps the root at the bottom. Then the simpler chord wins, in Sketchpad's dictionary order. It names 54 of the 56 misprinted keys: set 18's "E" makes Em, set 80's "Db7sus" makes D♭9sus4, set 3's "D7#9" makes E♭7♯9. The Now card says "The printed notes make Em." Sketchpad's own `identifyChord` was tried first. It names only exact chords, which found 23 of the 56, because the J-6's four voices so often leave a tone out.

**What building it found.** The page crashed on load, rendering nothing, because one new line used a value defined a few lines below it. This is the same class of bug as `D-063`, which gate G12 catches for Sketchpad's hooks. No unit test could see it; the headless run did. That run is still not a gate (`DONE.md`, exceptions).

### D-094 — J-6: the key a set plays in, on the panel and on the pads

**Context.** The owner couldn't see which key they were in, nor what the J-6's KEY did. The app had two "keys" with nothing tying them together: the J-6's KEY setting, a transposition, and the musical key on the Key card, worked out from the chords kept. Neither said what key the chord set itself was in.

**What the manual says** (*Using Chord Mode* and *Functions and Menus*, read 2026-10-07):
- **KEY** is SHIFT + the **[A (KEY)]** keyboard button. It "transposes the keyboard": turn [TEMPO/VALUE], then press [C (EXIT)]. The range isn't given.
- **trAn** in the menu, −12 to +12, is a different setting: it "transposes the sounds made by the sound generator".
- **Selecting a chord set** is SHIFT + [CHORD], then [TEMPO/VALUE], then [CHORD] to finish.
- **OCTAVE** is SHIFT + [C♯ (OCTAVE−)] or [D♯ (OCTAVE+)].

**Decision.**

1. **The panel names the key the set plays in** at the current KEY: "KEY +2 · fits G major / E minor · 8 of 12 pads". It is the major key most of the set's pads fit, with its relative minor beside it, because a set like 47 is built around C minor, which has the same notes as E♭ major. The count says how sure that is.
2. **The pads show the key.** The home chord is marked **I**, its closest relatives **IV** and **V**, and the relative minor's home **vi**, each only when all its notes are in the key. Turning KEY moves the key, and the marks stay on the same pads, because KEY moves every pad together.
3. **The control says what it is:** "KEY (transpose)", with the J-6's own button combination as its hint.
4. **Find's steps are the manual's,** replacing the prototype's guesses ("SHIFT + KEY, turn to −3"): SHIFT + [CHORD], turn [TEMPO/VALUE] to 47, press [CHORD]; SHIFT + [A (KEY)], turn [TEMPO/VALUE] to −3, press [C (EXIT)]; then the keys.

**From the panel itself** (the owner's photo of the J-6, 2026-10-07):
- **KEY isn't a separate button.** It is the second function printed under the A key, as the manual's "[A (KEY)]" says. The other white keys have second functions too: EXIT on C, ENTER on D, SHUFFLE on E, LAST on F, CLEAR on G, MENU on B and WRITE on the high C. The black keys are OCTAVE − and OCTAVE + and three blank.
- **The 8th white key is a high C,** which supports `D-083`. Whether it plays C's chord is still for the device to answer.
- **The display is four small digits.** The app's had been drawn far larger, taking a whole row. It is now the size of the J-6's own display, beside the set, and the key the set plays in has a line of its own.

**What building it found.** When two keys fitted a set equally well, the tie was broken by the lower note name. That answer doesn't move with KEY: set 12 at KEY −6 came out a fifth away from where the rest of its pads said it should be. The tie is now broken by distance from the first chord, which moves with KEY, and a test checks every set at every KEY. The prototype's assumption that set 54 was in C major was also wrong by count: more of its pads fit F major (8 against 7). The progression C C♯ G D♯ on it is still in C major, which the Key card says.


### D-096 — The theory becomes reusable assets: modules in `core/`, each with its own requirements and tests

**Context.** The owner's direction, after comparing the J-6's progression and loop code with Sketchpad's: *finding chords from notes, adding the bass, all that is a separate thing that could be used with any instrument, or to generate melodies or MIDI. I will have new ideas and we probably want the same assets in both, and in others.* That is a product line: a shared set of assets, and products built from them. It needs the assets to be trustworthy on their own, which means requirements, design, interface and verification **at module level**, the same as the app has.

The theory was one 2,770-line block inside `sketchpad.jsx`, cut out and tested as a generated copy (`D-020`, `D-032`), and the J-6 reached it either through that copy (in Node) or by importing the whole app (in the page) (`D-086`). `D-086` had already named this refactor as the tidier end state, to be done on its own with "nothing else changes" as its only test.

**Decision.**

1. **Move the theory out, unchanged.** The block becomes 18 modules in `core/` and 3 in `sketchpad/`, one capability each (`core/DESIGN.md` §2). `sketchpad.jsx` imports them. *Shown, not claimed:* the lines moved are the same lines (compared as a multiset: 2,770 in, 2,770 out); the 455 existing checks pass (only their imports changed); scripted headless runs of both apps (every level and tab, all keys, loops, typed chords, find-from-notes, lessons, fingers; all 100 J-6 sets at two KEY values, rec, play-along, sheet) produce byte-identical screen transcripts before and after; the build sizes are unchanged.
2. **Core is independent of products.** It imports nothing outside itself; what belongs to Sketchpad alone (levels, guide, lessons) stays in `sketchpad/`. Layers are the import graph, acyclic, and a program checks that the documents say so (`CD-001`, `CD-008`).
3. **Each module has what the app has.** `core/REQUIREMENTS.md` (every requirement, its source and its test), `core/DESIGN.md` (architecture, interfaces, variation, decisions `CD-nnn`, roadmap), `core/MODULES.md` (purpose, behaviour, interface per module) and `core/VERIFICATION.md` (levels of evidence, and what is not shown). One test per requirement, named by its id, importing only the module (`CD-010`).
4. **The generated module is gone.** `tools/extract-theory.mjs` and the `THEORY:START/END` markers are removed; the tests, the mutator and both apps import the modules directly. `D-020` and `D-032` are replaced: one copy of the theory is still the rule, achieved more simply, and nothing generated can go stale.
5. **Four new gates** (`C1`–`C4`, in `tools/core-check.mjs`, run by `check-done`): requirements and tests meet; every export is documented and nothing documented is missing; the architecture holds; everything traces to a source that exists. A fifth, **G0**, fails if an app defines something an asset exports. `core/tests/architecture.test.mjs` plants a fault for each check and requires it to be caught.

**What writing the module tests found** (recorded in `core/DESIGN.md` `CD-007` as limits, not fixed here, because this step must change no behaviour): intervals 13, 15 and 18 have no degree name, so a chord's formula shows `13`, `15` or `18`; the chart spelling `C#5` cannot be read, because it reads as C♯ with an unknown `5`; and the 50 ms floor on a note's length can let two notes overlap at a bar of half a second.

**Not chosen.** *A package per module:* nothing here is published, and one repository's folders do the job with no tooling. *Moving the J-6's own modules (progression, playback, sheet, labels) into core now:* only the J-6 uses them, so they stay in `j6/` until a second product wants them (`CD-001`); the roadmap in `core/DESIGN.md` §6 says which come next (a shared transport, one function for naming notes as chords, events to MIDI).

**Consequence.** A new app, or a new idea such as a MIDI writer or a melody generator, starts from tested parts with documented interfaces. A change to an asset is checked once, where it lives, and every product benefits.


### D-097 — Sharps by default, with the key's own spelling as a choice

**Context.** `D-074` made Sketchpad spell every key the way a score does, so the key buttons read C D♭ D E♭ E F F♯ G A♭ A B♭ B: five flats and one sharp. The owner wanted to work in sharps and had not been asked; the spelling arrived with the original app and was never offered as a choice.

**Decision.** A setting, **♯ / ♯♭** beside the naming button, decides it. **Sharps** is the default: every black key is a sharp, which is the plain naming system and what `D-006` and `D-019` described. **♯/♭** gives the key's own spelling of `D-074`. It applies to the key buttons, chord names, explanations and Find. `namingFor` in `sketchpad/model.mjs` is the one place that decides. *Lessons are not affected:* each is spelled for its own key, because a lesson teaches what a score will show (`D-074`), and a lesson that said D# for the third of B would be teaching the wrong name. The J-6 Explorer is not affected either; it spells by musician's rule (`D-079`).

**Consequence.** The `D-074` machinery stays, tested and available, and is no longer imposed. If lessons should follow the setting too, that is a one-line change and a different decision.


### D-098 — One transport for both apps: `core/transport`

**Context.** Sketchpad's loop and the J-6's playback each carried a look-ahead loop written by hand (`D-043`): start the cursor a little ahead, ask `barsToSchedule` what falls in the next half second, hand each unit to the app, repeat on a timer, clear it on stop. The owner asked for the shared version, with a sequencer to be built around it later (`D-090` says not yet).

**Decision.** `core/transport` holds three things. The J-6's playback model moves in as it was (tempo 60–160, half, one or two bars a chord, loop, click with a one-bar count-in, `beatAt`, `chordSeconds`). A small pure layer round the scheduler (`startCursor`, `advance`, `loopIndex`). And `createDriver`, the loop itself, taking the clock and the timer as arguments (`CD-013`) so that it is tested with a fake pair. Both apps now start, tick and stop through it; `j6/playback.mjs` is gone. Behaviour is meant to be unchanged: the same look-ahead (0.6 s at 120 ms for Sketchpad, 0.5 s at 100 ms for the J-6), the same first-unit lead of 0.15 s.

**Not done.** Sketchpad does not yet get the J-6's loop switch, tempo steps or count-in; it plays bars as before. That is a feature, for when it is wanted. The progression state (the J-6's add, remove, undo, rec) is not shared yet; it is the next item on the roadmap.

**Consequence.** The timing loop exists once and is tested without a browser (`CR-TRANSPORT-09` to `15`). A sequencer, a metronome or a MIDI player can use the same driver.


### D-099 — One function names notes as a chord: `identifyChord`, with a tolerance

**Context.** Sketchpad's Find tab and the J-6's misprint naming (`D-093`) asked the same question and had two implementations. The owner asked for one.

**Decision.** `core/chords.identifyChord` takes an option, `{ missing: true }`, for notes that are part of a chord. The J-6's `nameFromNotes` is now that call plus a change of shape; it names exactly what it named before, shown by a comparison with the old rule over every dictionary chord on every root, and by the J-6 tests that pin 54 of the 56 misprints (`D-093`). The reading shape gained `tones` and `missing`, which are the same for both modes.

**Consequence.** The ranking rule lives once, in `core/chords`, with its tests (`CR-CHORDS-13` to `15`) and four mutants. Sketchpad's Find tab could now offer "part of a chord" readings as well; that is a feature, not done here.


### D-100 — The audio is made ready at load, so the first note is the piano and on time

**Context.** The owner heard it in both apps: the first note after opening is late, and does not sound like the piano. Reproduced headless: touching a chord for the first time showed the sound line read "running · preparing Grand piano…" for the better part of a quarter of a second on a fast machine, and a phone is several times slower. The cause was the order of work. Nothing was prepared until the first touch; then that touch had to start the audio, build the effects chain, decode thirteen recordings *one after another*, and in the meantime play the note through the stand-in (`D-064`), which itself builds a pool of 24 synths on first use.

**Decision.** Everything that does not need a touch is done at load. `useInstrument` starts decoding the piano as soon as the page mounts (a suspended audio context can decode; only *starting* it needs a touch). *Amended by `D-102`:* it originally built the audio graph at load too, which silenced Sketchpad on a phone; the graph is built on the first touch. The recordings now decode in parallel, and the bytes come from a pure function in core (`payloadToBytes`) rather than a browser one. The first touch only starts the audio (`Tone.start()`). The stand-in remains as the safety net for a touch that beats the decoding, and for a network or browser that cannot decode. Both apps share the hook, so both change; the J-6 page also gains a small sound-status line, which Sketchpad already had, so a late or stand-in sound can be diagnosed on a phone.

**Checked.** Headless, with the page open for 2.5 s and then with a touch at once after load: the sound line reads "running · Grand piano" from the first touch (73 ms in the first case) in both apps; before the change Sketchpad passed through "preparing Grand piano…". `tools/startup-check.mjs` repeats it. A unit test checks the byte conversion against Node's own decoder on all thirteen recordings, and three mutants cover it. **What no test here can hear:** whether the note feels on time on a phone. That is a manual scenario, and the first line of Part 3 in `PLAYTEST.md`.

**Not changed.** The fallback voices (`D-064`) and the voice pool (`D-066`) are as they were.


### D-101 — The first note waits until the audio can be heard *(the wait itself was removed by `D-104`; the rest stands)*

**Context.** `D-100` made the piano ready at load, and the owner's phone then showed two different faults. In Sketchpad the first note did not sound at all, and the second did; the sound line went from "idle" to "running". In the J-6 the first sound began like the pad, cut, and then the piano sounded. Neither could be reproduced headless, where the audio starts at once; both fit what is known of iOS: the context reports "running" before its clock moves, the hardware needs a fraction of a second to come up (a note struck in that window is clipped or lost), and a piano that is not yet decoded when the touch arrives is replaced by the stand-in, which is then cut when the piano arrives.

**Decision.** This is a diagnosis from the symptoms, not a reproduction, so the change removes each plausible cause and shows the state on the phone.
1. **Wait, then play.** On the first touch the app starts the audio, plays one silent sample inside the touch (what wakes the hardware on iOS), and then waits until the audio is running, its clock has moved, it has been up for 120 ms and the instrument is ready, giving up after 1.5 s. The rule is a pure function, `startupStep` in `core/playback`, and the app only reads the clock and the state for it.
2. **Only the first note pays.** About 125 ms measured headless, once. Later notes are immediate.
3. **No stand-in at the first touch** when the piano is on its way: the wait covers it, so there is no pad-like start to cut.
4. **Time is taken late.** A note's start time is read just before it is struck, after any voices have been built, not before; a time read before slow work can be in the past by the time the voice exists.
5. **A quick tap is still a note.** If the finger is lifted before the first start has finished, the key sounds briefly instead of being lost or held.
6. **The sound line says how long the start took** ("started in 126 ms") in both apps, so a bad start can be reported precisely.

**Not known.** Whether this is the whole cause on the phone. If the first note is still wrong, the sound line and what is heard say which of the six is left.


### D-102 — Build the audio graph on the first touch, as before; only decode early

**Context.** After `D-100` and `D-101` the owner's phone gave: the J-6 "works perfectly", Sketchpad "nothing sounds". Headless, both made sound. The two apps share the audio hook; what Sketchpad does that the J-6 does not is switch on echo and a room as soon as the graph exists (`setEcho(true)`, `setSpace("room")`), and `D-100` had moved the graph's construction from the first touch to page load. So in Sketchpad, a feedback delay and a reverb were being set up, and the reverb's impulse response generated, on an audio context the browser had not started. The J-6 builds the same nodes but leaves both effects at zero. That is the difference I can find; I cannot see the phone, so this is a diagnosis from the pattern, not a reproduction.

**Decision.** Return to the order that sounded on the phone before `D-100`: the graph is built on the first touch, after the browser has started the audio, with the effects applied when it exists. Keep from `D-100` the part that is safe to do early because it needs nothing from the browser, decoding the piano, which now happens at load and is cached. `D-101`'s wait, silent unlock, late times and quick-tap guard stay. The first touch therefore builds the graph, creates the piano from the already-decoded recordings, and waits for it before the first note, which is the pre-`D-100` order minus the slow decoding.

**Checked.** Headless, with a tap on the audio output (`tools/sound-check.mjs`): both apps put sound out on the first touch and on the second (Sketchpad chord pad 0.20 and 0.20, piano key 0.24 and 0.19; J-6 0.37 and 0.36). The headless run could not tell the broken version from the working one, which is the honest limit: the check proves "something comes out", not "it comes out on an iPhone".

**Lesson.** A change to when the audio is built is not covered by anything that runs without a phone. `PLAYTEST.md` part 3 now starts with the first-touch check, and this one cannot be closed without it.


### D-103 — Audio is started by any touch that counts, and sound is tested under a phone's rules

**Context.** After `D-102` the owner reported: in Sketchpad *single notes do not sound at all* and the sound line stays "idle", whatever instrument is chosen; a *chord* played after a wait works, and then single notes do too; the J-6 works, even when played at once after opening. And the question: *can't you build a way to check the sound in tests, so I don't have to test by hand?*

**Cause, reproduced.** A phone starts audio only inside an event that counts as a touch, and a finger going *down* on the screen is not one; its lifting, or the click after it, is. Sketchpad's piano starts a note on the finger-down (that is how a glissando works), so a piano key asked the browser to start the audio at an event that does not count, and the request was lost. `D-101` then made it worse: the first request was kept as the one every later request waited on, so a lost first request blocked every note after it, and the line stayed "idle". A chord pad, and every J-6 pad, start on a *click*, which counts, so they worked and, once the audio was running, so did the keys. The same fault was in the code before `D-100`, which is why the first note was "late" or missing from the start.

**Decision.**
1. **Any touch that can count asks again.** Listeners on the window (finger-up, touch-end, click, key press, and a mouse press) try to start the audio until it has started. No first attempt is kept for others to wait on.
2. **Waiting is polling, not a promise.** A note that arrives before the audio is running waits for it (up to 15 s) and is let through the moment any counting touch arrives; a key lifted by then sounds briefly (`D-101`).
3. **A fallback a person can see.** If sound has been asked for and the browser has not allowed it, a bar at the top says so ("The sound is waiting for a tap. Tap here to turn it on"), and tapping it is a click. Both apps.

**The test the owner asked for.** `tools/sound-check.mjs` opens each built app in a browser whose audio behaves like a phone's (`tools/lib/audio-probe.mjs`): contexts start suspended, and `resume()` is honoured only inside a counting event, under four readings of the rule that a phone might apply (finger-up counts or only click does; a request refused outside a touch is kept until the next one or lost). It sends real touch input, reads the loudest sample at the speakers, and requires sound for: a piano key (quick tap, long press, straight after load, second key), a chord pad then a key, a J-6 pad straight after load, and, where no tap on a key can start the audio, the banner and then a key. It **fails on the previous build** (8 cases silent, the user's report exactly) and passes on this one. It is gate **G15** of `check-done`: it needs a browser, and where there is none the gate fails and says why, instead of skipping. `npm run sound` runs it.

**What it cannot do.** It cannot tell which reading a given iPhone applies, so it passes only if all four work; it cannot hear tone or judge timing; it cannot reproduce the hardware's warm-up. The `PLAYTEST.md` check of the first touch stays, but should now be a confirmation and not the test.


### D-104 — No waiting before the first note

**Context.** `D-101` added a wait before the first note: until the audio was running, its clock moving, 120 ms had passed (a guess at iPhone hardware warm-up) and the piano was decoded. The real fault turned out to be `D-103` (piano keys asked the browser to start the audio at an event a phone does not count), and the wait was never shown to be needed. The owner asked to try without any delay.

**Decision.** Removed: the wait, its rule (`startupStep` in `core/playback`, with its tests, mutants, requirement and scenario), and the "started in … ms" line. The first touch that counts starts the audio and the note plays at once: the graph is built, and the piano, already decoded at load, is used if it is ready, otherwise the stand-in plays that one note (`D-064`). Kept: the audio is asked to start on every kind of touch that can count (`D-103`), the silent sample played in the touch (it costs nothing), a note's start time read just before it is struck, the quick-tap guard, and the bar that offers a tap when nothing else can start the audio.

**Risk, stated.** If an iPhone really does lose a note struck in the first ~100 ms after the audio starts, the first note will be lost again. The phone test says; if it does, the wait comes back in a smaller form (a short delay on the first note only), not a return to the old shape.


### D-105 — Sketchpad's sound controls fold away, and the octave goes on top of the piano

**Context.** The owner: the screen under the piano had become a long row of buttons and chips (five instruments, echo, three ways of rolling a chord, four rooms, then "test sound", an engine line reading "running · Grand piano", a voice count, the recordings' credit, "reset audio"), and the octave control sat below the keys. Asked for: a togglable sound section holding the sound, how it is played, reverb and echo; the engine text gone; the octave on top of the piano. (First step of tidying the screen. The parallel between rolling a chord and playing a scale up, down or mixed is noted below, not built.)

**Decision.**
1. **A "Sound options" toggle** under the piano, shut at first, beside "sound" (mute) and "silence", which stay out because they are used mid-playing. Open, it holds four labelled rows built from the catalogues by `soundSections` in `sketchpad/model`: **Sound** (the instruments), **Played** (together, roll, slow roll), **Reverb** (dry, room, hall, cave), **Echo** (on, off). Each is a choice of one, shown as pressed. A new instrument or room appears without the panel being edited.
2. **The engine text is gone**: the "running · Grand piano" line, the "n/24 voices" chip. What the owner needs to see when sound is wrong is the existing paused-by-the-browser bar and the tap-to-start bar (`D-103`), which stay.
3. **Kept, inside the options**: "test sound" and "reset audio", for when something sounds wrong, and the recordings' credit, which the licence (CC-BY 3.0) requires to stay on show wherever the grand piano is on offer.
4. **The octave control sits above the piano**, right-aligned, where the hand is.
5. The guide's "Sound controls" section describes the new place.

**Checked.** `tools/layout-check.mjs` (gate G16) opens the built app at 360, 375 and 414 px and checks all of it: no engine text, folded at first, four rows with every choice, the credit kept, the octave control above the keys, pressed state, folds away again with the choice kept, no sideways overflow open or shut, no script errors. It fails on the previous build. What it cannot judge is whether the screen *looks* tidy; that is for the owner.

**Noted for later.** Rolling a chord (together, roll, slow roll) and playing a scale (up, down, mixed) are the same kind of thing: an arpeggiator, a pattern for turning a set of notes into notes in time. `core/voicing.arpeggio` and `core/playback.rollOffsets` are the two halves today. One asset with a pattern parameter would serve both, and later a sequencer; not designed here.


### D-106 — The screen under and over the piano, second step

**Context.** On seeing `D-105` on the phone the owner asked: remove "sound" and "silence"; remove "test sound", which does not work, and probably "reset audio"; put Fingers and the octave together on top of the piano and the legend under it; and: a big banner appeared on top, unasked, and *moved the whole app*, which was confusing. ("Then I think we can change a bit the sounds too" is noted and not acted on; it needs to be said what to change.)

**Decision.**
1. **Removed**: the sound/muted toggle, the silence button, "test sound", "reset audio", and the code behind them (`test`, `reset`, `setMuted` and the muted state in the audio hook; the speaker icon). Playback is still stopped by Stop on the loop and by changing tab, which already silence everything. This withdraws `R-094`, `R-096` and `R-115`, and amends `D-030` and `UC-28`.
2. **Layout, top to bottom:** a row above the piano with **Fingers** (and, when on, the hand's reach) on the left and the **octave** control on the right; the piano; the **legend** (and the melody-guide switch, where the level has one) under it; then **Sound options**, shut at first.
3. **The tap-to-turn-on bar no longer moves anything.** It was in the page flow at the top, and it appeared on *every* first touch: the request was marked "waiting" the instant a key went down, and cleared a few milliseconds later, so the page jumped. Now it appears only if the browser has still not allowed the sound after **1.5 seconds**, and it floats at the bottom of the screen (fixed, centred), so it can never shift the layout. `D-103`'s reason for it stands: if no touch on a key can start the audio, something a person can see and tap must be there.

**Checked.** `tools/layout-check.mjs` (gate G16) now also checks: Fingers and octave on one row above the keys; the legend below them; none of the removed buttons present; and playing the first note moves nothing and shows no bar. `tools/sound-check.mjs` (G15) waits for the delayed bar. Both fail on the previous build.

**Not done.** "Fingers and scale in the same row": taken, with the owner's own summary ("Fingers and octave on top of the piano"), to mean the octave control; if a scale control was meant, say so.


### D-107 — Instruments that sound different from one another, a fuller pad, and a light echo

**Context.** The owner: the instruments are *very similar*; the pad is *very shallow*; a light delay "that fades fast" would be nice. Measured, the owner was right in a way nobody had looked at: the five instruments differed by 14 dB in loudness (the pad was ten times quieter than the piano, which is much of why it sounded thin and why the quiet ones sounded alike), the pad was a sine through a square (thin by construction), and Felt keys and Rhodes were both short, dark, plain tones.

**Decision.**
1. **Each instrument gets its own character, by its own effects.** A preset may carry a `chain` of effects shared by its voices: a lowpass filter, a chorus, a tremolo. Rhodes: a brighter bell and a longer ring, with a slow tremolo. Felt keys: a triangle through a low filter (dark, round, quick, a slightly slower attack). Warm pad: three detuned saws (`fatsawtooth`) through a filter and a chorus, a slow attack and a long release; it is no longer a sine. Marimba: a brighter, woodier FM tone. Grand piano: unchanged.
2. **Loudness is matched.** Each instrument's volume is set so that all five are within about 4 dB of one another, measured at the output (the piano is the reference).
3. **Echo has three settings: Off, Light, Long.** Light is the default: a repeat after 0.17 s at 16% feedback, which is below 1% by the third repeat, so it gives air and is gone almost at once. Long is the old echo (wider on the pad). Light is the same on every instrument.
4. **The instrument check is a measurement.** `tools/instrument-check.mjs` plays C4 on each instrument with echo off and the room dry and records what comes out: attack, decay, what is left after a second, brightness (the centre of the spectrum) and width (its spread). Every pair must differ in at least two features by a margin an ear would notice; all five must be within a factor of two in level; and the pad must be wider than the middle of the others. It is gate **G17**, and it fails on the previous presets. It cannot say which sounds *good*; the owner's ear decides that, and the numbers above are where to start from.

**Not done.** More instruments (an organ, a string sound) would widen the choice; the check would carry over to them.


### D-108 — One way to play notes, for chords and for scales, as buttons with pictures

**Context.** Rolling a chord (together, roll, slow roll) and playing a scale (up, down, mixed) were two controls for one idea (`D-105`, noted then). The owner, asked: yes, the same, as buttons "that look nice, not just text", up, down and random; and for scales only the running patterns.

**Decision.**
1. **`core/arpeggio`** is the one place that says how a set of notes is played in time. Seven ways: *Together*, *Roll*, *Slow roll* (the three ways to strike a chord, which are `core/playback`'s roll styles) and four runs: *Up*, *Down*, *Up & down*, *Random*. `playPlan(notes, way, { kind, seed })` returns when each note starts. Up, down and up-and-down are `core/voicing.arpeggio`, reused; random is seeded and so repeatable.
2. **One setting.** The **Played** row in Sound options offers all seven, as buttons with a picture each (stacked dots for together, rising dots for the rolls, arrows for the runs, crossed arrows for random). The **Scales** tab shows the same buttons, only the four runs; pressing one *sets* the way and *plays* the scale. It is the same state, so choosing Down in Scales makes chords arpeggiate downwards too. That coupling is the point of "they are the same", and it is the thing to say if it surprises.
3. **A scale can only run.** If the setting is Together, Roll or Slow roll, a scale plays Up. A random scale ends on its top note, as before.
4. **Pace.** A run steps at 0.12 s for a chord (quick, an arpeggio) and 0.26 s for a scale (easy to follow).
5. The old three glyph buttons of the Scales tab are gone; they were this control, half-built.

**Later.** A sequencer wants exactly this: a pattern over a set of notes and a step. `playPlan` is that seam.

**Checked.** Unit tests of the plan (`CR-ARPEGGIO-01` to `08`), the model of the options, `tools/layout-check.mjs` (each way is a button with a picture; the Scales buttons share state with the Played row) and `tools/sound-check.mjs` (a run on a chord and a scale both put sound out).

### D-109 — Two more recorded instruments: strings and a vibraphone, from CC0 recordings

**Context.** The owner, shown that Prophet-style sounds are commercial: "Sampled is good." The M-VAVE FM-1's open firmwares (Felucca and others) use VSCO 2 Community Edition and the Versilian Community Sample Library (VCSL) for their sampled voices; both are CC0 1.0, so anything in them can be embedded and redistributed with no credit owed. The firmwares themselves are GPL-3.0, so none of their code is used.

**Decision.**
1. **Two instruments**, chosen from what those libraries hold (there is no electric piano in them): *Strings*, a string section bowed with vibrato, which swells in under chords; and *Vibraphone*, soft mallets, round and ringing.
2. **Same rules as the piano** (`D-064`, `D-069`): embedded in the file, decoded at load, a synth standing in until they are ready (the pad for the strings, the marimba for the vibraphone), and no network.
3. **Few, small recordings.** Seven for the strings (cello G2, D3, A3; viola D4, A4, E5, B5) and six for the vibraphone (F3 to E6, a fifth or so apart), mono, 22 kHz, 3.4 to 4.2 s with a fade, levelled to one loudness. No note is stretched by more than three and a half semitones between recordings (`CR-INSTRUMENTSAMPLES-02`); outside their span, above and below, a recording is stretched farther, as the piano's top once was (`D-071`), and that is the honest limit of a few samples.
4. **Octave names.** The libraries count the octave one higher than scientific naming (their C3 is middle C). The pitches were measured against the spectrum, not trusted from the names, and `tools/make-instrument-samples.mjs` converts them.
5. **The strings have a slow attack** (`attack` on the sampler, 0.35 s). Recordings do not loop, so a held string note fades after about four seconds; that is a limit of the technique, not a fault.
6. **Credit.** CC0 asks for none; the app shows a line anyway, as it does for the piano, so the source is never lost.

**Later.** Looped sustains (a loop point per recording) would let strings be held; a Rhodes recording would replace the synthesised one if a CC0 source turns up.

**Checked.** `CR-INSTRUMENTSAMPLES-01` to `03`; `tools/instrument-check.mjs` (gate G17) includes both, pairwise different and level with the rest; `tools/layout-check.mjs` offers both; `tools/sound-check.mjs` plays them under a phone's rules.

### D-110 — Fewer instruments, a plain start, a simpler first screen, and a loop checked against its key

**Context.** The owner, after hearing the instruments with chords: Marimba and Felt keys are "not so good" under chords, and a DX7-style sound would be welcome; the sound should open with a room and the echo off; the first screen should stay simple, with the progression moved to the producer side and the theory brought forward; and "it is possible to get a progression with the wrong key", because nothing ever checked whether the chords belong to the key that is set. Sheets came out with one key and chords from another.

**Decision.**
1. **Instruments.** Felt keys and Marimba are removed. *DX keys* is added: an FM electric piano with the two operators at one-to-one, a bright tine in the attack, a clean body and a wide chorus (the Rhodes keeps its tremolo and its different ratio). The stand-ins follow: the grand piano falls back to the Rhodes, Vibraphone to DX keys, Strings still to the pad. Six instruments now: Grand piano, Rhodes, Warm pad, DX keys, Strings, Vibraphone.
2. **Opening sound.** Reverb *Room*, echo *Off*. Light stays a choice (`D-107`).
3. **Levels.** *Start* is now a key, its chords and scales, the theory and the lessons (Chords, Scales, Theory, Learn, How to use). *Produce* is where a progression is built: Progression, Find, Bass and Sheet appear there, with the "add" buttons under the chords. *Study* keeps the dictionary, inversions, harmonisation and the formal wording. The main scenario (`UC-00`, build a loop and take it away) is therefore complete at Produce, and the first screen has its own list of needs (`EXPLORE_NEEDS`). This reverses part of `D-058` and `D-073`. A link in How to use to a tab the level hides now opens the level that has it.
4. **The loop is checked against its key.** `core/harmony.keyFit` asks whether each chord has all its notes in the set key's scale, and which of the 24 major and minor keys holds the most; only when another key holds *more* does the app say so, naming the bars that fall outside, with one button to set that key. Borrowed chords and relative keys (A minor chords in C major) say nothing, because they are not mistakes. The notice shows in the Progression tab and over the Sheet.
5. **Numerals follow the key.** A chord kept the roman numeral it was added with, so changing the key left "I IV V" over chords that were now something else. `core/harmony.romanIn` works the numeral out again from the root and the key, and the sheet uses it.

**Measuring the instruments.** One reading of an instrument can be an outlier (the sampling timer is a browser timer), and a pair of instruments failed on a single odd reading. `tools/instrument-check.mjs` now reads each instrument once and reads only those in a pair that looks alike two more times, judging on the middle reading. A struck voice still decays (a rule of `D-062`, tested), so DX keys is told apart by its brightness and its shorter tail, not by a held body.

**Not done.** The key is not changed for the user, and the loop is not transposed: both are the user's call, and the notice offers the first.

**Checked.** `CR-HARMONY-12`, `13`; the model's levels (`SR-MODEL-03` to `05`); the Levels scenarios; `tools/instrument-check.mjs` (six instruments, pairwise different); `tools/layout-check.mjs` (the Start tabs, Room and Off selected on opening, the wrong-key notice).

### D-111 — The octave control reaches Oct 5, and chords are built upwards

**Context.** The owner: "I can't go to more than octave 3", and in the Theory tab, choosing F (IV) played the C *below* the F and A, which is a correct chord but an inversion; "check the lessons in the theory."

**Cause 1.** The keyboard always drew four octaves from its start, so the start was stopped at Oct 3 (C3 to C7) to keep from drawing past the last recording (`D-071`). That limit was right and the way it was enforced was too blunt.

**Cause 2.** The "Build it" lesson placed each note of the chord on its own, near middle F: F near 54 is 53, A is 57, and C is a tie between 48 and 60 that the code resolved downwards. So F A C came out as C F A. The sheet's scale diagram placed each note the same way, with the same tie.

**Decision.**
1. **`visibleOctaves(start)`**: four octaves, fewer near the top. The highest start is two octaves below the top of the recorded range (C5, Oct 5), so the keyboard never runs past the recordings and every key it draws is within three semitones of one (`R-230`).
2. **`climb(pcs, near)`**: the one place that builds a run of notes upwards: the first nearest the reference, each next one the next note above. "Build it" and the sheet's scale use it. `place` stays for what it is good at, finding the nearest note to a reference (bass approaches), and is no longer used to build a chord.
3. **The lessons were checked**: every Learn lesson, in four keys and two octaves, shows its chords and sequences rising, in root position unless a lesson asks for an inversion; nothing needed changing there. The Theory tab's "Build it" and the sheet's scale were the two places that built notes independently.

**Checked.** `CR-FIGURES-14`, `CR-INSTRUMENTS-04`, and the scenarios "A chord built note by note is in root position" (all 12 keys, all 7 chords) and "The keyboard cannot be scrolled past the recordings".

### D-112 — Note names on the sheet's keys, the scale over two octaves, and a sheet that uses the page

**Context.** The owner: the sheet should be able to put note names on the keys, as it does fingering; test that it exports with and without, with both, and with fingers; and the scale may be worth showing over two octaves, as an option, since "we have space in the PDF and in the GUI".

**Decision.**
1. **Note names on the keys** is a tick box on the Sheet tab beside "Show suggested fingering", off by default. `sheetData` takes `names` and gives each chord and the scale a list of `{ midi, text }` labels; the diagram draws them on the lit keys, above the finger numbers when both are on. The names the sheet already wrote under each diagram stay either way.
2. **The scale over two octaves** is a second tick box, off by default. `sheetData` takes `scaleOctaves` (1 or 2); two octaves is tonic to tonic to tonic, fifteen notes, built upwards with `climb` (`D-111`), and the text export says "Scale (two octaves)". The diagram is as many octaves wide as the run needs, and no wider.
3. **The diagrams fill the width they are given.** They were drawn at a fixed size, so the printed page was a phone screen in the corner of an A4 sheet. They are scalable now, so the PDF uses the page and the names are legible on it. The print style also gives the page a white ground and no minimum height.
4. **Export is tested every way.** `tools/sheet-check.mjs` (gate G18) takes the eight combinations of names, fingers and one or two octaves, and for each checks the diagrams on screen, the "Copy as text" output, and a PDF made in print media: a real PDF, one page, holding the sheet and not the buttons, and, with `pdftotext`, with more words in it when the names are on.

**Not done.** Names are not printed on the bass notes' own boxes (the bass is a line of names already), and there is no setting for more than two octaves.

**Checked.** `CR-SHEET-11` to `13`, the scenarios in "The sheet's options" and the G18 check.

### D-113 — Names big enough to read, and a scale keyboard that is as long as the scale

**Context.** The owner, on a phone, with note names and the two-octave scale ticked: "the note names in the chords are very tiny", and "the octaves in the scale part seem weird: it took two octaves by default and then it became three somehow." (`D-112`)

**Cause.** Names were a fixed 6.5 units on a diagram drawn 168 units wide and shown about 185 pixels across, two to a row: about 7 pixels. The scale's keyboard was a fixed run from a C, two octaves for a one-octave scale (the second empty) and three for a two-octave one (the third empty), so ticking the option changed the keyboard's length and the size of every key.

**Decision.**
1. **Names are sized from the key.** A name is as big as its key allows (about 0.6 of a white key's width for a white key, 0.8 of a black key's) and no bigger than 11 units, bold. With chords one to a row on a phone (below), they come out at 10 to 14 pixels.
2. **One chord to a row on a phone** when the sheet carries names or fingers, two to a row otherwise and on anything 560 pixels or wider, and always two on paper. The diagrams are the same drawing at a larger size; nothing else changes.
3. **The scale's keyboard is exactly as long as the scale**: from the white key at or below its first note to the white key at or above its last (`diagramKeys` takes an end key). A one-octave scale is drawn at about half the width of a two-octave one, so a key is the same size either way and ticking the option only adds keys.

**Checked.** `CR-SHEET-14`; `tools/sheet-check.mjs` (gate G18) now also checks the white keys of the scale (7 or 15 in C), that a key is the same size over one octave and two, and that a name is at least 9 pixels high on a phone.

### D-114 — The scale's keyboard starts on a C

**Context.** The owner: "I would like the keyboard to start on C in the octaves part of the sheet. Sometimes it starts from the root; not very easy to understand."

**Decision.** `D-113` started the scale's keyboard on the white key at or below the scale's first note, so a D major scale began on a D and F♯ major on an F, and no two keys looked alike against a piano. It now starts on the **C** at or below the first note, as the chord diagrams and the main keyboard do. The other end is unchanged: the white key at or above the last note, so there are no empty keys at the end and a key is the same size over one octave and over two. In C major nothing changes; in D major the scale now begins on the C, with the D lit. A key keeps its size until the keyboard needs more than fifteen white keys (a two-octave scale in a key above D♯); then the keyboard is shrunk to fit the width, and the names shrink with it (to about 9 pixels in B major).

**Checked.** `CR-SHEET-14` (any key starts on a C; D major is C to D, F♯ major starts on C) and the export check.

### D-115 — The keys a few played notes could be in

**Context.** fm1-scales (the FM-1 firmware built on this core) lets a song start from a bass riff or a melody, with the key left on AUTO. `keyFit` judges a progression of chords; nothing ranked keys from single notes. The owner decided it is written here first and ported from here, so the theory has one home (fm1-scales D-027).

**Decision.** `keysForNotes(events)` scores each of the 24 major and minor keys: 8 for every unit of playing (by duration) the key holds, plus the whole playing's length for each piece of tonic evidence: the first, the last, the lowest and the most-played note, each when it is the tonic. A tonic heard in all four places outweighs half the playing falling outside, so a passing note never hides the key, and the notes outside are listed, not dropped. It says **ambiguous** when the second key is less than one piece of evidence behind: C F C is as much C minor as C major, so it says so instead of choosing. Ties go to major, then to the tonic nearest above the first note. Integer arithmetic only, so a C port gives the same answers.

**Checked.** `CR-HARMONY-14` (C F C ambiguous; a C major scale clear; an A minor riff is A minor, not C major; a passing F♯ reported but not hiding C; a C blues line is C minor), two mutants (no tonic evidence; never ambiguous) and the export check.

## 5. What this project has taught, so far

Five bug classes, and what actually fixed each.

| What went wrong | What it looked like | What fixed it |
|---|---|---|
| Analysis judged against the wrong scale | Confident, fluent, **false** explanations | Naming the two questions separately (`D-025`) |
| Scenario/test link rotted in one session | Everything green, nothing checked | Making drift fail the build (`D-026`) |
| Notes rang on and playback died | Three fixes that treated symptoms | Making the schedule a pure value (`D-031`) |
| Silence after ~30 notes | A leak inside a library I cannot test | Owning the voices; a budget is arithmetic (`D-038`) |
| Loop never started; a tab looked broken | No error, just nothing | Both failed *quietly*; now they say why (`D-039`) |
| Loop still never started | Untestable dependency, again | Taking the scheduler in-house (`D-043`) |
| Explanations twice as long as the rule allowed | Documents said one thing, product did another | Measuring it, then rewriting the copy (`D-051`) |
| Glissando did nothing despite passing tests, twice | Two wrong diagnoses in the untested shell | Removing the DOM assumptions entirely (`D-055`) |
| App showed nothing at all | A hook named a value defined below it | A static check on the shell (`D-063`) |
| The sampled piano was silent | A write-before-record race, and silence as a fallback | Record first, and always name a stand-in (`D-064`) |
| Every voicing of a big chord sounded alike | Each was derived from the previous choice | Derive from the chord, not from its current shape (`D-065`) |
| Audio scrambled and slowed over time | A synth built and destroyed per note | A pool, reused (`D-066`) |

**The pattern.** When a bug cannot be tested, the fix is not a cleverer patch — it is moving the decision out of the untestable layer into a pure function. Scheduling, voice budget and tab fallback all became testable that way.

**The corollary.** Testing one value of a thing that varies is how a bug hides. `D-025` survived because every test used the one scale where it is invisible; a fallback test passed because its loop began on the home chord. Both were caught by mutation, not by review.

---

## 6. Status

**Built and working:** key selection in all 24 keys · ten practice lessons judged on the piano (`D-073`) · piano with two visual channels · triads, sevenths and ninths · five voicings per chord · four instruments and a switchable echo · six chord sets with ready-made progressions · ten scales with playback up, down and shuffled · progression loop with tempo · seventeen bass and melody patterns across six styles, browsable or random · scale fitting · bass options and transitions · chord dictionary · inversions · explanations throughout · letters or Do-Re-Mi.

**Verified:** 330 automated checks, 81/81 mutants killed, 14/14 gates. 411 scenarios, about a quarter manual. `PLAYTEST.md` orders the manual ones for a real session. Feature-by-feature status against the original roadmap is in `FEATURES.md`.

**Known weak:** nothing is deployed, so offline operation is unverified · no persistence · no voice leading.

---

## 7. Next

In the order I would do them. Reasoning in `USE_CASES.md`.

| # | Work | Why now |
|---|---|---|
| 1 | ~~Deploy to a static host and install to the home screen~~ **packaged** (`D-076`); the first real session on the phone is still to come | Everything else is theoretical until it is on the phone in a session |
| 2 | ~~A better voice~~ **done** — four instruments and echo (`D-040`, `D-041`) | — |
| 3 | Save and recall sketches | The loop survives a reload but not a week |

| 4 | ~~Voice leading~~ **done** (`D-044`) | — |
| 5 | ~~Chord voicings~~ **done** (`D-042`) | — |
| 6 | MIDI export | Turns a sketch into a session |
| 7 | ~~Flats where a key needs them (E♭, not D#)~~ **done** (`D-074`) | — |
| 8 | Explore: one chord, every dial around it (`UC-60`) | The second of the three modes, and no new theory is needed (`D-072`) |
| 9 | A sketch code on the printed sheet, pasted back to restore it | Saving for Create before deployment (`D-072`) |

---

## 8. Open questions

1. Movable-do as a third naming option, alongside fixed-do? (`D-019`)
2. Swing. The grid is straight sixteenths and most target genres swing. (`D-022`)
3. Should figures follow the chord or the selected scale when they disagree? (`D-023`)
4. Does the Bone palette hold up at night, over a synth in a dark room? (`D-018`)
5. The app has no name.

---

## 9. Working rule

Documents change in the same pass as the code. A behaviour changed by something learned in use becomes a numbered decision *with the context that caused it*; a new capability gets a scenario before or alongside the code; a reversed decision is struck through, never deleted. `DONE.md` defines when a change is finished, and `node tools/check-done.mjs` measures the part of that a machine can judge.

## 10. Change log

| Date | Change |
|---|---|
| 2026-12-18 | Progression browser alongside chord sets. The 120 scores follow the current key. Mood tags are suggestions. Complexity is the largest distinct pitch count in one chord. Four neutral scales are available in either mode. |
| 2026-09-05 | Design and use cases written; Phases 1–5 built (key, piano, chords, scales, progression, explanations) |
| 2026-09-05 | `UC-00` promoted to primary use case; palette chosen (`D-018`); solfège added (`D-019`) |
| 2026-09-05 | Test approach established: Gherkin, extraction, traceability, mutation (`D-020`, `D-021`, `D-026`, `D-027`) |
| 2026-09-05 | Riffs and basslines (`D-022`–`D-024`); debt audit found `D-025` and 36 drifted scenario/test pairs |
| 2026-09-05 | `DONE.md` and `REQUIREMENTS.md` written; gates automated (`D-028`) |
| 2026-09-05 | Audio rebuilt around a planned bar (`D-031`); sharps greyed (`D-029`); voicing-accurate lighting (`D-033`) |
| 2026-09-05 | Five-tab restructure with chord sets, dictionary, inversions, bass tools (`D-035`, `D-036`) |
| 2026-09-06 | Audio chain simplified and made self-reporting (`D-037`); voice budget taken in-house (`D-038`); transport accessors and tab fallback (`D-039`) |
| 2026-09-06 | Documentation consolidated: 39 decisions split into settled and worth-reading; requirements renumbered |
| 2026-09-06 | Four instruments and a switchable echo (`D-040`, `D-041`); five voicings per chord (`D-042`); seven more bass and melody patterns, browsable. 135 checks, 33/33 mutants |
| 2026-09-06 | Custom chords and scales, style-led scale browsing, twelve chord sets, single octave control (`D-048`). 200 checks, 48/48 mutants |
| 2026-09-23 | Notes spelled the way the key writes them — flats on the flat side, alterations by scale degree, lessons in their own key (`D-074`); four explanations routed through the naming layer at last; sus2 restored to the chord table after a duplicate formula had silently replaced it, with a test that no formula is listed twice |
| 2026-09-23 | Three modes by intent — Explore, Learn, Create — replace the difficulty levels as the direction (`D-072`). Learn built first: ten lessons practised on the piano, judged note by note by a pure function, in any key, with next-key round the circle of fifths and one tap to send a lesson's progression to the loop (`D-073`). First headless run of the real shell: 21/21 |
| 2026-09-23 | Feedback that teaches how to think (`D-075`): wrong notes explained in counted keys and skips, a two-step hint that gives the method before the note, a take-away rule on every step checked against the notes in all twelve keys, and triad shapes by white and black keys |
| 2026-09-25 | Installable: the app packaged as a static site with a manifest, iOS home-screen tags and an offline service worker whose version is a fingerprint of the files, so a new upload replaces the old one on the next open (`D-076`, `UC-31`); sound with the iPhone on silent; the mutator now also breaks the packager |
| 2026-09-26 | Chord names typed in the Progression tab, read against the dictionary, refused with a reason when unknown, with the keys they fit (`D-077`, `UC-62`); 7sus4 and 9sus4 added; maj7 numerals no longer lowercase; the How to use guide explains the chord box |
| 2026-10-01 | Finger numbers (`D-078`, `UC-63`): suggested fingers on lit keys for the right hand, left hand or both, chords by rule and the 24 major and natural minor scales from a checked table, hand reach as a setting, two hands told apart by fill as well as colour, on by itself in Learn and optional on the printed sheet. Prototype and spec agreed first |
| 2026-10-05 | The build moved into the repository: `npm run build` and `npm run site` make the app and the installable site from the code alone, and a GitHub Actions workflow tests and publishes to Pages on every push (`D-076`) |
| 2026-10-06 | J-6 Explorer moved into the repository as a second app: its engine in `j6/`, its 12 tests in the suite, its prototype in `proto/j6/`, and its 15 scenarios in `sketchpad.feature` (`D-085`). The prototype's decisions are numbered `D-079`–`D-084`, and its two workflows are `UC-64` (Explore) and `UC-65` (Find). 426 checks |
| 2026-10-06 | J-6 shares Sketchpad's theory (`D-086`): its chord names, numerals and key detection now come from the theory layer, so chords are spelled the way their key writes them (F#m7 in D major, not G♭m7). Seven J-6 mutants added to the mutator |
| 2026-10-06 | The J-6 Explorer page (`D-087`, `UC-64`, `UC-65`): Explore and Find screens built from the agreed prototype, reusing Sketchpad's piano, sound and colour tokens, and published at `j6/` as a second installable app with its own icon and offline cache. G8 now also reads the J-6 page. 429 checks |
| 2026-10-06 | All 100 J-6 chord sets imported from the manual's page (`D-088`), with a reader for its 558 label spellings. Validation found 56 failing keys in 34 sets, now listed under `D-082` and pinned by a test; rootless voicings now count (`D-080`, amended); a failing key, not its whole set, is kept out of search (`D-082`, amended). Explore has a set picker and marks failing keys |
| 2026-10-06 | J-6 Explore: a tap plays, "+ Add" keeps, Rec keeps every tap and starts off; kept chords remember their set and KEY, can be played or removed; the key follows the progression; Find adds a result in one tap (`D-089`). Fixed: the set picker and long chord names made the page wider than a phone on 87 keys |
| 2026-10-06 | J-6: turning Rec off no longer hides what was recorded; the numbers stay on the pads until Clear (`D-089`, amended). The "!" message now says plainly that it marks a misprint in the manual |
| 2026-10-06 | J-6: the progression's × is no longer cut off, and pad names no longer are either: root above type, the type in lines of at most 7 characters, checked for every key, KEY and spelling (`D-089`) |
| 2026-10-06 | J-6 progression playback: tempo 60–160 BPM, ½, 1 or 2 bars a chord, Loop, and a click with a one-bar count-in; Play/Stop, with the sounding chord highlighted in the progression and on its pad. Scheduled by Sketchpad's look-ahead scheduler; what each beat holds is a pure function. Not a sequencer (`D-090`) |
| 2026-10-07 | J-6: the progression as Sketchpad's sheet, with suggested fingering and the J-6 keys for each chord (`D-091`); three scales offered to play over it, with the piano holding still under the loop (`D-092`); a misprinted key named from its notes (`D-093`). A crash on load from a value used before it was defined was caught by the headless run, not the tests |
| 2026-10-07 | J-6 manual read (KEY, chord sets, menus): the panel names the key a set plays in at the current KEY, with its relative minor; I, IV, V and vi are marked on the pads; KEY is labelled as a transposition; Find's steps are the manual's (`D-094`, `D-081` updated). Fixed: a tied key was broken from C rather than from the first chord, so it didn't move with KEY |
| 2026-10-07 | J-6 panel compacted after the owner's photo of the hardware: the set display is the size of the J-6's own four digits, and the set's key has a line of its own. The photo confirms KEY is the A key's second function and the 8th white key a high C (`D-094`, `D-083`) |
| 2026-10-07 | **Reusable assets.** The theory moves out of `sketchpad.jsx` into `core/` (18 modules) and `sketchpad/` (3), each with requirements, interface, decisions and tests of its own; both apps import them (`D-096`). `D-020` and `D-032` replaced; the extraction is gone. New gates C1–C4 and a G0 for a single copy; the checks are shown to catch a planted fault. Behaviour is unchanged, shown by identical results, screen transcripts and build sizes |
| 2026-10-07 | Sharps are Sketchpad's default spelling again, with the key's own spelling as a setting beside the naming button; lessons keep spelling for their own key (`D-097`) |
| 2026-10-07 | One transport for both apps (`core/transport`): the J-6's playback model plus the look-ahead loop both apps wrote by hand, as a driver over an injected clock and timer, tested with a fake one (`D-098`) |
| 2026-10-07 | One function names notes as a chord: `identifyChord` with a `missing` mode replaces the J-6's own `nameFromNotes` rule; the J-6 names exactly what it did (`D-099`) |
| 2026-10-07 | Cleanups: the flat 9, sharp 9 and sharp 11 have degree names (a formula reads …♭7 – ♭9, not 13); Sketchpad's own modules (levels and tabs, guide, lessons) have unit tests and requirements of their own (`SR-` ids, `sketchpad/REQUIREMENTS.md`), held by the same checks as core's |
| 2026-10-07 | The first note of both apps is the piano and on time: the audio graph is built and the piano decoded at load, in parallel, and the first touch only starts the audio. Reproduced and re-measured headless; the J-6 shows the sound status (`D-100`) |
| 2026-10-07 | First-note faults on the phone (a silent first note in Sketchpad; a pad-like start cut by the piano in the J-6): the first note now waits until the audio is running, its clock is moving, the hardware has settled and the piano is ready, with a silent unlock sample, late start times and a quick-tap guard; the sound line reports the start time. Diagnosed from the symptoms, not reproduced (`D-101`) |
| 2026-10-07 | Sketchpad was silent on the phone after the early-build change; the audio graph is built on the first touch again and only the piano's decoding is early. `tools/sound-check.mjs` taps the audio output headless. Diagnosed from the difference between the apps, not reproduced (`D-102`) |
| 2026-10-08 | Single piano notes were silent on the phone: they asked the browser to start the audio on a finger-down, which a phone does not count, and a lost first request blocked all later ones. Any counting touch now asks again; a visible "tap to turn the sound on" bar is the fallback. Reproduced in a browser made to behave like a phone, and that check is now gate G15 (`D-103`) |
| 2026-10-08 | The first-note wait of `D-101` is removed at the owner's request: no settle time, no waiting for the piano, no start-time line; the touch that starts the audio plays the note (`D-104`) |
| 2026-10-08 | Sketchpad's sound controls fold into a "Sound options" section (instrument, how a chord is played, reverb, echo), the engine text is gone, and the octave control sits above the piano; the layout is checked at phone widths (`D-105`, gate G16) |
| 2026-10-08 | Sound, silence, test sound and reset audio are removed; Fingers and the octave sit on one row above the piano and the legend under it; the tap-to-turn-on bar appears only after 1.5 s and floats, so nothing moves (`D-106`) |
| 2026-10-09 | The instruments are made to sound different from one another and matched in loudness (the pad was ten times quieter and thin): per-instrument effects, a fuller pad, and echo as Off / Light / Long with a light fast-fading default; measured by `tools/instrument-check.mjs`, gate G17 (`D-107`) |
| 2026-10-09 | One way to play notes for chords and scales: Together, Roll, Slow roll, Up, Down, Up & down, Random, as buttons with pictures in the Played row and, the runs only, in the Scales tab; `core/arpeggio` (`D-108`) |
| 2026-10-10 | Two recorded instruments added from CC0 libraries: Strings and Vibraphone, embedded like the piano with a synth standing in; `core/instrument-samples`, `tools/make-instrument-samples.mjs` (`D-109`) |
| 2026-10-14 | Felt keys and Marimba removed and DX keys added; the sound opens on Room with echo Off; Start is Chords, Scales, Theory, Learn and How to use, with the progression, Find, Bass and Sheet at Produce; a loop is checked against its key (`core/harmony.keyFit`) and its numerals follow the key (`romanIn`) (`D-110`) |
| 2026-10-14 | The octave control reaches Oct 5 (the keyboard is drawn shorter near the top instead of the start being refused); "Build it" and the sheet's scale are built upwards, so F A C is no longer C F A (`D-111`) |
| 2026-10-16 | The sheet can put note names on the keys and show the scale over two octaves (two tick boxes, off by default); its diagrams scale, so the PDF uses the page; every combination is exported and checked as screen, text and PDF by `tools/sheet-check.mjs`, gate G18 (`D-112`) |
| 2026-10-16 | The sheet's note names are sized from the key and the chords go one to a row on a phone, so the names can be read; the scale's keyboard is exactly as long as the scale, and a key is the same size over one octave or two (`D-113`) |
| 2026-10-24 | The scale's keyboard on the sheet starts on a C in every key, not on its own first note (`D-114`) |
| 2026-11-07 | `core/harmony.keysForNotes`: the keys a few played notes could be in, ranked by what they hold and where the tonic is heard, and *ambiguous* when they are not enough to tell; for fm1-scales' AUTO key (`D-115`) |
| 2026-11-08 | `core/scales`: seven more scales (melodic minor, hirajoshi, locrian, major blues, lydian dominant, phrygian dominant, whole tone), appended; for fm1-scales' bass (`D-116`) |
| 2026-11-13 | `core/transport`: tempo 40 to 240 BPM (was 60 to 160), for fm1-scales' drum and bass, footwork and slow ballads (`D-117`) |
| 2026-09-15 | Sample coverage: thirteen recordings C1–C7 replace seven C2–C5; `R-230` was false and its test did not check it; coverage and the octave clamp moved into pure functions; duplicate check now compares audio, not headers; credit records the licence URI and that the samples were modified (`D-071`) |
| 2026-09-13 | Embedded recordings decoded in-app rather than fetched, because a data URI is still a request (`D-070`). 330 checks, 81/81 mutants |
| 2026-09-13 | Piano recordings embedded in the app: no network, works offline, default instrument again (`D-069`). 331 checks, 80/80 mutants |
| 2026-09-13 | Twenty-nine decisions (D-040 to D-068) were found missing from this file entirely: every insert had used an anchor that did not match. Reconstructed, and gate G13 added so a cited decision that was never written now fails the build |
| 2026-09-13 | Chord roll: notes laid down one at a time so a big voicing can be heard (`D-068`). 319 checks, 78/78 mutants |\n| 2026-09-13 | Voicings derived from the chord rather than the last choice (`D-065`); a reused voice pool instead of one synth per note (`D-066`); recorded sound no longer the default (`D-067`). 312 checks, 76/76 mutants |
| 2026-09-13 | Sampled piano fixed: it rebuilt itself on every note and never loaded; a stand-in now covers the wait (`D-064`) |
| 2026-09-13 | Fixed a temporal-dead-zone crash that stopped the app rendering at all; gate G12 added to catch the class statically (`D-063`) |
| 2026-09-12 | From first real use: C major default and major first, chords follow the octave (`D-060`), four reverb spaces (`D-061`), sampled grand piano and a Rhodes that is not a marimba (`D-062`). 299 checks, 72/72 mutants |
| 2026-09-12 | Eleven extended qualities with signature voicings, and two wide chord sets (`D-059`). 289 checks, 70/70 mutants |
| 2026-09-12 | Three levels replace the beginner/producer toggle after feedback that the first screen was overwhelming (`D-058`). 288 checks, 68/68 mutants |
| 2026-09-06 | Printable sheet with chord diagrams, scale and bass (`D-057`). 271 checks, 66/66 mutants |
| 2026-09-06 | Melody guide, what-changed rings and the adventurousness slider (`D-056`). 253 checks, 63/63 mutants |
| 2026-09-06 | Glissando, third attempt: key lookup became geometry and events moved to the window, removing every DOM assumption (`D-055`). 234 checks, 60/60 mutants |
| 2026-09-06 | Glissando fixed for real: the scroll container was cancelling the gesture; the strip moved out of the keyboard, which now refuses panning (`D-054`) |
| 2026-09-06 | Glissando: pointer handling moved to the keyboard so a finger can roll across keys (`D-053`). 231 checks, 58/58 mutants |
| 2026-09-06 | Multi-touch on the piano: held notes tracked as a set, capped at eight, keys own their touches and a strip above them scrolls (`D-052`). 222 checks, 56/56 mutants |
| 2026-09-06 | Explanation cap measured, found broken in two thirds of cases, and fixed by rewriting the copy (`D-051`); dead component removed and the figure explanation restored. 213 checks, 53/53 mutants |
| 2026-09-06 | "How to use" tab: nine sections as data, with a test that no tab can ship undocumented (`D-050`). 209 checks, 51/51 mutants |
| 2026-09-06 | Pre-play-test reading pass: saved scales did not light the piano, tapping a voicing played the previous one, held notes survived a tab change (`D-049`). `PLAYTEST.md` written. 203 checks, 50/50 mutants |
| 2026-09-06 | Definition-of-Done audit: `USE_CASES.md` was nine use cases behind and listed three built features as future work. Fixed, and gate G11 added so the drift fails the build. One mutant gap closed. 49/49 mutants, 12/12 gates |
| 2026-09-06 | Reverse search in a Find tab, arpeggios, smoothest-voicing selection (`D-047`); palette follows the chosen scale and note labels pinned (`D-046`). 182 checks, 45/45 mutants |
| 2026-09-06 | Loop scheduler taken in-house (`D-043`); compatibility suggestions, harmonisation walkthrough, voice leading and next-chord suggestions (`D-044`); piano scrolls and sustains (`D-045`); `FEATURES.md` added. 160 checks, 39/39 mutants |

## 11. Document set

| Document | Purpose |
|---|---|
| `DESIGN.md` | This file: intent, architecture, decisions, lessons, status |
| `USE_CASES.md` | What the user does, and what should happen |
| `REQUIREMENTS.md` | Numbered, verifiable statements traced to decisions and scenarios |
| `sketchpad.feature` | Gherkin scenarios, tagged `@auto` or `@manual` |
| `FEATURES.md` | Feature-by-feature status against the original roadmap |
| `PLAYTEST.md` | The manual scenarios, ordered for a real session |
| `DONE.md` | Definition of Done: gates, thresholds, exceptions |
| `core/` | The reusable assets and their own set of documents: `README.md`, `DESIGN.md`, `REQUIREMENTS.md`, `MODULES.md`, `VERIFICATION.md`, and `tests/` (`D-096`) |
| `sketchpad/` | Modules that are Sketchpad's alone, with `MODULES.md` |
| `tests/` | Automated checks and the traceability guard |
| `tools/` | Mutation testing, the gate runner, the asset checks (`core-check.mjs`), the scripted headless run (`smoke.mjs`) |

### D-116 — Seven more scales

**Context.** fm1-scales (the FM-1 firmware, whose theory follows this core) adds a scale choice to its bass track, and
its owner's styles (Ghibli, jazz and neo soul, blues, Latin and shatta, film) ask for colours the ten scales lack.
**Decision.** Append melodic minor, hirajoshi and locrian (minor), major blues, lydian dominant, phrygian dominant and
whole tone (major, by their third) to `SCALES`, each with a mood and tags. Appended, so the first ten keep their order
and every existing reference by index or id is unchanged. **Consequence.** `fitScales` and `scalesContaining` consider
them too; the picker shows them after the first ten.

### D-117 — Tempo from 40 to 240 BPM

**Context.** fm1-scales (the FM-1 firmware that follows Sketchpad's theory and transport) needs drum and bass (about
172 BPM), footwork and slow ballads; its owner asked to raise the limit (2026-11-13: "i dont know why we have one").
**Decision.** `TEMPO` is 40 to 240 BPM, still in steps of 5 and starting at 90; `setTempo` brings any value into that
range. The J-6 and Sketchpad play at any of these. **Checked by** CR-TRANSPORT-01 and the J-6 tempo test, both moved
to the new range; the mutant "the tempo has no ceiling" still dies.
