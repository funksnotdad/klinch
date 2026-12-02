// Sound3D.js — the game's sound on the Web Audio API: effects, music and sounds that stand in
// the world. No dependencies; files — .wav, .mp3, .ogg from assets/sounds/.
//
//     Sound3D.play(src);                                  // an effect, as is
//     Sound3D.play(src, { x, y, volume: 0.8 });           // at a map point
//     Sound3D.play(src, { at: car, loop: true });         // follows car.x, car.y
//     Sound3D.music(src);                                 // the one looped background track
//     Sound3D.ambience(src);                              // the looped bed of the place under it
//     const wind = Sound3D.play(src, { loop: true });
//     wind.setVolume(0.3);  wind.stop();
//
// src — a path written in game code as a quoted LITERAL (assets/sounds/step.wav): the builder's
// asset scanner archives only files referenced that way (and reads comments too — hence no
// quoted paths here).
//
// play() returns a handle AT ONCE: the file loads in the background (once per path) and starts
// when it arrives; stop() before that simply cancels the start. A missing file is a console
// warning and a silent handle — the game goes on. The browser keeps sound locked until the
// first press or key: what was started earlier begins at that moment.
//
// A sound with a place (x, y or at) is heard from WHERE THE CAMERA IS (update(camera), every
// frame) — not from the point it looks at: moving away makes it quieter, turning around does
// not silence it. The audible region is a SPHERE around the source: full volume within the
// falloff MIN radius, fading linearly to silence at the falloff MAX one (AUDIO_FALLOFF_MIN /
// AUDIO_FALLOFF_MAX, or the sound's own pair — an object of the location carries one, and the
// editor draws both spheres around the selected object). Panned left/right by where it is on
// the screen. No obstacles and no echo.
// Channels 'sfx' (default), 'music' and 'ambience' have volumes of their own: AUDIO_*_VOLUME in
// Constants.js. music() and ambience() are BEDS: one looped track each, a new one crossfades over the
// old (opts.fade s), a long track's decoded copy is let go when four newer beds came after it.
// A looped sound skips the silence an MP3 encoder pads at its start and end: the seam does not gap.
// An object of the location sounds by itself — the sound field of its Objects.js record
// (Location3D.updateSound).

/**
 * @typedef {Object} SoundOptions
 * @property {number} [volume] 0..1, 1 by default
 * @property {boolean} [loop]
 * @property {number} [loopGap] seconds of rest after each complete playback of a looped sound
 * @property {string} [channel] 'sfx' (default) | 'music' | 'ambience'
 * @property {number} [fade] music() and ambience(): seconds of the crossfade (1.5 by default; 0 — a cut)
 * @property {number} [fadeIn] seconds the sound takes to rise from silence
 * @property {number} [x] map px — a sound at a fixed point (with y)
 * @property {number} [y]
 * @property {{ x: number, y: number, h?: number }} [at] an object with live x, y (and h) fields — the sound follows it
 * @property {number} [falloffMin] px: full volume within this radius, then it fades; none — AUDIO_FALLOFF_MIN
 * @property {number} [falloffMax] px: silent from here on; none — AUDIO_FALLOFF_MAX
 * @property {BABYLON.AbstractMesh | null} [node] the mesh the sound sits on — its world position wins over x/y
 * @property {number} [rate] playback rate, 1 by default: 1.1 — a tone higher and shorter (vary a repeated effect)
 */

/** @satisfies {Record<string, any>} */
const Sound3D = {
    CHANNELS: ['sfx', 'music', 'ambience'],
    BED_KEEP: 4,             // decoded beds kept for a quick return (a fight and back), the rest let go
    FADE: 0.03,              // s: time constant of volume changes and of the fade on stop() — no clicks

    /** @type {AudioContext | null} */
    ctx: null,
    /** @type {GainNode | null} */
    master: null,
    /** @type {Record<string, GainNode>} */
    buses: {},
    /** @type {Map<string, Promise<AudioBuffer | null>>} */
    buffers: new Map(),
    /** @type {Set<SoundHandle>} */
    playing: new Set(),
    /** @type {{ x: number, y: number, h: number, azimuth: number } | null} */
    listener: null,          // where sounds are heard from; null — no camera yet: no fading
    muted: false,
    /** @type {Record<string, SoundHandle | null>} the beds: music, ambience */
    _beds: {},
    /** @type {string[]} the beds' files, newest last: their decoded copies are kept BED_KEEP deep */
    _bedFiles: [],
    /** @type {WeakMap<AudioBuffer, number[]>} a looped buffer's sound without the encoder's silence */
    _bounds: new WeakMap(),
    _warned: false,

    cfg() {
        const U = 'undefined';
        return {
            master: typeof AUDIO_MASTER_VOLUME !== U ? AUDIO_MASTER_VOLUME : 0.8,
            music: typeof AUDIO_MUSIC_VOLUME !== U ? AUDIO_MUSIC_VOLUME : 0.6,
            ambience: typeof AUDIO_AMBIENCE_VOLUME !== U ? AUDIO_AMBIENCE_VOLUME : 0.7,
            sfx: typeof AUDIO_SFX_VOLUME !== U ? AUDIO_SFX_VOLUME : 1,
            min: typeof AUDIO_FALLOFF_MIN !== U ? AUDIO_FALLOFF_MIN : 150,
            max: typeof AUDIO_FALLOFF_MAX !== U ? AUDIO_FALLOFF_MAX : 1024,
            pan: typeof AUDIO_PAN !== U ? AUDIO_PAN : 0.7,
        };
    },

    // The audio context and the mixer: source -> handle gain -> pan -> channel bus -> master.
    // Created by the first play() or load(); false — the browser has no Web Audio.
    init() {
        if (this.ctx) return true;
        const Ctx = typeof AudioContext !== 'undefined' ? AudioContext : /** @type {any} */ (window).webkitAudioContext;
        try {
            this.ctx = Ctx ? new Ctx() : null;
        } catch (e) {
            this.ctx = null;
        }
        if (!this.ctx) {
            if (!this._warned) console.warn('Sound3D: Web Audio недоступен — игра без звука');
            this._warned = true;
            return false;
        }
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
        for (const name of this.CHANNELS) {
            this.buses[name] = this.ctx.createGain();
            this.buses[name].connect(this.master);
        }
        this.applyConstants();

        // Autoplay policy: the context runs only after a user gesture.
        const unlock = () => { if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume().catch(() => {}); };
        for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, unlock, true);
        // A hidden tab is silent: the frame loop is stopped there anyway.
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.ctx.suspend().catch(() => {});
            else this.ctx.resume().catch(() => {});
        });
        return true;
    },

    // Volumes from AUDIO_* (the editor — live) and the mute flag.
    applyConstants() {
        if (!this.ctx) return;
        const c = this.cfg(), unit = (v) => Math.max(0, Math.min(1, Number(v) || 0));
        this.master.gain.value = this.muted ? 0 : unit(c.master);
        this.buses.music.gain.value = unit(c.music);
        this.buses.ambience.gain.value = unit(c.ambience);
        this.buses.sfx.gain.value = unit(c.sfx);
    },

    setMuted(on) {
        this.muted = !!on;
        this.applyConstants();
    },

    // The decoded file, once per path; missing or broken — null and a warning.
    /** @param {string} src @returns {Promise<AudioBuffer | null>} */
    load(src) {
        let p = this.buffers.get(src);
        if (!p) {
            p = !this.init() ? Promise.resolve(null) : fetch(src)
                .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
                .then(data => this.ctx.decodeAudioData(data))
                .catch((e) => {
                    console.warn('Sound3D: не загрузился звук ' + src + ' — ' + ((e && e.message) || e));
                    return null;
                });
            this.buffers.set(src, p);
        }
        return p;
    },

    /** @param {string} src @param {SoundOptions} [opts] @returns {SoundHandle} */
    play(src, opts) {
        const handle = new SoundHandle(src, opts || {});
        this.playing.add(handle);
        this.load(src).then((buffer) => {
            if (buffer && handle.playing) handle._start(buffer);
            else handle.stop();
        });
        return handle;
    },

    // The background track: looped, on the 'music' channel, crossfades over the previous one.
    // music(null) — silence (fading out). The same track again keeps playing.
    /** @param {string | null} src @param {SoundOptions} [opts] @returns {SoundHandle | null} */
    music(src, opts) {
        return this.bed('music', src, opts);
    },

    // The place's looped bed under the music (a cave, a tavern, the wind), the 'ambience' channel.
    /** @param {string | null} src @param {SoundOptions} [opts] @returns {SoundHandle | null} */
    ambience(src, opts) {
        return this.bed('ambience', src, opts);
    },

    /** @param {string} slot @param {string | null} src @param {SoundOptions} [opts] @returns {SoundHandle | null} */
    bed(slot, src, opts) {
        const cur = this._beds[slot] || null, o = opts || {};
        const gap = Number.isFinite(o.loopGap) && o.loopGap > 0 ? o.loopGap : 0;
        if (cur && cur.playing && cur.src === src && cur.loopGap === gap) {
            if (o.volume != null) cur.setVolume(o.volume);
            return cur;
        }
        const fade = o.fade == null ? 1.5 : Math.max(0, Number(o.fade) || 0);
        if (cur) cur.stop(fade);
        const h = this._beds[slot] = src ? this.play(src, Object.assign({}, o, { loop: true, channel: slot, fadeIn: fade })) : null;
        if (src) {
            this._bedFiles = this._bedFiles.filter(x => x !== src).concat(src);
            // a decoded minute of stereo is ~20 MB: the oldest beds no one plays are let go
            while (this._bedFiles.length > this.BED_KEEP) {
                const old = this._bedFiles.shift();
                if (![...this.playing].some(x => x.src === old)) this.buffers.delete(old);
            }
        }
        return h;
    },

    // Where a looped buffer's sound starts and ends (s): the near-silence an MP3 encoder pads at
    // both ends cut off, so the loop has no gap at its seam. Looks at most 0.25 s in from each end.
    /** @param {AudioBuffer} b @returns {number[]} */
    loopBounds(b) {
        let r = this._bounds.get(b);
        if (r) return r;
        const n = b.length, lim = Math.min(Math.floor(b.sampleRate * 0.25), Math.floor(n / 4)), chans = [];
        for (let c = 0; c < b.numberOfChannels; c++) chans.push(b.getChannelData(c));
        const loud = (i) => chans.some(d => Math.abs(d[i]) > 0.0008);
        let a = 0, e = n - 1;
        while (a < lim && !loud(a)) a++;
        while (e > n - 1 - lim && !loud(e)) e--;
        r = a >= lim && e <= n - 1 - lim ? [0, n / b.sampleRate] : [a / b.sampleRate, (e + 1) / b.sampleRate];
        this._bounds.set(b, r);
        return r;
    },

    stopAll() {
        for (const handle of [...this.playing]) handle.stop();
    },

    // Every frame, before the render: the listener stands WHERE THE CAMERA IS (not where it
    // looks), so moving away makes a sound quieter and merely turning around does not silence
    // it. camera — a CameraController; cam.position is the world point: x, height, map y.
    /** @param {CameraController | null} camera */
    update(camera) {
        if (camera && camera.cam) {
            const p = camera.cam.position;
            const l = this.listener || (this.listener = { x: 0, y: 0, h: 0, azimuth: 0 });
            l.x = p.x;
            l.y = p.z;
            l.h = p.y;
            l.azimuth = camera.azimuth;
        }
        if (!this.ctx || !this.listener) return;
        const c = this.cfg();
        for (const handle of this.playing) if (handle.at && handle.gain) handle._place(c, false);
    },

    // --- Distance and pan math (no audio — tests/sound.test.mjs) ----------------------

    // source and listener — world points { x, y (map px), h (height) }; the listener also
    // carries the camera azimuth. The distance is the straight 3D one, so the audible region is
    // a SPHERE of radius `max` around the source — that is what the editor draws around a
    // selected object.
    // `min` px — the flat core: full volume within it, then linearly down to 0 at `max` px.
    // A core AT LEAST as big as the audible radius (a quiet sound in a world with a wide
    // AUDIO_FALLOFF_MIN) leaves no room to fade, so it becomes 0 — the sound fades from the
    // source outward instead of jumping to silence at the edge.
    // Pan: −1 (left) … 1 (right) by the screen side, taken on the map plane, no wider than
    // `width`, and none right at the listener (no flip when a source passes through the
    // center) — "right on the screen" is (−sin az, cos az).
    spatial(source, listener, min, max, width) {
        const dx = source.x - listener.x, dy = source.y - listener.y, dh = (source.h || 0) - (listener.h || 0);
        const d = Math.hypot(dx, dy, dh), flat = Math.hypot(dx, dy);
        const far = Math.max(0, max), near = min < far ? Math.max(0, min) : 0;
        const gain = d <= near ? 1 : far > near ? Math.max(0, (far - d) / (far - near)) : 0;
        const az = listener.azimuth || 0;
        const side = flat > 0 ? (-dx * Math.sin(az) + dy * Math.cos(az)) / flat : 0;
        return { gain, pan: side * Math.min(1, d / Math.max(1, near || far)) * width };
    },
};

// One started sound: what play() returns.
class SoundHandle {
    /** @param {string} src @param {SoundOptions} opts */
    constructor(src, opts) {
        this.src = src;
        this.channel = opts.channel === 'music' || opts.channel === 'ambience' ? opts.channel : 'sfx';
        this.fadeIn = Number(opts.fadeIn) > 0 ? Number(opts.fadeIn) : 0;
        this.loop = !!opts.loop;
        this.loopGap = this.loop && Number.isFinite(opts.loopGap) ? Math.max(0, opts.loopGap) : 0;
        this.volume = opts.volume == null ? 1 : Math.max(0, Math.min(1, Number(opts.volume) || 0));
        /** @type {{ x: number, y: number, h?: number } | null} */
        this.at = opts.at || (opts.x != null && opts.y != null ? { x: Number(opts.x) || 0, y: Number(opts.y) || 0, h: 0 } : null);
        this.falloffMin = Number(opts.falloffMin) > 0 ? Number(opts.falloffMin) : 0;   // 0 — AUDIO_FALLOFF_MIN
        this.falloffMax = Number(opts.falloffMax) > 0 ? Number(opts.falloffMax) : 0;   // 0 — AUDIO_FALLOFF_MAX
        /** @type {BABYLON.AbstractMesh | null} */
        this.node = opts.node || null;     // the mesh the sound sits on: its world position wins over at.x/y
        this.rate = Number(opts.rate) > 0 ? Math.max(0.25, Math.min(4, Number(opts.rate))) : 1;
        this.playing = true;     // until stop() or the end of a sound that is not looped
        /** @type {AudioBufferSourceNode | null} */
        this.source = null;
        /** @type {GainNode | null} */
        this.gain = null;
        /** @type {StereoPannerNode | null} */
        this.panner = null;
        this._level = -1;        // what the nodes were last told: a still sound schedules nothing
        this._pan = 0;
    }

    /** @param {AudioBuffer} buffer */
    _start(buffer) {
        const ctx = Sound3D.ctx;
        this.gain = ctx.createGain();
        /** @type {AudioNode} */
        let out = this.gain;
        if (this.at && ctx.createStereoPanner) {
            this.panner = ctx.createStereoPanner();
            out.connect(this.panner);
            out = this.panner;
        }
        out.connect(Sound3D.buses[this.channel]);
        this._place(Sound3D.cfg(), true);
        if (this.fadeIn) {
            const g = this.gain.gain, t = ctx.currentTime;
            g.cancelScheduledValues(t);
            g.setValueAtTime(0, t);
            g.linearRampToValueAtTime(this._level, t + this.fadeIn);
        }
        this._playBuffer(buffer, ctx.currentTime);
    }

    /** @param {AudioBuffer} buffer @param {number} when */
    _playBuffer(buffer, when) {
        const ctx = Sound3D.ctx;
        const source = this.source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = this.loop && this.loopGap === 0;
        source.playbackRate.value = this.rate;
        source.connect(this.gain);
        let from = 0;
        if (source.loop) {
            const [a, e] = Sound3D.loopBounds(buffer);
            if (e - a > 0.5) { source.loopStart = a; source.loopEnd = e; from = a; }
        }
        const start = Math.max(when, ctx.currentTime);
        source.onended = () => {
            source.disconnect();
            if (this.playing && this.loopGap > 0) {
                this._playBuffer(buffer, start + buffer.duration / this.rate + this.loopGap);
            } else {
                this.playing = false;
                Sound3D.playing.delete(this);
                this.gain.disconnect();
                this.panner?.disconnect();
                this.source = this.gain = this.panner = null;
            }
        };
        source.start(start, from);
    }

    // Where the sound stands, in world px: the node's own position when it has one (a location
    // object's mesh — it already sits on the terrain), otherwise the given map point.
    where() {
        const n = this.node;
        if (n && !n.isDisposed()) return { x: n.position.x, y: n.position.z, h: n.position.y };
        return { x: this.at.x, y: this.at.y, h: Number(this.at.h) || 0 };
    }

    // Volume × distance -> the gain node, the side -> the panner; now — at once (the start).
    _place(c, now) {
        let level = this.volume, pan = 0;
        const l = Sound3D.listener;
        if (this.at && l) {
            const s = Sound3D.spatial(this.where(), l, this.falloffMin || c.min, this.falloffMax || c.max, c.pan);
            level *= s.gain;
            pan = s.pan;
        }
        if (!now && Math.abs(level - this._level) < 0.002 && Math.abs(pan - this._pan) < 0.002) return;
        this._level = level;
        this._pan = pan;
        const t = Sound3D.ctx.currentTime;
        if (now) {
            this.gain.gain.value = level;
            if (this.panner) this.panner.pan.value = pan;
        } else {
            this.gain.gain.setTargetAtTime(level, t, Sound3D.FADE);
            if (this.panner) this.panner.pan.setTargetAtTime(pan, t, Sound3D.FADE);
        }
    }

    setVolume(v) {
        const volume = Math.max(0, Math.min(1, Number(v) || 0));
        if (volume === this.volume) return this;
        this.volume = volume;
        if (this.gain) this._place(Sound3D.cfg(), false);
        return this;
    }

    // A short fade instead of a cut: a wave stopped mid-swing clicks. fade (s) — a long one (a bed
    // giving way to the next).
    stop(fade) {
        if (!this.playing) return;
        this.playing = false;
        Sound3D.playing.delete(this);
        const source = this.source, ctx = Sound3D.ctx;
        if (!source || !ctx) return;
        const g = this.gain.gain, t = ctx.currentTime, f = Number(fade) > 0 ? Number(fade) : 0;
        if (f) {
            g.cancelScheduledValues(t);
            g.setValueAtTime(g.value, t);
            g.linearRampToValueAtTime(0, t + f);
        } else g.setTargetAtTime(0, t, Sound3D.FADE);
        try { source.stop(t + (f || Sound3D.FADE * 5) + 0.05); } catch (e) { /* ended by itself */ }
    }
}
