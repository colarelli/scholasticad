'use strict';
// Dopo un caricamento: in linea c'è proprio questa versione?
//   node build/check-online.cjs https://www.scholafabra.com/scholasticad/beta/ [tag o commit]
// Legge soltanto. Le pagine PHP non si possono confrontare da fuori, a parte il numero che dichiarano.

const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const path = require('node:path');

const [address, revision = 'HEAD'] = process.argv.slice(2);
if (!address) {
    console.error('Uso: node build/check-online.cjs <indirizzo> [tag o commit]');
    process.exit(2);
}
const site = new URL(address.endsWith('/') ? address : address + '/');
const git = (...args) => execFileSync('git', args, {cwd: path.resolve(__dirname, '..'), encoding: 'utf8', maxBuffer: 1e8});
// On Windows the text files are uploaded with other line ends, one character more for each line.
const unix = data => Buffer.from(data.toString('latin1').replaceAll('\r\n', '\n'), 'latin1');
const lines = sha => git('cat-file', 'blob', sha).split('\n').length - 1;
const get = (file, options) => fetch(new URL(file, site), {cache: 'no-store', ...options});
const gitHash = data => createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');

async function same({name, sha, size}) {
    const url = encodeURI(name) + '?check=' + Date.now();
    // The fonts are 150 MB: for them the size is enough.
    if (name.startsWith('fonts/')) {
        const response = await get(url, {method: 'HEAD', headers: {'Accept-Encoding': 'identity'}});
        const length = Number(response.headers.get('content-length'));
        return response.ok && (length === size || length === size + lines(sha));
    }
    const response = await get(url);
    if (!response.ok) return false;
    const data = Buffer.from(await response.arrayBuffer());
    return gitHash(data) === sha || gitHash(unix(data)) === sha;
}

(async () => {
    const source = git('show', revision + ':includes/version.php');
    const [version, date, build] = ['APP_VERSION', 'VERSION_DATE', 'VERSION_BUILD']
        .map(name => source.match(new RegExp(`define\\('${name}', '([^']+)'\\)`))[1]);
    const expected = `${version} (${createHash('md5').update(version + date + build).digest('hex').slice(0, 8)})`;
    const declared = info => info ? `${info.version} (${info.hash})` : 'nessuna versione';
    const page = await (await get('')).text();
    const manifest = await (await get('version-manifest.json?check=' + Date.now())).json().catch(() => null);
    const shown = {
        'La pagina (includes/version.php)': declared(JSON.parse(page.match(/appVersionInfo = (\{[^}]+\})/)?.[1] || 'null')),
        'Il manifest (version-manifest.json)': declared(manifest)
    };
    console.log(`${site}\n${revision} è la ${expected}.`);
    for (const [what, value] of Object.entries(shown)) console.log(`${value === expected ? 'ok ' : 'NO '} ${what} dichiara ${value}.`);

    const files = git('ls-tree', '-r', '-l', '-z', revision, '--', 'js', 'css', 'assets', 'lib', 'img', 'fonts')
        .split('\0').filter(Boolean).map(line => {
            const [, sha, size, name] = line.match(/^\S+ \S+ (\S+) +(\S+)\t(.+)$/s);
            return {name, sha, size: Number(size)};
        });
    const wrong = [], waiting = [...files];
    await Promise.all(Array.from({length: 8}, async () => {
        for (let file; (file = waiting.pop());) if (!await same(file)) wrong.push(file.name);
    }));
    console.log(`${wrong.length ? 'NO ' : 'ok '} ${files.length - wrong.length} file su ${files.length} sono quelli di ${revision}.`);
    wrong.sort().forEach(name => console.log('    ' + name));
    if (wrong.length || Object.values(shown).some(value => value !== expected)) process.exitCode = 1;
})().catch(error => {
    console.error('Controllo non riuscito: ' + error.message + (error.cause ? ' (' + error.cause.message + ')' : ''));
    process.exitCode = 1;
});
