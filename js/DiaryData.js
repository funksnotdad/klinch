// DiaryData.js: the hero's diary (PT 2026-11-20), a menu of its own, apart from the quest journal.
// Two parts: ВРАГИ — what Орса told about an enemy the hero has met (asked in her guardhouse, the
// talk is kromka.ink, knot `orsa`), and МЫСЛИ — the hero's own thoughts, written as they come
// (the first meeting with each enemy, the first descent, each new tier, the first death, the Shade).
// The voices: Орса short and dry, the hero (Lore golosa-personazhey.md, Кассиан) few words,
// gallows humor, he notices small things; his name stays unsaid until the finale.

/** What Орса knows, as the hero writes it down. @type {Record<string, { name: string, text: string }>} */
const DIARY_FOES = {
    shnyr: { name: 'Шнырь', text: 'Узник нижней тюрьмы Ордена, рот зашит. Два ножа, оба низко: ноги, корпус, руки, до головы не дотягивается. Одно и то же дважды подряд не закрывает. Орса: бей туда, что он закрывал в прошлый раз.' },
    rotter: { name: 'Гнилец', text: 'Съеденный горожанин, раздутый. Куртка трубочиста, сажа на руках, ёрш за поясом. Медленный: сначала замах, потом размах. Руки вверху, значит удар сверху, в голову или по рукам; внизу, значит в корпус или по ногам. Брюхо вязкое, меч теряет в нём половину. На замахе не закрывается: бить тогда, с преимуществом. Плюётся гнилью, может отравить.' },
    tibo: { name: 'Пекарь Тибо', text: 'Пекарь с площади, хозяин Стоков. Ходит кругом по коллектору под площадью и сам с круга не сходит; за мной пойдёт. Медленный: замах долгий, ладони тяжёлые. Брюхо вязкое, меч в нём теряет половину. На замахе открыт. Орса: пропусти его, если можешь.' },
    shade: { name: 'Тень', text: 'Носит мой мешок. Сила, хиты и броня мои, оружие то, с которым я упал. Помнит, куда я бил, и закрывает это; бьёт, где я давно не закрывался. Бродит по первому ярусу и сама открывает двери. Раненая бежит к выходу: по ногам, и не уйдёт.' },
    warden: { name: 'Надзиратель', text: 'Тюремщик Ордена в ржавом доспехе. Закрывается по уставу, по кругу: голова, корпус, ноги, руки. Дубина ходит через раз, сверху и снизу. Шлем и кольчуга держат часть удара в голову и в корпус. Орса стояла с такими в одной смене.' },
    chained: { name: 'Цепной', text: 'Огромный узник в ошейнике, вместо оружия обрывок цепи. Не закрывается совсем. Цепь бьёт по двум соседним зонам. Бью одно и то же два раза подряд, он звереет: следующий размах вдвое тяжелее.' },
    faceless: { name: 'Безликий', text: 'Лицо стёрто до гладкой кожи. Быстрый. Закрывает одну зону и уходит от двух соседних: туда удар проходит вполсилы. Одно и то же дважды подряд не закрывает.' },
    drowned: { name: 'Утопленник', text: 'Раздутый, в водорослях, по пояс в чёрной воде: по ногам бить бесполезно. Ритм в два такта: набирает воду, корпус закрыт, не бьёт; потом тяжёлый удар сверху, в голову или по рукам.' },
    communicant: { name: 'Причастник', text: 'Служит Голоду сам, голова в бинтах. Голову закрывает всегда. Раскинул руки, значит обнимет: в руки и в корпус. Пропустил оба удара, держит: следующий размен я бью с помехой, по мне с преимуществом. Иначе кусает. Шепчет. Орса: не слушай.' },
    scribe: { name: 'Писарь', text: 'Свита Коллектора, длинные пальцы, перо-стилус. Ведёт книгу боя: закрывает то, куда я бил чаще всего; стилусом бьёт туда, где я закрывался реже всего. Книга открыта, счёт видно. Менять надо всё.' },
    executioner: { name: 'Палач', text: 'Палач Ордена в судебном колпаке, с топором. Каждый третий размен примеряется к шее и не бьёт; следующим ударом казнит, в голову. Голову тогда закрыть, что бы ни было. Под мантией кольчуга, корпус держит часть удара.' },
    gatekeeper: { name: 'Привратник', text: 'Хозяин Ограды, страж Врат в цепях. Хлещет цепями по двум зонам. Каждый третий размен отводит цепи и показывает, куда упадёт тяжёлый удар. Закрывается там, куда я бил последний раз. Раненный вполовину рвёт цепи: дальше видно только, сверху или снизу.' },
    renye: { name: 'Ренье Бонне', text: 'Хозяин Топей, проводник, ставший утопленником. Ритм как у Утопленника, но бьёт и снизу. Раненный вполовину обрушивает воду сразу на две зоны, и куда, не видно: фонарь слепит. Орса: не смотри на свет.' },
    collector: { name: 'Коллектор', text: 'Хозяин Контор. Маска, книга, весы. Называет зоны взыскания: закрыл названную, уплачено; нет, долг растёт, и каждый следующий удар тяжелее. Пеню берёт там, где я закрывался реже. Закрывается там, куда я бил чаще.' },
    judge: { name: 'Судья Ратмир', text: 'Хозяин Зала Приговора. Бьётся тем, чему научило Хранилище, по очереди: два клинка, как Шнырь; замах и размах, как Гнилец; под конец читает меня, как Тень. Удары тяжелее чужих. Позы не прячет. Орса о нём не договорила.' }
};

/** The hero's thoughts by occasion. @type {Record<string, { title: string, text: string }>} */
const DIARY_THOUGHTS = {
    start: { title: 'Лента', text: 'Лента в кулаке. Чья, не помню. Пальцы держат её так, будто знают.' },
    descent: { title: 'Вниз', text: 'Ступени вниз. Ждан сказал считать шаги. Сбился на сорока.' },
    death: { title: 'Склеп', text: 'Умер. Проснулся в склепе. Опять. Хоть бы перестелили.' },
    shade: { title: 'Мой мешок', text: 'Мой мешок уходит по коридору. Походка моя. Не люблю, когда меня передразнивают.' },
    orsa: { title: 'Орса', text: 'Орса стоит лицом к двери. Я тоже так стою. Не помню, где научился.' },
    tier2: { title: 'Ограда', text: 'Черепа в нишах смотрят одинаково. Видимо, их так учили.' },
    tier3: { title: 'Топи', text: 'Вода чёрная, дна не видно. Свет фонаря тонет раньше, чем доходит до дна.' },
    tier4: { title: 'Конторы', text: 'Пахнет воском и бумагой. Здесь кто-то считал людей, как мешки.' },
    tier5: { title: 'Зал Приговора', text: 'Скамьи пустые. Кажется, я здесь уже стоял. Не на скамье.' },
    'foe:shnyr': { title: 'Шнырь', text: 'Низкий, рот зашит. Ножи держит у колена, режет снизу. Голову можно не закрывать. Хоть что-то.' },
    'foe:rotter': { title: 'Гнилец', text: 'Сажа на руках, ёрш за поясом. Трубочист. Чистил чьи-то трубы. Может, и мои.' },
    'foe:tibo': { title: 'Тибо', text: 'Фартук в муке. Месит пустоту над пустым ларём. Я ел этот хлеб. Плохо, что помню.' },
    'foe:shade': { title: 'Тень', text: 'Двигается, как я. Это неприятнее, чем нож.' },
    'foe:warden': { title: 'Надзиратель', text: 'Ключи на поясе звенят, как моя Печать. Совпадение, надеюсь.' },
    'foe:chained': { title: 'Цепной', text: 'Ошейник стёрт до мяса. Кто-то долго держал его на цепи. Кто-то, у кого были ключи.' },
    'foe:faceless': { title: 'Безликий', text: 'Лица нет, а смотрит. Не понимаю чем.' },
    'foe:drowned': { title: 'Утопленник', text: 'Вода с него не стекает. Она его держит.' },
    'foe:communicant': { title: 'Причастник', text: 'Шепчет: забудь. Я и так всё забыл. Не помогло.' },
    'foe:scribe': { title: 'Писарь', text: 'Записывает каждый мой удар. Я бы тоже записывал, если бы помнил.' },
    'foe:executioner': { title: 'Палач', text: 'Смотрит на шею. Мою шею он, кажется, знает.' },
    'foe:gatekeeper': { title: 'Привратник', text: 'Цепи старше меня. Он стоит тут дольше, чем стоит Кромка.' },
    'foe:renye': { title: 'Ренье', text: 'Фонарь горит под водой. Проводник. Куда он водит теперь?' },
    'foe:collector': { title: 'Коллектор', text: 'Пришёл за долгом. Мой долг у Печати. Но он записал и его.' },
    'foe:judge': { title: 'Судья', text: 'Голос знакомый. Я слышал его, когда мне что-то зачитывали.' }
};

/** @satisfies {Record<string, any>} */
const Diary = {
    // The profile's diary, made when missing (a save from before it).
    of(profile) {
        if (!profile.diary) profile.diary = { foes: {}, thoughts: [] };
        if (!profile.foesMet) profile.foesMet = {};
        return profile.diary;
    },

    // An enemy met in the Vault: Орса can be asked about it now; the first time — a thought.
    meet(profile, kind) {
        this.of(profile);
        if (!DIARY_FOES[kind] || profile.foesMet[kind]) return '';
        profile.foesMet[kind] = true;
        return this.think(profile, 'foe:' + kind);
    },

    // Орса told what she knows: the enemy's page in the diary.
    learn(profile, kind) {
        const d = this.of(profile);
        if (!DIARY_FOES[kind] || d.foes[kind]) return false;
        d.foes[kind] = true;
        return true;
    },

    // A thought written down once; returns its title ('' — written before or unknown).
    think(profile, id) {
        const d = this.of(profile), t = DIARY_THOUGHTS[id];
        if (!t || d.thoughts.includes(id)) return '';
        d.thoughts.push(id);
        return t.title;
    },

    // The enemies met that Орса has not told about yet, in the diary's order.
    askable(profile) {
        const d = this.of(profile);
        return Object.keys(DIARY_FOES).filter(k => profile.foesMet[k] && !d.foes[k]);
    },

    // What the window lists: the enemies met (learned or not yet), the thoughts newest first.
    foes(profile) {
        const d = this.of(profile);
        return Object.keys(DIARY_FOES).filter(k => profile.foesMet[k] || d.foes[k]).map(k => ({ id: k, name: DIARY_FOES[k].name, known: !!d.foes[k] }));
    },

    thoughts(profile) {
        return this.of(profile).thoughts.slice().reverse().filter(id => DIARY_THOUGHTS[id]).map(id => Object.assign({ id }, DIARY_THOUGHTS[id]));
    },

    // Entries written since the diary was last opened (Орса's pages and the thoughts).
    unread(profile) {
        const d = this.of(profile);
        return Math.max(0, Object.keys(d.foes).length + d.thoughts.length - (d.seen || 0));
    },

    read(profile) {
        const d = this.of(profile);
        d.seen = Object.keys(d.foes).length + d.thoughts.length;
    }
};
