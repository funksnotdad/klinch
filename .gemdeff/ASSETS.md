# Assets — Клинч Подземелья

<!-- Phase 5 (references/assets.md). -->

## Inventory
<!-- one line per asset card (references/assets.md): name · category · style · budget · source · status -->
| asset | category | style | budget | source | status |
|---|---|---|---|---|---|
| A001 kit_wall — стена 4 × 3,5 м | environment/kit | кирпич и камень, мокрый блик, нормали | ≤ 300 tris, 1K | Blender + ambientCG | plan |
| A002 kit_floor — плиты 4 × 4 м | environment/kit | крупные плиты, лужи блеска | ≤ 100 tris, 1K | Blender + ambientCG | plan |
| A003 kit_vault — свод/потолок клетки | environment/kit | цилиндрический кирпичный свод (концепт №1) | ≤ 500 tris | Blender + ambientCG | plan |
| A004 kit_arch — арка прохода + знамение | environment/kit | каменная арка, место под знак комнаты | ≤ 500 tris | Blender | plan |
| A005 kit_door_seam — дверь Шевеления с латунным знаком | environment/kit | каменный шов, половинки латунного знака (крючок H3) | ≤ 800 tris | Blender | plan |
| A006 prop_candle — свеча на кронштейне | prop | воск, ржавое железо; тёплый ключ комнаты | ≤ 300 tris | Blender | plan |
| A007 prop_campfire — кострище Привала | prop | камни, угли, тёплый свет = безопасно | ≤ 800 tris | камни и поленья в коде, пламя Arcadia Effects (25.11) | in game |
| A008 prop_chain — цепь «Рвануть цепь» | prop | ржавые звенья на стене | ≤ 600 tris | Blender | plan |
| A009 prop_cache — ящик/мешок тайника | prop | дерево, мешковина | ≤ 600 tris | Blender | plan |
| A010 enemy_goblin — гоблин-налётчик | character | реальные пропорции, жилистый, рваная ткань (R63) | ≤ 6k tris, 1K | Blender на риге UAL | plan |
| A011 enemy_rotter — Гнилец | character | тот же риг, сутулый, серо-зелёная кожа | ≤ 6k tris | Blender на риге UAL | plan |
| A012 bag_marauder — мешок героя на Мародёре | prop/attachment | узнаваемый мешок и ремень (крючок H4) | ≤ 500 tris | Blender | plan |
| A013 hero_hands — руки, Печать, короткий меч | character/FP | латунь с ключевым разрезом, ржавый клинок | ≤ 4k tris | Blender | plan |
| A014 anim_enemy — idle, 3 позы, 4 атаки, реакция, stagger, death | animation | читаемые плечи, оружие, свободная рука | — | UAL + ключи в Blender | plan |
| A015 vfx_clash — искры сшибки, вспышка парирования | VFX | тёплые искры, не закрывают кисть врага | атлас ≤ 512² | Arcadia Effector | plan |
| A016 vfx_dust — пыль Шевеления, огонь горна | VFX | пыль из шва, живой огонь | атлас ≤ 512² | Arcadia Effector | огонь горна, очага и свечи в игре (25.11), пыль plan |
| A017 ui_fonts — PT Serif, Alegreya SC | UI | пергамент на умбре, латунь | — | Google Fonts (OFL), локально | plan |
| A018 ui_icons — сектора, атаки, заряды, знамения | UI | пиктограммы тушью, без эмодзи | SVG | код (SVG) | plan |
| A019 sfx_core — шаг, выбор, подтверждение, парирование, попадание, stagger, возврат | SFX | глухой камень, сталь | ogg/wav | Kenney audio, Openverse CC0 | plan |
| A020 amb_dungeon — фон подземелья, горн | ambience | капли, гул, огонь | ogg | Openverse/OpenGameArt CC0 | plan |
| A021 hub_panorama — Кромка до/после горна | environment | тёплая охра против синих сумерек (концепт №2) | — | после look-dev | plan |

## Strategy by category
| category | source (pack / Blender / procedural / generation / user) | why | status |
|---|---|---|---|
| до принятия прототипа (всё) | грейбокс: процедурные модули и заглушки из примитивов в коде | решение пользователя: чистовой вид — после принятия грейбокса (и GDD §14) | agreed |
| окружение (чистовое) | готовые ассеты пользователя из папки `C:\DDV\GemDeff\DC\Assets`; недостающее — Blender-скрипты | решение пользователя | agreed |
| персонажи (чистовые) | пользователь делает в Tripo по списку `C:\DDV\GemDeff\DC\Tripo — персонажи.md` (GLB, риг Mixamo) | решение пользователя | agreed |
| руки, Печать, меч, мешок Мародёра | Blender | в Tripo плохо выходят руки от первого лица; насадка на гоблина | agreed |
| анимации | Tripo (idle, реакция, смерть) + позы и атаки ключами в Blender | позы «Клинча» уникальны | agreed |
| VFX | Arcadia Effector → спрайт-атласы | инструмент пользователя | agreed |
| UI | SVG в коде + шрифты OFL | пергамент и латунь по арт-библии | agreed |
| SFX и фон | Kenney audio CC0, Openverse CC0 | решение пользователя | agreed |
| музыка | в P0 нет (GDD §15) | только фон подземелья и горн | agreed |

## Conventions
- Единицы: движок — 1 px = 1 см; Blender и GLB — метры, Y вверх в GLB; `Gltf3D` масштабирует ×100 и поворачивает нос с +Z на +X.
- Опорная точка модуля — центр клетки на полу; персонаж — между ступнями на полу.
- Имена файлов — ASCII, snake_case: `assets/models/kit_wall.glb`, `assets/textures/stone_wall_1k_color.jpg`, `_normal_gl.jpg`.
- Текстуры 1K JPG (герой-стена — 2K), карты нормалей OpenGL → `invertNormalMapY = true`; один материал на семейство модулей.
- Исходники: `art/` (Blender-скрипты, .blend), загрузки — `art/_downloads/` (не в git).
- Blender 4.5: `mat.use_nodes = True` в скриптах (шаблоны скилла — под Blender 5).
- Бюджет кадра: ≤ 150 draw calls в комнате, ≤ 4 точечных источника на материал (TECH.md).

## Requests to the user
- После принятия прототипа: готовые ассеты окружения — в `C:\DDV\GemDeff\DC\Assets` (или указать другую папку).
- Персонажи в Tripo по списку `C:\DDV\GemDeff\DC\Tripo — персонажи.md`: сначала гоблин-налётчик и Гнилец; записать тариф Tripo (бесплатный = CC BY 4.0, модель публична).

## License registry
| asset / pack | source (URL) | license | author | path | attribution |
|---|---|---|---|---|---|
| Brackeys VFX bundle: flame_05, spotlight_01 (пламя свечи) | ../Assets/VFX/brackeys_vfx_bundle (LICENSE & CREDITS.txt) | CC0 | RPicster, Kenney, сборка Brackeys | assets/vfx/candle.webp (Arcadia Effects library/Candle.json, art/vfx/make-candle.mjs) | не нужна, в титрах по желанию |
| Brackeys VFX bundle: flame_01, flame_02 (пламя костра, горна, очага) | ../Assets/VFX/brackeys_vfx_bundle (LICENSE & CREDITS.txt) | CC0 | Thomas Iché (Unity), сборка Brackeys | assets/vfx/campfire.webp (Arcadia Effects library/Campfire.json, art/vfx/make-campfire.mjs) | не нужна, в титрах по желанию |
| artbook sheets ×24 (#82) | ../Артбук/Lore-2026-11-15 (manifest.json) | own art direction, AI-generated (mark «AI» for Steam) | the user | assets/art/*.jpg (tools/make-art.mjs) | — |
| ambiences ×6 (#82) | tools/make-sounds.mjs | generated, no licence | — | assets/sounds/amb_*.wav (с 21.11 в игре не звучат) | — |
| Medieval Fantasy 2, Horror, Building and Crafting Audio Bundle (21.11) | taoandsound.com, куплено автором, ../Assets/AUDIO | Tao & Sound EULA, https://taoandsound.com/ASEULA.htm: бессрочная лицензия покупателя | Tao & Sound | assets/sounds/mus_*, env_*, fx_*, vo_*, ui_* (tools/audio-picks.json) | по EULA; в титрах укажем |
| Inventory SFX, Magic Spells SFX (21.11) | Game Dev Market, куплено автором, ../Assets/AUDIO | GDM licence (Read Me.pdf в паке) | GDM | assets/sounds/fx_*, ui_* (tools/audio-picks.json) | по лицензии GDM |
| Buttons SFX Library (21.11) | куплено автором, ../Assets/AUDIO | EULA.txt в паке | см. EULA | в игре пока не используется | — |
| Sword Clash | https://freesound.org/people/loudernoises/sounds/334169 (через Openverse) | CC0 | loudernoises | assets/sounds/clash_sword.mp3 | не требуется (укажем в титрах) |
| Sword Impact | https://freesound.org/people/TheBuilder15/sounds/434896 | CC0 | TheBuilder15 | assets/sounds/hit_sword.mp3 | не требуется (укажем в титрах) |
| Hit Impact Sword 3 | https://freesound.org/people/CogFireStudios/sounds/547042 | CC0 | CogFireStudios | assets/sounds/strike_sword.mp3 | не требуется (укажем в титрах) |
| Footstep on Stone | https://freesound.org/people/sgossner/sounds/197778 | CC0 | sgossner | assets/sounds/step_stone.mp3 | не требуется (укажем в титрах) |
| Цепь и лампа, зелье (синтез) | tools/make-sounds.mjs — сгенерировано кодом | собственное | проект | assets/sounds/chain.wav, assets/sounds/potion.wav, assets/sounds/door.wav, assets/sounds/rumble.wav, assets/sounds/coins.wav | не требуется |
