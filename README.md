# Chess Mistake Trainer

Train on the moves you actually got wrong. Import your chess.com games, let
Stockfish find your mistakes, record the move you should have played, and drill
those positions like puzzles.

Two halves, deliberately split:

| | Admin | Trainer |
|---|---|---|
| Runs | only on your machine | anywhere, including GitHub Pages |
| Needs | Node + local API + SQLite | a static file |
| Holds | games, PGNs, engine analysis | the exported puzzle set |
| Stats | mirrored into SQLite | the visitor's own browser |

Your games, database and engine never leave your machine. `npm run export`
freezes the finished puzzles and openings into `public/data/puzzles.json`, and that one file
is what the published trainer reads — so anyone you share the link with can try
your puzzles and keep their own score.

## Getting started

```bash
npm install
npm run dev
```

Then open <http://localhost:5173>. The API runs on port 8787; the app detects it
and shows the **Admin** tab. Without it, the same app runs as the public trainer.

## Forking this repo

A fork comes with my puzzle set, because `public/data/puzzles.json` is committed.
It does not come with my games or analysis: the database is git-ignored, and a
fresh empty one is created the first time the API starts.

To start from a clean slate, export before you import anything:

```bash
npm install
npm run export
git add public/data/puzzles.json
git commit -m "Start with an empty puzzle set"
```

Export always overwrites `puzzles.json` with what is in your own database; it
never merges with what was there. Until you run it, the trainer — locally and on
your GitHub Pages site — keeps serving my puzzles.

To publish your fork, enable workflows under the **Actions** tab (GitHub turns
them off on forks), then follow [Publishing](#publishing).

## Loading a game

1. **Admin → Settings**: enter your chess.com username and save. This is what
   decides which side of each game is yours, and therefore which mistakes count
   as yours.
2. Import a game by pasting a **chess.com URL** (live, daily, analysis or
   collection links all work), by pasting **PGN** (one game or many), or from the **Recent
   chess.com games** list.
3. Open the game and press **Analyse game**. Stockfish scores every position in
   your browser and labels each move.
4. In **Flagged moves**, press *Add* on anything you want to drill. The engine's
   move is filled in as the answer — play a different move on the board to
   override it, add a note if you want one, and save.
5. Back in the library, press **Export puzzles.json**.

### Asking Claude about a move

Select a move, or open it as a puzzle, and press **Ask Claude** when the
engine's choice makes no sense to you. Stockfish searches the position for its
top three moves and for the best reply to the move you played; pick the move you
expected and it answers that one too. **Copy & open Claude** puts all of it on
the clipboard as a question and opens a new claude.ai chat with it filled in.
There is no API key involved: it uses your own Claude account.

### Alternative answers

Opening a puzzle searches its position again for the engine's top three moves.
On a new puzzle, any of them within 3% win probability of the best is added
under *Also accept* (the margin is in Settings; 0 turns it off). The three are
listed with their scores under *Top moves* — click one to accept or drop it.
The move you actually played is never added for you.

### Multi-move puzzles

Press **+ Reply & next move** and Stockfish plays the opponent's best reply and
your best follow-up; press it again to go deeper. To override a move, select it
in the line and play a different one on the board — everything after it is
dropped, and an overridden reply gets a fresh engine answer. In the trainer the
replies are played for you and each of your moves is asked for in turn. The
attempt is still scored on your first try across the whole line. Alternative
answers apply to the first move only and end the puzzle there; later in a line,
any checkmate is accepted.

## Openings

Openings are a second kind of drill, entered by hand rather than cut from your
games. **Admin → Openings** is where you create one and say which side you play
it as; the trainer's **Openings** tab is where you pick one and play it through.

An opening holds *lines*. A line runs from the starting position to one of your
own moves: play both sides on the board, or type the moves (`1. e4 e5 2. Nf3`)
and press **Load**. *Branch* on a saved line starts a new one from its moves —
step back and play something different.

**Import from chess.com games**, under the editor, turns real games into lines.
Enter a username and it lists every standard game that account played as the
opening's side, oldest first, a month at a time. *Import* loads a game's first
eight moves into the editor with the rest of the game shown dashed: click a
later move of yours to run the line that far, or select an earlier one and press
**End here** to cut it short. Then save it like any other line. Only the first
30 moves of a game are offered.

Stockfish checks every move as you enter it, at the depth in Settings, and
questions any that cost 5% win probability or more — yours or theirs. It lists
the move it would rather see, which you can click to take instead. Nothing stops
you saving a line it disagrees with; the lines list keeps the warning.

Lines are matched on the position on the board, not on the moves that led to
it, so different move orders that reach the same position count as the same
place. In the trainer:

- each of their replies is drawn at random from all the lines that reach the
  position, weighted like puzzles — unseen lines first, then the ones you keep
  getting wrong;
- any move one of those lines plays from the position is accepted as yours, and
  the drill carries on down a line that plays it;
- a line that is only the start of a longer one is not drilled separately.

An opening with *Show in trainer* unticked, or with no lines, is left out of the
trainer and the export.

The **London (Aman)**, **King's Indian (Aman)** and **Pirc (Aman)** lines follow Aman Hambleton's
speedrun games, as collected in
[chessbrah-speedrun-opening-guides](https://github.com/Dash1971/chessbrah-speedrun-opening-guides).
The notes are written for this trainer, moves the engine refuted were replaced,
and lines marked "Book line" come from general theory instead.

## Calendar

The **Calendar** tab drills white-to-move mate-in-2 positions from a printed
calendar. They live in `public/data/calendar.json`, which `npm run export` does
not touch:

```json
{ "version": 1, "puzzles": [{ "date": "2026-11-01", "fen": "<pieces> w - - 0 1", "credit": "Composer, year" }] }
```

To add a page, give Claude Code a photo and have it append the positions, then
run `npm run check-calendar`. It solves each one and fails on any without a
forced mate in 2, which is how a misread piece shows up. Answers are worked out
in the browser, so only the position is stored. Done and not done is kept in the
browser's localStorage, per date.

## Workbooks

The **Workbooks** tab works through puzzles from printed chess workbooks, in book
order. They live in `public/data/workbooks.json`, which `npm run export` does not
touch:

```json
{ "version": 1, "puzzles": [{ "id": "step-1-plus-p3-1", "book": "Step 1 Plus", "section": "Material", "theme": "Twofold attack", "type": "best-move", "page": 3, "number": 1, "fen": "<pieces> w - - 0 1", "solution": ["e3d5", "b7d5", "d4d5"] }] }
```

To add a page, give Claude Code a photo and have it append the positions, then
run `npm run check-workbooks -- --write`. It ranks every legal move, stores any
that Stockfish rates at least as highly as the book's answer in `alternatives`,
and warns when no move stands out. Without `--write` it only checks, and fails
when `alternatives` is out of date. It takes around ten seconds per puzzle.
Reading the photo:

- `number` counts the diagrams left to right, then top to bottom.
- The page number is in the bottom corner: right on right-hand pages, left on left-hand ones.
- A black dot to the right of h8 means black to move. Otherwise it is white to move.
- `section` is the heading at the top left and `theme` the one at the top right.
- `type` comes from the theme. Choose the correct capture is `correct-capture`,
  and everything else so far is `best-move`.
- `bookAlternatives` holds any other first move the answer key gives. These are
  always accepted, whatever Stockfish thinks of them.
- When the key's move is written for the wrong side, trust the black dot and the
  position, as with Defending Mix A puzzle 7, which is really Black's move.
- When a key's move could be either of two pieces, as with two rooks reaching the
  same square, take the one its notes point to and let the check confirm it.
- A page's numbering can skip a slot taken by an illustration, so follow the answer key.
- `solution` is the book's answer followed by the play that shows what it wins.
  Hints and Show solution always use it, even when `alternatives` has better moves.

Solving a puzzle moves on to the next one not yet solved in one attempt. A solve
counts as one attempt when that visit to the puzzle had no wrong move, hint or
shown solution; Start over does not clear a slip, but coming back later does. Each
page lists what is still open. Progress is kept in the browser's localStorage, per
puzzle id, in `chesstrainer.workbooks.v1` (solved at all) and
`chesstrainer.workbooks.clean.v1` (solved in one attempt).

## Publishing

`npm run export` (or the Export button) writes `public/data/puzzles.json`.
Commit that file and push:

```bash
npm run export
git add public/data/puzzles.json
git commit -m "Update puzzle set"
git push
```

The included workflow builds the static site and deploys it to GitHub Pages.
Enable it once under **Settings → Pages → Source: GitHub Actions**. The build
never runs the exporter, so CI cannot overwrite your puzzle set with an empty one.

## How moves are graded

chess.com's Game Review labels are not available through their public API — that
API returns PGN only. So the labels here are reproduced with Stockfish.

Every position is searched once. A position's score is the score *before* the
move played there; negating the next position's score gives the score *after*
it. Both are converted to win probability, because centipawns are a poor measure
of damage — losing 200cp from a dead-equal position costs far more of the game
than losing 200cp when you are already winning by a queen.

| Label | Win probability lost |
|---|---|
| Inaccuracy | 5% |
| Mistake | 10% |
| Blunder | 20% |
| Miss | you had a winning position, gave most of it up, but did not end up worse |

Thresholds live in `src/lib/classify.ts`; depth and the opening skip are in
Settings. *Miss* is chess.com's own category with no published definition, so it
is an approximation. Every label can be overridden by hand when you save a puzzle.

## Training

Puzzles are picked with a weighting, not uniformly: unseen positions come up
most, then the ones you keep failing, and a puzzle you have solved several times
in a row barely appears. Switch to specific mistake types or "never solved" with
the filters.

- **Hint** rings the piece that should move.
- **Show solution** plays it.
- An attempt is scored on your first try: a wrong move or a revealed solution
  counts as a miss, but you can keep hunting for the move afterwards.
- <kbd>H</kbd> hint · <kbd>S</kbd> solution · <kbd>N</kbd> next

Stats are keyed by position, not by database id, so re-exporting or rebuilding
the puzzle set never wipes your history. They live in `localStorage`, which means
they are per-browser — **Progress → Back up stats** downloads them as JSON.

## Layout

```
server/        local admin API (Express + node:sqlite, no native modules)
  chesscom.mjs chess.com URL -> PGN resolution
  payload.mjs  the exported puzzle shape
src/lib/       engine client, classification, puzzle selection, stats
src/pages/     Trainer, Openings, Progress, AdminHome, AdminGame, AdminOpenings
public/data/   puzzles.json  <- the published puzzle set (commit this)
data/          chesstrainer.db  <- your library (git-ignored, back it up)
engine/        Stockfish WASM, copied from node_modules (git-ignored)
```

## Notes

- **Node 24 is required** (`>=23.4`). Storage is `node:sqlite`, built into Node,
  so there are no native modules to compile and the project moves between
  machines cleanly — but that module only works without an opt-in flag from Node
  23.4 onward. On Node 22.x you would have to run the API as
  `node --experimental-sqlite server/index.mjs`. Check with `node -v`; the app
  tells you plainly if the version is too old.
- Runs the same on macOS, Linux and Windows. Nothing is platform-specific: no
  native dependencies, no shell scripts, and all paths are built with
  `node:path`.
- The engine is the ~1.7 MB "lite" Stockfish 19 build, not the 95 MB full net —
  ample for spotting a blunder. It is served by the local API from `engine/`, so
  it is never part of the published bundle.
- Analysis runs multi-threaded when the page is cross-origin isolated (the dev
  server sets the headers) and falls back to single-threaded otherwise. A worker
  started from an isolated page must itself be served with `Cross-Origin-
  Embedder-Policy`, which is why the API sets that header on `engine/`.
- Reviewing a game again is cheap: analysis is cached per position in SQLite.
