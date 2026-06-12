# Split_calculator — Project Context

@CLAUDE.local.md <!-- local secrets, not committed -->

## What this is

**Household Split** — a mobile-first tool for splitting shared household
expenses between two or more people, proportionally to income. Each person
enters their monthly income and the expenses they personally paid; the app
shows each person's fair share, total spent, and who owes whom to settle up.

## Stack

Plain HTML/CSS/JS. No build step, no dependencies, no backend.

- `index.html` — page shell, loads `style.css` and `app.js`
- `style.css` — all styling (dark theme, mobile-first, max-width 430px column)
- `app.js` — state, calculations, rendering, event handling
- `design/Household Split.dc.html` — original design prototype (reference only,
  not executable as-is — see "Design source" below)

Run it by opening `index.html` directly in a browser, or serving the folder
with any static file server.

## Architecture

Single-file vanilla JS app, no framework:

- `state` = `{ screen: 'dashboard' | 'edit', users: [{ name, salary, expenses: [{ label, amount }] }] }`
- State is persisted to `localStorage` (key `household-split-state`) on every change.
- First run (no localStorage) seeds `getDefaultState()`: "User 1"/"User 2" with
  empty salary and one blank expense row each — no sample numbers.
- `computeDerived()` recalculates everything from `state` on every render:
  income shares, fair shares (proportional to income), and a greedy debt
  settlement (who owes whom, minimal number of transactions).
- `render()` rebuilds the whole `#app` tree from `state` via `innerHTML`.
  Click handlers (screen switch, add/remove user/expense) call `render()`
  directly. Input handlers (typing) call `rerenderPreservingFocus()`, which
  re-renders and restores focus + cursor position on the active field —
  needed because a full re-render would otherwise drop focus on every
  keystroke.
- Event handling is delegated on `#app` via `data-action` / `data-user` /
  `data-expense` attributes — no per-element listeners.

## Split logic

- `incomeShare[i] = salary[i] / totalIncome`
- `fairShare[i] = incomeShare[i] * totalExpenses`
- Settlement: anyone who spent less than their fair share owes the
  difference; anyone who spent more is owed it back. Debts are matched
  greedily (largest debtor ↔ largest creditor) to produce the minimal set of
  "X owes Y €Z" lines.

## Design source

`design/Household Split.dc.html` is the exported Claude Design prototype this
app was built from. It's an HTML/JS mockup using a template syntax
(`sc-if`/`sc-for`/`{{ }}`) that only renders inside the design tool — keep it
only as a visual/behavioral reference, don't try to run it.

## Hard rules

- No build tooling, no npm dependencies — keep this a static site.
- Minimum of 2 people; the "Remove" button is hidden when only 2 remain.

## Known gotchas

- Re-rendering on every keystroke means any new interactive element must get
  a stable `data-action`/`data-user`/`data-expense` combo, or focus
  restoration in `rerenderPreservingFocus()` won't find it after re-render.
