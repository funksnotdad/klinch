// Flipbook3D.js — VFX as a sheet of frames (2026-11-25): an effect put together in Arcadia Effects, its atlas played
// on an upright quad that turns to the camera. The quad grows from its foot (the mesh's origin), lies over what is
// behind or adds its light to it (no depth write, no fog), it answers no picks.

/** The sheets: frames go left to right, top to bottom; foot — px of a frame below the ground line. */
const FLIPBOOKS = {
    // ../Arcadia-Effects-main, library/Campfire.json, out of the Brackeys VFX bundle (CC0)
    campfire: { src: 'assets/vfx/campfire.webp', cols: 8, rows: 6, frames: 48, fps: 24, w: 168, h: 234, foot: 14 }
};

/** @satisfies {Record<string, any>} */
const Flipbook3D = {
    // o: { height (cm, of the whole frame), x, y, z, phase 0..1, fps, mirror, alpha, add }
    make(scene, id, o) {
        const b = FLIPBOOKS[id], tex = new BABYLON.Texture(b.src, scene), m = new BABYLON.StandardMaterial('flipbook-' + id, scene);
        tex.wrapU = tex.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
        tex.hasAlpha = true;
        tex.uScale = (o.mirror ? -1 : 1) / b.cols;
        tex.vScale = 1 / b.rows;
        m.disableLighting = true;
        m.diffuseColor = m.specularColor = m.emissiveColor = new BABYLON.Color3(0, 0, 0);
        m.emissiveTexture = m.opacityTexture = tex;
        m.alpha = o.alpha != null ? o.alpha : 1;
        m.alphaMode = o.add ? BABYLON.Engine.ALPHA_ADD : BABYLON.Engine.ALPHA_COMBINE;
        m.backFaceCulling = false;
        m.disableDepthWrite = true;
        const h = o.height, w = h * b.w / b.h, mesh = BABYLON.MeshBuilder.CreatePlane('flipbook-' + id, { width: w, height: h }, scene);
        mesh.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, h / 2 - h * b.foot / b.h, 0));
        mesh.material = m;
        mesh.position.set(o.x, o.y, o.z);
        mesh.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
        mesh.isPickable = mesh.applyFog = false;
        const q = { mesh, tex, b, fps: o.fps || b.fps, mirror: !!o.mirror, t: (o.phase || 0) * b.frames / (o.fps || b.fps), at: -1 };
        this.step(q, 0);
        return q;
    },

    step(q, dt) {
        q.t += dt;
        const b = q.b, k = Math.floor(q.t * q.fps) % b.frames;
        if (k === q.at) return;
        q.at = k;
        q.tex.uOffset = (k % b.cols + (q.mirror ? 1 : 0)) / b.cols;
        q.tex.vOffset = 1 - (Math.floor(k / b.cols) + 1) / b.rows;
    }
};
