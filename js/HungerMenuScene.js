// The menu backdrop and the inspection view share the authored portal and camera.
class HungerMenuScene {
    /** @param {HTMLCanvasElement} canvas */
    static async open(canvas, inspect = false) {
        const scene = new BABYLON.Scene(World3D.engine);
        try {
            return await this.build(scene, canvas, inspect);
        } catch (error) {
            scene.dispose();
            throw error;
        }
    }

    /**
     * @param {BABYLON.Scene} scene
     * @param {HTMLCanvasElement} canvas
     * @param {boolean} inspect
     */
    static async build(scene, canvas, inspect) {
        if (inspect) {
            Object.assign(canvas.style, {
                inset: 'auto', left: '50%', top: '50%', transform: 'translate(-50%, -50%)',
                width: 'min(100vw, 177.77778vh)', height: 'min(100vh, 56.25vw)'
            });
            document.body.style.backgroundColor = '#080a0c';
        }
        const engine = scene.getEngine();
        scene.useRightHandedSystem = true;
        scene.clearColor = new BABYLON.Color4(0.0025, 0.0030, 0.0038, 1);
        scene.ambientColor = new BABYLON.Color3(0, 0, 0);
        const image = scene.imageProcessingConfiguration;
        image.toneMappingEnabled = true;
        image.toneMappingType = BABYLON.ImageProcessingConfiguration.TONEMAPPING_ACES;
        image.exposure = 1.04;
        image.vignetteEnabled = true;
        image.vignetteWeight = 1.03;
        image.vignetteCenterX = 0.21;
        image.vignetteCameraFov = 0.65;
        const env = new BABYLON.HDRCubeTexture('assets/art/hunger-menu-room.hdr', scene, 64, false, true, false, true);
        scene.environmentTexture = env;
        scene.environmentIntensity = inspect ? 0.16 : 0;

        const model = await BABYLON.LoadAssetContainerAsync('assets/models/hunger-menu-v04.glb', scene);
        model.addAllToScene();
        const assembly = new BABYLON.TransformNode('Hunger portal, centimetres', scene);
        assembly.scaling.setAll(100);
        for (const root of model.rootNodes) root.parent = assembly;
        const marker = (name) => {
            const node = scene.getNodeByName(name);
            if (!node) throw new Error('В сборке отсутствует ' + name);
            node.computeWorldMatrix(true);
            return node;
        };
        const position = (name) => marker(name).getWorldMatrix().getTranslation();
        const eyeNode = marker('Menu_Camera_Eye');
        const eye = position('Menu_Camera_Eye');
        const target = position('Menu_Camera_Target');
        const up = position('Menu_Camera_Up').subtract(eye).normalize();
        const camera = new BABYLON.ArcRotateCamera('Камера v04', 0, Math.PI / 2, 400, target.clone(), scene);
        camera.upVector = up;
        const lens = eyeNode.metadata.gltf.extras;
        camera.fov = lens.verticalFov;
        camera.minZ = 3;
        camera.maxZ = 4200;
        camera.setTarget(target.clone());
        camera.setPosition(eye);
        camera.allowUpsideDown = false;
        camera.panningSensibility = 0;
        camera.wheelDeltaPercentage = 0.035;
        camera.angularSensibilityX = camera.angularSensibilityY = 680;
        const home = { alpha: camera.alpha, beta: camera.beta, radius: camera.radius };
        camera.lowerAlphaLimit = home.alpha - 1.10;
        camera.upperAlphaLimit = home.alpha + 1.10;
        camera.lowerBetaLimit = Math.max(0.17, home.beta - 1.14);
        camera.upperBetaLimit = home.beta + 0.045;
        camera.lowerRadiusLimit = home.radius * 0.38;
        camera.upperRadiusLimit = home.radius * 1.48;
        scene.activeCamera = camera;
        if (inspect) camera.attachControl(canvas, true);
        const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
        const grain = new BABYLON.GrainPostProcess('Кинозерно', 1, camera,
            BABYLON.Texture.BILINEAR_SAMPLINGMODE, engine);
        grain.samples = Math.min(4, engine.getCaps().maxMSAASamples);
        grain.intensity = 18;
        grain.animated = !motionPreference.matches;

        const pointer = new BABYLON.Vector2();
        const drift = new BABYLON.Vector2();
        const right = BABYLON.Vector3.Cross(target.subtract(eye), up).normalize();
        const centerPointer = () => pointer.set(0, 0);
        /** @param {PointerEvent} event */
        const onMove = event => {
            if (event.pointerType === 'touch' || motionPreference.matches) return;
            const x = event.clientX / window.innerWidth * 2 - 1;
            const y = 1 - event.clientY / window.innerHeight * 2;
            pointer.set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
        };
        const reset = () => {
            camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
            camera.inertialPanningX = camera.inertialPanningY = 0;
            centerPointer();
            drift.set(0, 0);
            camera.setTarget(target.clone());
            camera.alpha = home.alpha;
            camera.beta = home.beta;
            camera.radius = home.radius;
        };
        /** @param {KeyboardEvent} event */
        const onKey = event => {
            if (event.code === 'Home') {
                event.preventDefault();
                reset();
            }
        };
        const opaque = model.meshes.filter(m => m.getTotalVertices() && m.material && !m.material.needAlphaBlendingForMesh(m));
        const staticCasters = opaque.filter(m => !m.morphTargetManager && !m.name.startsWith('Бумага в сквозняке |'));
        for (const m of model.meshes) {
            m.receiveShadows = true;
            if (m.name.startsWith('Слюна | нить ')) m.alwaysSelectAsActiveMesh = true;
        }
        /** @type {BABYLON.PBRMaterial[]} */
        const saliva = [];
        for (const mat of scene.materials) {
            if (!(mat instanceof BABYLON.PBRMaterial)) continue;
            mat.maxSimultaneousLights = 4;
            if (mat.name.includes('эмаль и десна')) {
                mat.albedoColor.set(0.94, 0.88, 0.80);
                mat.roughness = 0.80;
                mat.clearCoat.isEnabled = true;
                mat.clearCoat.intensity = 0.60;
                mat.clearCoat.roughness = 0.20;
            }
            if (mat.name.startsWith('Слюна |')) {
                mat.environmentIntensity = 1.12;
                mat.emissiveColor.set(0.026, 0.020, 0.015);
                mat.emissiveIntensity = inspect ? 1 : 0;
                saliva.push(mat);
            }
            if (mat.name.startsWith('Лужица |')) {
                mat.environmentIntensity = 0.85;
                mat.useRadianceOverAlpha = false;
                mat.useSpecularOverAlpha = false;
            }
            if (mat.name.includes('тёсаный графит')) {
                mat.albedoColor.set(0.59, 0.56, 0.53);
                mat.environmentIntensity = 0.46;
                mat.specularIntensity = 0.63;
            }
            if (mat.name.includes('сырость в трещинах')) {
                mat.roughness = (mat.roughness ?? 1) * 0.70;
            }
            if (mat.name.includes('чёрные пятна')) {
                mat.roughness = 0.67;
                mat.environmentIntensity = 1.9;
                mat.specularIntensity = 1.45;
                mat.clearCoat.isEnabled = true;
                mat.clearCoat.intensity = 0.25;
                mat.clearCoat.roughness = 0.36;
                mat.useRadianceOverAlpha = false;
                mat.useSpecularOverAlpha = false;
            }
        }
        const glow = new BABYLON.GlowLayer('Ореол жаровен', scene, { mainTextureRatio: 0.35, blurKernelSize: 28 });
        glow.intensity = 0.64;
        const emberMaterial = scene.getMaterialByName('Тлеющие изломы');
        const hearths = ['L', 'R'].map((side, i) => {
            const socket = marker('Menu_Fire_' + side);
            const p = socket.getWorldMatrix().getTranslation();
            const height = socket.metadata.gltf.extras.flameHeight;
            const power = i ? 151000 : 130000;
            const light = new BABYLON.PointLight('Жаровня ' + side, p.add(new BABYLON.Vector3(0, height * 0.33, 6)), scene);
            light.diffuse.set(1, 0.56, 0.22);
            light.range = i ? 425 : 350;
            light.specular.set(1, 0.52, 0.18);
            light.radius = 12;
            light.intensity = inspect ? power : 0;
            light.shadowMinZ = 9;
            light.shadowMaxZ = 520;
            const shadow = new BABYLON.ShadowGenerator(768, light);
            shadow.usePoissonSampling = true;
            shadow.bias = 0.0025;
            shadow.normalBias = 0.55;
            shadow.setDarkness(0.24);
            for (const mesh of staticCasters) shadow.addShadowCaster(mesh, false);
            const map = shadow.getShadowMap();
            if (map) map.refreshRate = BABYLON.RenderTargetTexture.REFRESHRATE_RENDER_ONCE;

            const reflected = new BABYLON.SpotLight('Отблеск чаши на дубе ' + side,
                p.add(new BABYLON.Vector3(i ? -45 : 45, 9, 54)),
                new BABYLON.Vector3(i ? -0.78 : 0.78, 0.34, -0.43).normalize(), 1.62, 1.6, scene);
            reflected.diffuse.set(1, 0.52, 0.23);
            reflected.specular.set(1, 0.58, 0.22);
            reflected.range = 365;
            reflected.radius = 23;
            reflected.intensity = inspect ? power * 1.23 : 0;
            reflected.includedOnlyMeshes = model.meshes.filter(m => m.name.startsWith('Door Leaf ' + side)
                || /^(Эмаль и дёсны|Слюна|Кисть)/.test(m.name));
            const sheet = Flipbook3D.play(scene, 'hunger-brazier', {
                sheet: { ...FLIPBOOKS.campfire, src: 'assets/vfx/hunger-brazier.png' },
                phase: i * 0.36, fps: i ? 22 : 24, level: 2.75
            });
            const quad = Flipbook3D.quad(scene, sheet, { x: p.x, y: p.y, z: p.z, height });
            quad.name = 'Пламя Arcadia ' + side;
            quad.alphaIndex = 5;
            quad.isVisible = inspect;
            glow.addIncludedOnlyMesh(quad);
            const coals = emberMaterial instanceof BABYLON.PBRMaterial ? emberMaterial.clone('Угли ' + side) : null;
            if (coals) coals.emissiveIntensity = inspect ? 1 : 0;
            return { light, sheet, reflected, power, quad, coals, position: p };
        });
        if (emberMaterial instanceof BABYLON.PBRMaterial) {
            const [left, right] = hearths;
            for (const mesh of model.meshes) {
                if (mesh.material !== emberMaterial) continue;
                mesh.computeWorldMatrix(true);
                const x = mesh.getBoundingInfo().boundingBox.centerWorld.x;
                const nearer = Math.abs(x - left.position.x) < Math.abs(x - right.position.x) ? left : right;
                mesh.material = nearer.coals;
            }
        }
        const spill = model.meshes.find(m => m.name.startsWith('Лужица |'));
        if (spill && spill.material instanceof BABYLON.PBRMaterial) {
            const mirror = new BABYLON.MirrorTexture('Отражение в луже у порога', { ratio: 0.38 }, scene, true);
            mirror.mirrorPlane = new BABYLON.Plane(0, -1, 0, -0.3);
            mirror.level = 0.92;
            mirror.adaptiveBlurKernel = 11;
            mirror.clearColor = scene.clearColor.clone();
            mirror.renderList = model.meshes.filter(m => /^(Door Leaf|Эмаль и дёсны|Жаровня|Слюна)/.test(m.name));
            mirror.renderList.push(...hearths.map(h => h.quad));
            spill.material.reflectionTexture = mirror;
        }
        const animateAir = this.addAir(scene, hearths.map(h => h.position));
        let elapsed = 0;
        const strength = [0, 0];
        /** @param {number} dt @param {readonly number[]} [fireAges] */
        const render = (dt, fireAges) => {
            if (!inspect) {
                if (motionPreference.matches) centerPointer();
                const blend = 1 - Math.exp(-dt * 5.2);
                drift.x += (pointer.x - drift.x) * blend;
                drift.y += (pointer.y - drift.y) * blend;
                // Translating the eye and target together keeps the shot steady
                // while near flagstones move farther than the distant wall.
                camera.target.copyFrom(target)
                    .addInPlace(right.scale(drift.x * 11))
                    .addInPlace(up.scale(drift.y * 6));
            }
            elapsed += dt;
            for (let i = 0; i < hearths.length; i++) {
                const { light, sheet, reflected, power, quad, coals } = hearths[i];
                const age = fireAges?.[i] ?? Infinity;
                const rising = Math.max(0, Math.min(1, age / 0.48));
                const lit = strength[i] = rising * rising * (3 - 2 * rising);
                quad.isVisible = lit > 0;
                quad.visibility = lit;
                if (quad.isVisible) Flipbook3D.step(sheet, dt);
                light.intensity = lit * power * (1 + 0.052 * Math.sin(elapsed * 4.1 + i * 2.3) + 0.031 * Math.sin(elapsed * 8.7 + i));
                reflected.intensity = light.intensity * 1.23;
                if (coals) coals.emissiveIntensity = lit;
            }
            const roomLight = Math.max(...strength);
            scene.environmentIntensity = 0.16 * roomLight;
            for (const mat of saliva) mat.emissiveIntensity = roomLight;
            animateAir(elapsed, strength);
            scene.render();
        };
        const resize = () => {
            World3D.resize();
            const aspect = Math.max(0.01, canvas.clientWidth / Math.max(1, canvas.clientHeight));
            const referenceWidth = aspect / (16 / 9);
            const fit = inspect ? 1 : Math.max(1, 0.43 / referenceWidth);
            const frameWidth = referenceWidth * fit;
            const portrait = inspect ? 0 : Math.max(0, Math.min(1, (1.45 - aspect) / 0.35));
            const cropCenter = (2 * 0.96 - frameWidth - 1) * portrait;
            camera.fov = 2 * Math.atan(Math.tan(lens.verticalFov / 2) * fit);
            camera.unfreezeProjectionMatrix();
            const projection = camera.getProjectionMatrix(true).clone();
            // Offset the projection toward the right brazier while keeping the floor in frame.
            projection.setRowFromFloats(2, projection.m[8] - (2 * lens.shiftX + cropCenter * projection.m[11]) / frameWidth,
                projection.m[9] + 2 * lens.shiftY / fit + portrait * 0.075 * projection.m[11], projection.m[10], projection.m[11]);
            camera.freezeProjectionMatrix(projection);
        };
        resize();
        await scene.whenReadyAsync();
        if (hearths.some(h => !h.sheet.tex.isReady()) || !env.isReady()) {
            throw new Error('Не удалось загрузить карты освещения или пламени');
        }
        for (const clip of model.animationGroups) {
            clip.stop();
            clip.start(true);
        }
        if (inspect) {
            window.addEventListener('keydown', onKey);
            window.addEventListener('resize', resize);
            scene.onDisposeObservable.addOnce(() => {
                window.removeEventListener('keydown', onKey);
                window.removeEventListener('resize', resize);
            });
        } else {
            window.addEventListener('pointermove', onMove, { passive: true });
            document.documentElement.addEventListener('pointerleave', centerPointer);
            window.addEventListener('blur', centerPointer);
            scene.onDisposeObservable.addOnce(() => {
                window.removeEventListener('pointermove', onMove);
                document.documentElement.removeEventListener('pointerleave', centerPointer);
                window.removeEventListener('blur', centerPointer);
            });
        }
        return { scene, camera, reset, render, resize };
    }

    /**
     * @param {BABYLON.Scene} scene
     * @param {BABYLON.Vector3[]} fires
     */
    static addAir(scene, fires) {
        const mote = new BABYLON.DynamicTexture('Светящаяся пылинка', 32, scene, false);
        const ctx = mote.getContext();
        const light = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        light.addColorStop(0, 'rgba(255,255,255,1)');
        light.addColorStop(0.28, 'rgba(255,255,255,0.82)');
        light.addColorStop(0.60, 'rgba(255,255,255,0.20)');
        light.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, 32, 32);
        mote.hasAlpha = true;
        mote.update();

        const systems = fires.map((p, index) => {
            const sparks = new BABYLON.ParticleSystem('Сноп искр ' + (index + 1), 74, scene);
            sparks.particleTexture = mote;
            sparks.emitter = p.add(new BABYLON.Vector3(0, 5, 6));
            sparks.createBoxEmitter(
                new BABYLON.Vector3(-47, 86, -26), new BABYLON.Vector3(51, 166, 38),
                new BABYLON.Vector3(-15, -3, -11), new BABYLON.Vector3(15, 5, 12));
            sparks.minEmitPower = 0.72;
            sparks.maxEmitPower = 1.07;
            sparks.gravity.set(0, -39, 0);
            sparks.billboardMode = BABYLON.ParticleSystem.BILLBOARDMODE_STRETCHED;
            sparks.minLifeTime = 0.75;
            sparks.maxLifeTime = 1.92;
            sparks.minSize = 0.88;
            sparks.maxSize = 1.56;
            sparks.minScaleY = 2.5;
            sparks.maxScaleY = 6.1;
            sparks.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
            sparks.addColorGradient(0, new BABYLON.Color4(1, 0.94, 0.68, 0.95));
            sparks.addColorGradient(0.28, new BABYLON.Color4(1, 0.65, 0.29, 0.88));
            sparks.addColorGradient(0.68, new BABYLON.Color4(0.90, 0.23, 0.055, 0.52));
            sparks.addColorGradient(1, new BABYLON.Color4(0.37, 0.09, 0.022, 0));
            sparks.emitRate = 0;
            sparks.start();

            const dust = new BABYLON.ParticleSystem('Пыль в свете ' + (index + 1), 54, scene);
            dust.particleTexture = mote;
            dust.emitter = p.add(new BABYLON.Vector3(index ? -51 : 48, 3, 92));
            dust.createBoxEmitter(
                new BABYLON.Vector3(-3.2, -2.0, -1.7), new BABYLON.Vector3(4.2, 4.0, 2.7),
                new BABYLON.Vector3(-97, -58, -72), new BABYLON.Vector3(99, 121, 93));
            dust.minEmitPower = 0.45;
            dust.maxEmitPower = 1;
            dust.minLifeTime = 3.8;
            dust.maxLifeTime = 6.7;
            dust.minSize = 0.53;
            dust.maxSize = 1.38;
            dust.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
            dust.addColorGradient(0, new BABYLON.Color4(0.75, 0.56, 0.34, 0));
            dust.addColorGradient(0.26, new BABYLON.Color4(0.84, 0.66, 0.46, 0.29),
                new BABYLON.Color4(0.75, 0.62, 0.46, 0.49));
            dust.addColorGradient(0.73, new BABYLON.Color4(0.78, 0.59, 0.40, 0.18));
            dust.addColorGradient(1, new BABYLON.Color4(0.52, 0.41, 0.32, 0));
            dust.emitRate = 0;
            dust.start();

            return { sparks, dust, ignited: false, emberAt: Infinity, burstAt: Infinity, tailAt: Infinity };
        });

        return (/** @type {number} */ elapsed, /** @type {readonly number[]} */ strength) => {
            for (let i = 0; i < systems.length; i++) {
                const fire = systems[i];
                const lit = strength[i];
                fire.dust.emitRate = 6 * lit;
                let count = 0;
                if (!fire.ignited && lit >= 0.12) {
                    fire.ignited = true;
                    count += 13 + Math.floor(Math.random() * 5);
                    fire.emberAt = elapsed + 0.42;
                    fire.burstAt = elapsed + (i ? 7.98 : 3.61);
                    fire.tailAt = elapsed + 0.21;
                }
                if (elapsed >= fire.emberAt) {
                    count += 1;
                    fire.emberAt = elapsed + 0.37 + Math.random() * 0.48;
                }
                if (elapsed >= fire.burstAt) {
                    count += 16 + Math.floor(Math.random() * 7);
                    fire.tailAt = elapsed + 0.18;
                    fire.burstAt = elapsed + 7.2 + Math.random() * 3.4;
                }
                if (elapsed >= fire.tailAt) {
                    count += 6;
                    fire.tailAt = Infinity;
                }
                if (count) fire.sparks.manualEmitCount = count;
            }
        };
    }
}
