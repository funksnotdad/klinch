// Flipbook3D.js — VFX as a sheet of frames (2026-11-25): an effect put together in Arcadia Effects, its atlas played
// on an upright quad that turns to the camera. The quad grows from its foot (the mesh's origin), lies over what is
// behind or adds its light to it (no depth write, no fog), it answers no picks. One played sheet may have many quads
// (the candles of a level): they share its material and its frame.

/** The sheets: frames go left to right, top to bottom; foot — px of a frame below the foot of the flame. */
const FLIPBOOKS = {
    // ../Arcadia-Effects-main, library/Campfire.json and Candle.json, out of the Brackeys VFX bundle (CC0): art/vfx
    campfire: { src: 'assets/vfx/campfire.webp', cols: 8, rows: 6, frames: 48, fps: 24, w: 168, h: 234, foot: 14 },
    candle: { src: 'assets/vfx/candle.webp', cols: 8, rows: 5, frames: 40, fps: 20, w: 112, h: 126, foot: 23 }
};

/** @satisfies {Record<string, any>} */
const Flipbook3D = {
    assetBase: '',          // the level editor's page stands elsewhere: '/'

    /** @type {Record<string, string>} sheets already in memory: every room asks for them anew */
    kept: {},

    // The sheets into memory once, when the game starts; until then (or if it fails) they load from the server.
    preload() {
        return Promise.all(Object.keys(FLIPBOOKS).map(id => fetch(this.assetBase + FLIPBOOKS[id].src)
            .then(r => (r.ok ? r.blob() : Promise.reject(new Error('HTTP ' + r.status))))
            .then(b => { this.kept[id] = URL.createObjectURL(b); })
            .catch(e => console.warn('Flipbook3D: ' + FLIPBOOKS[id].src + ' не загрузился: ' + e.message))));
    },

    // A sheet being played. o: { phase 0..1, fps, mirror, alpha, add, level — its brightness }
    play(scene, id, o) {
        const b = FLIPBOOKS[id], m = new BABYLON.StandardMaterial('flipbook-' + id, scene);
        // a sheet that did not load: no flame rather than the engine's red checks
        const failed = () => { m.alpha = 0; m.emissiveTexture = m.opacityTexture = null; };
        const tex = new BABYLON.Texture(this.kept[id] || this.assetBase + b.src, scene, false, true, BABYLON.Texture.TRILINEAR_SAMPLINGMODE, null, failed);
        tex.wrapU = tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
        tex.hasAlpha = true;
        tex.uScale = (o.mirror ? -1 : 1) / b.cols;
        tex.vScale = 1 / b.rows;
        m.disableLighting = true;
        m.diffuseColor = m.specularColor = m.emissiveColor = new BABYLON.Color3(0, 0, 0);
        m.emissiveTexture = m.opacityTexture = tex;
        tex.level = o.level || 1;
        m.alpha = o.alpha != null ? o.alpha : 1;
        m.alphaMode = o.add ? BABYLON.Engine.ALPHA_ADD : BABYLON.Engine.ALPHA_COMBINE;
        m.backFaceCulling = false;
        m.disableDepthWrite = true;
        const sh = { id, tex, material: m, b, fps: o.fps || b.fps, mirror: !!o.mirror, t: (o.phase || 0) * b.frames / (o.fps || b.fps), at: -1 };
        this.step(sh, 0);
        return sh;
    },

    // A quad with it. o: { height (cm, of the whole frame), x, y, z, lift — the foot over the mesh's origin }
    quad(scene, sh, o) {
        const h = o.height, w = h * sh.b.w / sh.b.h, mesh = BABYLON.MeshBuilder.CreatePlane('flipbook-' + sh.id, { width: w, height: h }, scene);
        mesh.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, h / 2 - h * sh.b.foot / sh.b.h + (o.lift || 0), 0));
        mesh.material = sh.material;
        mesh.position.set(o.x, o.y, o.z);
        mesh.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
        mesh.isPickable = mesh.applyFog = false;
        return mesh;
    },

    // A fire at a point: the fire itself and two lower ones adding to it, each at its own pace, so they never move as
    // one. o: { x, y, z, height, spread } -> sheets, each with its mesh.
    fire(scene, o) {
        const k = o.height / 168, d = k * (o.spread || 1);
        return [[0, 0, 168, 0, 24, 1], [13, 8, -128, 0.37, 27, 0.4], [-14, -6, 138, 0.71, 21, 0.4]].map(([dx, dz, h, phase, fps, alpha], n) => {
            const sh = this.play(scene, 'campfire', { phase, fps, mirror: h < 0, alpha, add: n > 0 });
            return Object.assign(sh, { mesh: this.quad(scene, sh, { height: Math.abs(h) * k, x: o.x + dx * d, y: o.y, z: o.z + dz * d }) });
        });
    },

    step(sh, dt) {
        sh.t += dt;
        const b = sh.b, k = Math.floor(sh.t * sh.fps) % b.frames;
        if (k === sh.at) return;
        sh.at = k;
        sh.tex.uOffset = (k % b.cols + (sh.mirror ? 1 : 0)) / b.cols;
        sh.tex.vOffset = 1 - (Math.floor(k / b.cols) + 1) / b.rows;
    }
};
