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

    const level = LEVEL_HELLO;
    const dungeon = new Dungeon3D(level);
    const hero = new FirstPerson(dungeon, level.start);
    hero.attach(canvas);
    window.app = { dungeon, hero };
    console.log('Клинч: уровень «' + level.name + '», ' + dungeon.w + '×' + dungeon.h + ' клеток.');
    updateLoadingProgress(70);

    let last = performance.now();
    World3D.engine.runRenderLoop(() => {
        const now = performance.now(), dt = (now - last) / 1000;
        last = now;
        hero.update(Math.min(0.1, dt));
        dungeon.update(dt);
        World3D.renderFrame();
    });
    window.addEventListener('resize', () => World3D.resize());
    dungeon.ready.then(() => {
        hideLoader();
        window.__GAME__ = { ready: true };
    });
}

window.onload = () => startGame();
