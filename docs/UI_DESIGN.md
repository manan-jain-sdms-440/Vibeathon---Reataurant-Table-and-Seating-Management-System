# TableGuard dashboard: split-screen redesign (UI spec)

Direction: a calm operations console for the host stand. The page is quiet and dense, and status shows at a glance. The one distinctive element is the floor tile: a uniform tile with a 4px status rail on the left, a status icon and a short status line. Everything else stays neutral. The current theme palette (teal primary `#0f766e`) is kept, and no new packages are added.

E2E labels that must not change: "New booking", "Confirm booking", the dialog field labels, and table cards whose accessible name begins with the table name (see API_CONTRACT.md).

---

## 1. Layout

### Desktop (900px and up, MUI `md`)
- The page **fills the viewport** (`height: 100dvh`) and the body never scrolls.
- AppShell is a flex column: AppBar (natural height), then `<main>` with `flex: 1; min-height: 0; padding: 24px; display: flex; flex-direction: column; gap: 16px`.
- **No `Container` and no maxWidth** on the dashboard: the content uses the full width.
- `<main>` holds three things, in this order:
  1. the **header strip** (`flex: none`);
  2. an optional error `Alert` (`flex: none`);
  3. the **split** (`flex: 1; min-height: 0`).
- The split is `display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 24px`, which gives about **40% Floor and 60% Bookings**.
- Each pane is a `Paper variant="outlined"` with `display: flex; flex-direction: column; min-height: 0; overflow: hidden`. It contains:
  - a **pane header** (`flex: none`, padding `16px 16px 12px`, bottom border);
  - a **pane body** (`flex: 1; min-height: 0; overflow: auto`). Only the pane body scrolls, never the page.

### Floor pane (left)
- Header: "Floor plan" (h2) on the left and the legend on the right. On days other than today, a meta line follows: "Showing each table's first booking. Live seating shows for today only."
- Body (padding 16px): `display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); grid-auto-rows: 128px; gap: 12px`. **Every tile is exactly the same size**: height 128px, width set by the grid.
- Tile content, top to bottom:
  - the table name (tile title) on the left, and a person icon with the seat count on the right;
  - the area as meta text;
  - a flexible spacer;
  - the status icon and status line, e.g. "Seated until 18:30", "Booked next at 19:00" or "Free";
  - the guest line, e.g. "Mehta, 4 guests", one line with an ellipsis (`noWrap`).
- **Click to filter:**
  - Clicking a tile sets `tableFilter = table.id`, so the bookings list shows only that table.
  - Clicking the same tile again, or deleting the filter chip in the Bookings header, clears the filter.
  - Only one table can be selected at a time.

### Bookings pane (right)
- Header, row 1:
  - "Bookings" (h2);
  - a count meta, e.g. "8 bookings" or "3 of 8", with `aria-live="polite"` (do **not** use role=status);
  - when a table filter is active, a deletable chip "Table T3" (`onDelete` clears the filter, `aria-label="Clear table filter T3"`).
- Header, row 2: a status filter group (`role="group"`, `aria-label="Filter bookings by status"`). The chips are:

  | Chip label | Statuses it shows |
  |---|---|
  | **All n** | every booking |
  | **Upcoming n** | `booked` |
  | **Seated n** | `seated` |
  | **Done n** | `completed` |
  | **Cancelled n** | `cancelled` and `no_show` |

  - Counts are computed **after** the table filter is applied.
  - The active chip is `variant="filled" color="primary"`; the others are `variant="outlined"`.
  - Each chip is clickable, has `aria-pressed`, and is 40px high.
- Body: an MUI `Table size="small" stickyHeader` inside the scrolling body, so the column headings stay visible. The columns are:
  1. **Time**: start time in bold, with the end time as meta underneath.
  2. **Guest**: the name (600 weight), with meta underneath: phone and source, e.g. "98765 43210, Phone".
  3. **Party**: right-aligned.
  4. **Table**: in bold.
  5. **Status**: StatusChip.
  6. **Actions**: right-aligned; the buttons wrap within the cell.

  The Source column is merged into the Guest meta, which takes the table from 7 columns to 6. Rows sort by start time. Cancelled and no-show rows use `color: text.secondary` (**not** opacity, which fails contrast).
- Action buttons keep their labels (Seat, Cancel, No-show, Done) and stay real buttons, at `minHeight: 40`.
- Empty states:
  - No bookings for the day: keep the current empty state ("No bookings for this day" plus "Add a booking").
  - The filters hide everything: show "No bookings match these filters." with a text button "Clear filters", which resets both filters.

### Below 900px (`xs`/`sm`)
- `<main>` uses normal flow: no fixed height, and the page scrolls. Padding is 16px.
- The header strip wraps onto two rows:
  - row 1: the date navigator, with "New booking" on the right;
  - row 2: the KPI chips, which scroll horizontally if needed (`overflow-x: auto`).
- The panes stack, Floor first and then Bookings. Pane bodies use `overflow: visible` (no internal scroll).
- The tile grid uses `minmax(120px, 1fr)`; tiles stay 128px high.
- The bookings table keeps `size="small"` and sits inside a horizontal-scroll `TableContainer`.

---

## 2. Header strip (one row, about 56px)

`display: flex; align-items: center; gap: 16px; flex-wrap: wrap`. The strip has no card: it sits directly on `background.default`.

```
[◀] [Today] [▶]  Fri, 11 Dec   | (📅 Bookings 8) (👥 Guests 27) (🍽 Seated now 1) (▦ Free tables 7/8) |  ⟶  [+ New booking]
```

- **Date navigator:**
  - IconButtons with `aria-label` "Previous day" and "Next day", and Tooltips (as now).
  - An outlined "Today" button, disabled when the date shown is already today.
  - The date in short form (`fmtShortDate`: "Fri, 11 Dec") as the page **h1**.
  - When the date is today, a small `Chip size="small" label="Today"` with the outlined primary style follows the date.
  - The full date goes in the h1's `title` attribute and in the loader labels.
- **KPI chips** (they replace the big StatCards):
  - Each is a non-interactive `Box`: 40px high, radius 10px, 1px divider border, `background.paper`, padding 0 12px.
  - Content: an icon (18px, coloured by tone), the value (700 weight, 1rem) and the label (body2, text.secondary). Example: `[icon] 27 Guests`.
  - The four chips:
    1. Bookings (`EventAvailable`, primary)
    2. Guests (`Groups`, primary)
    3. Seated now (`Restaurant`, success)
    4. Free tables `7/8` (`TableBar`, neutral). On days other than today it shows "–".
  - Wrap the group in `role="group" aria-label="Day summary"`.
- **"New booking"**: `variant="contained"`, `startIcon={<AddIcon/>}`, at the far right (`margin-left: auto`), 40px high. The label is exactly "New booking".

### AppBar session label
- If the session ends on the **same local day**, show "Session ends at 17:00" (as now).
- If it ends on a **later day**, show "Session ends Sat 17:00", using the short weekday.
- If it is **7 or more days away**, show "Session ends 18 Dec 17:00".
- Implement this as `fmtSessionEnd(iso, now = new Date())` in `lib/time.js`. AppShell recomputes it on mount and every 60s, so the label is still correct after midnight.

---

## 3. Tokens (use only these)

| Token | Value |
|---|---|
| Spacing scale (8px base) | 4, 8, 12, 16, 24 px, i.e. MUI `0.5, 1, 1.5, 2, 3`. Page padding is 24 (16 on xs); pane gap 24; pane padding 16; tile gap 12; table cell 8×12. Layout-level gaps use only 32 and 48 (`4`, `6`); /home is the only place they appear. |
| Icon sizes | 18px inline (KPI chips, legend, list rows, feature chips); 20px status icons on tiles; 32px icon boxes (radius 10) for list markers. |
| Compact chip anatomy | 40px high, radius 10, 1px border, padding 0 12px, an 18px icon, then a label in `body2`. KPI chips and the /home feature chips both use it. |
| Radius | **10px** (`theme.shape.borderRadius`) for panes, tiles, KPI chips and buttons. MUI Chips keep their pill shape. |
| Border | `1px solid #e3e8ee` (`divider`) on every pane, tile, KPI chip and header divider. Tiles add a 4px status rail as an inset `box-shadow: inset 4px 0 0 <rail>`. No drop shadows. |
| Page title (h1, date) | `variant="h6" component="h1"`: 1.25rem, 700 |
| Section title (h2, pane) | `variant="subtitle1" component="h2"`: 1rem, 700 |
| Tile title | 1.125rem, 800, in the status text colour |
| Body | `body2`: 0.875rem |
| Meta | `body2`, `text.secondary` (#5b6675, 5.4:1 on #f3f5f7). Don't use `caption` for information. |
| Focus ring | `outline: 3px solid #0f766e; outline-offset: 2px` on `:focus-visible` / `.Mui-focusVisible` |

**Status colours** (text and icon are always shown together):

| State | Where | Tile bg | Rail | Text | Icon (`@mui/icons-material`) | Chip |
|---|---|---|---|---|---|---|
| Seated | tile and row | `#dcfce7` | `#15803d` | `#166534` | `Restaurant` | `success`, filled |
| Booked | tile and row | `#fef3c7` | `#b45309` | `#92400e` | `Schedule` | `warning` (amber), filled |
| Free | tile | `#eef5f4` | `#5f8f8a` | `#2f5f5a` | `CheckCircleOutline` | none |
| Completed | row | | | | `DoneAll` | `default`, outlined |
| Cancelled | row | | | | `Cancel` | `error`, outlined |
| No-show | row | | | | `PersonOff` | `error`, filled |

The text colours are 6.5–7:1 on their tile backgrounds, and white on `#b45309`, `#15803d` and `#b91c1c` is at least 4.9:1, so everything passes AA.

**Selected tile (filter active):**
- a 2px `primary.main` border, drawn with `box-shadow: inset 0 0 0 2px #0f766e` combined with the rail;
- a `FilterAlt` icon (16px) in the top-right corner, next to the seat count.

The selected style is deliberately different from the focus ring, which is an outline outside the tile.

---

## 4. Accessibility
- **Contrast:** AA everywhere (values above). Muted rows use `text.secondary`, never opacity.
- **Focus:** a global `:focus-visible` ring is set through theme overrides on `MuiButtonBase` (`'&.Mui-focusVisible'`) and `MuiChip`.
- **Not colour alone:** every state shows its icon and its word. The legend shows icons and words, not swatches.
- **Floor tiles:**
  - Render each tile as `ButtonBase component="button"`, so it is a native button operable by Tab, Enter and Space.
  - Set `aria-pressed={selected}`.
  - Set `aria-label={`${name}, ${seats} seats, ${area}, ${statusText}${guest ? `, ${guest}` : ''}`}`, which **begins with the table name** as the contract requires.
  - Tiles are **never disabled**: they are filters. "Busy cards are disabled" applies only to the dialog's `TableOptionCard`, which stays unchanged.
  - When the New booking Dialog is open, MUI sets `aria-hidden` on the page behind it, so the tile buttons do not collide with the dialog's "T1…" cards in `getByRole`.
- **Touch targets:** at least 40px for tiles (128px), filter chips (40px), action buttons (`minHeight: 40`), IconButtons (40px) and the Today and New booking buttons.
- **Landmarks:** `<main>` in AppShell; h1 is the date; h2 elements are "Floor plan" and "Bookings". The bookings table keeps `aria-label="Bookings"`.
- **Motion:** none added. RestaurantLoader already honours `prefers-reduced-motion`.

---

## 5. Loaders
- Keep the `variant="page"` loaders for the auth check and the first load, unchanged.
- On a **date change** (`loading && !firstLoad`), keep the pane headers mounted and put one `variant="section"` loader in **each pane body**, centred (`display: grid; place-items: center; height: 100%`):
  - Floor pane: `label={`Loading floor plan for ${fmtLongDate(date)}…`}`
  - Bookings pane: `label={`Loading bookings for ${fmtLongDate(date)}…`}`
  - Pass `restaurantName={restaurant?.name}` to both.
- While loading, the KPI values show "–" and the status filter chips are `disabled`.
- Action buttons keep their existing inline `BusyIcon`. "New booking" stays enabled.

---

## 6. Desktop wireframe (1280px and up, no page scroll)

```
┌──────────────────────────────────────────────────────────────────────────────────────────────┐
│ [Logo] TableGuard · Spice Garden   [Bookings] [Tables]        [Copy guest booking link] Logout│ AppBar
├──────────────────────────────────────────────────────────────────────────────────────────────┤
│ 24px                                                                                         │
│ [◀][Today][▶] Fri, 11 Dec (Today) │▣ 8 Bookings│ │👥 27 Guests│ │🍽 1 Seated now│ │▦ 7/8 Free│  [+ New booking] │
│                                                                                              │
│ ┌─ Floor plan ──────── ✓Free ⏱Booked 🍽Seated ┐ ┌─ Bookings   3 of 8        [Table T3 ✕] ──────┐│
│ ├────────────────────────────────────────────┤ │ (All 8) (Upcoming 5) (Seated 1) (Done 1) (Cancelled 1)│
│ │┃T1     👤2 ┃T2     👤2 ┃T3  ⧩ 👤4          │ ├──────────────────────────────────────────────┤│
│ │┃Window     ┃Window     ┃Main               │ │ Time   Guest              Party Table Status  Actions (sticky)
│ │┃🍽 Seated   ┃⏱ Booked   ┃✓ Free             │ │ 18:00  Mehta              4     T3   ⏱Booked [Seat][Cancel][No-show]
│ │┃until 18:30┃next 19:00 ┃                   │ │ 19:30  98765 43210, Phone                                        │
│ │┃Rao, 2     ┃Iyer, 2    ┃                   │ │ ...                                       (scrolls internally)   │
│ │┃T4 ...     ┃T5 ...     ┃T6 ...             │ │                                                              │
│ │┃T7 ...     ┃T8 ...     ┃                   │ │                                                              │
│ │   (uniform 140px+ × 120px tiles, auto-fill)│ │                                                              │
│ └────────────────────────────────────────────┘ └──────────────────────────────────────────────┘│
│ 24px                       ~40% (2fr)          24px gap          ~60% (3fr)                   │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
  ┃ = 4px status rail     ⧩ = selected (filtering) marker     Below 900px: header wraps, panes stack, page scrolls.
```

---

## 7. Files to change

| File | Change |
|---|---|
| `client/components/AppShell.js` | Session label uses `fmtSessionEnd` (§1, AppBar session label), recomputed every 60s. Add a prop `fullWidth` (default `false`). When true: the root is `display: flex; flex-direction: column; height: { md: '100dvh' }`. Replace `Container` with `<Box component="main" sx={{ flex: 1, minHeight: 0, p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 2 }}>`. When false: keep the current `Container maxWidth="lg"` (the Tables page is unchanged), but render it as `component="main"`. |
| `client/app/dashboard/page.js` | Pass `fullWidth` to AppShell. Build the header strip (date navigator, h1 short date, `StatCards` as KPI chips, "New booking" on the right). Add state `tableFilter` (id or null) and `statusFilter` (`'all'`). Use `useMemo` for the table-filtered list, the status counts and the final list. Render the split grid with `<FloorView … selectedTableId onSelectTable loading loaderLabel>` and `<BookingsTable … statusFilter onStatusFilter tableFilter={{id, name}} onClearTable loading loaderLabel totalCount>`. Move the section loaders into the panes (§5). Keep the dialog and the Snackbar as they are. |
| `client/components/StatCards.js` | Replace the cards with inline KPI chips (§2). Keep the default export name and props `bookings, guests, seated, free, totalTables`, and add a `loading` prop. |
| `client/components/FloorView.js` | Pane layout (header with legend icons, scrolling body). Uniform `auto-fill minmax(140px,1fr)` grid with 120px rows. Tiles become `ButtonBase` buttons (aria-pressed, aria-label starting with the name, rail, icon, selected style). New props `selectedTableId`, `onSelectTable`, `loading`, `loaderLabel`. Keep the exports `computeFloor` and `FLOOR_COLORS`, adding `rail` and `Icon` to each entry. |
| `client/components/BookingsTable.js` | Pane layout: a header with the title, an aria-live count, the table filter chip and the status filter chips with counts. `Table size="small" stickyHeader` with 6 columns (Source merged into the Guest meta). Muted rows use `text.secondary`. `minHeight: 40` on the action buttons. Add the filtered empty state with "Clear filters". Add the props listed above. Keep the existing empty state and the action labels. |
| `client/components/StatusChip.js` | Mapping: booked = warning, filled, `Schedule`; seated = success, filled, `Restaurant`; completed = default, outlined, `DoneAll`; cancelled = error, outlined, `Cancel`; no_show = error, filled, `PersonOff`. Pass `icon={<Icon fontSize="small" />}`. The labels stay the same. |
| `client/lib/time.js` | Add `fmtShortDate(date)` that returns "Fri, 11 Dec": `toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })`, then insert a comma after the weekday. Add `fmtSessionEnd(iso, now)`, which returns "Session ends at 17:00", "Session ends Sat 17:00" or "Session ends 18 Dec 17:00". |
| `client/theme/theme.js` | `warning.contrastText: '#fff'`; `error: { main: '#b91c1c' }`. Add `MuiButtonBase` and `MuiChip` focus-visible ring overrides. `MuiButton` root `minHeight: 40`. `MuiIconButton` root padding so it is 40px. `MuiTableCell.sizeSmall` padding `8px 12px`. Typography `subtitle1: { fontWeight: 700 }`. |

**Do not touch:** `NewBookingDialog.js`, `TableOptionCard.js`, `loader/*`, and every label listed in the API_CONTRACT "Exact UI labels" section.

---

## 8. /home: full-bleed 50/50 split (implemented by another agent)

/home uses the same tokens as the dashboard (§3): spacing scale, 10px radius, 1px borders, type variants, 18px icons, and the compact chip anatomy. The two screens should read as one product.

**These must not change (E2E depends on them):**
- the tabs "Sign in" and "Register" (role=tab, "Sign in" is the default) and the rule that only the active form is mounted;
- the field labels "Restaurant name", "Email", "Password", "Phone" and "Address";
- the buttons "Sign in" and "Create account";
- a demo-account hint with `role="note"`;
- the error Alerts (`severity="error"`).

### Layout (desktop, 900px and up)
- The root is `display: grid; grid-template-columns: 1fr 1fr; height: 100dvh`, with **no Container and no maxWidth**. Both panels are full height and full bleed.
- Each panel is `display: flex; flex-direction: column; overflow-y: auto`, and its content block uses **`my: 'auto'`**. Do not use `justify-content: center`: when content is taller than the panel, it clips the top, which is today's "logo and tabs cut off" bug. Auto margins centre the content when there is room and collapse to 0 when there isn't, so the panel scrolls internally and nothing is ever cut off.
- **Budget:** at 1280×720 and 1440×800, both tabs (Sign in and Register) fit with **no scrolling at all**. The content heights below are sized for this, with about 560px for the left panel and about 520px for the Register card.

### Left: brand panel
- Background: `linear-gradient(160deg, #0f766e 0%, #115e59 55%, #134e4a 100%)`. Text is `#fff`; secondary text is `rgba(255,255,255,0.9)`, which is at least 4.7:1 on the lightest stop, so AA.
- Padding: `48px` (`p: 6`). Content `maxWidth: 560px`, left-aligned.
- **Illustration:** an inline SVG that sketches a top-down floor plan:
  - about 6 table outlines (2 circles, 3 rounded rects, 1 long rect), each with chair dots;
  - `stroke: #fff`, `opacity: 0.10`, `position: absolute` at the bottom right, `width: 55%`;
  - `aria-hidden="true"`, `pointer-events: none`;
  - hidden below `md`;
  - content sits above it (`position: relative; z-index: 1`).
- Content, top to bottom. The gaps use tokens.

  | Element | Spec | Gap after |
  |---|---|---|
  | Logo | `<Logo inverse />`: a white 36px box with a teal icon and white text | 32 |
  | **h1** "Never double-book a table again" | `variant="h4" component="h1"`: 2rem at md (1.625rem at xs), weight 800, `lineHeight: 1.15`, `maxWidth: 16ch` | 12 |
  | Copy | `body1`, `lineHeight: 1.5`, `maxWidth: 52ch`, text below | 32 |
  | **h2** "Three layers of protection" | `variant="subtitle1" component="h2"`, weight 700 (the dashboard's section-title token) | 12 |
  | Layers | `<ol>`, list style none, rows 12px apart, details below | 24 |
  | Features | `<ul>` of 4 compact chips in a 2×2 grid, details below | |

- **Copy text:** "See every table's availability for any time and party size. Overlapping bookings are refused, whether they come by phone, walk-in or online."
- **Layer rows:** each row is a 32px icon box (radius 10, `rgba(255,255,255,0.14)` background, 18px white icon), then a title (body2, 700) and **one line** of body (body2, 0.9 white). The three rows:
  1. **Live availability**: "Every table's state for the time and party size you pick." (`EventAvailable`)
  2. **Instant conflict check**: "Overlapping bookings are refused before they are saved." (`Block`)
  3. **Database-level guarantee**: "If two requests race, the database accepts only one." (`Storage`)
- **Feature chips:** `grid-template-columns: 1fr 1fr; gap: 8px`. Each chip uses the compact chip anatomy: 40px high, radius 10, `border: 1px solid rgba(255,255,255,0.28)`, `bgcolor: rgba(255,255,255,0.08)`, an 18px `Check` icon and the title in body2, weight 600. The chips are:
  - "Best-fit table suggestion"
  - "Live floor view"
  - "Guest booking link"
  - "Secure 24-hour sessions"

  The long feature descriptions are dropped.

### Right: auth panel
- Background `background.default`; padding 48px (`p: 6`).
- The card is `width: 100%; maxWidth: 460px; mx: 'auto'; my: 'auto'`, vertically centred. Both panels centre the same way, so the card's middle lines up with the brand content's middle.
- Card style: the 10px radius and 1px divider border, with **no heavy drop shadow** (remove the current `boxShadow`).
- Card content, top to bottom:
  - the Tabs, `variant="fullWidth"`, 48px, unchanged;
  - `CardContent` with `p: 3` (24px);
  - the card title, `variant="h6" component="h2"`: "Welcome back" or "Register your restaurant";
  - one line of `body2 text.secondary`, with 16px after it;
  - the form.
- Forms: `Stack spacing={1.5}`. Keep `helperText={error || ' '}` so the layout doesn't jump. The submit button is full width at 48px (`size="large"`).

**SignInForm, demo hint.** The big `Alert` is replaced by one compact row above the fields:

```jsx
<Box role="note" sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: 1, px: 1.5, minHeight: 40,
  border: 1, borderColor: 'divider', borderRadius: '10px', bgcolor: 'background.default' }}>
  <InfoOutlinedIcon sx={{ fontSize: 18, color: 'primary.main' }} aria-hidden />
  <Typography variant="body2">Demo: <b>spice@demo.test</b> / <b>Password@123</b></Typography>
  <Button type="button" variant="text" size="small" sx={{ ml: 'auto', minHeight: 40 }} onClick={useDemo}>Use demo account</Button>
</Box>
```

- `useDemo` sets `form = { email: 'spice@demo.test', password: 'Password@123' }`, clears field and form errors, then moves focus to the "Sign in" submit button through a ref, so Enter signs in.
- It **does not submit**. It must be `type="button"`.
- The row may wrap to two lines on narrow cards.

**RegisterForm, compact.** The rows are:
1. Restaurant name (full width)
2. Email (full width)
3. Password (full width). The helper is shortened to "8+ characters, with a letter and a number".
4. **Phone | Address side by side**: `display: grid; gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }; gap: 1.5`.
5. "Create account"

For Phone and Address, drop the "Optional" helper and use `placeholder="Optional"` instead (labels shrink, so it shows). The labels stay exactly "Phone" and "Address".

### Below 900px
- A single column; the page scrolls normally (`minHeight: 100dvh`, no fixed height).
- The brand panel comes first, at natural height, with padding 24 (16 on xs):
  - no illustration;
  - the layer rows show titles only (the body line is hidden below `sm`);
  - the feature chips use `flex-wrap`.
- The auth panel follows, with padding 16 and the card at full width up to 460px.
- DOM order is the same as visual order, so focus order stays logical.

### Wireframe (desktop)

```
┌───────────────────────────────────────────┬───────────────────────────────────────────┐
│ ▓▓ teal gradient ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓ │              background.default            │
│                                           │                                           │
│   [■] TableGuard                          │      ┌──────────── 460px ────────────┐    │
│                                           │      │  [ Sign in ]  |  Register      │    │
│   Never double-book                       │      ├────────────────────────────────┤    │
│   a table again              (h4, 2rem)   │      │ Welcome back                   │    │
│   See every table's availability for …    │      │ Sign in to manage today's …    │    │
│                                           │      │ ⓘ Demo: spice@… / Pass… [Use demo account]
│   Three layers of protection              │      │ [Email.......................] │    │
│   (◰) Live availability                   │      │ [Password....................] │    │
│       Every table's state for …           │      │ [         Sign in            ] │    │
│   (⊘) Instant conflict check              │      └────────────────────────────────┘    │
│   (▤) Database-level guarantee            │                                           │
│                                           │       (card centred with my:auto)         │
│   [✓ Best-fit table] [✓ Live floor view]  │                                           │
│   [✓ Guest link    ] [✓ 24-hour sessions] │                                           │
│                         ╭─╮ ▭ ▭  (SVG floor sketch, 10% white) │                      │
└───────────────────────────────────────────┴───────────────────────────────────────────┘
        50%, content centred with my:auto                 50%
```

### Files for /home

| File | Change |
|---|---|
| `client/app/home/page.js` | Replace `Container`/`Grid` with the full-bleed two-panel grid above: the brand panel (gradient, SVG, compact content, shortened copy) and the auth panel (centred card, no shadow, `p: 3`). Keep the tabs, ids, `aria-controls`, the tabpanel markup and the mount-only-active-form behaviour exactly as they are. |
| `client/components/auth/SignInForm.js` | Replace the demo `Alert` with the compact `role="note"` row and the "Use demo account" text button (`type="button"`, fills the fields, focuses "Sign in"). `Stack spacing={1.5}`. |
| `client/components/auth/RegisterForm.js` | Put Phone and Address side by side (grid). Shorten the password helper. Use `placeholder="Optional"` instead of the "Optional" helpers. `Stack spacing={1.5}`. |
| `client/components/Logo.js` | Add an `inverse` prop: a white box with a `primary.main` icon and white text (`#fff`, with the secondary line at 0.9 opacity). The default is unchanged. |

---
## Final shipped dashboard layout (supersedes the 40/60 split above)
After user review, the dashboard was rebuilt as a **three-pane** screen, using a modern restaurant POS table-management screen as a layout reference only:
1. **Left sidebar** (`components/AppShell.js`):
   - the TableGuard logo and the restaurant name;
   - Bookings / Tables navigation;
   - the session end time and Logout.
2. **Reservations column** (`components/ReservationList.js`):
   - the date navigator, a "Search guests" box, and status tabs with counts;
   - booking cards with a coloured time block, the table, the party size, the phone, a status chip, and one-click Seat / Done / Cancel / No-show;
   - a sticky **New booking** button.
3. **Floor plan** (`components/FloorPlan.js`):
   - KPI chips, then a visual canvas where each table is drawn with its chairs; chairs are filled for booked guests and outlined for empty seats;
   - colour by state (Free / Booked / Seated) and All · Indoor · Outdoor · Window area tabs;
   - clicking a table filters the reservation cards.
