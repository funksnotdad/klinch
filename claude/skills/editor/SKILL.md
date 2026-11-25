---
name: editor
description: The kit's web editor (_utils/editor) — location view with free/game cameras, toon toggle, Global Settings tab (constants inspector from schema.js, saves to Constants.js), Objects tab (location objects in Objects.js — FBX/GLB import into assets/models, properties, gizmo, part spin or animation clip), UI tab (game interface layout in UILayout.js — skill ui), EN/RU interface language (i18n.js), live editing via loader.js, server.mjs API. Read before editing files in _utils/, before adding a constant to the inspector and before adding interface text.
---

# Editor (`_utils/editor`)

```
editor.bat                     # in the kit root: port 8090 (or the next free one), opens the browser
editor.bat 9100 --no-open
```

URL: `http://localhost:8090/_utils/editor/`. Needs only Node. The editor is not part of the
game: it does not go into the build (`BUILD_EXCLUDE`), and the game knows nothing about it.

## Structure

| File | What |
|---|---|
| `server.mjs` | static files from the project ROOT (no-store) + `GET /api/status`, `POST /api/save-constants`, `/api/save-objects`, `/api/save-ui`, `/api/pick-model`, `/api/import-model`, `/api/save-items` (the game's item database — `_utils/items/save-items.mjs`; `--open=<path>` opens another page, `items.bat` — `/_utils/items/`), `POST /api/save-levels` and `GET /api/models` (the level editor, `levels.bat` — `/_utils/levels/`, below), the world bible `/api/lore/*` and `GET /vault/<path>` (below). `EDITOR_API_VERSION` |
| `save.mjs` | writing without HTTP: `patchScalar`, `saveConstants(root, changes)`, `formatObjects`, `saveObjects(root, objects)`, `formatUI`, `saveUI(root, elements)` (skill `ui`), backups, `ERRORS`/`failure`, `isModelPath`; covered by `tests/editor-save.test.mjs` and `tests/ui.test.mjs` |
| `index.html` | header with the language switch `#lang-switch`, view toolbar, canvas `#view-canvas` with the floating chips over it (`#view-info`, `#view-hints`, `#view-speed` — the camera speed slider, bottom right), right pane with tabs `#pane-tabs` (`.pane-panel[data-tab]`: settings, objects, ui); script order: `i18n.js`, `schema.js`, `loader.js`, kit modules (`/libs/babylonjs.loaders.min.js`, `/js/Objects.js`, `/js/UILayout.js`, `/js/World3D.js` … `/js/Model3D.js`, `/js/Gltf3D.js`, `/js/Location3D.js`, `/js/UI.js`; no `Game.js` — the editor does not run the game), `inspector.js`, `objects-panel.js`, `sound-panel.js`, `ui-panel.js`, `lab.js`, `debug-tools.js`, `onboarding.js`, `main.js`. At the end of the body — the tour card `#onboarding` |
| `i18n.js` | `I18N`: language (EN by default, choice in `localStorage` `arcengine.editor.lang`), dictionaries `STRINGS.en/ru`, `t(key, params)`, `pick({ en, ru })`, markup via `data-i18n*`, `lang-changed` event |
| `loader.js` | fetches `/js/Constants.js`, replaces `^const` with `var`, runs it through indirect `eval` — constants become writable `window` properties |
| `schema.js` | `KIT_SCHEMA` — inspector groups and fields, texts `{ en, ru }`; the client's `EDITOR_API_VERSION` |
| `history.js` | `EditHistory`: undo/redo (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y) — entries `{ key, undo, redo }`, the same `key` within 800 ms is merged, `batch(fn)` — one step; in text and number fields Ctrl+Z is the browser's own |
| `inspector.js` | the constants of `Constants.js`: fields from the schema, groups collapsed at startup, dirty highlight, ↺, search in both languages, "Save to Constants.js" (Ctrl+S); `Toast`. A group builds into Global Settings, or into the tab named by its `tab` field (`groupHost`) — one dirty state and one save for all of them (every `[data-role="save-constants"]` button, `Inspector.buttons`) |
| `objects-panel.js` | `ObjectsPanel` — Objects tab: list of `location.objects`, properties of the selected one, move gizmo, click selection, FBX import, "Save to Objects.js", revert; `PaneTabs` — tabs (`TABS`, `current`, choice in `localStorage` `arcengine.editor.tab`, the window `pane-tab` event on a switch) |
| `sound-panel.js` | `SoundPanel` — Sound tab: the AUDIO_* constants (schema groups with `tab: 'sound'`, built by the Inspector into `#sound-groups`) and the list of `assets/sounds` files, a click plays one. It OWNS the file list (`GET /api/sounds` at startup and on window `focus`); the Objects tab reads `SoundPanel.files` — skill `sound` |
| `ui-panel.js` | `UIPanel` — UI tab: the game interface (`UILayout.js`) drawn by the game's `UI.js` over the view, drag and resize, nesting (the list is a tree, the "Inside" row) and stretch, properties, "Save to UILayout.js" — skill `ui` |
| `lab.js` | location view: `Location3D` (objects — a copy of `LOCATION_OBJECTS`) + the game's `CameraController`, camera modes, toon toggle, the camera speed slider over the view, reaction to edits; frame `tick`: `location.update(dt)` -> `camera.update(dt)` -> `renderFrame()` |
| `debug-tools.js` | `DebugTools` — the view toolbar's debug corner: the "view:" select (`Debug3D.setMode`: back faces in red, normals, wireframe) and "Lint scene" (`Debug3D.lint`) with a results panel `#lint-panel` over the view. Binds itself on `DOMContentLoaded` — `lab.js` and `main.js` do not know about it; finding texts come from `Debug3D` and stay English |
| `onboarding.js` | `Onboarding` — the welcome tour over the editor: six slides (`SLIDES`), text in `i18n.js` under `onb.<id>.*` (`title` and `p1…pN` — one key per paragraph; plain prose, no bullet lists). A slide points at the real editor: `target` is a selector, `#onb-spot` frames that element and its 9999px `box-shadow` dims everything else, and `place()` flies the card into the widest free strip beside it (the inspector is on the right — the card steps to its left; the target fills the window — the card sits in its middle). A `tab` field also calls `PaneTabs.show`, and the tab that was open comes back on close. Its own EN/RU switch (`#onb-lang` — the top bar one is dimmed at that moment) and a "don't show again" box: opening sets the `localStorage` flag `arcengine.editor.onboarded`, unticking clears it, so a first run greets and the `#btn-help` "?" button reopens. Keys (captured, so the camera and the panels do not see them): ← → Space Enter, Esc |
| `main.js` | `I18N.init()` -> `EditorLoader.load()` -> `EditHistory.init()` -> `PaneTabs.init()` -> `Inspector.init()` -> wrapper around `Inspector.apply` (`constants-changed` event + history entry; `revertAll` — as one step) -> `Lab.init()` (inside — `ObjectsPanel.init(lab)`, `UIPanel.init(canvas)`, `SoundPanel.init()`) -> `Onboarding.init()` (last: the tour greets a first run, and only over an editor that booted) |

Editing a field: `Inspector.apply` writes `window[NAME]` -> `constants-changed` event ->
`Lab.onConstant(name)` by prefix:

| Prefix / name | What happens |
|---|---|
| `WORLD3D_*` | `World3D.applyRenderConstants(view)` — light, shadows, materials, toon, ink edges live |
| `CAMERA_*` | `camera.applyConstants()`; in game mode orientation/start zoom — `home()` right away; `CAMERA_FLY_SPEED` also moves the view's speed slider (`syncSpeedSlider`) |
| `UI_*` | `UIPanel.refresh()` — the interface scale |
| `AUDIO_*` | `Sound3D.applyConstants()` — channel volumes (skill `sound`) |
| `MODEL_*`, `GAME_*` | nothing to apply: read when a clip starts / by the game |
| `LOCATION_GROUND` | `location.loadGround()` |
| `GROUND_TILE_SIZE` | `terrain.applyTileSize()` |
| `TERRAIN_*`, `LOCATION_*` | terrain rebuild at most once per frame, location objects settle on the new ground (`buildTerrain`) |

`WORLD3D_SHADOW_MAP` and `WORLD3D_SHADOW_RADIUS` are read when the view is created — they take effect after F5.

## Saving

`POST /api/save-constants` with `{ changes: [{ name, value }] }`. The server patches ONLY
lines `const NAME = <number>;` (it refuses to touch a formula), a hex literal stays hex,
before writing — a backup in `_utils/.backups/` (last 20). Name — `[A-Za-z_][A-Za-z0-9_]*`.
Rejection — `{ name, ok: false, code, error }`: the client translates `code` (`not_found`,
`not_literal`, `bad_value`, `bad_name`) with the key `err.<code>`, `error` is English text for the log.

`POST /api/save-objects` with `{ objects: [...] }` — `Objects.js` is written WHOLE (header
`OBJECTS_HEADER` + one line per object), backup `Objects-*.js` in the same place. Record:
`{ name, model, kind, x, y, h, rot: [x, y, z], scale: [x, y, z], anim?, clip? }` (old scalar `rot`/`scale`
are expanded into triples; `anim: { part, axis, speed, dir }` and `clip: '…'` are written at the end of the line, if present).
Checks: `model` — `assets/….fbx` or `….glb` in Latin characters without spaces and `..` (`bad_model`),
`sound.src` — the same rules for `.wav`/`.mp3`/`.ogg` in `assets/` (`isSoundPath`), sound volume 0..1,
`falloffMin` and `falloffMax` ≥ 0 (0 — the common AUDIO_FALLOFF_* value, not written),
numbers finite, scale > 0, `anim.axis` from `x -x y -y z -z`, `anim.speed` ≥ 0 (`bad_value`);
object name, `anim.part`, `clip` and `tag` without quotes and control characters (`cleanName`); precision:
position, angles and speed 0.1, scale 0.001, sound volume 0.01. An old server process silently drops new fields and rejects `.glb` with the old "must be ….fbx" text — restart `editor.bat` (the client warns when `api` < `EDITOR_API_VERSION`, now 24).

## Objects tab

- Records — `location.objects` (`{ def, mesh, error, loaded }`, `Location3D.addObject`):
  the panel edits `def` fields and calls `location.placeObject(rec)`. Changing `kind` rebuilds
  the object (material group, ink edges and outline are assigned on add).
- "Tag" and "Hidden at start" rows write the optional `def.tag` and `def.hidden` (`setOptional`:
  an empty value deletes the field). A hidden object stays in the editor's frame as a ghost
  (`Location3D.applyHidden`, `opts.showHidden: true` in `lab.js`) and its row in the list dims —
  otherwise there would be nothing to select and drag. Game code shows it: `location.setHidden(rec, false)`.
- "Sound" section (`renderSound`): the file (`SoundPanel.files` — `GET /api/sounds`, fetched
  ahead by SoundPanel, so rendering never awaits and rows never land in a stale panel),
  volume, Falloff Min and Falloff Max (the two radii the spheres draw), looped/once. The sound
  is heard in the editor right away (`Location3D.updateSound` in the frame loop) — the toolbar's
  "sound" checkbox mutes it (`Sound3D.setMuted`). Default values are not kept in the record.
  Skill `sound`.
- **Sound spheres.** The selected object's sound draws two faint yellow spheres — `falloffMin`
  (full volume) and `falloffMax` (silence beyond). Each is drawn as LINES like a gizmo: three
  great circles (`sphereLines`), so it reads as a volume and hides nothing. A line mesh keeps its
  1 px width at any scale, so ONE unit wireframe scaled to the radius is enough — no geometry is
  rebuilt. They live in the gizmo's utility layer (the toon plugin does not quantize them and
  they draw over the world) and are `isPickable = false`: a sphere covers most of the screen and
  a pickable one would swallow every camera drag through it, so the radii are typed in the panel.
  They are shown only on the Objects tab and only while the view toolbar's "sound" checkbox is
  on: with sound off there is nothing to visualize. That checkbox starts UNCHECKED — the editor
  is a tool, and an object droning on while you work in it is a nuisance.
  `syncSpheres()` runs from `Lab.tick` (the object may be moved by the gizmo or the terrain
  rebuilt under it) and centres them on the MODEL'S OWN position — the same world point Sound3D
  measures from, so what is drawn is what is heard. The radii drawn are the EFFECTIVE ones: the
  record's value, or the `AUDIO_FALLOFF_*` constant when it is 0 (`soundRadii`).
- "Animation" section of a `.glb` model (`Model3D.clips(rec.mesh)` exists): one row "Clip" — a
  `<select>` of `clips.names()`, "— none —" deletes `def.clip` (`setClip`); `Location3D.playClip`
  picks the change up on the next frame.
- "Animation" section of an FBX model (`renderAnim`, `setAnim`): part — a `<select>` of `metadata.part` of the
  model's meshes (model not loaded yet — only the saved part is listed), "— none —" deletes
  `def.anim`. Picking a part sets the axis via `guessAxis`: the thinnest side of the part along
  its axes, the end pointing away from the model center (for the mill's blades — `-y`, front
  view); default speed 10 rpm. `placeObject` is not needed — `Location3D.update` reads
  `def.anim` every frame (`lab.js` calls it in `tick`, the spin is visible in the editor).
  Edits are merged by `field:<index>:anim`.
- "Dirty" layout — `JSON` of the records ≠ `ObjectsPanel.saved`; "Revert" rebuilds all objects from `saved`.
- "Import model…" -> `POST /api/pick-model` `{ title }`: the server opens a system dialog in
  `assets/models/` (Windows: PowerShell `-STA` + WinForms `OpenFileDialog`, path and title
  via env, TopMost owner window). A file inside `assets/` is used in place, one from outside is
  copied into `assets/models/` (Latin name; the same file is not duplicated, a different one
  gets the suffix `-2`). Validation — `.fbx` with a binary FBX header or `.glb` with the `glTF` magic (`not_model`,
  `not_binary`, `not_glb`); a text `.gltf` with external files is not imported. Cancel — `code: 'cancelled'`. Not Windows — `code: 'unsupported'`, the client
  picks a file with `<input type=file>` and sends the bytes to `POST /api/import-model?name=<file>`.
  A new object appears at the frame center on the ground (`camera.groundFocus()`).
- Gizmo — `BABYLON.GizmoManager` (utility layer), modes on the toolbar `#gizmo-modes` and
  keys 1/2/3: move (axes + ground-plane square), rotate (X/Y/Z rings, world axes), scale
  (per axis, center — uniform). Gizmo materials are unlit (`emissiveColor`): lit ones get
  quantized by the toon plugin. The gizmo needs the SCENE's pointer events:
  `ObjectsPanel.init` calls `scene.attachControl()` (View3D turns them off). The camera
  ignores a press on the gizmo — `camera.ignorePointer = (e) => gizmoHit(e)`: `isHovered` plus
  a direct pick of the utility layer (hover does not update without mouse movement). Moving
  along X/Z keeps `h` (the object follows the terrain), along Y — changes `h`. Gizmo rotation
  writes the mesh `rotation` (or `rotationQuaternion` if set) — angles are taken into `rot`,
  `placeObject` resets the quaternion after release.
- History: a step is layout snapshots before/after (`snapshot`/`restore`); the same set of
  models and kinds is edited in place, otherwise objects are rebuilt. Gizmo — one step per
  drag, field — merged by `field:<index>:<field>`.
- A click on a row of the list selects it; a click on the row that is ALREADY selected clears
  the selection, so the property list below folds away (`select(null)`). A double click frames
  the object — its two clicks toggle the selection off first, so the handler selects it again.
- LMB click without movement (≤ 4 px) on an object mesh — select (`scene.pick` filtered by the
  root's `metadata.locationObject`) and switch to the Objects tab; on empty space — deselect.
- Keys (focus not in a field): Del/Backspace — delete, F — frame it, Ctrl+D — duplicate,
  Esc — deselect, Ctrl+S — save (both Constants.js and Objects.js, whichever changed).

## View controls that edit constants

The toolbar's "toon shader" checkbox and the `#view-speed` slider at the bottom right of the
view are quick duplicates of inspector fields (`WORLD3D_TOON`, `CAMERA_FLY_SPEED`): they call
`Inspector.apply(Inspector.fieldByName.NAME, value)`, so the edit is live, joins the same dirty
state, undo and "Save to Constants.js", and comes back to the control through
`constants-changed` (`Lab.syncToonToggle`, `Lab.syncSpeedSlider`). A control over the view needs
`pointer-events: auto` — `.float-chip` is a label by default. The slider takes its range and
step from the schema field, so the bounds live in one place.

## Interface language

- Static markup text — English by default, with attributes `data-i18n` (text),
  `data-i18n-title`, `data-i18n-placeholder`; keys — in `I18N.STRINGS`.
- Text from code — `I18N.t('key', { name: value })`, substitution `{name}`.
- New string = a key in BOTH dictionaries `en` and `ru`; no translation — English is shown.
- Language switch: `applyDom()`, then the `lang-changed` event — the inspector rebuilds
  (expanded groups and search are kept), `lab.js` redraws the hint and the chip.
- Code, comments, the server log and `Constants.js` are not localized — English only.

## New constant in the inspector

1. Literal in `Constants.js` (color — `0xRRGGBB`, mode — an integer).
2. Read in code via `typeof NAME !== 'undefined' ? NAME : default`.
3. Field in `KIT_SCHEMA` (its own tab — `tab: '<name>'` on the group, and a panel with
   `#<name>-groups` in `index.html`): slider `{ name, label: { en, ru }, min, max, step, hint: { en, ru } }`,
   `kind: 'color'` or `kind: 'select'` with `options: [{ value, label: { en, ru } }]`.
   A mode — select only; levels 0/1/2 and no/yes — the ready-made `SCHEMA_LEVELS`, `SCHEMA_NO_YES`.
4. New prefix — add a branch in `Lab.onConstant`.

## Pitfalls

- Edited `server.mjs` or `save.mjs` — restart `editor.bat`: Node reads them once. When
  endpoints change, bump `EDITOR_API_VERSION` in `server.mjs` AND `schema.js` — the client
  warns about an old server.
- Asset paths in the editor are from the root (`assetBase: '/'`): the page lives in
  `/_utils/editor/`, a relative `assets/…` would resolve there.
- Camera keys do not work while focus is in an inspector field — `lab.js` drops focus on a
  press on the view.
- The Babylon frame is rendered every tick (`preserveDrawingBuffer: false`): a "render on
  flag" gate shows garbage from the buffer.
- Without `scene.attachControl()` the gizmo is drawn but cannot be dragged; without
  `camera.ignorePointer` LMB on an arrow also orbits the free camera.
- A comment with a quoted `'assets/…'` is a false reference for the builder's asset scanner
  (it reads comments too): the build fails on a "missing asset". The `Objects.js` header
  writes the path without quotes.
- `Objects.js` on the editor page is a lexical `const`: the panel works with a copy, after
  saving the global is stale, the baseline is `ObjectsPanel.saved`.

## Checklist

0. Interface of the GAME (not of the editor) — skill `ui`.
1. `node tools/check.mjs` passes (editor types — `_utils/editor/tsconfig.json`, skill `build`).
   Editor console without errors, the server dot is green.
2. A new constant shows in the inspector in both languages (EN/RU), the edit applies to the
   scene, "Save to Constants.js" writes exactly one line of `Constants.js`.
3. New interface text switches with the language.
4. Objects: selection by click and in the list, the gizmo drags, "Save to Objects.js" writes a
   file that passes `node --check`, and the scanner (`collectRefs`) sees no missing assets.
5. The game (`run.bat`) starts with the saved values and objects.
6. A new tab, a renamed button or a changed shortcut — the tour slides (`onboarding.js`,
   `onb.*` in both dictionaries) still describe the editor as it is.

## World bible and quests (`_utils/wiki/`, tabs of `/_utils/items/`)

The items page has two more tabs: the world bible (wiki) and the quests. They edit the markdown of `../Lore`
(the Obsidian vault next to the game; `KLINCH_LORE` overrides the folder) - the same files Obsidian and
the story CLI use, nothing is copied. Illustrations come from the vault folders in `IMAGE_DIRS`
(`lore-store.mjs`: the artbook folder and the Lore illustrations folder); archived images (the vault's
archive folder, any `archive/`) resolve `![[name]]` but the gallery hides them.

| File | What |
|---|---|
| `wiki-format.mjs` | shared by server and page: front matter subset parser, `[[links]]`, quest status tags (`STATUSES`: idea -> take into the game -> in progress -> implemented), line-level edits `setStatus`, `addListItem`, `removeListItem` that leave every other byte as it was, `isSafeRel`, `slugify`, templates of new entries |
| `lore-store.mjs` | Node side: `listLore` (entries with front matter, links, images, quest branches), `readLore`, `saveLore(root, path, text, mtime)` - refuses a file changed on disk since it was read (`conflict`, HTTP 409) and keeps a backup in `_utils/.backups/lore/`; `createLore` from a template, then `story reindex` when the story CLI plugin is installed; `listImages`, `vaultImage`, `uploadImage` (into the Lore illustrations folder) |
| `wiki.js`, `wiki.css` | the page: list and search, a page with properties, rendered markdown, illustrations and backlinks; editing with live preview, picking an illustration or a link; gallery with upload. Quests: a board by status (drag a card - the tag changes in the file), a link map (`leads_to`, branch labels from `- **label** -> [[id]]` lines), a check against `js/QuestData.js` ids (`game_id`) |

Endpoints: `GET /api/lore/list`, `/api/lore/read?path=`, `/api/lore/images`; `POST /api/lore/save { path, text, mtime }`,
`/api/lore/new { kind, title, id }`, `/api/lore/upload?name=` (image bytes); `GET /vault/<path>` - images only, only inside
the vault. Paths are Lore-relative `.md` without `..` (`isSafeRel`). Tests: `tests/wiki.test.mjs`.

## Level editor (`_utils/levels/`, `levels.bat`)

Dresses a tier of the Vault by hand and rebuilds it: the page opens the tier with the game's own code
(`Dungeon3D`, `Arch3D`, `Props3D`, `HouseWays3D`). Two ways to work, the seg in the header:
- **Things** - props and lights (from the catalog), chests, barrels and crates (the loot spots), levers and
  hidden buttons, doors, the rooms' guards: a click selects; the gizmo moves, turns (a chest freely, a guard by
  four sides, a lever to the next wall of its cell) and sizes (props); the selected thing is dragged by the mouse
  itself; carrying (M, `startCarry`) puts it where the next click falls, in any room. A lever hangs on the wall nearest to
  where it is let go, anywhere on the tier (`nearestSpot`, `Dungeon3D.wallAt / wallSpan`, `Arch3D.placeLever`:
  `u` along the wall, `y` higher or lower); a guard stays in its room. A chest, a lever, a guard, a light that only
  moved is put in place (`placeNodes`), the tier is not opened again.
- The ceiling off (C) and the view from above (T) cut the scene at a height (`scene.clipPlane`, the slider in the
  header); `buildCaps` darkens the cut stone, picking ignores what is above (`cutRay`); the editor's own marks get
  `overCut`. The scene is right-handed: for inner faces use `cullBackFaces = false`, not `sideOrientation`.
- **Walls** - a plan from above: brushes paint floor and wall cells (8 m), a room's panel sets the vault height
  (200..600 cm) and pulls its walls in (0..320 cm, `Dungeon3D.insetBoxes`; the things at the wall go with it).
The header says what a hand-changed map breaks (`LevelEdits.check`: floor out of reach, a lever nobody can
pull, a chest in the rock), in both layouts; saving over it takes a second click.
The levels are GENERATED by `tools/make-tier1.mjs` and `tools/make-tiers.mjs`, so the hand edits are a layer apart:

| File | What |
|---|---|
| `js/LevelEditsData.js` | `LEVEL_EDITS` by tier: the dressing `{ add, mod, del, lightAdd, lightMod, lightDel }` and the structure `{ cells, rooms, loot, spots, gates, doors, dummies }`. Written whole by the editor (`POST /api/save-levels`, `_utils/levels/save-levels.mjs`, backup in `_utils/.backups/`), never by hand |
| `js/LevelEdits.js` | the layer over a generated level: `applyStruct` (walls, rooms, chests...), `apply` (with the dressing), `install(tiers)` (the game: both layouts A and B of a tier take the same edits), `check(level)`. The editor sets `window.LEVELS_EDITOR` before the script and lays the edits itself |
| `_utils/levels/levels-format.mjs` | `cleanEdits` / `cleanStruct` (checks and cleans), `formatEdits` (the file) - shared by the server and `tests/levels-edits.test.mjs` |
| `_utils/levels/catalog.js` | the kinds by group with their Russian names, the parameters a builder reads, the sizes a new prop gets. A new kind in `Arch3D.buildProps`, `Props3D.kit` or `HouseWays3D.kit` needs a line here (a test checks both ways) |
| `_utils/levels/levels.js` | the page: items by category (`cat`), picking by the world box and then the triangles, the gizmo (`GizmoManager`), one history step per edit (`history.js`), chunks of merged props (6 x 6 cells), the selected prop as its own node; a change of the level itself (walls, chests, levers, doors, lights, a way up into a house) opens the tier again |

- A prop's identity is its key, `LevelEdits.key` (kind, cell, offset, facing; `#2` for a repeat) - the generator
  run again keeps the edits that still find their prop, the rest are ignored.
- A hand-placed prop has more freedom than a generated one: `a` (degrees of yaw added to the facing `r`), `s`
  (scale), `y` (px above the floor); kind `model` takes a `.glb` or `.fbx` of `assets/models` (`src`).
- `Arch3D.buildProps(list, opts)` is the one builder: the game merges (`addLevelProps`), the editor asks for
  `boxes`, `separate` (the selected one) and `bare` (to test a ray, then dispose).
- **Floors** (`level.storeys`, `js/Storeys.js`; tier 1 has its lower drains, `js/LevelsTier1Low.js`, attached after
  the generated level so that its cells and prop keys stay): the header's floor buttons (`setFloor`); a place of the
  scene is a cell of the floor worked on (`cellJ`, `foldJ`, `baseNow`), only its things are picked, the cut is over it.
  The void, the planks and the steps are written in the level file, the brushes do not paint them.
- **Ways up into the houses** (`js/HouseWays3D.js`, kinds `house_*`, tier 1 by `tools/house-ways.mjs`): one prop
  brings the stairs, the hole in the vault (`Dungeon3D.holes`, cut from the ceiling slabs, the board ceiling and
  the beams in `Arch3D`), a room of the house seen through it and its warm light (`lightsOf`). The generator
  places them clear of chests, candles and the hand edits; layout B takes A's furniture (`mirrorRooms`).
