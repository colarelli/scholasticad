const labPreferenceKey = 'scholasticad.depthRelief.language';
const labLiveText = new WeakMap();
const labMeasurementLabels = new Set(['meshInfo', 'mapRange', 'fitInfo', 'scaledInfo', 'perf10', 'correctionStats', 'localInfo13']);
const labItalianNumber = /(?<![\p{L}\p{N}.,])(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?(?![\p{L}\p{N}.,])/gu;
const labEnglishFragments = new Map(labDynamicKeys.map(key => [labItalian[key], labEnglish[key]]));
const labEscapePattern = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const labLetters = '[\\p{L}\\p{N}_]';
const labFragmentPattern = new RegExp([...labEnglishFragments.keys()]
    .sort((a, b) => b.length - a.length)
    .map(text => {
        const start = /^[\p{L}\p{N}]/u.test(text) ? '(?<!' + labLetters + ')' : '';
        const end = /[\p{L}\p{N}]$/u.test(text) ? '(?!' + labLetters + ')' : '';
        return start + labEscapePattern(text) + end;
    }).join('|'), 'gu');

function labInitialLanguage() {
    const requested = new URLSearchParams(location.search).get('lang');
    if (requested !== null) return requested === 'it' ? 'it' : 'en';
    try {
        const saved = localStorage.getItem(labPreferenceKey);
        if (saved === 'it' || saved === 'en') return saved;
    } catch (_) {}
    return /^it(?:-|$)/i.test(navigator.language) ? 'it' : 'en';
}

let labLanguage = labInitialLanguage();

function labText(key) {
    return (labLanguage === 'it' ? labItalian[key] : labEnglish[key]) ?? labEnglish[key] ?? key;
}

// Keep the prototype's source strings stable in state and in diagnostic data.
function labSource(key) {
    return labItalian[key];
}

function labDisplay(value) {
    if (typeof value !== 'string' || labLanguage === 'it') return value;
    return value.replace(labFragmentPattern, fragment => labEnglishFragments.get(fragment));
}

function labWrite(element, property, value, suffix) {
    let label = labDisplay(value);
    if (labLanguage === 'en' && typeof label === 'string' &&
        (labMeasurementLabels.has(element.id) || element.tagName === 'OUTPUT' || label.startsWith(labEnglish['ai.ready']))) {
        label = label.replace(labItalianNumber, number => number.replace(/[.,]/g, separator => separator === ',' ? '.' : ','));
    }
    if (suffix) label += suffix;
    if (property.startsWith('aria-')) element.setAttribute(property, label);
    else element[property] = label;
}

function labPresent(element, property, value, suffix = '') {
    let strings = labLiveText.get(element);
    if (!strings) {
        strings = new Map();
        labLiveText.set(element, strings);
        element.dataset.labLive = '';
    }
    strings.set(property, [value, suffix]);
    labWrite(element, property, value, suffix);
    return value;
}

function labApplyLanguage() {
    document.documentElement.lang = labLanguage;
    document.querySelectorAll('[data-lab-text],[data-lab-title],[data-lab-aria-label],[data-lab-placeholder],[data-lab-alt]')
        .forEach(element => {
            for (const attribute of ['text', 'title', 'aria-label', 'placeholder', 'alt']) {
                const key = element.getAttribute('data-lab-' + attribute);
                if (key === null) continue;
                const property = attribute === 'text' ? 'textContent' : attribute;
                if (labLiveText.get(element)?.has(property)) continue;
                if (attribute === 'text') element.textContent = labText(key);
                else element.setAttribute(attribute, labText(key));
            }
        });
    document.querySelectorAll('[data-lab-live]').forEach(element => {
        for (const [property, [value, suffix]] of labLiveText.get(element)) labWrite(element, property, value, suffix);
    });
    document.getElementById('lab-language').value = labLanguage;
}

document.getElementById('lab-language').addEventListener('change', event => {
    labLanguage = event.target.value === 'it' ? 'it' : 'en';
    try { localStorage.setItem(labPreferenceKey, labLanguage); } catch (_) {}
    labApplyLanguage();
    document.dispatchEvent(new Event('lab-language-change'));
});
labApplyLanguage();
