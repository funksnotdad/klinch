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
    collector: { name: 'Коллектор', role: 'Весовая Контор', mark: '⚖' },
    palach: { name: 'Палач', role: 'исполнитель приговора', mark: 'П' },
    judge: { name: 'Судья Ратмир', role: 'Зал Приговора', mark: 'С' },
    door: { name: '', role: '', mark: '' },
    narr: { name: '', role: '', mark: '' }
};
