// main.js — entry point: 3D engine -> dungeon level (Levels.js, Dungeon3D) -> the hero's
// first-person eye (FirstPerson) -> frame loop. window.app = { dungeon, hero } — for the console
// and tools/capture.mjs; window.__GAME__.ready — the first frame can be captured.
// The kit's outdoor sample (Location3D + CameraController + Game.js) stays for the editor.

function updateLoadingProgress(percent) {
    const bar = /** @type {HTMLElement | null} */ (document.querySelector('.loading-progress'));
    if (bar) bar.style.width = percent + '%';
}

// The loading screen goes away when the location is ready.
function hideLoader() {
    updateLoadingProgress(100);
    setTimeout(() => {
        const screen = document.getElementById('loading-screen');
        if (screen) screen.style.display = 'none';
    }, 300);
}

function showBootError(text) {
    console.error(text);
    const el = document.querySelector('.loading-text');
    if (el) el.textContent = text;
}

function startGame() {
    if (window.app) return;                 // guard against a repeated start
    if (typeof SimplexNoise === 'undefined') { showBootError('Нет libs/simplex-noise.js'); return; }
    const canvas = /** @type {HTMLCanvasElement} */ (document.getElementById('world3d'));
    updateLoadingProgress(40);
    if (!World3D.init(canvas)) { showBootError('3D недоступен: нет libs/babylon.js или WebGL'); return; }

    // ?scene=game — the game loop of P0 (Кромка ↔ sorties, M05–M07); ?scene=duel — the fight gym
    // «Дистанция» (M18, replaces the M01–M02 duel); ?scene=explore — the exploration gym (M03–M04,
    // layout A); ?scene=hero — the M20 gym: the town with the hero window open and a bag of weapons;
    // no ?scene — the game (a build and run.bat open the page bare); anything else (?scene=hello) — the
    // walkable hello level. ?seed=N — fight seed. ?scene=shaft — the gym of floors (Storeys.js): the
    // fall shaft, three floors, stairs, rungs, a jump, a sluice.
    const params = new URLSearchParams(window.location.search);
    const asked = params.get('scene') || 'game', scene = asked === 'shaft' ? 'explore' : asked;
    if (scene === 'hunger-menu') {
        HungerMenuScene.open(canvas, true).then(view => {
            window.app = { hungerMenu: view };
            const render = () => view.render(Math.min(World3D.engine.getDeltaTime() / 1000, 0.12));
            view.scene.onDisposeObservable.addOnce(() => World3D.engine.stopRenderLoop(render));
            World3D.engine.runRenderLoop(render);
            window.__GAME__ = { ready: true };
            hideLoader();
        }).catch(error => showBootError('Обитель Голода. ' + error.message));
        return;
    }
    if (scene === 'game' || scene === 'hero') {
        UI.init(canvas);
        const game = new KlinchGame({ gym: scene === 'hero' ? 'hero' : '' });
        window.app = Object.assign(window.app || {}, { game });
        Chronicle.init();                   // 2026-12-02 the message log, bottom right
        console.log('Клинч: игра — Кромка.');
        updateLoadingProgress(70);
        let t0 = performance.now();
        World3D.engine.runRenderLoop(() => {
            const now = performance.now(), dt = (now - t0) / 1000;
            t0 = now;
            game.update(Math.min(dt, 0.1));
            if (game.inMenu) game.renderMenu(document.hidden ? 0 : dt);
            else World3D.renderFrame();
        });
        document.addEventListener('visibilitychange', () => { t0 = performance.now(); });
        window.addEventListener('resize', () => {
            if (game.menuView) game.menuView.resize();
            else World3D.resize();
        });
        game.ready.then(() => { hideLoader(); window.__GAME__ = { ready: true, game }; });      // game: for the console and the Browser pane checks
        return;
    }
    // ?scene=brawl — the M19 «Зоны» exchange gym (BB-01), compared with «Дистанция»: the same room.
    const level = scene === 'duel' || scene === 'brawl' ? LEVEL_DUEL : scene === 'explore' ? (asked === 'shaft' ? LEVEL_SHAFT : LEVEL_EXPLORE) : LEVEL_HELLO;
    const dungeon = new Dungeon3D(level);
    const hero = new FirstPerson(dungeon, level.start);
    window.app = { dungeon, hero };
    if (scene === 'duel') {
        UI.init(canvas);
        window.app.fight = new FightScene({ dungeon, hero }, level, { seed: Number(params.get('seed')) || 1 });
    } else if (scene === 'brawl') {
        UI.init(canvas);
        window.app.brawl = new BrawlScene({ dungeon, hero }, level, { seed: Number(params.get('seed')) || 1 });
    } else if (scene === 'explore') {
        UI.init(canvas);
        window.app.explore = new ExploreScene({ dungeon, hero }, level);
    } else {
        hero.attach(canvas);
    }
    const gym = window.app.fight || window.app.brawl || window.app.explore || null;
    if (window.app.brawl || window.app.explore) Chronicle.init();     // the duel gym keeps its own log (and its C)
    console.log('Клинч: сцена «' + level.name + '», ' + dungeon.w + '×' + dungeon.h + ' клеток.');
    updateLoadingProgress(70);

    let last = performance.now();
    World3D.engine.runRenderLoop(() => {
        const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        hero.update(dt);
        if (gym) gym.update(dt);
        dungeon.update(dt);
        Chronicle.tick();
        World3D.renderFrame();
    });
    window.addEventListener('resize', () => World3D.resize());
    dungeon.ready.then(() => {
        hideLoader();
        window.__GAME__ = { ready: true };
    });
}

window.onload = () => startGame();
