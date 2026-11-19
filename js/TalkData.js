// TalkData.js — the town's people for the talks (#58): the name, who they are, a mark for the
// silhouette until there are portraits. The talks themselves are Ink since #73 —
// assets/story/kromka.ink (Talk.js reads it): a knot per talk, named after the person.

/** @type {Record<string, { name: string, role: string, mark: string }>} */
const TALK_PEOPLE = {
    zhdan: { name: 'Ждан', role: 'держит спуск в Хранилище', mark: 'Ж' },
    radim: { name: 'Радим', role: 'кузнец, телега собрана', mark: 'Р' },
    karma: { name: 'Карма', role: 'держит таверну «Старина Имп»', mark: 'К' }
};
