(function (window) {
    "use strict";

    var vendorMessages = {};
    function isCompleteVendorMap(messages) {
        return !!(messages && typeof messages.CONTROLS_REPEAT_TITLE === "string" &&
            messages.CONTROLS_REPEAT_TITLE.indexOf("%1") >= 0 &&
            typeof messages.DELETE_BLOCK === "string");
    }

    function translate(key, fallback) {
        if (window.ScholastiCADI18n && typeof window.ScholastiCADI18n.t === "function") {
            var value = window.ScholastiCADI18n.t(key);
            if (value && value !== key) {
                return value;
            }
        }
        return fallback || key;
    }

    function resolveVendorLocale(locale) {
        var metadata = window.ScholastiCADI18n && typeof window.ScholastiCADI18n.getLocaleMetadata === "function"
            ? window.ScholastiCADI18n.getLocaleMetadata(locale)
            : null;
        var requested = metadata ? metadata.blocklyLocale : locale;
        if (isCompleteVendorMap(vendorMessages[requested])) { return requested; }
        return isCompleteVendorMap(vendorMessages.en) ? "en" : null;
    }

    var nativeReloads = 0;
    var restoreExtensionRegistration;
    function protectExtensionRegistration() {
        var extensions = window.Blockly.Extensions;
        var originalRegister = extensions.register;
        extensions.register = function (name, extension) {
            try {
                return originalRegister.call(extensions, name, extension);
            } catch (error) {
                if (!error || !/already registered/.test(error.message)) { throw error; }
            }
        };
        return function () { extensions.register = originalRegister; };
    }

    window.ScholastiCADBlocklyI18n = {
        captureVendor: function (locale) {
            vendorMessages[locale] = Object.assign({}, window.Blockly.Msg);
        },
        applyVendor: function (locale) {
            var resolved = resolveVendorLocale(locale);
            if (!resolved) { return false; }
            var messages = vendorMessages[resolved];
            Object.keys(window.Blockly.Msg).forEach(function (key) {
                delete window.Blockly.Msg[key];
            });
            Object.assign(window.Blockly.Msg, messages);
            return resolved;
        },
        hasCompleteVendorLocale: function (locale) {
            return !!resolveVendorLocale(locale);
        },
        resolveVendorLocale: resolveVendorLocale,
        reloadNativeBlocks: function (locale, callback) {
            // Locale changes can start several script loads before the first completes.
            if (nativeReloads++ === 0) { restoreExtensionRegistration = protectExtensionRegistration(); }
            function finish(error) {
                if (--nativeReloads === 0) {
                    restoreExtensionRegistration();
                    restoreExtensionRegistration = null;
                }
                callback(error);
            }
            var script = document.createElement("script");
            script.src = "lib/blockly/lib/blockly/blocks_compressed.js?locale=" + encodeURIComponent(locale);
            script.onload = function () { finish(); };
            script.onerror = function () { finish(new Error("Unable to reload Blockly native blocks")); };
            document.head.appendChild(script);
        },
        t: translate,
        shape: function (key) {
            return translate("blocklyTool.shape." + key, key);
        },
        transform: function (key) {
            return translate("blocklyTool.transform." + key, key);
        },
        category: function (key) {
            return translate("blocklyTool.category." + key, key);
        }
    };
}(window));
