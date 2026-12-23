// The editor owns the working state. srelief.mjs only handles the portable data.
(() => {
    const moduleURL = labAsset('srelief.mjs');
    const dialog = $('projectDialog');
    const fields = ('preset masks material width base resolution flat bedX bedY bedZ margin printAngle ' +
        'profile10 previewRes10 multiscale backend samBackend09 dtype inputRes vol local graphic grain ' +
        'invert darkSigns bg cleanOn cleanSmooth cleanAdaptive planeSmooth planeScale shadowFill ' +
        'shadowRadius shadowCap shadowMethod cleanScope showCorrection').split(' ');
    const locks = ['lockXY','lockZ'];
    let processing = false;

    function settings() {
        return Object.fromEntries(fields.map(id => [id, $(id).type === 'checkbox' ? checked(id) : val(id)]));
    }

    function capture() {
        return {
            initial, original, sourceName, key, globalNative, multiNative, depthKind, state, selected, mode,
            scaleY, scaleZ, controls:settings(), raster:tex,
            locks:locks.map(id => $(id).getAttribute('aria-pressed') === 'true'),
            advanced:!document.body.classList.contains('student10')
        };
    }

    function validateSettings(core, session) {
        const {check, range} = core;
        for (const id of fields) {
            const field = $(id), value = session.controls[id];
            if (field.type === 'checkbox') {
                check(typeof value === 'boolean');
            } else {
                check(typeof value === 'string' && value.length > 0 && value.length <= 64);
                if (field.tagName === 'SELECT') {
                    check(Array.from(field.options).some(option => option.value === value));
                } else {
                    range(Number(value), +field.min, +field.max);
                    const copy = field.cloneNode();
                    copy.value = value;
                    check(copy.value !== '' && +copy.value === +value);
                }
            }
        }
        check(Array.isArray(session.locks) && session.locks.length === 2 && session.locks.every(v => typeof v === 'boolean'));
        check(typeof session.advanced === 'boolean');
        check(['art','global','multi','graphic'].includes(session.mode));
        check(Number.isInteger(session.selected) && session.selected >= -1 && session.selected < session.elements.length);
        check(typeof session.sourceName === 'string' && session.sourceName.length <= 1024);
        range(session.scaleY, 1e-8, 1e8);
        range(session.scaleZ, 1e-6, 1e5);
    }

    function checkElement(core, element) {
        const {check, range} = core;
        check(typeof element.name === 'string' && element.name.length <= 256);
        check(typeof element.form === 'string' && Object.hasOwn(names, element.form));
        check(typeof element.dark === 'boolean' && typeof element.enabled === 'boolean');
        range(element.height,0,12);
        range(element.detail,0,100);
        range(element.edge,.3,12);
        for (const [points, size, max] of [[element.anchors,2,12],[element.samPrompt,3,4096]]) {
            if (points === undefined) continue;
            check(Array.isArray(points) && points.length <= max);
            for (const point of points) {
                check(Array.isArray(point) && point.length === size);
                range(point[0],0,1);
                range(point[1],0,1);
                if (size === 3) check(point[2] === 0 || point[2] === 1);
            }
        }
    }

    function imageLimit(core, w, h) {
        core.check(Number.isInteger(w) && Number.isInteger(h) && w > 0 && h > 0);
        core.check(w <= 16384 && h <= 16384 && w*h <= 32*1024*1024, 'large');
    }
    async function encodeImage(core, image) {
        imageLimit(core, image.width, image.height);
        const c = canvasOf(image.width, image.height);
        c.getContext('2d').drawImage(image,0,0);
        const blob = await new Promise(resolve => c.toBlob(resolve, 'image/png'));
        c.width = c.height = 0;
        core.check(blob, 'large');
        return new Uint8Array(await blob.arrayBuffer());
    }
    async function decodeImage(core, bytes) {
        const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
        core.check(bytes.length >= 33 && header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a &&
            header.getUint32(8) === 13 && header.getUint32(12) === 0x49484452);
        const w = header.getUint32(16), h = header.getUint32(20);
        imageLimit(core,w,h);
        const url = URL.createObjectURL(new Blob([bytes], {type:'image/png'}));
        try {
            const image = await imageFrom(url);
            core.check(image.width === w && image.height === h);
            return image;
        } finally { URL.revokeObjectURL(url); }
    }

    function checkBudget(core, elements, w, h) {
        core.check(Array.isArray(elements));
        // Each live element also allocates distances, overlays and a highlight at the STL resolution.
        core.check(elements.length <= 64 && elements.length*w*h <= 16*1024*1024, 'large');
    }

    async function save(core) {
        cancelAnimationFrame(raf);
        render();
        const files = new Map();
        const current = capture();
        const provenance = {view:mode, source:isNeural12() ? 'ai' : isImported12() ? 'import' :
            isReference12() ? 'reference' : globalNative ? 'sample' : 'graphic'};
        if (provenance.source === 'ai') {
            const [device,precision] = depthKind.split(' · ').at(-1).split(' / ');
            Object.assign(provenance,{model:'Depth Anything V2 Small', device, precision});
        }
        core.putRelief(files, mesh, provenance);
        checkBudget(core, state, W, H);
        const elements = snapshot().state.map(({sourceMask, ...element}, index) => {
            checkElement(core, element);
            const file = 'masks/' + index + '.u8';
            files.set(file, sourceMask.data);
            return {...element, mask:{file, columns:sourceMask.w, rows:sourceMask.h}};
        });
        const session = {
            journalEntries: labJournal.entries(),
            sourceName, scaleY, scaleZ, mode, selected, elements, controls:current.controls,
            locks:current.locks, advanced:current.advanced, rectified:original !== initial,
            global:globalNative && core.putGrid(files,'depth/global.f32',globalNative),
            multi:multiNative && core.putGrid(files,'depth/multi.f32',multiNative)
        };
        validateSettings(core, session);
        core.putJSON(files,'session.json',session);
        // Keep the exact sampled pixels too: image decoders can downsample JPEGs differently.
        files.set('source/grid.rgba', new Uint8Array(tex.buffer,tex.byteOffset,tex.byteLength));
        files.set('source/original.png', await encodeImage(core,initial));
        if (session.rectified) files.set('source/working.png', await encodeImage(core,original));
        return core.pack(files);
    }

    function readDepthKind(core, info, hasDepth) {
        core.check(info.source === 'graphic' ? !hasDepth : hasDepth);
        switch (info.source) {
            case 'graphic': return '';
            case 'import': return labSource('imported.map.generated.elsewhere');
            case 'sample': return labSource('sample.map.from.screenshot');
            case 'reference': return labSource('v0.6.stl.heights.geometry.reference');
            case 'ai':
                core.check(info.model === 'Depth Anything V2 Small' && ['webgpu','wasm'].includes(info.device)
                    && ['q8','fp32'].includes(info.precision));
                return info.model + ' · ' + info.device + ' / ' + info.precision;
            default: throw Error('invalid');
        }
    }

    async function decode(core, file) {
        const {check, dimension, take, takeGrid} = core;
        const {mesh:surface,provenance,files} = await core.readRelief(file);
        const s = core.takeJSON(files,'session.json');
        s.journalEntries = labJournal.validate(s.journalEntries);
        checkBudget(core,s.elements,surface.w,surface.h);
        validateSettings(core,s);
        check(s.mode === provenance.view && typeof s.rectified === 'boolean');
        const grid = take(files,'source/grid.rgba');
        check(grid.length === surface.w*surface.h*4);
        const raster = new Uint8ClampedArray(grid);
        check(s.global === null || (s.global && typeof s.global === 'object'));
        check(s.multi === null || (s.multi && typeof s.multi === 'object'));
        const globalNative = s.global && takeGrid(files,'depth/global.f32',s.global,1600);
        const multiNative = s.multi && takeGrid(files,'depth/multi.f32',s.multi);
        const depthKind = readDepthKind(core,provenance,!!globalNative);
        check((!multiNative || provenance.source === 'ai') && (s.mode !== 'multi' || multiNative) &&
            (s.mode !== 'global' || globalNative));
        const state = s.elements.map((element,index) => {
            checkElement(core,element);
            const {mask,name,form,height,detail,edge,dark,enabled,anchors,samPrompt} = element;
            const w = dimension(mask.columns), h = dimension(mask.rows);
            check(mask.file === 'masks/' + index + '.u8');
            const data = take(files,mask.file).slice();
            check(data.length === w*h && data.every(v => v <= 1));
            return {name,form,height,detail,edge,dark,enabled,anchors,samPrompt,sourceMask:{w,h,data}};
        });
        const initial = await decodeImage(core,take(files,'source/original.png'));
        const original = s.rectified ? await decodeImage(core,take(files,'source/working.png')) : initial;
        const [w,h] = sizeFor(original.width,original.height,+s.controls.resolution);
        check(!files.size && w === surface.w && h === surface.h);
        check(surface.width === +s.controls.width && surface.depth === surface.width*original.height/original.width*s.scaleY &&
            surface.relief === CAP*s.scaleZ && surface.base === +s.controls.base*s.scaleZ);
        return {...s,initial,original,key:'custom',raster,globalNative,multiNative,depthKind,state,surface};
    }

    function apply(s) {
        cancelAnimationFrame(raf);
        ({initial,original,key,sourceName,globalNative,multiNative,depthKind,selected,mode,state,scaleY,scaleZ} = s);
        for (const id of fields) {
            if ($(id).type === 'checkbox') $(id).checked = s.controls[id];
            else $(id).value = s.controls[id];
        }
        // A manually attached model belongs to the device and remains pinned for future runs.
        if (modelPanel.current()) $('dtype').value = modelPanel.current().dtype;
        locks.forEach((id,i) => {
            if (($(id).getAttribute('aria-pressed') === 'true') !== s.locks[i]) $(id).click();
        });
        if (!original) {
            mesh = tex = raw = multi = null;
            $('saveSTL').disabled = true;
            return;
        }
        prep(s.raster);
        render();
    }

    function restoreProject(core,s) {
        const previous = capture();
        try {
            apply(s);
            core.check(mesh.map.length === s.surface.map.length &&
                mesh.map.every((value,i) => Math.abs(value-s.surface.map[i]) <= 1e-5));
        } catch (error) {
            apply(previous);
            throw error;
        }
        labJournal.replace(s.journalEntries);
        epoch++;
        disposeWorker();
        releaseSAM09();
        samPreferred09 = null;
        pendingView12 = null;
        attempts = [];
        duration = 0;
        resetHistory();
        samRuns09 = [];
        logs09.length = 0;
        lastTiming09.depth = lastTiming09.sam = null;
        diag09();
        document.querySelector('.timing09').hidden = true;
        $('sample').value = 'custom';
        $('fullPhoto').hidden = $('reference07').hidden = true;
        sourceZoom = 1;
        sourcePan = [0,0];
        view = {az:-.25,el:1.11,zoom:1.12};
        clearDraft();
        tool = 'select';
        showAdvanced10(s.advanced || mode === 'multi');
        setBusy(false);
        profileUI10();
        cleanUI(false);
        ui();
        drawSource();
        depthLoader.checkCache();
    }

    const message = key => { $('projectStatus').textContent = key ? labText('project.' + key) : ''; };
    function unavailable(opening = false) {
        return busy || loadingSource12 || loadingDepthFile || modelPanel.pending() || (!opening && (!original || !mesh));
    }

    async function run(file) {
        if (processing) return;
        if (unavailable(!!file)) { message('busy'); return; }
        processing = true;
        for (const button of dialog.querySelectorAll('button')) button.disabled = true;
        message(file ? 'reading' : 'writing');
        try {
            const core = await import(moduleURL);
            if (file) {
                const session = await decode(core,file);
                if ((original || labJournal.hasWork()) && !confirm(labText('project.replace'))) { message(''); return; }
                restoreProject(core,session);
                $('projectName').value = file.name.replace(/\.srelief$/i,'').slice(0,80);
                document.dispatchEvent(new Event('lab-project-opened'));
                status(labSource('project.opened'));
            } else {
                const archive = await save(core);
                const name = sourceName.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,80);
                download(archive, downloadName(name || 'ScholastiCAD') + '.srelief');
                status(labSource('project.download'));
            }
            dialog.close();
        } catch (error) {
            message(['version','large'].includes(error.message) ? error.message : file ? 'invalid' : 'failed');
        } finally {
            processing = false;
            for (const button of dialog.querySelectorAll('button')) button.disabled = false;
            $('projectSave').disabled = !mesh;
        }
    }

    $('projectMenu').onclick = () => {
        const pending = draft || rectPoints.length || samPoints.length || gesture;
        const blocked = unavailable(true) || !!pending;
        $('projectSave').disabled = blocked || !mesh;
        $('projectOpen').disabled = blocked;
        message(blocked ? pending ? 'draft' : 'busy' : '');
        dialog.showModal();
    };
    dialog.oncancel = event => { if (processing) event.preventDefault(); };
    $('projectClose').onclick = () => dialog.close();
    $('projectSave').onclick = () => run();
    $('projectOpen').onclick = () => $('projectFile').click();
    $('projectFile').onchange = event => {
        const file = event.target.files[0];
        event.target.value = '';
        if (file) run(file);
    };
})();
