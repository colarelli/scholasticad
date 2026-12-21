const depthLoader = (() => {
    const get = id => document.getElementById(id);
    const steps = ['libraries', 'model', 'init', 'analysis', 'build'];
    const box = get('depthLoader');
    const progress = get('depthProgress');
    const items = steps.map(() => get('depthSteps').appendChild(document.createElement('li')));
    let state, timer, probe = 0;
    const modelInfo = import(new URL('depth-model.mjs', document.currentScript.src));
    const text = (key, values = {}) => labText('loader.' + key).replace(/\{(\w+)\}/g, (_, name) => values[name]);
    const number = (value, digits = 0) => new Intl.NumberFormat(document.documentElement.lang, {maximumFractionDigits: digits}).format(value);
    const bytes = value => number(value / (value >= 1e6 ? 1e6 : 1e3), 1) + (value >= 1e6 ? ' MB' : ' KB');
    const time = seconds => new Intl.NumberFormat(document.documentElement.lang, {
        style: 'unit', unit: seconds >= 60 ? 'minute' : 'second', unitDisplay: 'short',
    }).format(Math.round(seconds >= 60 ? seconds / 60 : seconds));

    async function checkCache() {
        const generation = ++probe;
        if (modelPanel.current()) {
            get('depthFirstUse').hidden = true;
            return;
        }
        const device = get('backend').value;
        const dtype = get('dtype').value;
        const variants = dtype !== 'auto' ? [dtype] : device === 'auto' && navigator.gpu
            ? ['fp32', 'q8'] : [device === 'webgpu' ? 'fp32' : 'q8'];
        let available = false;
        try {
            const {depthCacheHits, depthFiles} = await modelInfo;
            const hits = await depthCacheHits(variants);
            available = variants.every(variant => depthFiles(variant).every(file => hits.has(file)));
        } catch {}
        if (generation === probe) get('depthFirstUse').hidden = !!state || available;
    }

    function draw() {
        if (!state) return;
        const now = performance.now();
        const {stage, label, values, loaded, total, rate, cached, fallback} = state;
        const index = steps.indexOf(stage);
        items.forEach((item, i) => {
            const phase = i < index ? 'done' : i === index ? 'current' : 'pending';
            item.dataset.state = phase;
            if (phase === 'current') item.setAttribute('aria-current', 'step');
            else item.removeAttribute('aria-current');
            item.textContent = text(steps[i]);
        });
        get('depthPhase').textContent = text(label, values);
        let detail = [];
        if (stage === 'model' && loaded > 0) {
            detail = [text('weights'), bytes(loaded) + (total ? ' / ' + bytes(total) : '')];
        }
        const determinate = detail.length && total && loaded <= total;
        if (determinate) {
            progress.value = 100 * loaded / total;
            detail.push(new Intl.NumberFormat(document.documentElement.lang, {style:'percent'}).format(loaded / total));
        } else progress.removeAttribute('value');
        const stalled = stage === 'model' && !cached && now - state.lastAdvance >= 25000;
        if (stage === 'model' && rate && !stalled && !cached && (!total || loaded < total)) {
            detail.push(bytes(rate) + '/s');
            if (determinate) detail.push(text('remaining', {time: time((total - loaded) / rate)}));
        }
        get('depthDetails').textContent = detail.join(' · ');
        const model = stage === 'model';
        get('depthElapsed').textContent = text(model ? 'model.elapsed' : 'elapsed', {
            time: time((now - (model ? state.phaseStart : state.start)) / 1000),
        });
        get('depthNotice').textContent = [fallback && text('fallback'), stalled && text('stall'), text('preview')].filter(Boolean).join(' ');
    }

    function phase(stage, label = stage, values) {
        if (!state) return;
        if (state.stage !== stage) {
            Object.assign(state, {loaded: 0, total: null, rate: 0, sample: 0, sampleAt: 0,
                phaseStart: performance.now(), lastAdvance: performance.now(), cached: false});
        }
        Object.assign(state, {stage, label, values});
        if (stage) phase09(labSource('loader.' + stage));
        draw();
    }

    return {
        checkCache,
        begin(stage) {
            state = {start: performance.now()};
            get('depthFirstUse').hidden = true;
            box.hidden = false;
            phase(stage);
            timer = setInterval(draw, 500);
        },
        phase,
        model(cached) {
            phase('model', modelPanel.current() ? 'local' : cached ? 'cached' : 'model');
            state.cached = cached;
        },
        progress({loaded, total, cached}) {
            if (!state || state.stage !== 'model' || !Number.isFinite(loaded) || loaded <= state.loaded) return;
            const now = performance.now();
            state.cached = cached;
            Object.assign(state, {loaded, total, lastAdvance: now});
            if (!state.sampleAt) {
                state.sampleAt = now;
                state.sample = loaded;
            } else if (now - state.sampleAt >= 1500) {
                const sampleRate = 1000 * (loaded - state.sample) / (now - state.sampleAt);
                state.rate = state.rate ? state.rate * 0.75 + sampleRate * 0.25 : sampleRate;
                state.sampleAt = now;
                state.sample = loaded;
            }
        },
        fallback() {
            if (state) {
                state.fallback = true;
                draw();
            }
        },
        end() {
            if (!state) return;
            clearInterval(timer);
            state = null;
            box.hidden = true;
            checkCache();
        },
        draw,
        active: () => !!state,
    };
})();

document.addEventListener('lab-language-change', depthLoader.draw);
for (const id of ['backend', 'dtype', 'profile10', 'quickProfile10']) {
    document.getElementById(id).addEventListener(id === 'quickProfile10' ? 'click' : 'change',
        () => queueMicrotask(depthLoader.checkCache));
}
window.addEventListener('focus', depthLoader.checkCache);
depthLoader.checkCache();
