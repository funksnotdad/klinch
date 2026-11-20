// TownData.js — Кромка (#69): the plan of the town after the artbook's scheme «Карта оставшихся»
// (Артбук: склеп on the cemetery slope, the tavern, Radim's forge, the market, the watch, the west
// gate, Veda's house, the town hall; the eastern fissure) and the town's lines. A place is a room the
// hero looks at (TownScene, LEVEL_TOWN[id]) with its person to click; closed places stand on the plan.

/** Lines of the town (GDD §11.1: Ждан is human, the Seal keeps the books, Радим is leaving). */
const HUB_LINES = {
    radimGift: '«Держи. Старый, караульный, но рубит. Кулаками там долго не протянешь.»',
    zhdanBelt: '«Бинт — затянуть, настой — выпить. Только не посреди размаха.»',
    sealHub: 'Кромка. 41 житель. Счёт открыт.',
    sealWake: 'Возврат принят. Вы в склепе; за дверью — кладбище.',
    sealForge: 'Горн работает. Редкий случай полезного расхода.',
    sealDeath: 'Возврат принят. Расходы приложены.'
};

/** Places on the plan (900 × 560): x, y — the house on the plan; npc — who stands in its room
 *  (TALK_PEOPLE); slope — on the cemetery slope (walks there go straight, not through the square);
 *  open: false — on the plan, shut for now (after P0). */
const TOWN_PLACES = {
    crypt: { name: 'Безымянный склеп', short: 'Склеп', x: 150, y: 175, slope: true, npc: '',
        sub: 'Здесь вы просыпаетесь. Сундук в нише — ваша кладовая; дверь — на кладбище.' },
    cemetery: { name: 'Кладбищенский склон', short: 'Кладбище', x: 262, y: 118, slope: true, npc: 'zhdan',
        sub: 'Ждан правит лопату у свежей ямы.' },
    forge: { name: 'Кузня Радима', short: 'Кузня', x: 285, y: 378, npc: 'radim', sub: 'Горн, наковальня и собранная телега.' },
    tavern: { name: 'Таверна «Старина Имп»', short: 'Таверна', x: 440, y: 285, npc: 'karma', sub: 'Сухо, тепло, слышно город.' },
    descent: { name: 'Спуск в Хранилище', short: 'Спуск', x: 742, y: 300, npc: '', sub: 'Пролом у разлома: ступени уходят в погреба.' },
    hall: { name: 'Ратуша · Борислав', short: 'Ратуша', x: 452, y: 112, open: false },
    watch: { name: 'Караулка Орсы', short: 'Караулка', x: 612, y: 205, npc: 'orsa', sub: 'Орса чистит копьё у стойки. Стоит лицом к двери.' },
    market: { name: 'Рынок и склад', short: 'Рынок', x: 600, y: 405, open: false },
    veda: { name: 'Дом Веды', short: 'Дом Веды', x: 520, y: 495, open: false },
    gate: { name: 'Западные ворота', short: 'Ворота', x: 78, y: 450, npc: 'ulrich', sub: 'Ульрих ведёт журнал ворот. За створками — туман Западной дороги.' }
};

/** The square the roads meet at: a walk between places goes through it (not on the slope). */
const TOWN_SQUARE = { x: 395, y: 335 };
