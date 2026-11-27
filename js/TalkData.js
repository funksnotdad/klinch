// TalkData.js — the town's people for the talks (#58): the name, who they are, a mark for the
// silhouette until there are portraits. The talks themselves are Ink since #73 —
// assets/story/kromka.ink (Talk.js reads it): a knot per talk, named after the person.

/** @type {Record<string, { name: string, role: string, mark: string }>} */
const TALK_PEOPLE = {
    zhdan: { name: 'Ждан', role: 'держит спуск в Хранилище', mark: 'Ж' },
    radim: { name: 'Радим', role: 'кузнец, телега собрана', mark: 'Р' },
    karma: { name: 'Карма', role: 'держит таверну «Старина Имп»', mark: 'К' },
    ulrich: { name: 'Ульрих', role: 'стражник Западных ворот', mark: 'У' },
    // M24: the voice from the fissure (the Hunger speaks only in the voices of the loved dead) and
    // the narrator — a line of the scene with no speaker
    golos: { name: 'Голос', role: 'из разлома', mark: '…' },
    // #82 the Vault: a skull's memory, the masters of the tiers, the Seal's quiet voice, the dead
    echo: { name: 'Эхо', role: 'память в черепе', mark: '☉' },
    mey: { name: 'Мэй', role: 'в Эхо', mark: 'М' },
    gate: { name: 'Привратник', role: 'страж Врат, в цепях', mark: 'П' },
    renye: { name: 'Ренье Бонне', role: 'проводник, утопленник', mark: 'Р' },
    isaura: { name: 'Печать', role: 'тихим голосом', mark: '◎' },
    // 2026-11-26 (list 43) the Seal's chancery at the Пролом: the orders of a Moon
    seal: { name: 'Печать', role: 'учёт Ордена', mark: '◎' },
    collector: { name: 'Коллектор', role: 'Весовая Контор', mark: '⚖' },
    palach: { name: 'Палач', role: 'исполнитель приговора', mark: 'П' },
    judge: { name: 'Судья Ратмир', role: 'Зал Приговора', mark: 'С' },
    door: { name: '', role: '', mark: '' },
    witness: { name: 'Свидетели', role: 'лицом к стене', mark: '…' },
    janek: { name: 'Янек', role: 'сын Кармы, проводник', mark: 'Я' },
    senna: { name: 'Сенна', role: 'в клетке десятины', mark: 'С' },
    narr: { name: '', role: '', mark: '' },
    // 2026-11-26 the bowl in the wall of a tier (Devices.js)
    altar: { name: 'Чаша', role: 'в стене яруса', mark: 'Ч' },
    // PT 2026-11-20: the guardhouse
    orsa: { name: 'Орса', role: 'караул и разведка', mark: 'О' },
    // 2026-11-25 the places of the author's map
    beppo: { name: 'Беппо', role: 'разнорабочий в "Старине Имп"', mark: 'Б' },
    kaspar: { name: 'Каспар Мирн', role: 'торговый дом', mark: 'К' },
    tilda: { name: 'Тильда', role: 'счетоводка Каспара', mark: 'Т' },
    borislav: { name: 'Борислав', role: 'городской голова', mark: 'Б' },
    veda: { name: 'Веда', role: 'алхимичка', mark: 'В' },
    ida: { name: 'Ида', role: 'ученица Земляных, немая', mark: 'И' },
    yoost: { name: 'Йоост', role: 'стражник Обозных ворот', mark: 'Й' },
    kornelis: { name: 'Корнелис', role: 'стражник Обозных ворот', mark: 'К' },
    marten: { name: 'Мартен Фосс', role: 'смотритель Обозного двора', mark: 'М' }
};

// #82 the artbook in the talks (tools/make-art.mjs makes assets/art from ../Артбук): a speaker's
// portrait stands at the left of the talk box instead of the silhouette; a talk's scene lies behind
// it, dimmed (by the knot, else by the speaker's part of the knot's name).
/** @type {Record<string, string>} */
const TALK_FACES = {
    karma: 'assets/art/18-karma.jpg',
    orsa: 'assets/art/23-orsa.jpg',
    beppo: 'assets/art/47-beppo.jpg',
    kaspar: 'assets/art/06b-kaspar.jpg',
    tilda: 'assets/art/50-tilda.jpg',
    borislav: 'assets/art/22-borislav.jpg',
    veda: 'assets/art/06c-veda.jpg',
    ida: 'assets/art/48-ida.jpg',
    yoost: 'assets/art/52-yoost.jpg',
    kornelis: 'assets/art/53-kornelis.jpg',
    marten: 'assets/art/49-marten-foss.jpg',
    ulrich: 'assets/art/51-ulrikh.jpg',
    mey: 'assets/art/26-mey-echo.jpg',
    renye: 'assets/art/31-renye-drowned.jpg',
    judge: 'assets/art/06a-ratmir.jpg',
    isaura: 'assets/art/06c-veda.jpg',
    palach: 'assets/art/38-executioner.jpg',
    witness: 'assets/art/40-witness.jpg',
    janek: 'assets/art/24-son-karma.jpg',
    senna: 'assets/art/20-senna.jpg'
};

/** @type {Record<string, string>} */
const TALK_SCENES = {
    zhdan_slab: 'assets/art/13-awakening.jpg',
    zhdan: 'assets/art/02-zhdan-echo.jpg',
    radim: 'assets/art/11-radim-forge.jpg',
    radim_lit: 'assets/art/11c-radim-forge-quench.jpg',
    night: 'assets/art/01-kromka.jpg',
    gate: 'assets/art/08-gatekeeper.jpg',
    collector: 'assets/art/09-collector.jpg',
    echo_keys: 'assets/art/04-three-keys.jpg',
    door: 'assets/art/32-hunger-absence.jpg'
};

/** #82 the tiers' cards: the artbook's sheet of each tier, shown on the first arrival. @type {Record<number, string>} */
const TIER_CARDS = {
    1: 'assets/art/05a-stoki-pogreba.jpg',
    2: 'assets/art/05b-ossuary.jpg',
    3: 'assets/art/05c-topi.jpg',
    4: 'assets/art/05d-offices.jpg',
    5: 'assets/art/05e-judgment-hall.jpg'
};
