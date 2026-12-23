const modelPanel = (() => {
    const get = id => document.getElementById(id);
    const moduleURL = new URL('model-package.mjs', document.currentScript.src);
    let active, operation, status = 'automatic', running = false;
    function draw() {
        get('packageStatus').textContent = labText('package.' + status);
        get('lessonLink').href = 'lesson.html?fromLab=1&lang=' + document.documentElement.lang;
        get('packageVariant').textContent = active ? active.dtype.toUpperCase() : labText('package.default');
        get('openModels').disabled = !!operation || running;
        get('packageActions').disabled = !!operation || running;
        get('packageCancel').hidden = !operation || !['downloading', 'checking'].includes(status);
        get('packageExport').hidden = get('packageAuto').hidden = !active;
        if (active) get('packageExport').textContent = labText('package.export') + ' · ' + active.dtype.toUpperCase();
        get('dtype').disabled = running || !!active;
        get('infer').disabled = running || !!operation;
        if (active) get('dtype').value = active.dtype;
    }
    function activate(model) {
        disposeWorker();
        active = model;
        get('dtype').value = model?.dtype || 'auto';
        depthLoader.checkCache();
    }
    async function perform(action, file) {
        if (operation || running) return;
        operation = new AbortController();
        const {signal} = operation;
        status = action === 'download' ? 'downloading' : 'checking';
        draw();
        try {
            const api = await import(moduleURL);
            const dtype = get('packageType').value;
            if (action === 'forget') {
                await api.forget(dtype);
                status = 'removed';
                depthLoader.checkCache();
                return;
            }
            if (!globalThis.crypto?.subtle) {
                status = 'secure';
                return;
            }
            const model = file ? await api.importPackage(file, signal) : await api.prepare(dtype, null, signal);
            signal.throwIfAborted();
            activate(model);
            get('packageType').value = model.dtype;
            status = 'ready';
            draw();
            if (get('packageRemember').checked) {
                try {
                    await api.remember(model);
                    status = 'saved';
                } catch { status = 'temporary'; }
            }
        } catch {
            status = signal.aborted ? 'cancelled' : file ? 'invalid' : action === 'forget' ? 'cacheError' : 'error';
        } finally {
            operation = null;
            draw();
        }
    }
    get('packageDownload').onclick = () => perform('download');
    get('packageImport').onclick = () => get('packageFile').click();
    get('packageFile').onchange = event => {
        const file = event.target.files[0];
        event.target.value = '';
        if (file) perform('import', file);
    };
    get('packageForget').onclick = () => perform('forget');
    get('packageCancel').onclick = () => operation?.abort();
    get('packageAuto').onclick = () => {
        activate(null);
        status = 'automatic';
        draw();
    };
    get('packageExport').onclick = () => {
        const link = document.createElement('a');
        link.download = 'Depth-Anything-V2-Small-' + active.dtype + '.scaimodel';
        link.href = URL.createObjectURL(active.bundle);
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    };
    document.addEventListener('lab-language-change', draw);
    draw();
    return {
        current: () => active,
        pending: () => !!operation,
        setRunning(value) { running = value; draw(); },
    };
})();
