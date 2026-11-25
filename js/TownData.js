// TownData.js — Кромка (#69): the places of the town on the author's map (the artbook's Canon,
// kromka-map: assets/art/kromka-map.jpg, 1536 × 1024) and the roads drawn on it. A place is a room the
// hero looks at (TownScene, LEVEL_TOWN[id]) with its people to click. The hero's mark walks the map by
// TOWN_ROADS only: TownRoads.route finds the shortest way. All coordinates are px of the map picture.

/** Lines of the town (GDD §11.1: Ждан is human, the Seal keeps the books, Радим is leaving). */
const HUB_LINES = {
    radimGift: '«Держи. Старый, караульный, но рубит. Кулаками там долго не протянешь.»',
    zhdanBelt: '«Бинт — затянуть, настой — выпить. Только не посреди размаха.»',
    sealHub: 'Кромка. 41 житель. Счёт открыт.',
    sealWake: 'Возврат принят. Вы в склепе; за дверью — кладбище.',
    sealForge: 'Горн работает. Редкий случай полезного расхода.',
    sealDeath: 'Возврат принят. Расходы приложены.'
};

/** The map picture's size. */
const TOWN_MAP_SIZE = { w: 1536, h: 1024 };

/** x, y — where the hero stands on the road by its door; lx, ly — the middle of its label; npc — who is
 *  in its room (TALK_PEOPLE), in order. @type {Record<string, { name: string, short: string, x: number, y: number, lx: number, ly: number, npc: string[], sub: string, hint?: string }>} */
const TOWN_PLACES = {
    crypt: { name: 'Безымянный склеп', short: 'Безымянный склеп', x: 196, y: 316, lx: 172, ly: 248, npc: [],
        sub: 'Здесь вы просыпаетесь. Сундук в нише, ваша кладовая. Дверь ведёт на кладбище' },
    cemetery: { name: 'Кладбищенский холм', short: 'Кладбищенский холм', x: 240, y: 364, lx: 138, ly: 404, npc: ['zhdan'],
        sub: 'Ждан правит лопату у свежей ямы' },
    chapel: { name: 'Часовня Земляных', short: 'Часовня Земляных', x: 416, y: 524, lx: 395, ly: 440, npc: ['ida'],
        sub: 'Черепа на полках, под каждым имя мелом' },
    hall: { name: 'Ратуша', short: 'Ратуша', x: 484, y: 396, lx: 456, ly: 310, npc: ['borislav'],
        sub: 'Пустые стулья, часы стоят с ночи разлома' },
    veda: { name: 'Дом Веды', short: 'Дом Веды', x: 322, y: 640, lx: 255, ly: 590, npc: ['veda'],
        sub: 'Травы под навесом, цветные склянки в окне' },
    gate: { name: 'Западные ворота', short: 'Западные ворота', x: 318, y: 738, lx: 245, ly: 830, npc: ['ulrich'],
        sub: 'Ульрих ведёт журнал ворот. За створками туман Западной дороги' },
    northgate: { name: 'Обозные ворота', short: 'Обозные ворота', x: 512, y: 180, lx: 484, ly: 62, npc: ['yoost', 'kornelis'],
        sub: 'Проём заставлен телегами. Двое всё равно несут смену' },
    yard: { name: 'Обозный двор', short: 'Обозный двор', x: 668, y: 215, lx: 745, ly: 118, npc: ['marten'],
        sub: 'Фургоны-клетки с распахнутыми дверцами и последний обоз' },
    square: { name: 'Площадь у разлома', short: 'Площадь у разлома', x: 826, y: 646, lx: 838, ly: 690, npc: [],
        sub: 'Мокрая треснувшая мостовая. За оградой обрыв и туман', hint: 'Таверна, торговый дом и кузня стоят у площади: двери открыты' },
    tavern: { name: 'Таверна "Старина Имп"', short: 'Старина Имп', x: 742, y: 590, lx: 670, ly: 480, npc: ['karma', 'beppo'], sub: 'Сухо, тепло, слышно город' },
    trade: { name: 'Торговый дом', short: 'Торговый дом', x: 803, y: 520, lx: 810, ly: 392, npc: ['kaspar', 'tilda'],
        sub: 'Каспар улыбается, Тильда считает' },
    forge: { name: 'Кузня Радима', short: 'Кузня Радима', x: 905, y: 768, lx: 1000, ly: 800, npc: ['radim'], sub: 'Горн, наковальня и собранная телега' },
    descent: { name: 'Пролом, спуск в Хранилище', short: 'Пролом', x: 1092, y: 432, lx: 1078, ly: 300, npc: [], sub: 'Ступени крипты уходят в погреба' },
    watch: { name: 'Караулка Орсы', short: 'Караулка Орсы', x: 1142, y: 428, lx: 1190, ly: 462, npc: ['orsa'], sub: 'Орса чистит копьё у стойки. Стоит лицом к двери' },
    street: { name: 'Улица вдоль обрыва', short: 'Улица вдоль обрыва', x: 948, y: 352, lx: 1010, ly: 190, npc: [],
        sub: 'Дома над краем брошены, двери распахнуты', hint: 'Лестница вверх ведёт к мосту, вниз к Пролому' },
    belfry: { name: 'Колокольня на уступе', short: 'Колокольня', x: 1285, y: 190, lx: 1324, ly: 232, npc: [],
        sub: 'Обломок Церкви Ключа. Колокол иногда бьёт сам', hint: 'Дальше пути нет: под уступом разлом' }
};

/** Crossings of the roads that are no places. @type {Record<string, number[]>} */
const TOWN_CROSSINGS = {
    west: [372, 548], vedaLane: [370, 590], chapelStreet: [420, 545], hallStreet: [518, 418], northStreet: [524, 198],
    squareWest: [740, 630], squareNorth: [800, 610], cliffStairs: [978, 437]
};

/** The roads as they are drawn: [from, to, the points between]. @type {[string, string, number[][]][]} */
const TOWN_ROADS = [
    ['crypt', 'cemetery', [[222, 326], [250, 342], [262, 350]]],
    ['cemetery', 'west', [[236, 370], [256, 388], [268, 402], [268, 416], [258, 428], [247, 445], [244, 462], [244, 480], [262, 495], [288, 508], [312, 524], [335, 538], [358, 545]]],
    ['west', 'vedaLane', [[388, 556], [376, 572]]],
    ['vedaLane', 'veda', [[358, 606], [350, 634], [336, 645]]],
    ['vedaLane', 'gate', [[380, 608], [386, 628], [384, 650], [370, 674], [350, 694], [332, 712], [322, 726]]],
    ['west', 'chapelStreet', []],
    ['chapelStreet', 'chapel', []],
    ['chapelStreet', 'hallStreet', [[455, 538], [485, 522], [505, 507], [513, 490], [510, 465], [512, 440]]],
    ['hallStreet', 'hall', [[498, 406]]],
    ['hallStreet', 'northStreet', [[538, 398], [556, 376], [562, 352], [548, 330], [528, 308], [508, 294], [497, 279], [508, 264], [511, 248], [506, 226], [511, 208]]],
    ['northStreet', 'northgate', []],
    ['northStreet', 'yard', [[560, 206], [612, 212]]],
    ['chapelStreet', 'squareWest', [[455, 549], [478, 558], [502, 568], [528, 579], [556, 592], [600, 608], [660, 618]]],
    ['squareWest', 'tavern', []],
    ['squareWest', 'squareNorth', []],
    ['squareWest', 'square', []],
    ['squareNorth', 'square', []],
    ['squareNorth', 'tavern', []],
    ['squareNorth', 'trade', [[801, 560]]],
    ['squareNorth', 'cliffStairs', [[845, 572], [862, 530], [895, 506], [925, 496], [945, 478], [962, 460]]],
    ['square', 'forge', [[842, 690], [846, 732], [872, 748], [888, 762]]],
    ['cliffStairs', 'descent', [[1010, 441], [1050, 436]]],
    ['descent', 'watch', []],
    ['cliffStairs', 'street', [[968, 428], [945, 410], [922, 396], [926, 384], [940, 368]]],
    ['street', 'belfry', [[972, 336], [984, 312], [1000, 285], [1022, 262], [1045, 248], [1078, 224], [1120, 214], [1165, 216], [1205, 214], [1240, 204]]]
];

/** @satisfies {Record<string, any>} */
const TownRoads = {
    point(id) {
        const p = TOWN_PLACES[id];
        return p ? [p.x, p.y] : TOWN_CROSSINGS[id];
    },

    lengthOf(pts) {
        let len = 0;
        for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        return len;
    },

    // The shortest way by the roads: the points from one place to the other; [] — no way.
    route(from, to) {
        /** @type {Record<string, number>} */
        const dist = { [from]: 0 };
        /** @type {Record<string, number[][]>} */
        const way = { [from]: [this.point(from)] };
        const open = [from], done = new Set();
        while (open.length) {
            open.sort((a, b) => dist[b] - dist[a]);
            const at = /** @type {string} */ (open.pop());
            if (at === to) return way[at];
            if (done.has(at)) continue;
            done.add(at);
            for (const [a, b, mid] of TOWN_ROADS) {
                if (a !== at && b !== at) continue;
                const next = a === at ? b : a;
                const leg = [this.point(at), ...(a === at ? mid : mid.slice().reverse()), this.point(next)];
                const d = dist[at] + this.lengthOf(leg);
                if (next in dist && dist[next] <= d) continue;
                dist[next] = d;
                way[next] = way[at].concat(leg.slice(1));
                open.push(next);
            }
        }
        return [];
    },

    // The point d px along the way.
    along(pts, d) {
        let left = d;
        for (let k = 1; k < pts.length; k++) {
            const [ax, ay] = pts[k - 1], [bx, by] = pts[k], seg = Math.hypot(bx - ax, by - ay);
            if (left <= seg && seg) return [ax + (bx - ax) * left / seg, ay + (by - ay) * left / seg];
            left -= seg;
        }
        return pts[pts.length - 1];
    }
};
