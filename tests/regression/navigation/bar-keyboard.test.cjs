'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const {chromium} = require(require.resolve('@playwright/test', {
    paths: [root, path.resolve(root, '../scholasticad-engineering')]
}));
const php = process.env.SCHAD_PHP || 'C:/xampp/php/php.exe';
const host = 'http://127.0.0.1';

const launch = () => chromium.launch({channel: 'chrome', headless: !process.env.SCHAD_HEADED,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']});

async function boot(browser) {
    // The laboratory of the reliefs has its command only where the server switches it on.
    const html = execFileSync(php, ['index.php'], {cwd: root, maxBuffer: 5e6,
        env: {...process.env, SCHOLASTICAD_DEPTH_RELIEF_ALPHA: '1'}});
    const page = await browser.newPage({viewport: {width: 1366, height: 768}, locale: 'it-IT'});
    page.setDefaultTimeout(20_000);
    page.errors = [];
    page.on('pageerror', error => page.errors.push(String(error)));
    await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== host) return route.abort();
        if (url.pathname === '/index.php') {
            return route.fulfill({body: html, contentType: 'text/html; charset=utf-8'});
        }
        const file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
            return route.fulfill({status: 404});
        }
        return route.fulfill({path: file});
    });
    await page.goto(host + '/index.php', {timeout: 40_000});
    await page.waitForFunction(() => {
        window.main = window.angular?.element(document.getElementById('main')).scope();
        const canvas = main?.renderer?.domElement;
        if (!canvas || !main.transformer || !main.history || !main.loadedFonts?.['lato-regular']) return false;
        const {x, y, width, height} = canvas.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === canvas;
    }, null, {timeout: 40_000});
    await page.evaluate(() => {
        // Nobody looks at the scene here. Without drawing it every key is quicker.
        main.renderer.render = (scene, camera) => {
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
        };
        // The clicks that a person can cause, with the mouse or with the keyboard.
        window.clicks = [];
        addEventListener('click', event => { if (event.isTrusted) clicks.push(event.target); }, true);
        window.pressed = selector => clicks.filter(target => target.closest(selector)).length;
        // The links that leave the CAD: their address is kept, and the CAD stays open.
        window.left = [];
        addEventListener('click', event => {
            const link = event.target.closest('a[href]');
            if (!link || event.defaultPrevented || link.protocol === 'javascript:') return;
            event.preventDefault();
            left.push(link.href);
        });
        // One solid, at the second step of History: there is something to undo.
        main.history = {states: [], actualState: -1};
        main.initHistory(true, undefined, {commitImmediately: true});
        main.$apply(() => { main.addCube(); });
        main.initHistory(undefined, undefined, {commitImmediately: true});
    });
    return page;
}

const pressed = (page, selector) => page.evaluate(selector => pressed(selector), selector);

// Moves with Tab, as a person without a mouse does, until the command has the focus.
async function tabTo(page, selector) {
    for (let stop = 0; stop < 130; stop++) {
        if (await page.evaluate(selector => document.activeElement.matches(selector), selector)) return;
        await page.keyboard.press('Tab');
    }
    assert.fail(`Tab does not reach ${selector}`);
}

test('Enter presses the command of the bars that has the focus', {timeout: 150_000}, async t => {
    const browser = await launch();
    t.after(() => browser.close());
    const page = await boot(browser);
    const questions = [];
    page.on('dialog', dialog => { questions.push(dialog.type()); return dialog.dismiss(); });
    await page.evaluate(() => main.$apply(() => {
        // Sharing shows its command only after the password.
        main.shareAccess = {enabled: true, unlocked: true, sessionPassword: 'test'};
        main.$broadcast('$$rebind::mainBurp');
    }));

    const solids = count => () => page.waitForFunction(count => main.sceneObjects.length === count, count);
    const leaves = address => async () => assert.deepEqual(await page.evaluate(() => left.splice(0)), [address]);
    // Esc closes a surface that already has the focus.
    const escape = async surface => {
        await page.waitForFunction(surface => document.querySelector(surface).contains(document.activeElement), surface);
        await page.keyboard.press('Escape');
    };
    const opens = (surface, close = escape) => async () => {
        await page.locator(surface).waitFor();
        await close(surface);
        await page.locator(surface).waitFor({state: 'hidden'});
    };
    const window = opens('.modal');
    // Every command of the bars that answers to a click: what it does and, with no mouse, how to come back.
    const commands = [
        ['the brand', '.header-brand-mark', leaves(host + '/')],
        ['the name of the CAD', '.navbar-brand', leaves(host + '/')],
        ['Undo', '.undo-icon', solids(0)],
        ['Redo', '.redo-icon', solids(1)],
        ['New', '.new-project-icon', async () => assert.deepEqual(questions, ['confirm'])],
        ['Settings', '.preferences-icon', window],
        ['Save in the browser', '.save-local-icon', () => page.locator('#toast-container .toast-success').waitFor()],
        ['Save and export', '.export-icon', window],
        ['Share', '.share-icon', window],
        ['Full screen', '.fullscreen-icon', () => page.waitForFunction(() => !!document.fullscreenElement && main.fullscreen)],
        ['Leave full screen', '.fullscreen-exit-icon', () => page.waitForFunction(() => !document.fullscreenElement && !main.fullscreen)],
        ['Journal', '.journal-icon', opens('#project-journal-panel.on', async () => {
            await tabTo(page, '#project-journal-panel .close');
            await page.keyboard.press('Space');
        })],
        ['Go to Schola Fabra', '.scholafabra-link', leaves('https://scholafabra.com/')],
        ['Open / import', '[ng-click="importProject()"]', window],
        ['Arches', '[data-open-arch]', opens('#arch-workspace')],
        ['Line', '[data-open-line]', opens('#line-workspace')],
        ['Hi-Storia', '[data-open-wiring]', opens('#wiring-workspace')],
        ['Colour relief', '#open-vector-relief', opens('#vector-relief-panel')],
        ['The laboratory of the reliefs', '#open-depth-relief-alpha', leaves(host + '/labs/depth-relief/?lang=it')],
        // These two answer to the key by themselves, with no click.
        ['Work in pairs', '#collaboration-header-command', window],
        ['Classroom', '#scholasticad-classroom-header-command', window]
    ];
    for (const [name, selector, effect] of commands) {
        await t.test(name, async () => {
            await tabTo(page, selector);
            const before = await pressed(page, selector);
            await page.keyboard.press('Enter');
            const own = await page.evaluate(selector => document.querySelector(selector).hasAttribute('ng-keydown'), selector);
            if (!own) assert.equal(await pressed(page, selector), before + 1, 'Enter reaches the command');
            await effect();
        });
    }

    await t.test('the key that closes a panel, still held down, does not open it again', async () => {
        const relief = '#open-vector-relief';
        await tabTo(page, relief);
        const before = await pressed(page, relief);
        await page.keyboard.press('Enter');
        await tabTo(page, '#vector-relief-panel [ng-click="closeRelief()"]');
        await page.keyboard.down('Enter');
        await page.waitForFunction(relief => document.activeElement.matches(relief), relief);
        for (let time = 0; time < 5; time++) await page.keyboard.down('Enter');
        await page.keyboard.up('Enter');
        assert.equal(await pressed(page, relief), before + 1);
    });

    await t.test('a command scrolled away by Space answers too', async () => {
        await tabTo(page, '[ng-click="importProject()"]');
        await page.keyboard.press('Space');
        await page.waitForFunction(() => document.activeElement.getBoundingClientRect().bottom <
            document.getElementById('sidebar').getBoundingClientRect().top);
        await page.keyboard.press('Enter');
        await window();
    });

    await t.test('a command answers under a notice too', async () => {
        await page.evaluate(() => {
            toastr.remove();
            toastr.info('A notice over the link.', '', {timeOut: 0});
        });
        await tabTo(page, '.scholafabra-link');
        await page.waitForFunction(() => {
            const {x, y, width, height} = document.querySelector('.scholafabra-link').getBoundingClientRect();
            return !!document.elementFromPoint(x + width / 2, y + height / 2)?.closest('#toast-container');
        });
        const before = await pressed(page, '.scholafabra-link');
        await page.keyboard.press('Enter');
        assert.equal(await pressed(page, '.scholafabra-link'), before + 1);
        await page.evaluate(() => toastr.remove());
    });

    await t.test('no command is left out of the list', async () => {
        assert.deepEqual(await page.evaluate(known => [...document.querySelectorAll('.navbar a, .navbar button, #sidebar .but')]
            .filter(command => command.offsetParent && !command.disabled && command.matches('[ng-click], [target], [href^="."]'))
            .filter(command => !known.some(selector => command.matches(selector)))
            .map(command => command.className), commands.map(([, selector]) => selector)), []);
    });
    assert.deepEqual(page.errors, []);
});

test('everywhere else Enter presses nothing', {timeout: 150_000}, async t => {
    const browser = await launch();
    t.after(() => browser.close());
    const page = await boot(browser);
    const total = () => page.evaluate(() => clicks.length);
    const nothing = async (key, message) => {
        const before = await total();
        await page.keyboard.press(key);
        assert.equal(await total(), before, message);
    };

    await t.test('Undo that is off does not drop the selection', async () => {
        await page.evaluate(() => {
            main.history = {states: [], actualState: -1};
            main.initHistory(true, undefined, {commitImmediately: true});
            main.$apply(() => {
                main.selectedObjects = [main.sceneObjects[0]];
                main.selectObjects();
                main.$broadcast('$$rebind::historyBurp');
            });
        });
        await tabTo(page, '.undo-icon.disabled');
        await nothing('Enter', 'a command that is off');
        // Undo answers after a moment.
        await page.waitForTimeout(100);
        assert.equal(await page.evaluate(() => main.selectedObjects.length), 1);
    });

    await t.test('Shift, Ctrl and Alt make another key of it', async () => {
        await tabTo(page, '.save-local-icon');
        for (const key of ['Shift', 'Control', 'Alt', 'Meta']) await nothing(key + '+Enter', key);
    });

    await t.test('a command under an open surface stays still', async () => {
        const covers = {
            'the journal': ['.journal-icon', on => main.$apply(() => { if (on) main.openProjectJournal(); else main.closeProjectJournal(); })],
            'a long operation': ['.new-project-icon', on => main.$apply(() => { main.booling = on; main.$broadcast('$$rebind::overlaysBurp'); })]
        };
        for (const [name, [selector, cover]] of Object.entries(covers)) {
            await page.evaluate(cover, true);
            await tabTo(page, selector);
            await page.waitForFunction(selector => {
                const {x, y, width, height} = document.querySelector(selector).getBoundingClientRect();
                return !document.elementFromPoint(x + width / 2, y + height / 2)?.closest('.navbar');
            }, selector);
            await nothing('Enter', name);
            await page.evaluate(cover, false);
        }
    });

    await t.test('a field keeps the focus and what was written', async () => {
        await tabTo(page, '.prname');
        await page.keyboard.type('Ponte');
        await nothing('Enter', 'the name of the project');
        assert.equal(await page.evaluate(() => document.activeElement.matches('.prname') && document.activeElement.value), 'Ponte');
    });

    // The scene keeps the focus where it was. These steps need the mouse.
    await t.test('who works with the mouse does not repeat the last command', async () => {
        const middle = async selector => {
            // Tab may have scrolled the column.
            await page.locator(selector).scrollIntoViewIfNeeded();
            const {x, y, width, height} = await page.locator(selector).boundingBox();
            return [x + width / 2, y + height / 2];
        };
        const [x, y] = [420, 600], cube = await middle('[ng-addgeometry-on-click=cube]');
        const work = {
            'a click in the scene': () => page.mouse.click(x, y),
            'a turn of the view': async () => {
                await page.mouse.move(x, y);
                await page.mouse.down();
                await page.mouse.move(x + 80, y - 40, {steps: 4});
                await page.mouse.up();
            },
            'a solid taken from the column': async () => {
                await page.mouse.click(...cube);
                await page.mouse.move(x + 200, y - 120, {steps: 3});
                await page.mouse.down();
                await page.mouse.up();
            }
        };
        for (const [name, act] of Object.entries(work)) {
            await page.mouse.click(...await middle('.save-local-icon'));
            await act();
            const saves = await pressed(page, '.save-local-icon');
            await page.keyboard.press('Enter');
            assert.equal(await pressed(page, '.save-local-icon'), saves, name);
        }
        assert.equal(await page.evaluate(() => main.sceneObjects.length), 2);
    });

    // The only case that was different: Classroom and Work in pairs, which answer to the key by themselves.
    await t.test('nor opens again the window that they have closed', async () => {
        await page.locator('#scholasticad-classroom-header-command').click();
        await page.locator('.modal-footer button').click();
        await page.locator('.modal-dialog').waitFor({state: 'detached'});
        await page.waitForFunction(() => document.activeElement.id === 'scholasticad-classroom-header-command');
        await page.mouse.click(420, 600);
        await page.keyboard.press('Enter');
        // The window needs a moment to appear.
        await page.waitForTimeout(500);
        assert.equal(await page.locator('.modal-dialog').count(), 0);
    });
    assert.deepEqual(page.errors, []);
});
