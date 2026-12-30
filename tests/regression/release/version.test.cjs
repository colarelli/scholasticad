'use strict';
// Page, manifest and changelog declare the same version. The rules are in docs/versioni.md.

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
