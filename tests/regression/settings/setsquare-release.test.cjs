'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const test = require('node:test');
const recipes = require('../../../js/helpers/setsquare-beta/SetSquareCSGRecipes.js');
const root = path.resolve(__dirname,'../../..');
const read = file => fs.readFileSync(path.join(root,file));
const hash = data => createHash('sha256').update(data).digest('hex');

test('release inventories the verified default packet and its root endpoint', () => {
    const deployed=JSON.parse(read('version-manifest.json')).setsquareDefault;
    const manifest=JSON.parse(read('assets/setsquare/default.json'));
    const packet=read('assets/setsquare/default.bin');
    assert.equal(manifest.recipe,JSON.stringify(recipes.creationParameters()));
    assert.equal(packet.byteLength,manifest.bytes);
    assert.equal(hash(packet),manifest.sha256);
    assert.equal(deployed.sha256,manifest.sha256);
    for(const required of ['setsquare-default.php','includes/setsquare-package.php',
        'assets/setsquare/default.json','assets/setsquare/default.bin',...Object.keys(manifest.dependencies)]){
        assert(deployed.files.includes(required),required);
    }
    for(const file of deployed.files)assert(fs.statSync(path.join(root,file)).isFile(),file);
    for(const [file,digest] of Object.entries(manifest.dependencies)){
        const data=read(file);
        assert.equal(hash(file.endsWith('.wasm')?data:data.toString().replaceAll('\r\n','\n')),digest,file);
    }
});
