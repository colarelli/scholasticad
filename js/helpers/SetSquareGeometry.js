/**   Software di modellazione 3D ScholastiCAD
 *
 *    ScholastiCAD - Copyright (C) 2026 Stefano Colarelli - stefano.colarelli@educational.city
 *    Licenza: GNU Affero General Public License v3
 *    Vedi LIBRERIE_E_LICENZE.md per dettagli completi su licenze e riferimenti
 *
 *    This program is free software: you can redistribute it and/or modify
 *    it under the terms of the GNU Affero General Public License as
 *    published by the Free Software Foundation, either version 3 of the
 *    License, or (at your option) any later version.
 *
 *    This program is distributed in the hope that it will be useful,
 *    but WITHOUT ANY WARRANTY; without even the implied warranty of
 *    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 *    GNU Affero General Public License for more details.
 *
 *    You should have received a copy of the GNU Affero General Public License
 *    along with this program.  If not, see <http://www.gnu.org/licenses/>.
 *
 *    SetSquareGeometry - Squadra parametrica (triangolo rettangolo a piastra)
 *    Dipende da: RulerGeometry.js (per funzioni helper condivise)
**/

// Crea Shape triangolare con arrotondamento opzionale ai vertici
function buildTriangleShape(legA, legB, roundCorners) {
    var shape = new THREE.Shape();
    var r = Math.max(0, roundCorners);
    r = Math.min(r, legA / 4, legB / 4);

    if (r > 0) {
        // Vertice A (angolo retto, 90°): (0,0)
        shape.moveTo(r, 0);
        shape.lineTo(legA - r, 0);
        // Vertice C (legA, 0): arco
        shape.quadraticCurveTo(legA, 0, legA - r * legB / Math.sqrt(legA * legA + legB * legB), r * legA / Math.sqrt(legA * legA + legB * legB));
        // Ipotenusa: da C verso B
        var hypLen = Math.sqrt(legA * legA + legB * legB);
        var dx = -legA / hypLen;
        var dy = legB / hypLen;
        shape.lineTo(r * legA / hypLen, legB - r * legB / hypLen);
        // Vertice B (0, legB): arco
        shape.quadraticCurveTo(0, legB, 0, legB - r);
        shape.lineTo(0, r);
        // Torna a vertice A: arco
        shape.quadraticCurveTo(0, 0, r, 0);
    } else {
        shape.moveTo(0, 0);
        shape.lineTo(legA, 0);
        shape.lineTo(0, legB);
        shape.lineTo(0, 0);
    }

    return shape;
}

// Crea Shape triangolare per il foro interno (finestra)
function buildWindowHole(legA, legB, border) {
    var hyp = Math.sqrt(legA * legA + legB * legB);

    // Vertici finestra: inset di border da ogni lato
    var ax = border;
    var ay = border;
    var cx = legA - border * (legA + hyp) / legB;
    var cy = border;
    var bx = border;
    var by = legB - border * (legB + hyp) / legA;

    // Verifica che la finestra sia valida (area minima)
    if (cx <= ax + 2 || by <= ay + 2) {
        return null;
    }

    var hole = new THREE.Path();
    hole.moveTo(ax, ay);
    hole.lineTo(cx, cy);
    hole.lineTo(bx, by);
    hole.lineTo(ax, ay);

    return hole;
}


function applySetSquareChamferShear(geometry, totalA, totalB, chamferDepth, topZ, baseZ, markSide) {
    if (!geometry || !geometry.vertices || !geometry.faces || chamferDepth <= 0 || topZ <= baseZ) {
        return;
    }
    var zRange = Math.max(1e-6, topZ - baseZ);
    var eps = 1e-6;

    for (var i = 0; i < geometry.vertices.length; i++) {
        var v = geometry.vertices[i];
        if (!v || v.z <= baseZ + eps) {
            continue;
        }
        var zRatio = (v.z - baseZ) / zRange;
        if (zRatio < 0) zRatio = 0;
        if (zRatio > 1) zRatio = 1;

        var deltaA = 0;
        var deltaB = 0;

        // Cateto A (bordo y=0): stesso profilo lineare del cateto B.
        // L'adattamento in punta viene gestito con un clip geometrico dedicato.
        if (markSide === 'legA' || markSide === 'A+B') {
            var yDist = Math.max(0, Math.min(chamferDepth, v.y));
            var yBand = 1 - (yDist / chamferDepth);
            deltaA = chamferDepth * zRatio * yBand;
        }

        // Cateto B (bordo x=0): profilo lineare originale (stabile).
        if (markSide === 'legB' || markSide === 'A+B') {
            var xDist = Math.max(0, Math.min(chamferDepth, v.x));
            var xBand = 1 - (xDist / chamferDepth);
            deltaB = chamferDepth * zRatio * xBand;
        }

        if (markSide === 'A+B') {
            // Nel quadratino d'angolo (A e B attivi insieme) applichiamo
            // entrambe le componenti per evitare il "dente" su uno dei due cateti.
            if (deltaA > eps && deltaB > eps) {
                v.y += deltaA;
                v.x += deltaB;
            } else if (deltaA >= deltaB) {
                v.y += deltaA;
            } else {
                v.x += deltaB;
            }
        } else {
            v.y += deltaA;
            v.x += deltaB;
        }

        if ((markSide === 'legA' || markSide === 'A+B') && v.z > baseZ + eps) {
            // In punta A (vicino all'ipotenusa) il taper automatico crea un prisma extra.
            // Clippiamo la banda scanalata alla stessa sezione del cateto B.
            var tipClipX = totalA - chamferDepth;
            if (v.x > tipClipX && v.y <= (chamferDepth + eps)) {
                v.x = tipClipX;
                var targetY = chamferDepth * zRatio;
                if (v.y < targetY) {
                    v.y = targetY;
                }
            }
        }

        if (v.x < 0) v.x = 0;
        if (v.y < 0) v.y = 0;
        if (v.x > totalA) v.x = totalA;
        if (v.y > totalB) v.y = totalB;

        var maxY = totalB * (1 - (v.x / totalA));
        if (v.y > maxY) {
            v.y = maxY;
        }
    }

    geometry.computeFaceNormals();
    geometry.computeVertexNormals();
}

function normalizeSetSquarePathPoints(points, epsilon) {
    if (!points || points.length < 3) {
        return [];
    }
    var eps = epsilon !== undefined ? epsilon : 1e-6;
    var out = [];

    for (var i = 0; i < points.length; i++) {
        var p = points[i];
        if (!p || !isFinite(p.x) || !isFinite(p.y)) {
            continue;
        }
        if (out.length === 0) {
            out.push({ x: p.x, y: p.y });
            continue;
        }
        var prev = out[out.length - 1];
        if (Math.abs(prev.x - p.x) <= eps && Math.abs(prev.y - p.y) <= eps) {
            continue;
        }
        out.push({ x: p.x, y: p.y });
    }

    if (out.length >= 2) {
        var first = out[0];
        var last = out[out.length - 1];
        if (Math.abs(first.x - last.x) <= eps && Math.abs(first.y - last.y) <= eps) {
            out.pop();
        }
    }

    return out.length >= 3 ? out : [];
}

function appendSetSquareHolePath(shape, points) {
    if (!shape || !points || points.length < 3) {
        return;
    }
    var clean = normalizeSetSquarePathPoints(points, 1e-5);
    if (clean.length < 3) {
        return;
    }
    var path = new THREE.Path();
    path.moveTo(clean[0].x, clean[0].y);
    for (var i = 1; i < clean.length; i++) {
        path.lineTo(clean[i].x, clean[i].y);
    }
    path.closePath();
    shape.holes.push(path);
}

function addSetSquareTextAsTopHoles(topShape, text, font, size, centerX, centerY, rotationRad, islandShapes) {
    if (!topShape || !font || !text) {
        return;
    }
    var shapes = font.generateShapes(text, size);
    if (!shapes || shapes.length === 0) {
        return;
    }

    var textGeom = new THREE.ShapeGeometry(shapes);
    textGeom.computeBoundingBox();
    if (!textGeom.boundingBox) {
        return;
    }

    var bb = textGeom.boundingBox;
    var textWidth = bb.max.x - bb.min.x;
    var textHeight = bb.max.y - bb.min.y;
    var dx = centerX - (bb.min.x + textWidth / 2);
    var dy = centerY - (bb.min.y + textHeight / 2);
    var cosR = Math.cos(rotationRad || 0);
    var sinR = Math.sin(rotationRad || 0);

    var transformPoint = function(pt) {
        var x = pt.x + dx;
        var y = pt.y + dy;
        if (rotationRad) {
            var rx = x - centerX;
            var ry = y - centerY;
            x = centerX + (rx * cosR - ry * sinR);
            y = centerY + (rx * sinR + ry * cosR);
        }
        return { x: x, y: y };
    };

    for (var si = 0; si < shapes.length; si++) {
        var extracted = shapes[si].extractPoints(3);
        if (!extracted || !extracted.shape || extracted.shape.length < 3) {
            continue;
        }

        var outerPts = [];
        for (var oi = 0; oi < extracted.shape.length; oi++) {
            outerPts.push(transformPoint(extracted.shape[oi]));
        }
        appendSetSquareHolePath(topShape, outerPts);

        if (islandShapes && extracted.holes && extracted.holes.length) {
            for (var hi = 0; hi < extracted.holes.length; hi++) {
                var holePts = extracted.holes[hi];
                if (!holePts || holePts.length < 3) {
                    continue;
                }
                var transformedHole = [];
                for (var hp = 0; hp < holePts.length; hp++) {
                    transformedHole.push(transformPoint(holePts[hp]));
                }
                var cleanHole = normalizeSetSquarePathPoints(transformedHole, 1e-5);
                if (cleanHole.length < 3) {
                    continue;
                }

                var island = new THREE.Shape();
                island.moveTo(cleanHole[0].x, cleanHole[0].y);
                for (var hp2 = 1; hp2 < cleanHole.length; hp2++) {
                    island.lineTo(cleanHole[hp2].x, cleanHole[hp2].y);
                }
                island.closePath();
                islandShapes.push(island);
            }
        }
    }
}


function buildNotchedSetSquareTopShape(totalA, totalB, notchesA, notchesB) {
    var shape = new THREE.Shape();
    shape.moveTo(0, 0);

    var sortedA = (notchesA || []).slice().sort(function(a, b) { return a.xMin - b.xMin; });
    var cursorA = 0;
    for (var i = 0; i < sortedA.length; i++) {
        var nA = sortedA[i];
        var x0 = Math.max(0, Math.min(totalA, nA.xMin));
        var x1 = Math.max(0, Math.min(totalA, nA.xMax));
        if (x1 <= x0 + 1e-3) {
            continue;
        }
        if (x0 > cursorA) {
            shape.lineTo(x0, 0);
        }
        var dA = Math.max(0, Math.min(totalB, nA.depth));
        shape.lineTo(x0, dA);
        shape.lineTo(x1, dA);
        shape.lineTo(x1, 0);
        cursorA = x1;
    }
    if (cursorA < totalA) {
        shape.lineTo(totalA, 0);
    }

    shape.lineTo(0, totalB);

    var sortedB = (notchesB || []).slice().sort(function(a, b) { return b.yMax - a.yMax; });
    var cursorB = totalB;
    for (var j = 0; j < sortedB.length; j++) {
        var nB = sortedB[j];
        var y0 = Math.max(0, Math.min(totalB, nB.yMin));
        var y1 = Math.max(0, Math.min(totalB, nB.yMax));
        if (y1 <= y0 + 1e-3) {
            continue;
        }
        if (y1 < cursorB) {
            shape.lineTo(0, y1);
        }
        var dB = Math.max(0, Math.min(totalA, nB.depth));
        shape.lineTo(dB, y1);
        shape.lineTo(dB, y0);
        shape.lineTo(0, y0);
        cursorB = y0;
    }

    shape.lineTo(0, 0);
    shape.closePath();
    return shape;
}


// Choose cap diagonals on the target A support before applying its chamfer map.
// At the upper layer, 0 <= y <= depth maps to y=depth. Preserve every
// longitudinal event by connecting it to the neighbouring, non-collapsed cap.
function prepareSetSquareChamferCap(geometry, totalA, depth, topZ, markSide) {
    if (markSide !== 'legA' && markSide !== 'A+B') return 0;
    var vertices = geometry.vertices, faces = geometry.faces, edges = new Map(), pending = [];
    function ids(face) { return [face.a, face.b, face.c]; }
    function edge(a, b) { return a < b ? a + ':' + b : b + ':' + a; }
    function index(id, remove) {
        var vs = ids(faces[id]);
        for (var j = 0; j < 3; j++) {
            var key = edge(vs[j], vs[(j + 1) % 3]), list = edges.get(key) || [];
            if (remove) { list.splice(list.indexOf(id), 1); if (!list.length) edges.delete(key); }
            else { list.push(id); edges.set(key, list); }
        }
    }
    function collapses(v) { return v.z === topZ && v.x >= depth && v.x <= totalA - depth && v.y >= 0 && v.y <= depth; }
    for (var i = 0; i < faces.length; i++) {
        var vs = ids(faces[i]);
        if (!vs.every(function(id) { return vertices[id].z === topZ; })) continue;
        index(i, false);
        if (vs.every(function(id) { return collapses(vertices[id]); }) &&
            new Set(vs.map(function(id) { return vertices[id].x; })).size === 3) pending.push(i);
    }
    var changed = 0, progress = true;
    while (progress && pending.length) {
        progress = false;
        for (var p = 0; p < pending.length; p++) {
            var fi = pending[p], sorted = ids(faces[fi]).sort(function(a, b) { return vertices[a].x - vertices[b].x; });
            var lo = sorted[0], middle = sorted[1], hi = sorted[2], neighbours = edges.get(edge(lo, hi));
            if (!neighbours || neighbours.length !== 2) continue;
            var ni = neighbours[0] === fi ? neighbours[1] : neighbours[0];
            var anchor = ids(faces[ni]).filter(function(id) { return id !== lo && id !== hi; })[0], av = vertices[anchor];
            if (av.y <= depth || av.x > totalA - depth) continue;
            var old = ids(faces[fi]), u, v;
            for (var k = 0; k < 3; k++) if (old[k] !== middle && old[(k + 1) % 3] !== middle) { u = old[k]; v = old[(k + 1) % 3]; }
            index(fi, true); index(ni, true);
            faces[fi].a = middle; faces[fi].b = u; faces[fi].c = anchor;
            faces[ni].a = middle; faces[ni].b = anchor; faces[ni].c = v;
            index(fi, false); index(ni, false);
            pending.splice(p--, 1); changed++; progress = true;
        }
    }
    return changed;
}


THREE.SimpleSetSquareGeometry = function(legA, legB, thickness, type, withWindow, showNumbers, negativeMarks, options) {
    THREE.Geometry.call(this);

    this.type = 'SimpleSetSquareGeometry';

    legA = parseNumber(legA, 100);
    legB = parseNumber(legB, 100);
    thickness = parseNumber(thickness, 3);
    type = type || 'isosceles';
    withWindow = withWindow !== undefined ? withWindow : true;
    showNumbers = showNumbers !== undefined ? showNumbers : false;
    negativeMarks = negativeMarks !== undefined ? negativeMarks : true;

    // The isosceles public recipe already defines legB=legA. Preserve that
    // semantic preset while checking dimensions before legacy range clamps.
    var conformingRequestedDimensions = {legA:legA, legB:type === 'isosceles' ? legA : legB, thickness:thickness};

    // Applica tipo preimpostato
    if (type === 'isosceles') {
        legB = legA;
    } else if (type === '30-60-90') {
        legB = Math.round(legA / Math.sqrt(3) * 10) / 10;
    } else if (type === '60-30-90') {
        legB = Math.round(legA * Math.sqrt(3) * 10) / 10;
    }

    // Clamp dimensioni minime
    legA = Math.max(30, legA);
    legB = Math.max(30, legB);
    thickness = Math.max(1, thickness);

    // Parametri opzionali
    var border = 15;
    var tickWidth = 0.4;
    var markDepth = 0.6;
    var markSide = 'A+B';
    var roundCorners = 0;
    var mmTickExtra = 0;
    var enableChamfer = false;
    var chamferDepth = 3;
    var baseWall = 1;

    if (options && typeof options === 'object') {
        border = options.border !== undefined ? parseNumber(options.border, 15) : border;
        tickWidth = options.tickWidth !== undefined ? parseNumber(options.tickWidth, 0.4) : tickWidth;
        markDepth = options.markDepth !== undefined ? parseNumber(options.markDepth, 0.6) : markDepth;
        markSide = options.markSide !== undefined ? options.markSide : markSide;
        roundCorners = options.roundCorners !== undefined ? parseNumber(options.roundCorners, 0) : roundCorners;
        mmTickExtra = options.mmTickExtra !== undefined ? parseNumber(options.mmTickExtra, 0) : mmTickExtra;
        enableChamfer = options.enableChamfer !== undefined ? !!options.enableChamfer : enableChamfer;
        chamferDepth = options.chamferDepth !== undefined ? parseNumber(options.chamferDepth, 3) : chamferDepth;
        baseWall = options.baseWall !== undefined ? parseNumber(options.baseWall, 1) : baseWall;
    }

    var conformingRequested = {
        legA:conformingRequestedDimensions.legA, legB:conformingRequestedDimensions.legB,
        thickness:conformingRequestedDimensions.thickness, type:type, withWindow:withWindow,
        showNumbers:showNumbers, negativeMarks:negativeMarks, border:border,
        tickWidth:tickWidth, markDepth:markDepth, markSide:markSide,
        roundCorners:roundCorners, mmTickExtra:mmTickExtra, enableChamfer:enableChamfer,
        chamferDepth:chamferDepth, baseWall:baseWall
    };

    // Clamp border
    border = Math.max(5, Math.min(border, Math.min(legA, legB) / 2 - 5));

    // Clamp markDepth
    markDepth = Math.min(markDepth, thickness - 0.5);

    // Clamp roundCorners
    roundCorners = Math.min(roundCorners, Math.min(legA, legB) / 4);

    // Margine (come il righello: la lunghezza indicata è la zona con tacche, il corpo è più grande)
    var margin = 5;

    this.parameters = {
        legA: legA,
        legB: legB,
        thickness: thickness,
        type: type,
        withWindow: withWindow,
        showNumbers: showNumbers,
        negativeMarks: negativeMarks,
        border: border,
        tickWidth: tickWidth,
        markDepth: markDepth,
        markSide: markSide,
        roundCorners: roundCorners,
        mmTickExtra: mmTickExtra,
        enableChamfer: enableChamfer,
        chamferDepth: chamferDepth,
        baseWall: baseWall
    };

    // Qualified conforming recipes bypass the overlapping legacy layers.
    // The emitter already owns the canonical local boundary; do not finalize,
    // merge, center or quantize its geometry a second time.
    var noChamferBoundary = typeof SetSquareConformingNegativeGeometry !== 'undefined' &&
        SetSquareConformingNegativeGeometry.canUseNoChamferNegative(conformingRequested);
    if (typeof SetSquareConformingNegativeGeometry !== 'undefined' &&
        (noChamferBoundary || SetSquareConformingNegativeGeometry.canUseConformingNegativeSingleLeg(conformingRequested))) {
        var conforming = noChamferBoundary ?
            SetSquareConformingNegativeGeometry.buildNoChamfer(conformingRequested) :
            SetSquareConformingNegativeGeometry.build(conformingRequested);
        for (var cv = 0; cv < conforming.positions.length; cv += 3) {
            this.vertices.push(new THREE.Vector3(conforming.positions[cv], conforming.positions[cv + 1], conforming.positions[cv + 2]));
        }
        for (var cf = 0; cf < conforming.indices.length; cf += 3) {
            this.faces.push(new THREE.Face3(conforming.indices[cf], conforming.indices[cf + 1], conforming.indices[cf + 2]));
        }
        if (noChamferBoundary) {
            // Preserve the existing full-profile cutter when this object is a hole.
            var holeShape = buildTriangleShape(legA + 10, legB + 10, 0);
            var holeWindow = withWindow ? buildWindowHole(legA + 10, legB + 10, border) : null;
            if (holeWindow) holeShape.holes.push(holeWindow);
            var holeGeometry = new THREE.ExtrudeGeometry(holeShape, {
                steps: 1,
                depth: thickness,
                bevelEnabled: false
            });
            finalizeGeometry(holeGeometry, getStandardRotationMatrix(),
                new THREE.Vector3((legA + 10) / 2, (legB + 10) / 2, thickness / 2), {
                    skipMergeVertices: true,
                    skipDegenerateCleanup: false,
                    autoCloseBoundaries: false
                });
            this.booleanBody = holeGeometry;
        }
        this.computeFaceNormals();
        this.computeFlatVertexNormals();
        this.computeBoundingBox();
        this.computeBoundingSphere();
        return;
    }

    // Dimensioni totali del corpo (legA/legB + margini)
    var totalA = legA + margin * 2;
    var totalB = legB + margin * 2;

    // Funzione per calcolare il massimo y consentito dall'ipotenusa a una data x
    // Ipotenusa: da (totalA, 0) a (0, totalB) → x/totalA + y/totalB = 1
    var hypMaxY = function(x) { return totalB * (1 - x / totalA); };
    var hypMaxX = function(y) { return totalA * (1 - y / totalB); };

    // Costruzione corpo
    var shape = buildTriangleShape(totalA, totalB, roundCorners);

    // Aggiunta finestra (foro passante via Shape.holes)
    if (withWindow) {
        var windowHole = buildWindowHole(totalA, totalB, border);
        if (windowHole) {
            shape.holes.push(windowHole);
        }
    }

    var bodyGeometry = new THREE.ExtrudeGeometry(shape, {
        steps: 1,
        depth: thickness,
        bevelEnabled: false
    });

    this.merge(bodyGeometry);
    var booleanBody = bodyGeometry.clone();
    var chamferAlreadyApplied = false;

    // Caso fragile: roundCorners + chamfer in positivo.
    // Usiamo un corpo a 2 layer (base arrotondata + top non arrotondato scanalato)
    // per evitare seam aperte sulla triangolazione del top rounded.
    if (!negativeMarks && enableChamfer && roundCorners > 0 && thickness > baseWall) {
        var safeBaseWallPos = Math.max(0.05, Math.min(baseWall, thickness - 0.05));
        var topLayerHeightPos = Math.max(0.05, thickness - safeBaseWallPos);
        var effectiveChamferPos = Math.max(2, Math.min(chamferDepth, Math.min(totalA, totalB) / 4));

        var lowerShapePos = buildTriangleShape(totalA, totalB, roundCorners);
        if (withWindow) {
            var lowerWindowPos = buildWindowHole(totalA, totalB, border);
            if (lowerWindowPos) {
                lowerShapePos.holes.push(lowerWindowPos);
            }
        }
        var lowerBodyPos = new THREE.ExtrudeGeometry(lowerShapePos, {
            steps: 1,
            depth: safeBaseWallPos,
            bevelEnabled: false
        });

        var upperShapePos = buildTriangleShape(totalA, totalB, 0);
        if (withWindow) {
            var upperWindowPos = buildWindowHole(totalA, totalB, border);
            if (upperWindowPos) {
                upperShapePos.holes.push(upperWindowPos);
            }
        }
        var upperBodyPos = new THREE.ExtrudeGeometry(upperShapePos, {
            steps: 1,
            depth: topLayerHeightPos,
            bevelEnabled: false
        });

        applySetSquareChamferShear(upperBodyPos, totalA, totalB, effectiveChamferPos, topLayerHeightPos, 0, markSide);
        upperBodyPos.translate(0, 0, safeBaseWallPos);

        this.vertices = [];
        this.faces = [];
        this.faceVertexUvs = this.faceVertexUvs || [[]];
        this.faceVertexUvs[0] = [];
        this.merge(lowerBodyPos);
        this.merge(upperBodyPos);

        bodyGeometry = this.clone();
        booleanBody = bodyGeometry.clone();
        chamferAlreadyApplied = true;
    }

    // Percorso robusto senza CSG per tacche negative:
    // costruzione a due strati (base + top inciso) per evitare open edges.
    if (negativeMarks) {
        var safeNegativeDepth = Math.min(markDepth, Math.max(0.1, thickness - 0.05));
        var lowerHeight = Math.max(0.05, thickness - safeNegativeDepth);
        var topThickness = safeNegativeDepth;
        var hasLegAChamferForLayer = !!(enableChamfer && (markSide === 'legA' || markSide === 'A+B'));
        if (!chamferAlreadyApplied && enableChamfer && thickness > baseWall) {
            var safeBaseWallNeg = Math.max(0.05, Math.min(baseWall, thickness - 0.05));
            lowerHeight = safeBaseWallNeg;
            topThickness = Math.max(0.05, thickness - safeBaseWallNeg);
        }

        var lowerShape = buildTriangleShape(totalA, totalB, roundCorners);
        if (withWindow) {
            var lowerWindowHole = buildWindowHole(totalA, totalB, border);
            if (lowerWindowHole) {
                lowerShape.holes.push(lowerWindowHole);
            }
        }
        var lowerGeometry = new THREE.ExtrudeGeometry(lowerShape, {
            steps: 1,
            depth: lowerHeight,
            bevelEnabled: false
        });

        var hypGap = 1;
        var edgeInset = Math.max(0.08, tickWidth * 0.2);
        var notchesA = [];
        var notchesB = [];

        var collectNegativeNotches = function(side) {
            var sideLength = (side === 'legA') ? legA : legB;
            var mmCount = Math.floor(sideLength);
            for (var i = 0; i <= mmCount; i++) {
                var tickHeight;
                if (i === 0 || i === mmCount) {
                    tickHeight = 3 + mmTickExtra;
                } else if (i % 10 === 0) {
                    tickHeight = 7;
                } else if (i % 5 === 0) {
                    tickHeight = 5;
                } else {
                    tickHeight = 3 + mmTickExtra;
                }

                if (side === 'legA') {
                    var xPos = margin + i;
                    var xMin = xPos - tickWidth / 2;
                    var xMax = xPos + tickWidth / 2;
                    var maxH = Math.min(hypMaxY(xPos), hypMaxY(xMin), hypMaxY(xMax)) - hypGap;
                    if (maxH <= edgeInset + 0.2) continue;
                    var depthA = Math.min(tickHeight, maxH);
                    if (enableChamfer && thickness > baseWall) {
                        // Taper continuo verso la punta: evita il gradino netto
                        // della scanalatura che generava il "prisma" sul cateto A.
                        var taperZoneA = Math.max(chamferDepth * 3, 1);
                        if (maxH < taperZoneA) {
                            var taperFactorA = Math.max(0, Math.min(1, maxH / taperZoneA));
                            depthA *= taperFactorA;
                        }
                    }
                    if (depthA <= edgeInset + 1e-3) continue;
                    notchesA.push({
                        xMin: xMin,
                        xMax: xMax,
                        depth: depthA
                    });
                } else {
                    var yPos = margin + i;
                    var yMin = yPos - tickWidth / 2;
                    var yMax = yPos + tickWidth / 2;
                    var maxW = Math.min(hypMaxX(yPos), hypMaxX(yMin), hypMaxX(yMax)) - hypGap;
                    if (maxW <= edgeInset + 0.2) continue;
                    var depthB = Math.min(tickHeight, maxW);
                    if (depthB <= edgeInset + 1e-3) continue;
                    notchesB.push({
                        yMin: yMin,
                        yMax: yMax,
                        depth: depthB
                    });
                }
            }
        };

        if (markSide === 'legA' || markSide === 'A+B') {
            collectNegativeNotches('legA');
        }
        if (markSide === 'legB' || markSide === 'A+B') {
            collectNegativeNotches('legB');
        }

        var topShapeNeg = buildNotchedSetSquareTopShape(totalA, totalB, notchesA, notchesB);
        if (withWindow) {
            var topWindowHole = buildWindowHole(totalA, totalB, border);
            if (topWindowHole) {
                topShapeNeg.holes.push(topWindowHole);
            }
        }

        var numberIslands = [];
        if (showNumbers && typeof window !== 'undefined' && window.loadedFonts) {
            var fontNeg = window.loadedFonts["lato-bold"] || window.loadedFonts["lato-regular"];
            if (fontNeg) {
                var numberStepNeg = 10;
                var numberSizeNeg = 3.5;
                var numberOffsetNeg = Math.max(10, 7 + edgeInset + 2);
                var numTopEdgeNeg = numberOffsetNeg + numberSizeNeg + 1;

                if (markSide === 'legA' || markSide === 'A+B') {
                    var maxNumANeg = Math.floor(legA / numberStepNeg);
                    for (var nA = 1; nA <= maxNumANeg; nA++) {
                        var numXNeg = margin + nA * numberStepNeg;
                        if (numTopEdgeNeg > hypMaxY(numXNeg) - hypGap) continue;
                        addSetSquareTextAsTopHoles(topShapeNeg, String(nA), fontNeg, numberSizeNeg, numXNeg, numberOffsetNeg, 1e-4, numberIslands);
                    }
                }

                if (markSide === 'legB' || markSide === 'A+B') {
                    var maxNumBNeg = Math.floor(legB / numberStepNeg);
                    for (var nB = 1; nB <= maxNumBNeg; nB++) {
                        var numYNeg = margin + nB * numberStepNeg;
                        if (numTopEdgeNeg > hypMaxX(numYNeg) - hypGap) continue;
                        addSetSquareTextAsTopHoles(topShapeNeg, String(nB), fontNeg, numberSizeNeg, numberOffsetNeg, numYNeg, Math.PI / 2, numberIslands);
                    }
                }
            }
        }

        var topShapesNeg = (numberIslands.length > 0) ? [topShapeNeg].concat(numberIslands) : topShapeNeg;
        var topGeometry = new THREE.ExtrudeGeometry(topShapesNeg, {
            steps: 1,
            depth: topThickness,
            bevelEnabled: false
        });

        if (enableChamfer && thickness > baseWall) {
            var effectiveChamferNeg = Math.max(2, Math.min(chamferDepth, Math.min(totalA, totalB) / 4));
            prepareSetSquareChamferCap(topGeometry, totalA, effectiveChamferNeg, topThickness, markSide);
            applySetSquareChamferShear(topGeometry, totalA, totalB, effectiveChamferNeg, topThickness, 0, markSide);
        }
        // Un overlap troppo grande puo' introdurre self-intersection nel layer
        // scanalato del cateto A, ma overlap nullo lascia seam coplanare interna
        // (edge over-used) dopo il weld. Usiamo un overlap minimo dedicato.
        var layerOverlap = hasLegAChamferForLayer ? 0.002 : 0.02;
        topGeometry.translate(0, 0, lowerHeight - layerOverlap);

        this.vertices = [];
        this.faces = [];
        this.faceVertexUvs = this.faceVertexUvs || [[]];
        this.faceVertexUvs[0] = [];
        this.merge(lowerGeometry);
        this.merge(topGeometry);

        var booleanShapeNeg = buildTriangleShape(totalA, totalB, roundCorners);
        if (withWindow) {
            var boolWindowHole = buildWindowHole(totalA, totalB, border);
            if (boolWindowHole) {
                booleanShapeNeg.holes.push(boolWindowHole);
            }
        }
        var booleanBodyNeg = new THREE.ExtrudeGeometry(booleanShapeNeg, {
            steps: 1,
            depth: thickness,
            bevelEnabled: false
        });
        if (enableChamfer && thickness > baseWall) {
            var effectiveChamferBool = Math.max(2, Math.min(chamferDepth, Math.min(totalA, totalB) / 4));
            var safeBaseWallBool = Math.max(0.05, Math.min(baseWall, thickness - 0.05));
            applySetSquareChamferShear(booleanBodyNeg, totalA, totalB, effectiveChamferBool, thickness, safeBaseWallBool, markSide);
        }

        var bodyCenterNeg = new THREE.Vector3(totalA / 2, totalB / 2, thickness / 2);
        var rotationMatrixNeg = getStandardRotationMatrix();
        var hasChamferNeg = !!(enableChamfer && thickness > baseWall);
        // Nei casi con scanalatura la mesh e' a due layer: forziamo il weld
        // in finalizzazione per chiudere la seam interna ed evitare edge over-used.
        var needsLayerWeldNeg = !!hasChamferNeg;
        // Con numeri negativi manteniamo il weld anche senza scanalatura:
        // evita micro-loop aperti in alcuni export STL/booleane.
        var needsNumberWeldNeg = !!showNumbers;
        var skipDegenerateNeg = !!hasChamferNeg;
        var finalizeOptionsNeg = {
            skipMergeVertices: !(needsLayerWeldNeg || needsNumberWeldNeg),
            skipDegenerateCleanup: skipDegenerateNeg,
            autoCloseBoundaries: (needsLayerWeldNeg || needsNumberWeldNeg)
        };
        finalizeGeometry(this, rotationMatrixNeg, bodyCenterNeg, finalizeOptionsNeg);
        finalizeGeometry(booleanBodyNeg, rotationMatrixNeg, bodyCenterNeg, {
            skipMergeVertices: !(needsLayerWeldNeg || needsNumberWeldNeg),
            skipDegenerateCleanup: skipDegenerateNeg,
            autoCloseBoundaries: (needsLayerWeldNeg || needsNumberWeldNeg)
        });
        this.booleanBody = booleanBodyNeg;
        return;
    }

    // Tacche (solo positive)
    var tickDepth = 0.4;
    var tickEmbed = 0.05;
    var effectiveTickDepth = tickDepth;
    var hypGap = 1; // margine dall'ipotenusa

    var ticksGeometry = new THREE.Geometry();

    var addTicksOnSide = function(side) {
        var sideLength;

        if (side === 'legA') {
            sideLength = legA;
        } else if (side === 'legB') {
            sideLength = legB;
        } else {
            return;
        }

        var mmCount = Math.floor(sideLength);
        for (var i = 0; i <= mmCount; i++) {
            var tickHeight;
            if (i === 0 || i === mmCount) {
                tickHeight = 3 + mmTickExtra;
            } else if (i % 10 === 0) {
                tickHeight = 7;
            } else if (i % 5 === 0) {
                tickHeight = 5;
            } else {
                tickHeight = 3 + mmTickExtra;
            }

            // Clamp altezza tacca al limite dell'ipotenusa
            if (side === 'legA') {
                var xPos = margin + i;
                var maxH = hypMaxY(xPos) - hypGap;
                if (maxH < 1) continue;
                tickHeight = Math.min(tickHeight, maxH);
                if (enableChamfer && thickness > baseWall) {
                    var taperZoneA = Math.max(chamferDepth * 3, 1);
                    if (maxH < taperZoneA) {
                        var taperFactorA = Math.max(0, Math.min(1, maxH / taperZoneA));
                        tickHeight *= taperFactorA;
                    }
                }
                if (tickHeight < 0.2) continue;
            } else {
                var yPos = margin + i;
                var maxW = hypMaxX(yPos) - hypGap;
                if (maxW < 1) continue;
                tickHeight = Math.min(tickHeight, maxW);
            }

            var tickGeo;
            var tickZ = (thickness + effectiveTickDepth / 2 - tickEmbed);

            if (side === 'legA') {
                tickGeo = new THREE.BoxGeometry(tickWidth, tickHeight, effectiveTickDepth);
                tickGeo.translate(margin + i, tickHeight / 2, tickZ);
            } else {
                tickGeo = new THREE.BoxGeometry(tickHeight, tickWidth, effectiveTickDepth);
                tickGeo.translate(tickHeight / 2, margin + i, tickZ);
            }

            ticksGeometry.merge(tickGeo);
        }
    };

    // Applica tacche ai lati selezionati
    if (markSide === 'legA' || markSide === 'A+B') {
        addTicksOnSide('legA');
    }
    if (markSide === 'legB' || markSide === 'A+B') {
        addTicksOnSide('legB');
    }

    if (ticksGeometry.vertices.length > 0) {
        unionOrMerge(this, ticksGeometry);
    }

    // Numeri (opzionali, positivi)
    if (showNumbers && typeof window !== 'undefined' && window.loadedFonts) {
        var font = window.loadedFonts["lato-bold"] || window.loadedFonts["lato-regular"];
        if (font) {
            var numbersGeometry = new THREE.Geometry();
            var textDefaults = {
                font: font,
                size: 3.5,
                height: 0.3,
                curveSegments: 3,
                bevelEnabled: false
            };
            var numberStep = 10;
            var textZ = (thickness - tickEmbed);
            var numTopEdge = 8 + textDefaults.size + 1; // y (o x) massimo occupato dal numero

            // Numeri su legA
            if (markSide === 'legA' || markSide === 'A+B') {
                var maxNumA = Math.floor(legA / numberStep);
                for (var nA = 1; nA <= maxNumA; nA++) {
                    var numXA = margin + nA * numberStep;
                    if (numTopEdge > hypMaxY(numXA) - hypGap) continue;

                    var numGeoA = new THREE.TextGeometry(String(nA), textDefaults);
                    numGeoA.computeBoundingBox();
                    var twA = numGeoA.boundingBox.max.x - numGeoA.boundingBox.min.x;
                    numGeoA.translate(numXA - twA / 2, 8, textZ);
                    numbersGeometry.merge(numGeoA);
                }
            }

            // Numeri su legB (ruotati di 90 gradi)
            if (markSide === 'legB' || markSide === 'A+B') {
                var maxNumB = Math.floor(legB / numberStep);
                for (var nB = 1; nB <= maxNumB; nB++) {
                    var numYB = margin + nB * numberStep;
                    if (numTopEdge > hypMaxX(numYB) - hypGap) continue;

                    var numGeoB = new THREE.TextGeometry(String(nB), textDefaults);
                    numGeoB.computeBoundingBox();
                    var twB = numGeoB.boundingBox.max.x - numGeoB.boundingBox.min.x;
                    numGeoB.rotateZ(Math.PI / 2);
                    numGeoB.computeBoundingBox();
                    var numXB = 8 - numGeoB.boundingBox.min.x;
                    numGeoB.translate(numXB, numYB - twB / 2, textZ);
                    numbersGeometry.merge(numGeoB);
                }
            }

            if (numbersGeometry.vertices.length > 0) {
                unionOrMerge(this, numbersGeometry);
            }
        }
    }

    // Scalanatura: shear diretto sui vertici (evita CSG wedge non-manifold)
    if (enableChamfer && thickness > baseWall) {
        var effectiveChamfer = Math.max(2, Math.min(chamferDepth, Math.min(totalA, totalB) / 4));
        var safeBaseWall = Math.max(0.05, Math.min(baseWall, thickness - 0.05));
        applySetSquareChamferShear(this, totalA, totalB, effectiveChamfer, thickness, safeBaseWall, markSide);
        if (booleanBody) {
            applySetSquareChamferShear(booleanBody, totalA, totalB, effectiveChamfer, thickness, safeBaseWall, markSide);
        }
    }

    // Centro stabile basato sul bounding box del triangolo (inclusi margini)
    var bodyCenter = new THREE.Vector3(totalA / 2, totalB / 2, thickness / 2);

    var rotationMatrix = getStandardRotationMatrix();
    var needsLayerWeld = !!(enableChamfer && roundCorners > 0);

    if (needsLayerWeld) {
        if (typeof closeBoundaryLoopsByCentroid === 'function') {
            closeBoundaryLoopsByCentroid(this, 1024, 256);
            if (booleanBody) {
                closeBoundaryLoopsByCentroid(booleanBody, 1024, 256);
            }
        }
    }

    var finalizeOptions = {
        // Nel ramo positivo evitiamo mergeVertices, salvo quando serve
        // saldare esplicitamente il doppio layer (roundCorners + chamfer).
        skipMergeVertices: !needsLayerWeld,
        skipDegenerateCleanup: needsLayerWeld,
        autoCloseBoundaries: needsLayerWeld
    };
    finalizeGeometry(this, rotationMatrix, bodyCenter, finalizeOptions);

    if (booleanBody) {
        finalizeGeometry(booleanBody, rotationMatrix, bodyCenter, {
            skipMergeVertices: !needsLayerWeld,
            skipDegenerateCleanup: needsLayerWeld,
            autoCloseBoundaries: needsLayerWeld
        });
        this.booleanBody = booleanBody;
    }
};

THREE.SimpleSetSquareGeometry.prototype = Object.create(THREE.Geometry.prototype);
THREE.SimpleSetSquareGeometry.prototype.constructor = THREE.SimpleSetSquareGeometry;

// A shape subtype is a recipe parameter, never the serialized geometry discriminator.
// Geometry.clone() also produces base Geometry instances carrying this type, so
// handle the serialization seam rather than only the subclass prototype.
(function () {
    var geometryToJSON = THREE.Geometry.prototype.toJSON;
    THREE.Geometry.prototype.toJSON = function () {
        var record = geometryToJSON.apply(this, arguments);
        if (this.type === 'SimpleSetSquareGeometry' && this.parameters) {
            record.type = 'SimpleSetSquareGeometry';
            record.parameters = Object.assign({}, this.parameters);
            record.shapeType = this.parameters.type;
        }
        return record;
    };

    // Decode explicit current/legacy recipes into a new record; never infer
    // identity from mesh vertices or mutate a caller's History/SPJ snapshot.
    THREE.ScholastiCADDecodeSetSquareRecipe = function (record) {
        if (!record || typeof record !== 'object') return record;
        var legacySubtype = ['isosceles', '30-60-90', '60-30-90', 'custom'].indexOf(record.type) !== -1;
        if (record.type !== 'SimpleSetSquareGeometry' &&
            !(legacySubtype && record.legA !== undefined && record.legB !== undefined)) return record;
        var decoded = Object.assign({}, record);
        var params = record.parameters ? Object.assign({}, record.parameters) : {};
        if (!record.parameters) {
            ['legA', 'legB', 'thickness', 'withWindow', 'showNumbers', 'negativeMarks',
                'border', 'tickWidth', 'markDepth', 'markSide', 'roundCorners', 'mmTickExtra',
                'enableChamfer', 'chamferDepth', 'baseWall', 'canonicalDirectBeta'].forEach(function (key) {
                if (record[key] !== undefined) params[key] = record[key];
            });
        }
        params.type = params.type || record.shapeType || (legacySubtype ? record.type : 'isosceles');
        decoded.type = 'SimpleSetSquareGeometry';
        decoded.parameters = params;
        return decoded;
    };
})();
