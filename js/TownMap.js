// TownMap.js — the map of Кромка (#69): the author's picture from the artbook's Canon
// (tools/make-art.mjs). Place names are UI buttons over it (TownScene).

/** @satisfies {Record<string, any>} */
const TownMap = {
    image() { return 'assets/art/kromka-map.jpg'; },

    // A small seeded generator: what stands in a room by chance is the same every time.
    rng(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), a | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
};
