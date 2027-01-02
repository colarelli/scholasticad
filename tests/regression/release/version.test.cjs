'use strict';
// Page, manifest and changelog declare the same version, and the browser does not keep old files. The rules are in docs/versioni.md.

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');

const root = path.resolve(__dirname, '../../..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('includes/version.php');
const [version, date, build] = ['APP_VERSION', 'VERSION_DATE', 'VERSION_BUILD']
    .map(name => source.match(new RegExp(`^define\\('${name}', '([^']*)'\\);`, 'm'))?.[1]);
const day = new Date(date.replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3T00:00:00Z'));

test('the number is MAGGIORE.MINORE.CORREZIONE, with a real day and a build', () => {
    assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
    assert.equal(day.toISOString().slice(0, 10).replaceAll('-', ''), date);
    assert.match(build, /^[1-9]\d*$/);
});

test('the manifest is the one of this version', () => {
    const {version: number, date: written, hash} = JSON.parse(read('version-manifest.json'));
    const expected = createHash('md5').update(version + date + build).digest('hex').slice(0, 8);
    assert.deepEqual([number, written, hash], [version, date, expected], 'Esegui: php generate-manifest.php');
});

test('what is asked for after the page changes address together with its content', () => {
    // Between two versions Ctrl+F5 renews the files of the page, not those that a worker asks for later.
    const names = text => [...text.matchAll(/["']([^"']+\.js)["']/g)].map(([, name]) => name);
    const fingerprints = [...read('index.php').matchAll(/content_hash\(\[([^\]]+)\]\)/g)].map(([, files]) => names(files));
    for (const worker of ['js/workers/manifold-boolean-worker.js', 'js/workers/project-check-worker.js']) {
        const files = fingerprints.find(files => files.includes(worker));
        assert.ok(files, `no fingerprint for ${worker}`);
        const asked = [...read(worker).matchAll(/importScripts\((.+?)\);/g)].flatMap(([, given]) => names(given))
            .map(name => path.posix.join(path.posix.dirname(worker), name));
        assert.ok(asked.length);
        assert.deepEqual(asked.filter(file => !files.includes(file)), [], `missing from the fingerprint of ${worker}`);
    }
});

test('the changelog opens with this version, and no number comes back', () => {
    // What waits for the next version stays above it.
    const titles = [...read('CHANGELOG.md').matchAll(/^## (.+?)\s*$/gm)].map(([, title]) => title);
    const released = titles[0] === 'In arrivo' ? titles.slice(1) : titles;
    const written = day.toLocaleDateString('it-IT', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
    assert.equal(released[0], `${version} · ${written}`);
    const numbers = released.map(title => title.split(' ')[0]);
    const newestFirst = [...new Set(numbers)].sort((a, b) => b.localeCompare(a, 'en', {numeric: true}));
    assert.deepEqual(numbers, newestFirst);
});
