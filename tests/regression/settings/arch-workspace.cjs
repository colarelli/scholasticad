'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';
const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6});
const mime = {'.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
    '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.webp': 'image/webp'};
const evidence = process.env.SCHAD_ARCH_EVIDENCE;

async function boot(browser, width, height) {
    const page = await browser.newPage({viewport: {width, height}, locale: 'it-IT', acceptDownloads: true});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error' && !/^(Failed to load resource|Permissions policy violation: unload)/.test(message.text())) {
            errors.push(message.text());
        }
    });
    page.errors = errors;
    await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') {
            return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(root + path.sep)) return route.fulfill({status: 404});
        try {
            await fs.access(file);
            return route.fulfill({path: file, contentType: mime[path.extname(file)]});
        } catch {
            return route.fulfill({status: 404});
        }
    });
    await page.goto(host + '/index.php', {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => {
        window.main = window.angular && angular.element(document.getElementById('main')).scope();
        return main?.renderer && main.history.states.length && !document.querySelector('.total')?.classList.contains('hided');
    });
    return page;
}

async function capture(page, name) {
    if (evidence) await page.screenshot({path: path.join(evidence, name + '.png')});
}

async function open(page) {
    await page.locator('[data-open-arch]').click();
    await page.locator('#arch-workspace .arch-preview-3d canvas').waitFor({timeout: 7000});
    await page.locator('#arch-workspace .arch-outline').waitFor();
}

async function scene(page) {
    return page.evaluate(() => ({
        count: main.sceneObjects.length,
        history: main.history.actualState,
        recipe: main.sceneObjects[0]?.geometry.parameters,
        selected: main.selectedObjects.map(mesh => mesh.name)
    }));
}

async function catalog(page, section, size) {
    const gallery = section.locator('.arch-catalog');
    await gallery.locator('summary').click();
    for (const [family, expected] of [['horseshoe', 3], ['round', 3], ['segmental', 2], ['pointed', 3]]) {
        await section.locator(`[data-arch-family=${family}]`).click();
        await gallery.locator('article').first().waitFor();
        assert.equal(await gallery.locator('article').count(), expected);
        for (const img of await gallery.locator('img').all()) {
            await img.scrollIntoViewIfNeeded();
            await img.evaluate(element => element.decode());
            assert.ok(await img.evaluate(element => element.naturalWidth > 200 && element.currentSrc.startsWith(location.origin)));
        }
        assert.ok(await gallery.locator('article a[href^="https://"]').count() >= expected * 2);
        if (family === 'pointed' && size === '1366x768') {
            await gallery.locator('summary').scrollIntoViewIfNeeded();
            await capture(page, 'catalogo-sesto-acuto');
        }
    }
}

async function basic(page, size) {
    const before = await scene(page);
    await open(page);
    const section = page.locator('#arch-workspace');
    const confirm = section.locator('[data-arch-confirm]');
    const span = section.locator('[data-arch-input=span]');
    const polygon = section.locator('.arch-outline');
    const original = await polygon.getAttribute('d');
    await span.fill('');
    assert.ok(await confirm.isDisabled());
    assert.equal(await polygon.getAttribute('d'), original);
    await span.fill('100,5');
    assert.ok(await confirm.isEnabled());
    await span.fill('108,5');
    assert.notEqual(await polygon.getAttribute('d'), original);
    await span.fill('100');
    for (const id of ['round', 'segmental', 'pointed', 'horseshoe']) {
        await section.locator(`[data-arch-family=${id}]`).click();
        assert.ok(await confirm.isEnabled());
        if (id === 'segmental') {
            const rise = section.locator('[data-arch-input=rise]');
            await rise.fill('50');
            assert.ok(await confirm.isDisabled());
            await rise.fill('30,5');
            assert.ok(await confirm.isEnabled());
        }
        if (id === 'pointed') {
            for (const preset of ['low', 'high', 'equilateral']) {
                await section.locator(`[data-arch-preset=${preset}]`).click();
                assert.ok(await confirm.isEnabled());
            }
        }
        const layout = await section.evaluate(element => {
            const actions = element.querySelector('.arch-actions').getBoundingClientRect();
            const views = Array.from(element.querySelectorAll('.arch-card'), card => card.getBoundingClientRect());
            return actions.right <= innerWidth && actions.bottom <= innerHeight &&
                views.every(view => view.right <= innerWidth && view.bottom <= innerHeight && view.width >= 200) &&
                element.querySelector('.arch-body').scrollWidth <= element.querySelector('.arch-body').clientWidth;
        });
        assert.ok(layout, `${size} ${id} layout`);
        await capture(page, `${size}-${id}`);
        await section.locator('[data-arch-layer=dimensions]').check();
        assert.equal(await section.locator('.arch-dimension').count(), id === 'horseshoe' ? 4 : 3);
        assert.equal(await section.locator('.arch-construction').count(), 0);
        await section.locator('[data-arch-layer=construction]').check();
        assert.equal(await section.locator('.arch-guide-circle').count(), id === 'pointed' ? 2 : 1);
        await section.locator('[data-arch-layer=names]').check();
        assert.ok(await section.locator('.arch-names').isVisible());
        await capture(page, `${size}-${id}-layers`);
        await section.locator('[data-arch-layer=dimensions]').uncheck();
        assert.equal(await section.locator('.arch-dimension').count(), 0);
        assert.ok(await section.locator('.arch-names').isVisible());
        await section.locator('[data-arch-layer=construction]').uncheck();
        await section.locator('[data-arch-layer=names]').uncheck();
    }
    await section.locator('.arch-math summary').click();
    assert.match(await section.locator('.arch-math').innerText(), /L² \/ \(8f\) \+ f \/ 2/);
    await section.locator('[data-arch-property=radius]').click();
    assert.ok(await section.locator('.arch-construction .arch-highlight').count() > 0);
    await capture(page, `${size}-formulas`);
    await section.locator('.arch-math summary').click();
    await catalog(page, section, size);
    await section.locator('[data-arch-cancel]').click();
    assert.deepEqual(await scene(page), before);
    assert.equal(await section.isVisible(), false);
    await open(page);
    await confirm.click();
    assert.equal(await section.isVisible(), false);
    const inserted = await scene(page);
    assert.equal(inserted.count, before.count + 1);
    assert.equal(inserted.recipe.family, 'round');
    assert.equal(inserted.history, before.history + 1);
    assert.deepEqual(page.errors, []);
}

async function run() {
    if (evidence) await fs.mkdir(evidence, {recursive: true});
    const browser = await chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
        args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
    try {
        for (const [width, height] of [[1366, 768], [1024, 600]]) {
            const page = await boot(browser, width, height);
            try {
                await basic(page, `${width}x${height}`);
                console.log(`Archi ${width}×${height}: browser checks passed`);
            } catch (error) {
                console.error(page.errors);
                await capture(page, `failure-${width}`);
                throw error;
            } finally {
                await page.close();
            }
        }
    } finally {
        await browser.close();
    }
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
