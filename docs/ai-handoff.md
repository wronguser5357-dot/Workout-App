# Workout App AI Handoff

Use this brief when asking another AI to change or extend the Workout app. Paste the whole thing into the other AI before giving it the specific feature request.

## Goal

You are modifying a mobile-first workout PWA. Keep it simple, clean, fast, and reliable on iPhone home-screen install. The user cares most about preserving workout data, intuitive program editing, and not fighting stale PWA cache.

## Stack

- Plain HTML, CSS, JavaScript.
- React 18 is loaded from CDN in `src/index.html`.
- JSX files are loaded directly with Babel standalone using `type="text/babel"`.
- There is no npm build step.
- Production app lives in `src/`.
- GitHub Pages deploys the `src/` folder.

## Key Files

- `src/index.html`: app entry, CDN scripts, PWA/iOS metadata, service worker registration.
- `src/styles/main.css`: global shell styles, safe-area layout, bottom sheets, animation helpers.
- `src/sw.js`: service worker. Bump the cache version on every app change.
- `src/scripts/data.js`: program data, defaults, exercise categories, swap suggestions, storage keys, app version.
- `src/scripts/App.jsx`: root state, localStorage persistence, workout recovery, current tab routing.
- `src/scripts/HomeScreen.jsx`: home dashboard, weekly status, key lift cards.
- `src/scripts/ProgramScreen.jsx`: program view, week switching, day editing, exercise add/swap/delete.
- `src/scripts/WorkoutScreen.jsx`: active workout, set logging, previous sets, progression, timer, cancel/save.
- `src/scripts/HistoryAndProfile.jsx`: history, profile editing, backups, danger-zone reset.
- `src/scripts/components.jsx`: shared UI like nav, swap sheet, workout banner, charts, steppers.

## Persistence

All user data is stored in `localStorage`. Do not rename keys unless you write a migration.

Current storage keys are centralized in `WAPP_STORAGE_KEYS` inside `src/scripts/data.js`.

Important keys:

- `wapp_profile`: setup/profile data.
- `wapp_history`: completed workout sessions.
- `wapp_weights`: working weights by exercise id.
- `wapp_tab`: last selected tab.
- `wapp_tweaks`: app tweak settings.
- `wapp_program_swaps`: saved exercise swaps by day/slot.
- `wapp_day_names`: renamed workout days.
- `wapp_deletions`: deleted program exercises.
- `wapp_additions`: added program exercises.
- `wapp_custom_exercises`: saved custom exercise database.
- `wapp_week`: current training week.
- `wapp_active_workout`: in-progress workout recovery data.

Profile backup/import depends on `WAPP_STORAGE_KEYS`, so add new keys there.

## PWA Rule

Every code change must update both:

- `APP_VERSION` in `src/scripts/data.js`
- `CACHE` in `src/sw.js`

Example:

```js
const APP_VERSION = 'workout-v30';
const CACHE = 'workout-v30';
```

If this is not bumped, the iPhone home-screen PWA may keep showing old code.

## Exercise Categories

Exercise swap suggestions are category-based. Categories live in `src/scripts/data.js`.

Important structures:

- `SWAP_GROUPS`: maps exercise id to category id.
- `SWAP_CATEGORY_META`: user-facing category labels.
- `SWAP_CANDIDATES`: suggested exercises per category.

Current categories:

- `quad`: Lower / Quad
- `posterior`: Lower / Posterior
- `h-push`: Push / Chest
- `v-push`: Push / Shoulders
- `h-pull`: Pull / Row
- `rear-delt`: Pull / Rear Delt
- `v-pull`: Pull / Vertical
- `biceps`: Arms / Biceps
- `triceps`: Arms / Triceps
- `calves`: Lower / Calves

When adding an exercise suggestion:

1. Add it to the correct `SWAP_CANDIDATES` category.
2. Add its id to `SWAP_GROUPS`.
3. If it creates a new category, add `SWAP_CATEGORY_META`.

## Program Editing

Program changes should preserve user data.

- Swaps are stored by day id and original slot: `${dayId}:${slotIdx}`.
- Deletions use stable `_originalSlot`.
- Added exercises use `_originalSlot` values like `add:0`.
- Do not reorder stored program data casually, because it can break saved swaps/deletions.

## Workout Rules

- In-progress workouts persist to `wapp_active_workout`.
- Completed workouts are appended to `wapp_history`.
- Workout duration should use the actual `startTime`, not just visible elapsed state.
- Previous sets should come from the last completed workout for that day/exercise and should not update live during the current workout.
- Cancel workout should discard the active workout without saving.

## Design Direction

The UI should feel:

- Mobile-native.
- Clean and simple.
- Slightly more polished than generic cards/buttons.
- Dense enough for repeated gym use.
- Not like a marketing landing page.

Use:

- Bottom sheets for pickers/actions.
- Swipe-to-delete where already established.
- Clear section labels and small category chips.
- High-contrast buttons for primary actions.
- Subtle shadows and borders, not heavy decoration.

Avoid:

- Big hero sections inside the app.
- Generic one-color layouts everywhere.
- Overly decorative gradients/orbs.
- Breaking safe-area behavior on iPhone.
- Hidden actions that require guessing.

## Coding Style

- Keep changes scoped.
- Use existing inline React style patterns unless moving a repeated visual pattern into `main.css` makes sense.
- Do not add a build tool or package manager unless explicitly requested.
- Keep all production code under `src/`.
- Preserve localStorage data compatibility.
- Use simple helper functions instead of large abstractions.

## Validation Checklist

Before finishing any change:

1. Run:

```bash
git diff --check
```

2. Confirm app version/cache were bumped.

3. Start a local server from the project root:

```bash
python3 -m http.server 8765 --directory src
```

4. Open:

```text
http://127.0.0.1:8765/
```

5. Check browser console for errors.

6. Test the feature on a narrow/mobile viewport if it affects layout.

7. Commit only relevant app files. Do not commit unrelated local files like `.claude/settings.local.json`.

## Deployment

After committing, push with:

```bash
cd "/Users/connorrasmussen/Desktop/Claude Code Workout Design " && git push
```

Then wait for GitHub Actions to finish. On iPhone, force-close and reopen the PWA. If it still shows old code, open the GitHub Pages URL in Safari and refresh, then reopen the home-screen app.

## Prompt Template

Use this after pasting the handoff:

```text
Using the Workout App AI Handoff above, modify the existing app to do the following:

[Describe the feature or bug fix here.]

Requirements:
- Preserve existing localStorage data.
- Follow the current UI style.
- Bump APP_VERSION and service worker CACHE.
- Keep the change scoped.
- Tell me exactly what files changed and what to test.
```

