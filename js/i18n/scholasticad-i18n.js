(function (window) {
    "use strict";

    var registry = window.ScholastiCADLocaleRegistry;
    if (!Array.isArray(registry) || !registry.length) {
        throw new Error("ScholastiCAD locale registry is unavailable or empty");
    }
    var localeIdPattern = /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i;
    var textIconPattern = /^[a-z0-9][a-z0-9._-]*$/i;
    registry = registry.map(function (locale) {
        var blocklyLocale = locale && locale.blocklyLocale === undefined ? locale.code : locale && locale.blocklyLocale;
        var textIcon = locale && locale.textIcon === undefined ? null : locale && locale.textIcon;
        if (!locale || !localeIdPattern.test(locale.code) || typeof locale.autonym !== "string" || !locale.autonym.trim() || (locale.dir !== "ltr" && locale.dir !== "rtl") || typeof blocklyLocale !== "string" || !localeIdPattern.test(blocklyLocale) || (textIcon !== null && (typeof textIcon !== "string" || !textIconPattern.test(textIcon) || textIcon.indexOf("..") !== -1))) {
            throw new Error("ScholastiCAD locale registry contains an invalid entry");
        }
        return { code: locale.code, autonym: locale.autonym, dir: locale.dir, blocklyLocale: blocklyLocale, textIcon: textIcon };
    });
    var supported = registry.map(function (locale) { return locale.code; });
    var supportedLookup = Object.create(null);
    var localeLookup = Object.create(null);
    var duplicateLocale = false;
    supported.forEach(function (code, index) {
        var key = code.toLowerCase();
        if (supportedLookup[key]) { duplicateLocale = true; }
        supportedLookup[key] = code;
        localeLookup[key] = registry[index];
    });
    if (!supportedLookup.it || duplicateLocale) {
        throw new Error("ScholastiCAD locale registry has invalid fallback or duplicate entries");
    }
    var fallback = "it";
    var storageKey = "scholasticad.interfaceLocale";
    var listeners = [];

    function normalizeSupported(locale) {
        var input = String(locale || "").replace(/_/g, "-");
        var exact = supportedLookup[input.toLowerCase()];
        if (exact) { return exact; }

        var regional = /^([a-z]{2,8})-([a-z]{2}|[0-9]{3})$/i.exec(input);
        if (!regional) { return null; }
        var base = supportedLookup[regional[1].toLowerCase()];
        return base && base.indexOf("-") < 0 ? base : null;
    }

    function readPreference() {
        try { return window.localStorage.getItem(storageKey); }
        catch (error) { return null; }
    }

    function writePreference(locale) {
        try { window.localStorage.setItem(storageKey, locale); }
        catch (error) {}
    }

    function browserLocale() {
        var candidates = window.navigator.languages || [window.navigator.language || window.navigator.userLanguage];
        for (var index = 0; index < candidates.length; index++) {
            var normalized = normalizeSupported(candidates[index]);
            if (normalized) { return normalized; }
        }
        return null;
    }

    function resolveStartupLocale() {
        var stored = readPreference();
        var persisted = normalizeSupported(stored);
        if (persisted) {
            if (stored !== persisted) { writePreference(persisted); }
            return persisted;
        }
        return browserLocale() || fallback;
    }

    var activeLocale = resolveStartupLocale();

    function synchronize(locale, persist) {
        activeLocale = normalizeSupported(locale) || fallback;
        window.currentLanguage = activeLocale;
        window.document.documentElement.lang = activeLocale;
        var metadata = localeLookup[activeLocale.toLowerCase()];
        var root = window.document.documentElement;
        root.dir = metadata.dir;
        if (root.style && typeof root.setAttribute === "function" && typeof root.removeAttribute === "function") {
            if (metadata.textIcon) {
                root.style.setProperty("--scholasticad-text-icon", "url(" + new window.URL("img/" + metadata.textIcon, window.document.baseURI).href + ")");
                root.setAttribute("data-sch-text-icon", "");
            } else {
                root.style.removeProperty("--scholasticad-text-icon");
                root.removeAttribute("data-sch-text-icon");
            }
        }
        if (persist) { writePreference(activeLocale); }
        return activeLocale;
    }

    synchronize(activeLocale, false);

    var api = {
        storageKey: storageKey,
        localeRegistry: registry.map(function (locale) { return { code: locale.code, autonym: locale.autonym, dir: locale.dir, blocklyLocale: locale.blocklyLocale, textIcon: locale.textIcon }; }),
        supportedLocales: supported.slice(),
        getLocaleMetadata: function (locale) {
            var resolved = normalizeSupported(locale) || fallback;
            var metadata = localeLookup[resolved.toLowerCase()];
            return { code: metadata.code, autonym: metadata.autonym, dir: metadata.dir, blocklyLocale: metadata.blocklyLocale, textIcon: metadata.textIcon };
        },
        init: function () {
            return window.i18next.init({
                lng: activeLocale,
                fallbackLng: fallback,
                resources: window.ScholastiCADBootstrapLocales,
                interpolation: { escapeValue: false }
            }).then(function () {
                synchronize(window.i18next.language, false);
                return activeLocale;
            });
        },
        t: function (key, params) { return window.i18next.t(key, params) || key; },
        getLocale: function () { return activeLocale; },
        setLocale: function (locale) {
            var nextLocale = normalizeSupported(locale) || fallback;
            return window.i18next.changeLanguage(nextLocale).then(function () {
                synchronize(nextLocale, true);
                listeners.slice().forEach(function (listener) { listener(activeLocale); });
                return activeLocale;
            });
        },
        onLocaleChanged: function (listener) {
            listeners.push(listener);
            return function () { listeners = listeners.filter(function (item) { return item !== listener; }); };
        }
    };

    window.ScholastiCADI18n = api;
}(window));
