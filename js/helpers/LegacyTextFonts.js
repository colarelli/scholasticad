/* SPDX-License-Identifier: AGPL-3.0-only
 * Bijoy mapping adapted from Habib Ullah Bahar's BijoyToUnicode (2012).
 * The original JavaScript mapping is credited to Abdullah Ibne Alam (Shohag).
 * https://github.com/bahar/BijoyToUnicode/blob/master/bijoy2unicode.php
 * Upstream file SHA-256: bb82528461f8ca49388c7320890fdcc6b654be47181977709c389300f3ebb8a5
 */
(function (root) {
    "use strict";

    var bijoy = {
  "Av": "আ",
  "A": "অ",
  "B": "ই",
  "C": "ঈ",
  "D": "উ",
  "E": "ঊ",
  "F": "ঋ",
  "G": "এ",
  "H": "ঐ",
  "I": "ও",
  "J": "ঔ",
  "K": "ক",
  "L": "খ",
  "M": "গ",
  "N": "ঘ",
  "O": "ঙ",
  "P": "চ",
  "Q": "ছ",
  "R": "জ",
  "S": "ঝ",
  "T": "ঞ",
  "U": "ট",
  "V": "ঠ",
  "W": "ড",
  "X": "ঢ",
  "Y": "ণ",
  "Z": "ত",
  "_": "থ",
  "`": "দ",
  "a": "ধ",
  "b": "ন",
  "c": "প",
  "d": "ফ",
  "e": "ব",
  "f": "ভ",
  "g": "ম",
  "h": "য",
  "i": "র",
  "j": "ল",
  "k": "শ",
  "l": "ষ",
  "m": "স",
  "n": "হ",
  "o": "ড়",
  "p": "ঢ়",
  "q": "য়",
  "r": "ৎ",
  "s": "ং",
  "t": "ঃ",
  "u": "ঁ",
  "0": "০",
  "1": "১",
  "2": "২",
  "3": "৩",
  "4": "৪",
  "5": "৫",
  "6": "৬",
  "7": "৭",
  "8": "৮",
  "9": "৯",
  "•": "ঙ্",
  "v": "া",
  "w": "ি",
  "x": "ী",
  "y": "ু",
  "z": "ু",
  "“": "ু",
  "–": "ু",
  "~": "ূ",
  "ƒ": "ূ",
  "‚": "ূ",
  "„„": "ৃ",
  "„": "ৃ",
  "…": "ৃ",
  "†": "ে",
  "‡": "ে",
  "ˆ": "ৈ",
  "‰": "ৈ",
  "Š": "ৗ",
  "|": "।",
  "&": "্‌",
  "^": "্ব",
  "‘": "্তু",
  "’": "্থ",
  "‹": "্ক",
  "Œ": "্ক্র",
  "”": "চ্",
  "—": "্ত",
  "˜": "দ্",
  "™": "দ্",
  "š": "ন্",
  "›": "ন্",
  "œ": "্ন",
  "Ÿ": "্ব",
  "¡": "্ব",
  "¢": "্ভ",
  "£": "্ভ্র",
  "¤": "ম্",
  "¥": "্ম",
  "¦": "্ব",
  "§": "্ম",
  "¨": "্য",
  "©": "র্",
  "ª": "্র",
  "«": "্র",
  "¬": "্ল",
  "­": "্ল",
  "®": "ষ্",
  "¯": "স্",
  "°": "ক্ক",
  "±": "ক্ট",
  "²": "ক্ষ্ণ",
  "³": "ক্ত",
  "´": "ক্ম",
  "µ": "ক্র",
  "¶": "ক্ষ",
  "·": "ক্স",
  "¸": "গু",
  "¹": "জ্ঞ",
  "º": "গ্দ",
  "»": "গ্ধ",
  "¼": "ঙ্ক",
  "½": "ঙ্গ",
  "¾": "জ্জ",
  "¿": "্ত্র",
  "À": "জ্ঝ",
  "Á": "জ্ঞ",
  "Â": "ঞ্চ",
  "Ã": "ঞ্ছ",
  "Ä": "ঞ্জ",
  "Å": "ঞ্ঝ",
  "Æ": "ট্ট",
  "Ç": "ড্ড",
  "È": "ণ্ট",
  "É": "ণ্ঠ",
  "Ê": "ণ্ড",
  "Ë": "ত্ত",
  "Ì": "ত্থ",
  "Í": "ত্ম",
  "Î": "ত্র",
  "Ï": "দ্দ",
  "Ð": "-",
  "Ñ": "-",
  "Ò": "\"",
  "Ó": "\"",
  "Ö": "্র",
  "×": "দ্ধ",
  "Ø": "দ্ব",
  "Ù": "দ্ম",
  "Ú": "ন্ঠ",
  "Û": "ন্ড",
  "Ü": "ন্ধ",
  "Ý": "ন্স",
  "Þ": "প্ট",
  "ß": "প্ত",
  "à": "প্প",
  "á": "প্স",
  "â": "ব্জ",
  "ã": "ব্দ",
  "ä": "ব্ধ",
  "å": "ভ্র",
  "æ": "ম্ন",
  "ç": "ম্ফ",
  "è": "্ন",
  "é": "ল্ক",
  "ê": "ল্গ",
  "ë": "ল্ট",
  "ì": "ল্ড",
  "í": "ল্প",
  "î": "ল্ফ",
  "ï": "শু",
  "ð": "শ্চ",
  "ñ": "শ্ছ",
  "ò": "ষ্ণ",
  "ó": "ষ্ট",
  "ô": "ষ্ঠ",
  "õ": "ষ্ফ",
  "ö": "স্খ",
  "÷": "স্ট",
  "ø": "স্ন",
  "ù": "স্ফ",
  "ú": "্প",
  "û": "হু",
  "ü": "হৃ",
  "ý": "হ্ন",
  "þ": "হ্ম"
};
    var tokens = Object.keys(bijoy).sort(function (a, b) { return b.length - a.length; });
    var pattern = new RegExp(tokens.map(function (token) {
        return token.split("").map(function (char) {
            return "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0");
        }).join("");
    }).join("|"), "g");

    function bengaliText(text) {
        if (typeof text !== "string" || /[ঀ-৿]/.test(text)) return text;
        var mapped = text.replace(pattern, function (token) { return bijoy[token]; });
        // Legacy reph and pre-base vowels are entered in visual order.
        var cluster = "[ক-হড়ঢ়য়](?:্[ক-হড়ঢ়য়])*";
        mapped = mapped.replace(new RegExp("(" + cluster + ")([ািীুূৃেৈোৌ]?)র্(?![ক-হড়ঢ়য়])", "g"), "র্$1$2");
        return mapped.replace(new RegExp("([িেৈ])(" + cluster + ")([াৗ]?)", "g"), function (_, mark, base, tail) {
            if (mark === "ে" && tail === "া") return base + "ো";
            if (mark === "ে" && tail === "ৗ") return base + "ৌ";
            return base + mark + tail;
        }).normalize("NFC");
    }

    var retiredFamilies = {
        "amaranth": "roboto",
        "anonymouspro": "helvetiker",
        "bangers": "cadscript",
        "barrio": "cadscript",
        "cormorant": "gentilis",
        "cutive": "gentilis",
        "griffy": "cadscript",
        "lobster": "cadscript",
        "merriweather": "gentilis",
        "montserrat": "orbitron",
        "opensans": "roboto",
        "oswald": "roboto",
        "rajdhani": "orbitron",
        "raleway": "roboto",
        "sniglet": "cadscript",
        "swanky": "cadscript",
        "ubuntu": "roboto"
    };

    function resolve(font, text) {
        var family = typeof font === "string" ? font.split("-")[0] : "";
        if (family === "billabong") return {font: "cadscript-regular", text: text};
        if (family === "dhakarchithi") {
            return {font: font.split("-")[1] === "bold" ? "cadbengali-bold" : "cadbengali-regular",
                text: bengaliText(text)};
        }
        if (Object.prototype.hasOwnProperty.call(retiredFamilies, family)) {
            var replacement = retiredFamilies[family];
            var weight = replacement !== "cadscript" &&
                /-(?:bold|semibold|extrabold|black)(?:-|$)/.test(font) ? "bold" : "regular";
            return {font: replacement + "-" + weight, text: text};
        }
        return {font: font, text: text};
    }

    function recipe(params) {
        var migrated = resolve(params.font, params.text);
        if (migrated.font === params.font) return params;
        var result = Object.assign({}, params, migrated);
        delete result.reconstruction; // The witness identified the original font.
        return result;
    }

    function workspace(xml) {
        Array.prototype.forEach.call(xml.querySelectorAll('block[type="shapes_text"], shadow[type="shapes_text"]'), function (block) {
            var fields = {};
            Array.prototype.forEach.call(block.children, function (child) {
                if (child.localName === "field") fields[child.getAttribute("name")] = child;
            });
            if (!fields.font) return;
            var id = fields.font.textContent + "-" + (fields.font_weight ? fields.font_weight.textContent : "regular");
            var migrated = resolve(id, fields.text && fields.text.textContent);
            if (id === migrated.font) return;
            var parts = migrated.font.split("-");
            fields.font.textContent = parts[0];
            if (fields.font_weight) fields.font_weight.textContent = parts[1];
            if (fields.font_style) fields.font_style.textContent = " ";
            if (fields.text) fields.text.textContent = migrated.text;
        });
        return xml;
    }

    root.ScholastiCADLegacyTextFonts = {resolve: resolve, recipe: recipe, workspace: workspace};
})(typeof self === "undefined" ? globalThis : self);

