var window = self;

// Each file takes the version of this one: without it the browser would keep an old copy after a release.
importScripts(...[
    "../lib/threejs/three.js",
    "helpers/LegacyTextFonts.js",
    "../lib/ThreeCSG.js",
    "../lib/mod3/mod3.js",
    "../lib/mod3/mod3.threejs.js",
    "../lib/threejs/ConvexGeometry.js",
    "../lib/threejs/QuickHull.js",
    "../js/helpers/booleans/boolean-engine.js",
    "../js/helpers/booleans/legacy-threecsg-engine.js",
    "../js/helpers/booleans/manifold-engine.js",
    "../js/helpers/BooledGeometry.js",
    "../js/helpers/PyramidGeometry.js",
    "../js/helpers/RoofGeometry.js",
    "../js/helpers/RoundedroofGeometry.js",
    "../js/helpers/HalfsphereGeometry.js",
    "../js/helpers/TubesegmentGeometry.js",
    "../js/helpers/HeartGeometry.js",
    "../js/helpers/StarGeometry.js",
    "../js/helpers/BlocklyGeometry.js"
].map(file => file + self.location.search));

var loadedFonts = self.loadedFonts || (self.loadedFonts = {});
var fontFolder = self.fontFolder || "../fonts/modeler/";
var MAX_STEPS = 50000;
var MAX_LOOP_ITERATIONS = 5000;
var MAX_ABS_VALUE = 1000000;
var MAX_BLOCK_NODES = 12000;
var CSG_HOLE_EPSILON = 1e-4;

var ALLOWED_BLOCK_TYPES = {
    // Shapes
    "shapes_cone": true,
    "shapes_cylinder": true,
    "shapes_cube": true,
    "shapes_sphere": true,
    "shapes_halfsphere": true,
    "shapes_roof": true,
    "shapes_roundedroof": true,
    "shapes_pyramid": true,
    "shapes_tube": true,
    "shapes_tetrahedron": true,
    "shapes_octahedron": true,
    "shapes_dodecahedron": true,
    "shapes_icosahedron": true,
    "shapes_heart": true,
    "shapes_star": true,
    "shapes_torus": true,
    "shapes_text": true,
    // Transformations
    "transformation_move": true,
    "transformation_rotate": true,
    "transformation_scale": true,
    "transformation_twist": true,
    "transformation_taper": true,
    "transformation_bend": true,
    "transformation_envelope": true,
    // Flow / variables
    "controls_repeat_ext": true,
    "controls_repeat": true,
    "controls_for": true,
    "variables_set": true,
    "variables_get": true,
    "math_change": true,
    // Values
    "math_number": true,
    "math_angle": true,
    "math_arithmetic": true,
    "math_single": true,
    "math_trig": true,
    "math_round": true,
    "math_constant": true,
    "math_modulo": true,
    "logic_boolean": true,
    "logic_compare": true,
    "logic_operation": true,
    "logic_negate": true,
    "math_number_property": true
};

function emptyGeometryJson() {
    return new THREE.Geometry().toJSON();
}

function toNumber(value, fallback) {
    if (typeof value === "boolean") {
        return value ? 1 : 0;
    }
    var normalized = value;
    if (typeof normalized === "string") {
        normalized = normalized.replace(",", ".");
    }
    var num = parseFloat(normalized);
    if (!isFinite(num)) {
        return fallback;
    }
    if (num > MAX_ABS_VALUE) {
        return MAX_ABS_VALUE;
    }
    if (num < -MAX_ABS_VALUE) {
        return -MAX_ABS_VALUE;
    }
    return num;
}

function toInt(value, fallback, min, max) {
    var num = Math.round(toNumber(value, fallback));
    if (min !== undefined && num < min) {
        num = min;
    }
    if (max !== undefined && num > max) {
        num = max;
    }
    return num;
}

function step(ctx, amount) {
    ctx.steps += (amount || 1);
    if (ctx.steps > MAX_STEPS) {
        throw new Error("Limite sicurezza superato: troppi blocchi/operazioni");
    }
}

function elementChildren(node) {
    var out = [];
    if (!node || !node.childNodes || typeof node.childNodes.length !== "number") {
        return out;
    }
    for (var i = 0; i < node.childNodes.length; i++) {
        var child = node.childNodes[i];
        if (child && child.nodeType === 1) {
            out.push(child);
        }
    }
    return out;
}

function nodeTag(node) {
    if (!node || typeof node.tagName !== "string") {
        return "";
    }
    return node.tagName.toLowerCase();
}

function nodeAttr(node, attrName) {
    if (!node) {
        return "";
    }
    if (typeof node.getAttribute === "function") {
        var domAttr = node.getAttribute(attrName);
        return domAttr == null ? "" : String(domAttr);
    }
    if (node.attributes && Object.prototype.hasOwnProperty.call(node.attributes, attrName)) {
        var astAttr = node.attributes[attrName];
        return astAttr == null ? "" : String(astAttr);
    }
    return "";
}

function nodeText(node) {
    if (!node) {
        return "";
    }
    if (typeof node.textContent === "string") {
        return node.textContent;
    }
    var text = "";
    if (!node.childNodes || typeof node.childNodes.length !== "number") {
        return text;
    }
    for (var i = 0; i < node.childNodes.length; i++) {
        var child = node.childNodes[i];
        if (!child) {
            continue;
        }
        if (child.nodeType === 3 || child.nodeType === 4) {
            text += (child.textContent || "");
        }
    }
    return text;
}

function firstTag(node, tagName) {
    var children = elementChildren(node);
    for (var i = 0; i < children.length; i++) {
        if (nodeTag(children[i]) === tagName) {
            return children[i];
        }
    }
    return null;
}

function namedContainer(node, tagName, name) {
    var children = elementChildren(node);
    for (var i = 0; i < children.length; i++) {
        if (nodeTag(children[i]) === tagName && nodeAttr(children[i], "name") === name) {
            return children[i];
        }
    }
    return null;
}

function firstBlock(container) {
    if (!container) {
        return null;
    }
    var children = elementChildren(container);
    var firstShadow = null;
    for (var i = 0; i < children.length; i++) {
        var tag = nodeTag(children[i]);
        if (tag === "block") {
            return children[i];
        }
        if (!firstShadow && tag === "shadow") {
            firstShadow = children[i];
        }
    }
    return firstShadow;
}

function blockType(block) {
    return block ? nodeAttr(block, "type") : "";
}

function fieldValue(block, fieldName, fallback) {
    var children = elementChildren(block);
    for (var i = 0; i < children.length; i++) {
        if (nodeTag(children[i]) === "field" && nodeAttr(children[i], "name") === fieldName) {
            return (nodeText(children[i]) || "").trim();
        }
    }
    return fallback;
}

function findFieldNode(block, fieldName) {
    var children = elementChildren(block);
    for (var i = 0; i < children.length; i++) {
        if (nodeTag(children[i]) === "field" && nodeAttr(children[i], "name") === fieldName) {
            return children[i];
        }
    }
    return null;
}

function variableKey(block, fallback) {
    var fieldNode = findFieldNode(block, "VAR");
    if (!fieldNode) {
        return fallback || "";
    }
    var varId = nodeAttr(fieldNode, "id");
    if (varId && varId.length > 0) {
        return "id:" + varId;
    }
    var varName = (nodeText(fieldNode) || "").trim();
    if (varName.length > 0) {
        return "name:" + varName;
    }
    return fallback || "";
}

function valueBlock(block, name) {
    return firstBlock(namedContainer(block, "value", name));
}

function statementBlock(block, name) {
    return firstBlock(namedContainer(block, "statement", name));
}

function nextBlock(block) {
    return firstBlock(firstTag(block, "next"));
}

function firstElementChild(node) {
    var children = elementChildren(node);
    return children.length > 0 ? children[0] : null;
}

function resolveWorkspaceAstRoot(root) {
    var current = root;
    if (!current || typeof current !== "object") {
        return null;
    }
    if (current.xml && typeof current.xml === "object") {
        current = current.xml;
    }
    if (current.root && typeof current.root === "object") {
        current = current.root;
    }
    if (current.documentElement && typeof current.documentElement === "object") {
        current = current.documentElement;
    }
    if (current.nodeType === 9 || current.nodeType === 11) {
        current = firstElementChild(current);
    }
    return current;
}

function parseWorkspaceFromXml(xmlText) {
    if (typeof DOMParser === "undefined") {
        throw new Error("DOMParser non disponibile");
    }
    var parser = new DOMParser();
    var doc = parser.parseFromString(xmlText, "text/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
        throw new Error("XML Blockly non valido");
    }
    var root = doc.documentElement;
    if (!root || nodeTag(root) !== "xml") {
        throw new Error("Workspace Blockly non valido");
    }
    return parseWorkspaceFromAst(root);
}

function parseWorkspaceFromAst(root) {
    var astRoot = resolveWorkspaceAstRoot(root);
    if (!astRoot || typeof astRoot !== "object") {
        throw new Error("Workspace Blockly non valido");
    }
    if (astRoot.nodeType !== 1 || nodeTag(astRoot) !== "xml") {
        throw new Error("Workspace Blockly non valido");
    }
    var tops = [];
    var children = elementChildren(astRoot);
    for (var i = 0; i < children.length; i++) {
        if (nodeTag(children[i]) === "block") {
            tops.push(children[i]);
        }
    }
    return tops;
}

function parseWorkspace(workspaceInput) {
    if (workspaceInput && typeof workspaceInput === "object") {
        return parseWorkspaceFromAst(workspaceInput);
    }
    if (typeof workspaceInput === "string") {
        return parseWorkspaceFromXml(workspaceInput);
    }
    throw new Error("Workspace Blockly non valido");
}

function validateWorkspaceBlocks(topBlocks) {
    var visited = 0;

    function walk(block) {
        if (!block) {
            return;
        }
        visited++;
        if (visited > MAX_BLOCK_NODES) {
            throw new Error("Workspace troppo grande per la modalita sicura");
        }

        var type = blockType(block);
        if (!ALLOWED_BLOCK_TYPES[type]) {
            throw new Error("Blocco non consentito in modalita sicura: " + type);
        }

        var children = elementChildren(block);
        for (var i = 0; i < children.length; i++) {
            var tag = nodeTag(children[i]);
            if (tag === "value" || tag === "statement" || tag === "next") {
                walk(firstBlock(children[i]));
            }
        }
    }

    for (var i = 0; i < topBlocks.length; i++) {
        walk(topBlocks[i]);
    }
}

function evaluateValue(block, ctx) {
    if (!block) {
        return 0;
    }
    step(ctx, 1);

    var type = blockType(block);
    switch (type) {
        case "math_number":
        case "math_angle":
            return toNumber(fieldValue(block, "NUM", 0), 0);

        case "math_arithmetic": {
            var op = fieldValue(block, "OP", "ADD");
            var a = toNumber(evaluateValue(valueBlock(block, "A"), ctx), 0);
            var b = toNumber(evaluateValue(valueBlock(block, "B"), ctx), 0);
            if (op === "ADD") {
                return a + b;
            }
            if (op === "MINUS") {
                return a - b;
            }
            if (op === "MULTIPLY") {
                return a * b;
            }
            if (op === "DIVIDE") {
                return b === 0 ? 0 : (a / b);
            }
            if (op === "POWER") {
                return Math.pow(a, b);
            }
            return 0;
        }

        case "math_single":
        case "math_trig":
        case "math_round": {
            var unaryOp = fieldValue(block, "OP", "ROUND");
            var n = toNumber(evaluateValue(valueBlock(block, "NUM"), ctx), 0);
            if (unaryOp === "NEG") {
                return -n;
            }
            if (unaryOp === "ABS") {
                return Math.abs(n);
            }
            if (unaryOp === "ROOT") {
                return n < 0 ? 0 : Math.sqrt(n);
            }
            if (unaryOp === "LN") {
                return n <= 0 ? 0 : Math.log(n);
            }
            if (unaryOp === "LOG10") {
                return n <= 0 ? 0 : (Math.log(n) / Math.LN10);
            }
            if (unaryOp === "EXP") {
                return Math.exp(n);
            }
            if (unaryOp === "POW10") {
                return Math.pow(10, n);
            }
            if (unaryOp === "ROUND") {
                return Math.round(n);
            }
            if (unaryOp === "ROUNDUP") {
                return Math.ceil(n);
            }
            if (unaryOp === "ROUNDDOWN") {
                return Math.floor(n);
            }
            if (unaryOp === "SIN") {
                return Math.sin(THREE.Math.degToRad(n));
            }
            if (unaryOp === "COS") {
                return Math.cos(THREE.Math.degToRad(n));
            }
            if (unaryOp === "TAN") {
                return Math.tan(THREE.Math.degToRad(n));
            }
            if (unaryOp === "ASIN") {
                return THREE.Math.radToDeg(Math.asin(n));
            }
            if (unaryOp === "ACOS") {
                return THREE.Math.radToDeg(Math.acos(n));
            }
            if (unaryOp === "ATAN") {
                return THREE.Math.radToDeg(Math.atan(n));
            }
            return n;
        }

        case "math_constant": {
            var c = fieldValue(block, "CONSTANT", "PI");
            if (c === "PI") {
                return Math.PI;
            }
            if (c === "E") {
                return Math.E;
            }
            if (c === "GOLDEN_RATIO") {
                return (1 + Math.sqrt(5)) / 2;
            }
            if (c === "SQRT2") {
                return Math.SQRT2;
            }
            if (c === "SQRT1_2") {
                return Math.SQRT1_2;
            }
            if (c === "INFINITY") {
                return MAX_ABS_VALUE;
            }
            return 0;
        }

        case "math_modulo": {
            var dividend = toNumber(evaluateValue(valueBlock(block, "DIVIDEND"), ctx), 0);
            var divisor = toNumber(evaluateValue(valueBlock(block, "DIVISOR"), ctx), 1);
            return divisor === 0 ? 0 : (dividend % divisor);
        }

        case "variables_get": {
            var getKey = variableKey(block, "");
            return ctx.variables.hasOwnProperty(getKey) ? ctx.variables[getKey] : 0;
        }

        case "logic_boolean":
            return fieldValue(block, "BOOL", "FALSE") === "TRUE";

        case "logic_compare": {
            var compareOp = fieldValue(block, "OP", "EQ");
            var compareA = evaluateValue(valueBlock(block, "A"), ctx);
            var compareB = evaluateValue(valueBlock(block, "B"), ctx);
            if (compareOp === "EQ") {
                return compareA == compareB;
            }
            if (compareOp === "NEQ") {
                return compareA != compareB;
            }
            if (compareOp === "LT") {
                return toNumber(compareA, 0) < toNumber(compareB, 0);
            }
            if (compareOp === "LTE") {
                return toNumber(compareA, 0) <= toNumber(compareB, 0);
            }
            if (compareOp === "GT") {
                return toNumber(compareA, 0) > toNumber(compareB, 0);
            }
            if (compareOp === "GTE") {
                return toNumber(compareA, 0) >= toNumber(compareB, 0);
            }
            return false;
        }

        case "logic_operation": {
            var logicOp = fieldValue(block, "OP", "AND");
            var logicA = !!evaluateValue(valueBlock(block, "A"), ctx);
            var logicB = !!evaluateValue(valueBlock(block, "B"), ctx);
            return logicOp === "AND" ? (logicA && logicB) : (logicA || logicB);
        }

        case "logic_negate":
            return !evaluateValue(valueBlock(block, "BOOL"), ctx);

        case "math_number_property": {
            var property = fieldValue(block, "PROPERTY", "EVEN");
            var checked = toNumber(evaluateValue(valueBlock(block, "NUMBER_TO_CHECK"), ctx), 0);
            if (property === "EVEN") {
                return checked % 2 === 0;
            }
            if (property === "ODD") {
                return checked % 2 === 1 || checked % 2 === -1;
            }
            if (property === "WHOLE") {
                return Math.floor(checked) === checked;
            }
            if (property === "POSITIVE") {
                return checked > 0;
            }
            if (property === "NEGATIVE") {
                return checked < 0;
            }
            if (property === "DIVISIBLE_BY") {
                var propertyDivisor = toNumber(evaluateValue(valueBlock(block, "DIVISOR"), ctx), 1);
                return propertyDivisor !== 0 && (checked % propertyDivisor === 0);
            }
            return false;
        }

        default:
            return 0;
    }
}

function fontFileName(fontDir, fontName) {
    if (fontDir === "notosansbengali") {
        if (fontName === "notosansbengali-thin") {
            return "Noto Sans Bengali Thin_Regular";
        }
        if (fontName === "notosansbengali-light") {
            return "Noto Sans Bengali Light_Regular";
        }
        if (fontName === "notosansbengali-regular") {
            return "Noto Sans Bengali_Regular";
        }
        if (fontName === "notosansbengali-semibold") {
            return "Noto Sans Bengali SemiBold_Regular";
        }
        if (fontName === "notosansbengali-bold") {
            return "Noto Sans Bengali_Bold";
        }
        if (fontName === "notosansbengali-extrabold") {
            return "Noto Sans Bengali ExtraBold_Regular";
        }
    }
    return fontName;
}

function loadFont(fontDir, fontWeight, fontStyle) {
    var fontName = fontDir + "-" + fontWeight;
    if (fontStyle && fontStyle.length > 2) {
        fontName += "-" + fontStyle;
    }
    if (loadedFonts[fontName]) {
        return loadedFonts[fontName];
    }
    var mapped = fontFileName(fontDir, fontName);
    var fontPath = fontFolder + fontDir + "/" + mapped + ".json";
    var request = new XMLHttpRequest();
    request.open("GET", fontPath, false);
    request.send(null);
    if (request.status !== 200 && request.status !== 0) {
        return null;
    }
    loadedFonts[fontName] = new THREE.Font(JSON.parse(request.responseText));
    return loadedFonts[fontName];
}

function createShape(block, ctx) {
    var type = blockType(block);
    var meshFill = fieldValue(block, "meshFill", "full");
    var geometry = null;

    if (type === "shapes_cone") {
        geometry = new THREE.ConeGeometry(
            toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10),
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 20),
            toInt(evaluateValue(valueBlock(block, "radialSegments"), ctx), 16, 3, 256),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 256),
            false,
            0,
            Math.PI * 2
        );
    } else if (type === "shapes_cylinder") {
        geometry = new THREE.CylinderGeometry(
            toNumber(evaluateValue(valueBlock(block, "radiusTop"), ctx), 10),
            toNumber(evaluateValue(valueBlock(block, "radiusBottom"), ctx), 10),
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 20),
            toInt(evaluateValue(valueBlock(block, "radialSegments"), ctx), 16, 3, 256),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 256),
            false,
            0,
            Math.PI * 2
        );
    } else if (type === "shapes_cube") {
        geometry = new THREE.BoxGeometry(
            toNumber(evaluateValue(valueBlock(block, "width"), ctx), 20),
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 20),
            toNumber(evaluateValue(valueBlock(block, "depth"), ctx), 20),
            toInt(evaluateValue(valueBlock(block, "widthSegments"), ctx), 1, 1, 256),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 256),
            toInt(evaluateValue(valueBlock(block, "depthSegments"), ctx), 1, 1, 256)
        );
    } else if (type === "shapes_sphere") {
        geometry = new THREE.SphereGeometry(
            toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10),
            toInt(evaluateValue(valueBlock(block, "widthSegments"), ctx), 16, 3, 256),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 12, 2, 256)
        );
    } else if (type === "shapes_halfsphere") {
        geometry = new THREE.HalfsphereGeometry(
            toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10),
            toInt(evaluateValue(valueBlock(block, "widthSegments"), ctx), 16, 3, 256),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 8, 2, 256)
        );
    } else if (type === "shapes_roof") {
        geometry = new THREE.RoofGeometry(
            toNumber(evaluateValue(valueBlock(block, "width"), ctx), 20),
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 10),
            toNumber(evaluateValue(valueBlock(block, "depth"), ctx), 20),
            toInt(evaluateValue(valueBlock(block, "widthSegments"), ctx), 1, 1, 256),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 256),
            toInt(evaluateValue(valueBlock(block, "depthSegments"), ctx), 1, 1, 256)
        );
    } else if (type === "shapes_roundedroof") {
        geometry = new THREE.RoundedroofGeometry(
            toNumber(evaluateValue(valueBlock(block, "width"), ctx), 20),
            toNumber(evaluateValue(valueBlock(block, "depth"), ctx), 20),
            toInt(evaluateValue(valueBlock(block, "widthSegments"), ctx), 1, 1, 256),
            toInt(evaluateValue(valueBlock(block, "radialSegments"), ctx), 16, 3, 256),
            toInt(evaluateValue(valueBlock(block, "depthSegments"), ctx), 1, 1, 256)
        );
    } else if (type === "shapes_pyramid") {
        var pyramidWidth = toNumber(evaluateValue(valueBlock(block, "width"), ctx), 20);
        var pyramidDepth = toNumber(evaluateValue(valueBlock(block, "depth"), ctx), 20);
        var pyramidBaseSides = toInt(evaluateValue(valueBlock(block, "baseSides"), ctx), 4, 3, 12);
        var pyramidRegularBase = evaluateValue(valueBlock(block, "regularBase"), ctx) === true;
        if (pyramidRegularBase) {
            pyramidDepth = pyramidWidth * THREE.PyramidGeometry.getRegularBaseRatio(pyramidBaseSides);
        }
        geometry = new THREE.PyramidGeometry(
            pyramidWidth,
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 20),
            pyramidDepth,
            toInt(evaluateValue(valueBlock(block, "widthSegments"), ctx), 1, 1, 256),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 256),
            toInt(evaluateValue(valueBlock(block, "depthSegments"), ctx), 1, 1, 256),
            pyramidBaseSides,
            pyramidRegularBase
        );
    } else if (type === "shapes_tube") {
        var inner = Math.max(0, toNumber(evaluateValue(valueBlock(block, "innerRadius"), ctx), 5));
        var outer = Math.max(inner + 0.01, toNumber(evaluateValue(valueBlock(block, "outerRadius"), ctx), 10));
        var roundSize = toNumber(evaluateValue(valueBlock(block, "roundSize"), ctx), 0);
        geometry = new THREE.TubesegmentGeometry(
            inner,
            outer,
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 20),
            16,
            roundSize > 0,
            toNumber(evaluateValue(valueBlock(block, "roundHeight"), ctx), roundSize),
            roundSize,
            toInt(evaluateValue(valueBlock(block, "roundPrecision"), ctx), 8, 4, 64),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 256)
        );
    } else if (type === "shapes_tetrahedron") {
        geometry = new THREE.TetrahedronGeometry(toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10), 0);
    } else if (type === "shapes_octahedron") {
        geometry = new THREE.OctahedronGeometry(toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10), 0);
    } else if (type === "shapes_dodecahedron") {
        geometry = new THREE.DodecahedronGeometry(toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10), 0);
    } else if (type === "shapes_icosahedron") {
        geometry = new THREE.IcosahedronGeometry(toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10), 0);
    } else if (type === "shapes_heart") {
        var heartRoundSize = toNumber(evaluateValue(valueBlock(block, "roundSize"), ctx), 0);
        geometry = new THREE.HeartGeometry(
            toNumber(evaluateValue(valueBlock(block, "size"), ctx), 10),
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 10),
            toInt(evaluateValue(valueBlock(block, "segments"), ctx), 16, 3, 256),
            heartRoundSize > 0,
            toNumber(evaluateValue(valueBlock(block, "roundHeight"), ctx), heartRoundSize),
            heartRoundSize,
            toInt(evaluateValue(valueBlock(block, "roundPrecision"), ctx), 8, 4, 64),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 256)
        );
    } else if (type === "shapes_star") {
        var starRoundSize = toNumber(evaluateValue(valueBlock(block, "roundSize"), ctx), 0);
        geometry = new THREE.StarGeometry(
            toInt(evaluateValue(valueBlock(block, "peaks"), ctx), 5, 3, 128),
            toNumber(evaluateValue(valueBlock(block, "size"), ctx), 10),
            toNumber(evaluateValue(valueBlock(block, "height"), ctx), 10),
            starRoundSize > 0,
            toNumber(evaluateValue(valueBlock(block, "roundHeight"), ctx), starRoundSize),
            starRoundSize,
            toInt(evaluateValue(valueBlock(block, "roundPrecision"), ctx), 8, 4, 64),
            toInt(evaluateValue(valueBlock(block, "heightSegments"), ctx), 1, 1, 128)
        );
    } else if (type === "shapes_torus") {
        geometry = new THREE.TorusGeometry(
            toNumber(evaluateValue(valueBlock(block, "radius"), ctx), 10),
            toNumber(evaluateValue(valueBlock(block, "tube"), ctx), 3),
            toInt(evaluateValue(valueBlock(block, "radialSegments"), ctx), 16, 3, 256),
            toInt(evaluateValue(valueBlock(block, "tubularSegments"), ctx), 32, 3, 256),
            Math.PI * 2
        );
        var torusMatrix = new THREE.Matrix4();
        var torusQuaternion = new THREE.Quaternion();
        torusQuaternion.setFromEuler(new THREE.Euler(Math.PI * 1.5, 0, 0, "XYZ"));
        torusMatrix.compose(new THREE.Vector3(0, 0, 0), torusQuaternion, new THREE.Vector3(1, 1, 1));
        geometry.applyMatrix(torusMatrix);
        geometry.center();
    } else if (type === "shapes_text") {
        var text = fieldValue(block, "text", "testo");
        if (text.length > 256) {
            text = text.substring(0, 256);
        }
        var family = fieldValue(block, "font", "roboto");
        var weight = fieldValue(block, "font_weight", "regular");
        var migrated = ScholastiCADLegacyTextFonts.resolve(family + "-" + weight, text);
        var parts = migrated.font.split("-");
        text = migrated.text;
        var font = loadFont(parts[0], parts[1], migrated.font === family + "-" + weight ? fieldValue(block, "font_style", " ") : " ");
        if (!font) {
            return null;
        }
        var txtRoundSize = toNumber(evaluateValue(valueBlock(block, "roundSize"), ctx), 0);
        geometry = new THREE.TextGeometry(text, {
            font: font,
            size: toNumber(evaluateValue(valueBlock(block, "size"), ctx), 10),
            height: toNumber(evaluateValue(valueBlock(block, "height"), ctx), 2),
            curveSegments: toInt(evaluateValue(valueBlock(block, "curveSegments"), ctx), 8, 1, 64),
            bevelEnabled: txtRoundSize > 0,
            bevelThickness: toNumber(evaluateValue(valueBlock(block, "roundHeight"), ctx), txtRoundSize),
            bevelSize: txtRoundSize
        });
        geometry.computeFlatVertexNormals();
        geometry.computeBoundingBox();
        var txtMatrix = new THREE.Matrix4();
        var txtQuaternion = new THREE.Quaternion();
        txtQuaternion.setFromEuler(new THREE.Euler(Math.PI * 1.5, 0, 0, "XYZ"));
        txtMatrix.compose(new THREE.Vector3(0, 0, 0), txtQuaternion, new THREE.Vector3(1, 1, 1));
        geometry.applyMatrix(txtMatrix);
        geometry.center();
    }

    if (geometry) {
        geometry.hole = (meshFill === "hole");
    }
    return geometry;
}

function applyTransformChain(geometry, transformBlock, ctx) {
    var current = transformBlock;
    while (current) {
        step(ctx, 1);
        var type = blockType(current);
        if (type === "transformation_move") {
            geometry.translate(
                toNumber(evaluateValue(valueBlock(current, "moveX"), ctx), 0),
                toNumber(evaluateValue(valueBlock(current, "moveY"), ctx), 0),
                toNumber(evaluateValue(valueBlock(current, "moveZ"), ctx), 0)
            );
        } else if (type === "transformation_rotate") {
            var x = toNumber(evaluateValue(valueBlock(current, "rotateX"), ctx), 0);
            var y = toNumber(evaluateValue(valueBlock(current, "rotateY"), ctx), 0);
            var z = toNumber(evaluateValue(valueBlock(current, "rotateZ"), ctx), 0);
            var around = fieldValue(current, "rotateAround", "origin");
            if (around === "center") {
                geometry.computeBoundingBox();
                var center = new THREE.Vector3();
                geometry.boundingBox.getCenter(center);
                geometry.translate(-center.x, -center.y, -center.z);
                geometry.applyMatrix(new THREE.Matrix4().makeRotationFromEuler(
                    new THREE.Euler(THREE.Math.degToRad(x), THREE.Math.degToRad(y), THREE.Math.degToRad(z))
                ));
                geometry.translate(center.x, center.y, center.z);
            } else {
                geometry.applyMatrix(new THREE.Matrix4().makeRotationFromEuler(
                    new THREE.Euler(THREE.Math.degToRad(x), THREE.Math.degToRad(y), THREE.Math.degToRad(z))
                ));
            }
        } else if (type === "transformation_scale") {
            geometry.scale(
                toNumber(evaluateValue(valueBlock(current, "scaleX"), ctx), 1),
                toNumber(evaluateValue(valueBlock(current, "scaleY"), ctx), 1),
                toNumber(evaluateValue(valueBlock(current, "scaleZ"), ctx), 1)
            );
        } else if (type === "transformation_twist" || type === "transformation_taper" || type === "transformation_bend" || type === "transformation_envelope") {
            throw new Error("Blocco non supportato in modalita sicura: " + type);
        }
        current = nextBlock(current);
    }
    return geometry;
}

function executeStatements(startBlock, ctx) {
    var current = startBlock;
    while (current) {
        step(ctx, 1);
        var type = blockType(current);

        if (type.indexOf("shapes_") === 0) {
            var shape = createShape(current, ctx);
            if (shape) {
                shape = applyTransformChain(shape, statementBlock(current, "transformations"), ctx);
                if (shape.hole) {
                    ctx.holeGeometries.push(shape);
                } else {
                    ctx.solidGeometries.push(shape);
                }
            }
        } else if (type === "controls_repeat_ext") {
            var repeatTimes = toInt(evaluateValue(valueBlock(current, "TIMES"), ctx), 0, 0, MAX_LOOP_ITERATIONS);
            var repeatBody = statementBlock(current, "DO");
            for (var r = 0; r < repeatTimes; r++) {
                executeStatements(repeatBody, ctx);
            }
        } else if (type === "controls_for") {
            var varName = variableKey(current, "name:i");
            var fromValue = toNumber(evaluateValue(valueBlock(current, "FROM"), ctx), 0);
            var toValue = toNumber(evaluateValue(valueBlock(current, "TO"), ctx), 0);
            var stepValue = Math.abs(toNumber(evaluateValue(valueBlock(current, "BY"), ctx), 1));
            if (stepValue === 0) {
                stepValue = 1;
            }
            var forBody = statementBlock(current, "DO");
            var loopCount = 0;
            if (fromValue <= toValue) {
                for (var up = fromValue; up <= toValue; up += stepValue) {
                    loopCount++;
                    if (loopCount > MAX_LOOP_ITERATIONS) {
                        throw new Error("Limite sicurezza superato: loop troppo lungo");
                    }
                    ctx.variables[varName] = up;
                    executeStatements(forBody, ctx);
                }
            } else {
                for (var down = fromValue; down >= toValue; down -= stepValue) {
                    loopCount++;
                    if (loopCount > MAX_LOOP_ITERATIONS) {
                        throw new Error("Limite sicurezza superato: loop troppo lungo");
                    }
                    ctx.variables[varName] = down;
                    executeStatements(forBody, ctx);
                }
            }
        } else if (type === "variables_set") {
            ctx.variables[variableKey(current, "")] = evaluateValue(valueBlock(current, "VALUE"), ctx);
        } else if (type === "math_change") {
            var chVar = variableKey(current, "");
            var currentVal = toNumber(ctx.variables[chVar], 0);
            ctx.variables[chVar] = currentVal + toNumber(evaluateValue(valueBlock(current, "DELTA"), ctx), 0);
        }

        current = nextBlock(current);
    }
}

function expandedHoleGeometry(sourceGeometry, epsilon) {
    if (!sourceGeometry || typeof sourceGeometry.clone !== "function") {
        return sourceGeometry;
    }
    var geometry = sourceGeometry.clone();
    if (!epsilon || epsilon <= 0) {
        return geometry;
    }
    if (typeof geometry.computeBoundingBox === "function") {
        geometry.computeBoundingBox();
    }
    if (!geometry.boundingBox) {
        return geometry;
    }

    var min = geometry.boundingBox.min;
    var max = geometry.boundingBox.max;
    var sizeX = max.x - min.x;
    var sizeY = max.y - min.y;
    var sizeZ = max.z - min.z;
    var centerX = (min.x + max.x) / 2;
    var centerY = (min.y + max.y) / 2;
    var centerZ = (min.z + max.z) / 2;

    var safeMin = 1e-9;
    var scaleX = sizeX > safeMin ? ((sizeX + (epsilon * 2)) / sizeX) : 1;
    var scaleY = sizeY > safeMin ? ((sizeY + (epsilon * 2)) / sizeY) : 1;
    var scaleZ = sizeZ > safeMin ? ((sizeZ + (epsilon * 2)) / sizeZ) : 1;

    geometry.translate(-centerX, -centerY, -centerZ);
    geometry.scale(scaleX, scaleY, scaleZ);
    geometry.translate(centerX, centerY, centerZ);
    return geometry;
}

function roundedNumber(value, digits) {
    var factor = Math.pow(10, digits || 6);
    return Math.round(value * factor) / factor;
}

function geometryBoundsKey(geometry, digits) {
    if (!geometry || typeof geometry.computeBoundingBox !== "function") {
        return "";
    }
    geometry.computeBoundingBox();
    if (!geometry.boundingBox) {
        return "";
    }
    var min = geometry.boundingBox.min;
    var max = geometry.boundingBox.max;
    var d = digits || 4;
    return [
        roundedNumber(min.x, d),
        roundedNumber(min.y, d),
        roundedNumber(min.z, d),
        roundedNumber(max.x, d),
        roundedNumber(max.y, d),
        roundedNumber(max.z, d)
    ].join("|");
}

function applyBooleanStyleRepair(geometry) {
    if (!geometry) {
        return geometry;
    }
    var utils = THREE && THREE.BooleanGeometryUtils ? THREE.BooleanGeometryUtils : null;
    if (!utils || typeof utils.buildTopologyReport !== "function") {
        return geometry;
    }

    var reportScore = function(report) {
        if (!report) {
            return Number.MAX_SAFE_INTEGER;
        }
        return (
            ((report.invalidVertices || 0) * 1000000) +
            ((report.degenerateFaces || 0) * 100000) +
            ((report.nonManifoldEdges || 0) * 1000) +
            ((report.coordOver2Edges || 0) * 100) +
            ((report.coordBoundaryEdges || 0) * 50) +
            ((report.boundaryEdges || 0) * 10)
        );
    };

    var reportBefore = utils.buildTopologyReport(geometry);
    if (!reportBefore) {
        return geometry;
    }

    if (reportBefore.boundaryEdges === 0 && reportBefore.nonManifoldEdges === 0 && reportBefore.coordOver2Edges === 0) {
        return geometry;
    }

    var candidate = typeof geometry.clone === "function" ? geometry.clone() : null;
    if (!candidate) {
        return geometry;
    }

    try {
        if (typeof utils.cleanupGeometry === "function") {
            utils.cleanupGeometry(candidate, {
                skipWeld: true,
                skipDegenerateRemoval: false,
                degenerateEpsilon: 1e-12
            });
        }
        if (typeof utils.closePlanarBoundaryHoles === "function") {
            utils.closePlanarBoundaryHoles(candidate, {
                maxPlaneRange: 1e-2,
                maxLoopVertices: 4096
            });
        }
        if (typeof utils.closeBoundaryHolesByCentroid === "function") {
            var maxLoops = Math.min(1024, Math.max(128, reportBefore.boundaryEdges));
            utils.closeBoundaryHolesByCentroid(candidate, {
                maxLoopVertices: 384,
                maxLoops: maxLoops
            });
        }
        if (typeof utils.cleanupGeometry === "function") {
            utils.cleanupGeometry(candidate, {
                skipWeld: true,
                skipDegenerateRemoval: false,
                degenerateEpsilon: 1e-12
            });
        }
        var reportAfter = utils.buildTopologyReport(candidate);
        var scoreBefore = reportScore(reportBefore);
        var scoreAfter = reportScore(reportAfter);
        var introducesNonManifold = (reportAfter.nonManifoldEdges || 0) > (reportBefore.nonManifoldEdges || 0);
        var worsensCoordOver2 = (reportAfter.coordOver2Edges || 0) > (reportBefore.coordOver2Edges || 0);

        console.warn("[Security/P1] Blockly repair topology", {
            beforeBoundary: reportBefore.boundaryEdges,
            afterBoundary: reportAfter ? reportAfter.boundaryEdges : null,
            beforeNonManifold: reportBefore.nonManifoldEdges,
            afterNonManifold: reportAfter ? reportAfter.nonManifoldEdges : null,
            beforeCoordOver2: reportBefore.coordOver2Edges,
            afterCoordOver2: reportAfter ? reportAfter.coordOver2Edges : null,
            accepted: !introducesNonManifold && !worsensCoordOver2 && scoreAfter < scoreBefore
        });

        if (!introducesNonManifold && !worsensCoordOver2 && scoreAfter < scoreBefore) {
            return candidate;
        }
    } catch (repairError) {
        console.warn("[Security/P1] Blockly repair error:", repairError.message);
    }

    return geometry;
}

function buildPreparedMeshForCSG(geometry, isHole) {
    if (!geometry) {
        return null;
    }
    var sourceGeometry = (typeof geometry.clone === "function") ? geometry.clone() : geometry;
    var sourceMesh = new THREE.Mesh(sourceGeometry, new THREE.MeshNormalMaterial());
    sourceMesh.hole = !!isHole;

    var utils = THREE && THREE.BooleanGeometryUtils ? THREE.BooleanGeometryUtils : null;
    if (!utils || typeof utils.prepareMeshForBoolean !== "function") {
        return sourceMesh;
    }

    try {
        var prepared = utils.prepareMeshForBoolean(sourceMesh, {
            autoRepair: true,
            useWorldMatrix: false
        });
        if (prepared && prepared.geometry) {
            return prepared;
        }
    } catch (prepareError) {
        console.warn("[Security/P1] Blockly CSG prepare fallback:", prepareError.message);
    }

    return sourceMesh;
}

function renderResultLegacy(solids, holes) {
    if (!solids || solids.length <= 0) {
        return emptyGeometryJson();
    }

    var csg = null;
    for (var i = 0; i < solids.length; i++) {
        try {
            var preparedSolid = buildPreparedMeshForCSG(solids[i], false);
            if (!preparedSolid || !preparedSolid.geometry) {
                continue;
            }
            var solidCSG = new THREE.CSG.fromMesh(preparedSolid);
            if (!solidCSG || !solidCSG.polygons) {
                continue;
            }
            if (!csg) {
                csg = solidCSG;
            } else {
                csg = csg.union(solidCSG);
            }
        } catch (solidError) {
            console.warn("[Security/P1] Errore CSG union:", solidError.message);
        }
    }

    if (!csg || !csg.polygons) {
        return emptyGeometryJson();
    }

    var holeCsgList = [];
    var holeKeys = Object.create(null);
    for (var h = 0; h < holes.length; h++) {
        try {
            var holeGeometry = expandedHoleGeometry(holes[h], CSG_HOLE_EPSILON);
            var holeKey = geometryBoundsKey(holeGeometry, 4);
            if (holeKey && holeKeys[holeKey]) {
                continue;
            }
            if (holeKey) {
                holeKeys[holeKey] = true;
            }
            var preparedHole = buildPreparedMeshForCSG(holeGeometry, true);
            if (!preparedHole || !preparedHole.geometry) {
                continue;
            }
            var holeCSG = new THREE.CSG.fromMesh(preparedHole);
            if (holeCSG && holeCSG.polygons) {
                holeCsgList.push(holeCSG);
            }
        } catch (holeError) {
            console.warn("[Security/P1] Errore CSG hole build:", holeError.message);
        }
    }

    if (holeCsgList.length > 0) {
        var mergedHoles = holeCsgList[0];
        var holeUnionFailed = false;

        for (var hu = 1; hu < holeCsgList.length; hu++) {
            try {
                mergedHoles = mergedHoles.union(holeCsgList[hu]);
            } catch (holeUnionError) {
                holeUnionFailed = true;
                console.warn("[Security/P1] Errore CSG hole union, fallback sequential:", holeUnionError.message);
                break;
            }
        }

        if (!holeUnionFailed) {
            try {
                csg = csg.subtract(mergedHoles);
            } catch (singleSubtractError) {
                holeUnionFailed = true;
                console.warn("[Security/P1] Errore CSG single subtract, fallback sequential:", singleSubtractError.message);
            }
        }

        if (holeUnionFailed) {
            for (var hs = 0; hs < holeCsgList.length; hs++) {
                try {
                    csg = csg.subtract(holeCsgList[hs]);
                } catch (holeSubtractError) {
                    console.warn("[Security/P1] Errore CSG subtract fallback:", holeSubtractError.message);
                }
            }
        }
    }

    try {
        var resultGeometry = THREE.CSG.toGeometry(csg);
        resultGeometry = applyBooleanStyleRepair(resultGeometry);
        return resultGeometry.toJSON();
    } catch (toGeometryError) {
        console.warn("[Security/P1] Errore CSG->Geometry:", toGeometryError.message);
        return emptyGeometryJson();
    }
}

var blocklyBooleanBackendCache = {
    manifold: null,
    legacy: null
};

function getBlocklyBooleanBackend(name) {
    if (!name) {
        return null;
    }
    if (blocklyBooleanBackendCache[name]) {
        return blocklyBooleanBackendCache[name];
    }
    if (!THREE.BooleanBackends || typeof THREE.BooleanBackends[name] !== "function") {
        return null;
    }
    var backendOptions = {};
    if (name === "manifold") {
        backendOptions = {
            workerUrl: "workers/manifold-boolean-worker.js",
            manifoldScriptUrl: "../../lib/manifold/manifold.js",
            manifoldWasmUrl: "../../lib/manifold/manifold.wasm",
            requestTimeoutMs: 25000
        };
    }
    try {
        blocklyBooleanBackendCache[name] = THREE.BooleanBackends[name](backendOptions);
    } catch (backendError) {
        console.warn("[Security/P1] Impossibile inizializzare backend Blockly", name, backendError.message);
        blocklyBooleanBackendCache[name] = null;
    }
    return blocklyBooleanBackendCache[name];
}

function meshForBackend(geometry, isHole) {
    var clone = (geometry && typeof geometry.clone === "function") ? geometry.clone() : geometry;
    var mesh = new THREE.Mesh(clone, new THREE.MeshNormalMaterial());
    mesh.hole = !!isHole;
    // A copy does not keep the type of its source.
    mesh.isText = !!(geometry && geometry.type === "TextGeometry");
    mesh.updateMatrix();
    mesh.updateMatrixWorld(true);
    return mesh;
}

function runBooleanSequenceWithBackend(backend, solids, holes) {
    if (!backend || typeof backend.run !== "function") {
        return Promise.reject(new Error("BACKEND_NON_DISPONIBILE"));
    }
    if (!solids || solids.length === 0) {
        return Promise.resolve(emptyGeometryJson());
    }

    var resultMesh = meshForBackend(solids[0], false);
    var sequence = Promise.resolve();

    for (var s = 1; s < solids.length; s++) {
        (function(solidGeometry) {
            sequence = sequence.then(function() {
                var nextMesh = meshForBackend(solidGeometry, false);
                return backend.run("union", resultMesh, nextMesh, {
                    autoRepair: true,
                    useWorldMatrix: false
                }).then(function(result) {
                    if (!result || !result.geometry) {
                        throw new Error("BOOLEAN_UNION_RESULT_INVALID");
                    }
                    resultMesh = meshForBackend(result.geometry, false);
                });
            });
        })(solids[s]);
    }

    for (var h = 0; h < holes.length; h++) {
        (function(holeGeometry) {
            sequence = sequence.then(function() {
                var expanded = expandedHoleGeometry(holeGeometry, CSG_HOLE_EPSILON);
                var nextHole = meshForBackend(expanded, true);
                nextHole.isText = !!(holeGeometry && holeGeometry.type === "TextGeometry");
                return backend.run("subtract", resultMesh, nextHole, {
                    autoRepair: true,
                    useWorldMatrix: false
                }).then(function(result) {
                    if (!result || !result.geometry) {
                        throw new Error("BOOLEAN_SUBTRACT_RESULT_INVALID");
                    }
                    resultMesh = meshForBackend(result.geometry, false);
                });
            });
        })(holes[h]);
    }

    return sequence.then(function() {
        if (!resultMesh || !resultMesh.geometry) {
            return emptyGeometryJson();
        }
        var finalGeometry = applyBooleanStyleRepair(resultMesh.geometry);
        return finalGeometry.toJSON();
    });
}

function renderResult(solids, holes) {
    var manifoldBackend = getBlocklyBooleanBackend("manifold");
    if (manifoldBackend) {
        return runBooleanSequenceWithBackend(manifoldBackend, solids, holes).catch(function(manifoldError) {
            console.warn("[Security/P1] Blockly manifold fallback a legacy:", manifoldError.message);
            var legacyBackend = getBlocklyBooleanBackend("legacyThreeCSG");
            if (legacyBackend) {
                return runBooleanSequenceWithBackend(legacyBackend, solids, holes).catch(function(legacyError) {
                    console.warn("[Security/P1] Blockly legacy backend fallito, uso CSG locale:", legacyError.message);
                    return renderResultLegacy(solids, holes);
                });
            }
            return renderResultLegacy(solids, holes);
        });
    }

    var legacyBackend = getBlocklyBooleanBackend("legacyThreeCSG");
    if (legacyBackend) {
        return runBooleanSequenceWithBackend(legacyBackend, solids, holes).catch(function(legacyError) {
            console.warn("[Security/P1] Blockly legacy backend fallito, uso CSG locale:", legacyError.message);
            return renderResultLegacy(solids, holes);
        });
    }

    return Promise.resolve(renderResultLegacy(solids, holes));
}

function runSecureBlockly(workspaceInput) {
    var tops = parseWorkspace(workspaceInput);
    validateWorkspaceBlocks(tops);
    var ctx = {
        solidGeometries: [],
        holeGeometries: [],
        variables: {},
        steps: 0
    };
    for (var i = 0; i < tops.length; i++) {
        executeStatements(tops[i], ctx);
    }
    return renderResult(ctx.solidGeometries, ctx.holeGeometries);
}

onmessage = function(e) {
    var payload = e.data || {};
    var xml = "";
    var ast = null;

    if (typeof payload === "string") {
        xml = payload;
    } else if (Array.isArray(payload) && payload.length > 0) {
        if (typeof payload[0] === "string" && payload[0].indexOf("<xml") !== -1) {
            xml = payload[0];
        } else if (payload[0] && typeof payload[0] === "object") {
            if (typeof payload[0].xml === "string") {
                xml = payload[0].xml;
            }
            if (payload[0].ast && typeof payload[0].ast === "object") {
                ast = payload[0].ast;
            }
        }
    } else if (payload && typeof payload === "object") {
        if (typeof payload.xml === "string") {
            xml = payload.xml;
        }
        if (payload.ast && typeof payload.ast === "object") {
            ast = payload.ast;
        }
    }

    if (!ast && (!xml || xml.trim().length === 0)) {
        postMessage({
            status: "error",
            error: "Workspace Blockly vuoto o payload non valido",
            geometry: emptyGeometryJson()
        });
        return;
    }

    Promise.resolve()
        .then(function() {
            return runSecureBlockly(ast || xml);
        })
        .catch(function(primaryError) {
            if (ast && xml && xml.trim().length > 0) {
                console.warn("[Security/P1] AST non valido, fallback su XML:", primaryError.message);
                return runSecureBlockly(xml);
            }
            throw primaryError;
        })
        .then(function(geometry) {
            postMessage({
                status: "ok",
                geometry: geometry
            });
        })
        .catch(function(error) {
            console.error("[Security/P1] Secure Blockly execution error:", error);
            postMessage({
                status: "error",
                error: (error && error.message) ? error.message : "Errore esecuzione sicura Blockly",
                geometry: emptyGeometryJson()
            });
        });
};
