# Plan: dark mode

How to build what `intent.md` describes and `docs/spec.md` specifies, mainly under Light and dark mode and Visual design. Those two win if this file disagrees with them.

**Approach:** the mode is a `data-theme="dark"` attribute on `<html>`. `tokens.css` gives the tokens their dark values under that attribute, and everything else only uses tokens. Changing the mode therefore needs no reload and no re-render, and what the user is working on is kept.

No new dependencies: the toggle is the Switch from Radix UI, which is already installed. Nothing changes in the backend or the API.

## Files that change

All paths are in `frontend/` unless they start with `e2e/` or `docs/`.

### The mode

| File | Change |
|---|---|
| `index.html` | A short script in the head sets `data-theme` from local storage before anything is drawn. `tokens.css` and `base.css` are linked here instead of imported in `main.tsx`; see Risk 2 |
| `src/main.tsx` | The two style imports go |
| `src/lib/theme.ts` (new) | Reads the mode from `<html>`, sets it, and saves it. The only code besides the head script that knows about the attribute and local storage |
| `src/components/Layout/DarkModeSwitch.tsx`, `DarkModeSwitch.module.css` (new) | The "Dark mode" switch |
| `src/components/Layout/Sidebar.tsx`, `Sidebar.module.css` | The switch at the bottom. `Layout` is around every page, including "Not found", so it is needed in one place only |

The saved value is `dark` or `light`, under the key `accountable-theme`. Anything else, or nothing, means light.

### Colours

`src/styles/tokens.css` gets the dark values, `color-scheme: dark` for the browser's own controls, and new tokens where one colour does two jobs today. The light values stay as they are.

| Token | Light | Dark | Why it's needed |
|---|---|---|---|
| `--midnight` | `#073b4c` | the same | `--ink` turns pale in dark mode, but text on Sea Green, Marigold and other bright fills must not |
| `--on-dark-fill` | white | the same | White text on delete buttons, red pills, Qualified and Lost |
| `--cerulean-fill`, `--raspberry-fill` | `#0b6e8f`, `#c9264f` | the same | Fills that stay the same, separate from link and error text, which get lighter |
| `--pill`, `--on-pill` | Midnight, white | Sea Mist, Midnight | Count pills |
| `--raised` | white | `#0b2f3b` | Dialogs, menus, results and chart details, which share `--panel` today |
| `--chosen` | white | `#04232e` | The chosen button in a filter or a choice |
| `--warning-tint` | `#fff3d9` | `#3a2a08` | The main contact warning in forms |
| `--message`, `--on-message` | Midnight, white | `#0b2f3b`, Sea Mist | Messages such as "Deal saved" |
| `--chart-grid`, `--chart-cursor`, `--chart-hover` | today's values | set in phase 3 | Chart lines and highlights |
| `--scrim`, `--shadow-dialog`, `--shadow-tooltip` | today's values | black, more opaque | Written into components today |

Dark values for the existing tokens. Those not in the spec's table are marked *new*, for you to confirm:

| Token | Dark | Token | Dark |
|---|---|---|---|
| `--ink` | `#cdd8db` | `--selected` | `#063d33` |
| `--soft` | `#9db1b7` | `--alert-tint`, `--alert-row` | `#3a0d1a` |
| `--page` | `#04232e` | `--alert-ink`, `--raspberry-ink` | `#ff9db3` |
| `--panel` | `#000` | `--cerulean-ink` | `#5cc3e6` |
| `--tint` | `#17414f` *new* | `--stripe` | `#071419` *new* |
| `--column` | `#0b2f3b` *new* | `--green-ink` (checkboxes) | `#06d6a0` *new* |

I calculated the contrast of the text, secondary, link and alert colours on each of these backgrounds, except `--chosen`, which is the page colour. The lowest is 4.94:1, secondary text on `--tint`, so all of them pass 4.5:1.

These files have a colour written into them, or use a token for the wrong job in dark mode:

| File | Change |
|---|---|
| `components/Badges/Badges.module.css` | Pills; the board's white pill keeps Midnight text |
| `components/Button/Button.module.css` | Main buttons name Midnight, as they inherit their text colour today; delete buttons use the fixed fill |
| `components/ActivityList/ActivityList.module.css` | The tint mixes with `--panel`, not white |
| `components/DataTable/Grid.module.css`, `features/pipeline/DealCard/DealCard.module.css` | `--panel` for white |
| `components/Dialog/Dialog.module.css`, `components/Menu/Menu.module.css`, `components/Form/Combobox.module.css`, `components/Page/HeaderSearch/HeaderSearch.module.css` | `--raised`, the scrim and the shadow. The search box itself stays `--panel` |
| `components/FilterBar/FilterBar.module.css`, `components/Form/ChoiceField.module.css` | `--chosen` |
| `components/Form/Form.module.css` | `--warning-tint` |
| `features/dashboard/charts/chartParts.tsx`, `DealsWonChart.tsx`, `Charts.module.css` | Tokens for every colour, and the comment saying charts can't use them goes |
| `lib/notify.tsx` | Tokens for the messages |

### Tests and documents

- New: `src/lib/theme.test.ts`, `src/components/Layout/DarkModeSwitch.test.tsx`, `src/styles/colors.test.ts`, `e2e/dark-mode.spec.ts`.
- Changed: `e2e/accessibility.spec.ts`, to run in both modes.
- New: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` in `docs/changes/dark-mode/`.
- `docs/STATUS.md`: dark mode is built. `docs/spec.md` already describes it, so it changes only if the build shows it is wrong.

## Order of work

Tests are written in the same phase as the code they cover. Each phase ends with `npm run check:quick` passing.

### Phase 1: Record how light mode looks

Before any code changes, take screenshots of all nine screens in the accessibility tests, plus a form, a delete confirmation, a menu, the search results, a chart detail and a message. Use the end-to-end tests' sample data and fixed date. Keep them outside the repo.

**Done when** two runs on unchanged code give identical images, so that a later difference means something.

### Phase 2: Put every colour in the tokens

1. Add the new tokens with their light values only.
2. Move every component, the charts and the messages onto them.
3. Add the test that no other file sets a colour.

**Done when** the screenshots match phase 1 exactly. Nothing visible has changed yet.

### Phase 3: Dark values

1. Add the dark values and `color-scheme` to `tokens.css`.
2. Set `data-theme` by hand in the browser, go through every screen, dialog, menu and message, and adjust the *new* values by eye.
3. Run the accessibility tests in both modes.

**Done when** the accessibility tests pass in both modes and light mode still matches phase 1.

### Phase 4: The toggle and remembering it

1. `theme.ts`, then the switch, then its place in the sidebar.
2. The head script and the linked styles.
3. `e2e/dark-mode.spec.ts`.

**Done when** the new tests pass, and a reload in dark mode shows no flash of light in either `npm run dev` or the built app.

### Phase 5: Finish

1. Check by eye in Chrome at 1024, 1280, 1440 and 1920 pixels wide, and go through the main steps in Edge. Include the date picker, scrollbars and a short window.
2. Compare light mode with phase 1 once more. Only the toggle may differ.
3. Save the four screenshots, from the sample data and never from `data/accountable.db`.
4. Update `docs/STATUS.md` and run `npm run check`.

## Risks

1. **Text that turns pale on a bright fill.** `--ink` is both the text colour and the "Midnight text" on stages, main buttons and the board's pills. Changing it alone would put Sea Mist on Sea Green, at 1.3:1. In the same way, making links and errors lighter would change the Qualified and Lost stages and the delete buttons. Phase 2 separates these before any dark value exists, and a test compares the stages in both modes.
2. **A flash of light mode on opening.** The head script must run before the first paint, so it can't be part of the app's bundle. In `npm run dev`, which is how the app is used today, imported styles also arrive only once the scripts run, so the page would be white until then. Linking the two style files from `index.html` should fix that. Phase 4 must check that components' own styles still come after them, in dev and in the build. The end-to-end tests use only the build, so dev is checked by eye.
3. **Light mode changes by accident.** Phase 2 touches many styles. The comparison with phase 1 catches this, and is why phase 2 comes before any dark value.
4. **Charts.** Recharts sets colours as SVG attributes, and a comment in the code says these can't use tokens. Current Chrome and Edge do accept `var()` there, so I expect it to work. Try it on one chart first. If it fails, set the colours in `Charts.module.css` instead.
5. **Local storage can be blocked, or hold something unexpected.** Reading and saving both allow for an error. The toggle then works until a reload, and an unknown value means light.
6. **The key and attribute are written twice,** in the head script and in `theme.ts`, because the script can't import. The reload test fails if they drift apart.
7. **Contrast that axe can't measure,** such as text in the charts. Checked by eye, and by calculation for the colours involved.
8. **Little difference between dark surfaces.** `--tint` on a dialog is only 1.28:1, so a Cancel button or a highlighted menu item could be hard to make out. Their text is readable either way. Look at this in phase 3, and lighten `--tint` only as far as secondary text on it stays at 4.5:1.

Two behaviours the spec doesn't mention, which I'd leave as they are: a second open tab changes mode only when it is reloaded, and the icon in the browser tab is the same in both modes.

## Proof

### Unit tests (Vitest)

| File | What it proves |
|---|---|
| `lib/theme.test.ts` | Setting dark, then light, changes the attribute and the saved value |
| | If saving throws an error, the mode still changes |
| `components/Layout/DarkModeSwitch.test.tsx` | It is a switch named "Dark mode", off in light mode and on in dark mode |
| | A click, Space and Enter each turn it on and off (one table of cases) |
| | It starts on if the page opened in dark mode |
| `styles/colors.test.ts` | No style or component file except `tokens.css` contains a hex, `rgb()`, `hsl()` or named colour |

The existing layout and chart tests must pass unchanged. pytest gets no new tests, because the backend doesn't change.

### End-to-end tests (Playwright)

| File | What it proves |
|---|---|
| `dark-mode.spec.ts` | **Success criterion 2:** the app starts light, the toggle turns dark mode on, and it is still on after a reload. Turning it off is remembered too |
| | It starts light even when the device is set to dark |
| | The toggle is on every section, a record page and "Not found", and works by keyboard |
| | The mode is already dark when the page's HTML has loaded, with the app's own script held back |
| | Changing the mode keeps the text in a table's search box and the chosen filter |
| | With local storage blocked, the toggle works, and a reload goes back to light |
| | Each stage's fill and text colours on the board are the same in both modes |
| | The page, a panel, a chart's labels, a dialog and a message all change colour with the mode |
| `accessibility.spec.ts` | Every screen, dialog, menu and list it covers today passes axe, including contrast, in light and in dark mode |

### By eye and by hand

- Light mode matches the phase 1 screenshots, apart from the toggle.
- No flash of light mode on a reload in `npm run dev`.
- Charts, date pickers and scrollbars in dark mode, and the main steps in Edge.

### Success criteria

| Criterion | Proof |
|---|---|
| 1. `npm run check` passes | Run at the end of phase 5 |
| 2. The toggle works and is remembered | `e2e/dark-mode.spec.ts` |
| 3. Screenshots in both modes | The four images in `docs/changes/dark-mode/` |
