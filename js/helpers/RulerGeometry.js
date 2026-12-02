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
 *    RulerGeometry - Righello parametrico
 *    Ispirato a iRuler by DrLex (OpenSCAD) - Creative Commons Attribution Share Alike
**/

function parseNumber(val, fallback) {
    var n = parseFloat(val);
    return isNaN(n) ? fallback : n;
}

function buildRoundedRectShape(width, height, radius) {
    var r = Math.max(0, radius);
    var shape = new THREE.Shape();
    shape.moveTo(r, 0);
    shape.lineTo(width - r, 0);
    shape.quadraticCurveTo(width, 0, width, r);
    shape.lineTo(width, height - r);
    shape.quadraticCurveTo(width, height, width - r, height);
    shape.lineTo(r, height);
    shape.quadraticCurveTo(0, height, 0, height - r);
    shape.lineTo(0, r);
    shape.quadraticCurveTo(0, 0, r, 0);
    return shape;
}

function buildRoundedRectShapeAt(x, y, width, height, radius) {
    var r = Math.max(0, radius);
    var shape = new THREE.Shape();
    shape.moveTo(x + r, y);
    shape.lineTo(x + width - r, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + r);
    shape.lineTo(x + width, y + height - r);
    shape.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    shape.lineTo(x + r, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - r);
    shape.lineTo(x, y + r);
    shape.quadraticCurveTo(x, y, x + r, y);
    return shape;
}

function buildNotchedRectShape(totalLength, width, marks, reversed) {
    var shape = new THREE.Shape();
    var cursorX = 0;
    if (!reversed) {
        shape.moveTo(0, 0);
        for (var i = 0; i < marks.length; i++) {
            var m = marks[i];
            var x1 = Math.max(0, Math.min(totalLength, m.xMin));
            var x2 = Math.max(0, Math.min(totalLength, m.xMax));
            if (x2 <= x1) {
                continue;
            }
            var d = Math.max(0, Math.min(width, m.depth));
            if (x1 > cursorX) {
                shape.lineTo(x1, 0);
            }
            shape.lineTo(x1, d);
            shape.lineTo(x2, d);
            shape.lineTo(x2, 0);
            cursorX = x2;
        }
        if (cursorX < totalLength) {
            shape.lineTo(totalLength, 0);
        }
        shape.lineTo(totalLength, width);
        shape.lineTo(0, width);
        shape.closePath();
    } else {
        shape.moveTo(0, width);
        for (var j = 0; j < marks.length; j++) {
            var mr = marks[j];
            var rx1 = Math.max(0, Math.min(totalLength, mr.xMin));
            var rx2 = Math.max(0, Math.min(totalLength, mr.xMax));
            if (rx2 <= rx1) {
                continue;
            }
            var rd = Math.max(0, Math.min(width, mr.depth));
            var notchY = width - rd;
            if (rx1 > cursorX) {
                shape.lineTo(rx1, width);
            }
            shape.lineTo(rx1, notchY);
            shape.lineTo(rx2, notchY);
            shape.lineTo(rx2, width);
            cursorX = rx2;
        }
        if (cursorX < totalLength) {
            shape.lineTo(totalLength, width);
        }
        shape.lineTo(totalLength, 0);
        shape.lineTo(0, 0);
        shape.closePath();
    }
    return shape;
}

function buildNotchedRoundedRectShape(totalLength, width, radius, marks, reversed) {
    var r = Math.max(0, Math.min(radius, width / 2 - 0.1, totalLength / 2 - 0.1));
    if (r <= 0) {
        return buildNotchedRectShape(totalLength, width, marks, reversed);
    }
    var shape = new THREE.Shape();
    var cursorX = r;
    if (!reversed) {
        shape.moveTo(r, 0);
        for (var i = 0; i < marks.length; i++) {
            var m = marks[i];
            var x1 = Math.max(r, Math.min(totalLength - r, m.xMin));
            var x2 = Math.max(r, Math.min(totalLength - r, m.xMax));
            if (x2 <= x1) {
                continue;
            }
            var d = Math.max(0, Math.min(width - r, m.depth));
            if (x1 > cursorX) {
                shape.lineTo(x1, 0);
            }
            shape.lineTo(x1, d);
            shape.lineTo(x2, d);
            shape.lineTo(x2, 0);
            cursorX = x2;
        }
        if (cursorX < totalLength - r) {
            shape.lineTo(totalLength - r, 0);
        }
        shape.quadraticCurveTo(totalLength, 0, totalLength, r);
        shape.lineTo(totalLength, width - r);
        shape.quadraticCurveTo(totalLength, width, totalLength - r, width);
        shape.lineTo(r, width);
        shape.quadraticCurveTo(0, width, 0, width - r);
        shape.lineTo(0, r);
        shape.quadraticCurveTo(0, 0, r, 0);
        shape.closePath();
    } else {
        shape.moveTo(r, width);
        for (var j = 0; j < marks.length; j++) {
            var mr = marks[j];
            var rx1 = Math.max(r, Math.min(totalLength - r, mr.xMin));
            var rx2 = Math.max(r, Math.min(totalLength - r, mr.xMax));
            if (rx2 <= rx1) {
                continue;
            }
            var rd = Math.max(0, Math.min(width - r, mr.depth));
            var notchY = width - rd;
            if (rx1 > cursorX) {
                shape.lineTo(rx1, width);
            }
            shape.lineTo(rx1, notchY);
            shape.lineTo(rx2, notchY);
            shape.lineTo(rx2, width);
            cursorX = rx2;
        }
        if (cursorX < totalLength - r) {
            shape.lineTo(totalLength - r, width);
        }
        shape.quadraticCurveTo(totalLength, width, totalLength, width - r);
        shape.lineTo(totalLength, r);
        shape.quadraticCurveTo(totalLength, 0, totalLength - r, 0);
        shape.lineTo(r, 0);
        shape.quadraticCurveTo(0, 0, 0, r);
        shape.lineTo(0, width - r);
        shape.quadraticCurveTo(0, width, r, width);
        shape.closePath();
    }
    return shape;
}

function buildBodyGeometry(totalLength, width, height, roundCorners) {
    if (roundCorners > 0) {
        var shape = buildRoundedRectShape(totalLength, width, roundCorners);
        return new THREE.ExtrudeGeometry(shape, {steps: 1, depth: height, bevelEnabled: false});
    }
    var geom = new THREE.BoxGeometry(totalLength, width, height);
    geom.translate(totalLength / 2, width / 2, height / 2);
    return geom;
}

function removeExtrudeBottomFaces(geometry, bottomZ, epsilon) {
    if (!geometry || !geometry.faces || !geometry.vertices) {
        return;
    }
    var eps = epsilon || 1e-6;
    var kept = [];
    for (var i = 0; i < geometry.faces.length; i++) {
        var f = geometry.faces[i];
        var va = geometry.vertices[f.a];
        var vb = geometry.vertices[f.b];
        var vc = geometry.vertices[f.c];
        var onBottom = Math.abs(va.z - bottomZ) <= eps &&
            Math.abs(vb.z - bottomZ) <= eps &&
            Math.abs(vc.z - bottomZ) <= eps;
        if (onBottom) {
            continue;
        }
        kept.push(f);
    }
    geometry.faces = kept;
}

function getStandardRotationMatrix() {
    var rotationMatrix = new THREE.Matrix4();
    var quaternion = new THREE.Quaternion();
    quaternion.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0, "XYZ"));
    rotationMatrix.compose(
        new THREE.Vector3(0, 0, 0),
        quaternion,
        new THREE.Vector3(1, 1, 1)
    );
    return rotationMatrix;
}

function computeSignedVolume(geometry) {
    if (!geometry || !geometry.faces || !geometry.vertices) {
        return 0;
    }
    var volume = 0;
    for (var i = 0; i < geometry.faces.length; i++) {
        var f = geometry.faces[i];
        var a = geometry.vertices[f.a];
        var b = geometry.vertices[f.b];
        var c = geometry.vertices[f.c];
        volume += (
            a.x * (b.y * c.z - b.z * c.y) -
            a.y * (b.x * c.z - b.z * c.x) +
            a.z * (b.x * c.y - b.y * c.x)
        ) / 6;
    }
    return volume;
}

function orientGeometryFacesConsistently(geometry) {
    if (!geometry || !geometry.faces || !geometry.vertices || geometry.faces.length === 0) {
        return;
    }

    var edgeMap = {};
    for (var i = 0; i < geometry.faces.length; i++) {
        var face = geometry.faces[i];
        var tri = [face.a, face.b, face.c];
        for (var e = 0; e < 3; e++) {
            var u = tri[e];
            var v = tri[(e + 1) % 3];
            var key = (u < v) ? (u + '_' + v) : (v + '_' + u);
            var sign = (u < v) ? 1 : -1;
            if (!edgeMap[key]) {
                edgeMap[key] = [];
            }
            edgeMap[key].push({ face: i, sign: sign });
        }
    }

    var neighbors = {};
    var addNeighbor = function(from, to, xorFlip) {
        if (!neighbors[from]) {
            neighbors[from] = [];
        }
        neighbors[from].push({ face: to, xorFlip: xorFlip });
    };

    for (var edgeKey in edgeMap) {
        if (!edgeMap.hasOwnProperty(edgeKey)) {
            continue;
        }
        var refs = edgeMap[edgeKey];
        if (refs.length !== 2) {
            continue;
        }
        var r0 = refs[0];
        var r1 = refs[1];
        var xorFlip = (r0.sign === r1.sign) ? 1 : 0;
        addNeighbor(r0.face, r1.face, xorFlip);
        addNeighbor(r1.face, r0.face, xorFlip);
    }

    var flips = [];
    for (var fi = 0; fi < geometry.faces.length; fi++) {
        flips.push(-1);
    }

    var queue = [];
    for (var start = 0; start < geometry.faces.length; start++) {
        if (flips[start] !== -1) {
            continue;
        }
        flips[start] = 0;
        queue.push(start);
        var queueIndex = 0;
        while (queueIndex < queue.length) {
            var current = queue[queueIndex++];
            var adjs = neighbors[current] || [];
            for (var ai = 0; ai < adjs.length; ai++) {
                var next = adjs[ai];
                var expectedFlip = flips[current] ^ next.xorFlip;
                if (flips[next.face] === -1) {
                    flips[next.face] = expectedFlip;
                    queue.push(next.face);
                }
            }
        }
    }

    for (var fidx = 0; fidx < geometry.faces.length; fidx++) {
        if (flips[fidx] === 1) {
            var ff = geometry.faces[fidx];
            var tmp = ff.b;
            ff.b = ff.c;
            ff.c = tmp;
        }
    }

    if (computeSignedVolume(geometry) < 0) {
        for (var j = 0; j < geometry.faces.length; j++) {
            var faceToFlip = geometry.faces[j];
            var swap = faceToFlip.b;
            faceToFlip.b = faceToFlip.c;
            faceToFlip.c = swap;
        }
    }
}

function removeDegenerateFaces(geometry, epsilon, relative) {
    if (!geometry || !geometry.faces || !geometry.vertices) {
        return;
    }
    // Degeneracy is angular, not an absolute area in world units. Small engraved
    // glyph caps can have tiny area while still being valid boundary triangles.
    // Opt in only for SimpleRulerGeometry; SetSquare also uses this shared helper.
    var eps = relative ? Number.EPSILON * Number.EPSILON : (epsilon !== undefined ? epsilon : 1e-12);
    var validFaces = [];
    for (var i = 0; i < geometry.faces.length; i++) {
        var face = geometry.faces[i];
        if (face.a === face.b || face.b === face.c || face.a === face.c) {
            continue;
        }
        var va = geometry.vertices[face.a];
        var vb = geometry.vertices[face.b];
        var vc = geometry.vertices[face.c];
        if (!va || !vb || !vc) {
            continue;
        }
        var ab = new THREE.Vector3().subVectors(vb, va);
        var ac = new THREE.Vector3().subVectors(vc, va);
        var area2 = new THREE.Vector3().crossVectors(ab, ac).lengthSq();
        if (relative ? (!isFinite(area2) || area2 <= eps * ab.lengthSq() * ac.lengthSq()) : area2 <= eps) {
            continue;
        }
        validFaces.push(face);
    }
    geometry.faces = validFaces;
}

function collectBoundaryLoops(geometry) {
    if (!geometry || !geometry.faces) {
        return [];
    }
    var edgeUsage = {};
    var orientedEdges = [];
    for (var i = 0; i < geometry.faces.length; i++) {
        var face = geometry.faces[i];
        var tri = [[face.a, face.b], [face.b, face.c], [face.c, face.a]];
        for (var e = 0; e < 3; e++) {
            var a = tri[e][0];
            var b = tri[e][1];
            var key = (a < b) ? (a + "_" + b) : (b + "_" + a);
            edgeUsage[key] = (edgeUsage[key] || 0) + 1;
            orientedEdges.push([a, b, key]);
        }
    }

    var adjacency = {};
    var boundaryEdges = [];
    for (var j = 0; j < orientedEdges.length; j++) {
        var edge = orientedEdges[j];
        if (edgeUsage[edge[2]] !== 1) {
            continue;
        }
        var u = edge[0];
        var v = edge[1];
        boundaryEdges.push([u, v]);
        if (!adjacency[u]) adjacency[u] = [];
        if (!adjacency[v]) adjacency[v] = [];
        adjacency[u].push(v);
        adjacency[v].push(u);
    }

    var used = {};
    var loops = [];
    var edgeKey = function(a, b) {
        return (a < b) ? (a + "_" + b) : (b + "_" + a);
    };
    var markUsed = function(a, b) {
        used[edgeKey(a, b)] = true;
    };
    var isUsed = function(a, b) {
        return !!used[edgeKey(a, b)];
    };

    for (var be = 0; be < boundaryEdges.length; be++) {
        var startA = boundaryEdges[be][0];
        var startB = boundaryEdges[be][1];
        if (isUsed(startA, startB)) {
            continue;
        }

        var loop = [startA, startB];
        markUsed(startA, startB);
        var prev = startA;
        var curr = startB;
        var guard = 0;
        while (guard < 10000) {
            guard++;
            var neigh = adjacency[curr] || [];
            var next = -1;
            for (var ni = 0; ni < neigh.length; ni++) {
                var cand = neigh[ni];
                if (cand === prev) {
                    continue;
                }
                if (!isUsed(curr, cand)) {
                    next = cand;
                    break;
                }
            }
            if (next < 0) {
                break;
            }
            loop.push(next);
            markUsed(curr, next);
            prev = curr;
            curr = next;
            if (curr === startA) {
                break;
            }
        }

        if (loop.length >= 4 && loop[loop.length - 1] === loop[0]) {
            loop.pop();
        }
        if (loop.length >= 3) {
            loops.push(loop);
        }
    }
    return loops;
}

function closeBoundaryLoopsByCentroid(geometry, maxLoopVertices, maxLoops) {
    if (!geometry || !geometry.vertices || !geometry.faces) {
        return 0;
    }
    var loops = collectBoundaryLoops(geometry);
    var loopLimit = maxLoopVertices || 1024;
    var closeLimit = maxLoops || 128;
    var closed = 0;

    for (var li = 0; li < loops.length && closed < closeLimit; li++) {
        var loop = loops[li];
        if (!loop || loop.length < 3 || loop.length > loopLimit) {
            continue;
        }
        var cx = 0, cy = 0, cz = 0, count = 0;
        for (var vi = 0; vi < loop.length; vi++) {
            var vv = geometry.vertices[loop[vi]];
            if (!vv) {
                continue;
            }
            cx += vv.x;
            cy += vv.y;
            cz += vv.z;
            count++;
        }
        if (count < 3) {
            continue;
        }
        var center = new THREE.Vector3(cx / count, cy / count, cz / count);
        var centerIdx = geometry.vertices.length;
        geometry.vertices.push(center);

        for (var ei = 0; ei < loop.length; ei++) {
            var a = loop[ei];
            var b = loop[(ei + 1) % loop.length];
            if (a === b || a === centerIdx || b === centerIdx) {
                continue;
            }
            geometry.faces.push(new THREE.Face3(a, b, centerIdx));
        }
        closed++;
    }
    return closed;
}

function getBestProjectionAxis(vertices, loop) {
    var minX = Infinity, minY = Infinity, minZ = Infinity;
    var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (var i = 0; i < loop.length; i++) {
        var v = vertices[loop[i]];
        if (!v) continue;
        if (v.x < minX) minX = v.x;
        if (v.x > maxX) maxX = v.x;
        if (v.y < minY) minY = v.y;
        if (v.y > maxY) maxY = v.y;
        if (v.z < minZ) minZ = v.z;
        if (v.z > maxZ) maxZ = v.z;
    }
    var rangeX = maxX - minX;
    var rangeY = maxY - minY;
    var rangeZ = maxZ - minZ;
    if (rangeX <= rangeY && rangeX <= rangeZ) return { axis: "x", range: rangeX };
    if (rangeY <= rangeX && rangeY <= rangeZ) return { axis: "y", range: rangeY };
    return { axis: "z", range: rangeZ };
}

function projectVertexTo2D(v, axis) {
    if (axis === "x") return new THREE.Vector2(v.y, v.z);
    if (axis === "y") return new THREE.Vector2(v.x, v.z);
    return new THREE.Vector2(v.x, v.y);
}

function closePlanarBoundaryHoles(geometry, maxPlaneRange, maxLoopVertices) {
    if (!geometry || !geometry.vertices || !geometry.faces || !THREE.ShapeUtils || typeof THREE.ShapeUtils.triangulateShape !== "function") {
        return 0;
    }
    var loops = collectBoundaryLoops(geometry);
    var planeTol = maxPlaneRange !== undefined ? maxPlaneRange : 1e-2;
    var loopLimit = maxLoopVertices !== undefined ? maxLoopVertices : 2048;
    var closed = 0;

    for (var li = 0; li < loops.length; li++) {
        var loop = loops[li];
        if (!loop || loop.length < 3 || loop.length > loopLimit) {
            continue;
        }
        var plane = getBestProjectionAxis(geometry.vertices, loop);
        if (!plane || !isFinite(plane.range) || plane.range > planeTol) {
            continue;
        }

        var contour = [];
        for (var vi = 0; vi < loop.length; vi++) {
            var vv = geometry.vertices[loop[vi]];
            if (!vv) {
                contour = null;
                break;
            }
            contour.push(projectVertexTo2D(vv, plane.axis));
        }
        if (!contour || contour.length < 3) {
            continue;
        }

        var tris = THREE.ShapeUtils.triangulateShape(contour, []);
        if ((!tris || tris.length === 0) && contour.length >= 3) {
            contour.reverse();
            loop = loop.slice().reverse();
            tris = THREE.ShapeUtils.triangulateShape(contour, []);
        }
        if (!tris || tris.length === 0) {
            continue;
        }

        for (var ti = 0; ti < tris.length; ti++) {
            var tri = tris[ti];
            var a = loop[tri[0]];
            var b = loop[tri[1]];
            var c = loop[tri[2]];
            if (a === b || b === c || a === c) {
                continue;
            }
            geometry.faces.push(new THREE.Face3(a, b, c));
        }
        closed++;
    }
    return closed;
}

// Ripara vertici "pinched" (bow-tie) su cui insistono più fan di facce
// disconnessi: caso tipico in cui edgeUsage resta regolare ma il mesh
// risulta non-manifold/open dopo estrusioni complesse.
function splitPinchedBoundaryVertices(geometry, maxCandidates) {
    if (!geometry || !geometry.vertices || !geometry.faces || geometry.faces.length === 0) {
        return 0;
    }
    var limit = maxCandidates !== undefined ? maxCandidates : 128;
    var edgeUsage = {};
    var edgeFaces = {};
    var vertexFaces = {};
    var edgeKey = function(a, b) {
        return (a < b) ? (a + "_" + b) : (b + "_" + a);
    };

    for (var fi = 0; fi < geometry.faces.length; fi++) {
        var face = geometry.faces[fi];
        var tri = [face.a, face.b, face.c];
        for (var vi = 0; vi < 3; vi++) {
            var vid = tri[vi];
            if (!vertexFaces[vid]) {
                vertexFaces[vid] = [];
            }
            vertexFaces[vid].push(fi);
        }
        for (var ei = 0; ei < 3; ei++) {
            var a = tri[ei];
            var b = tri[(ei + 1) % 3];
            var ek = edgeKey(a, b);
            edgeUsage[ek] = (edgeUsage[ek] || 0) + 1;
            if (!edgeFaces[ek]) {
                edgeFaces[ek] = [];
            }
            edgeFaces[ek].push(fi);
        }
    }

    var boundaryDegree = {};
    for (var ek2 in edgeUsage) {
        if (!edgeUsage.hasOwnProperty(ek2)) {
            continue;
        }
        if (edgeUsage[ek2] !== 1) {
            continue;
        }
        var parts = ek2.split("_");
        var va = parseInt(parts[0], 10);
        var vb = parseInt(parts[1], 10);
        boundaryDegree[va] = (boundaryDegree[va] || 0) + 1;
        boundaryDegree[vb] = (boundaryDegree[vb] || 0) + 1;
    }

    var candidates = [];
    for (var vKey in boundaryDegree) {
        if (!boundaryDegree.hasOwnProperty(vKey)) {
            continue;
        }
        if (boundaryDegree[vKey] > 2) {
            candidates.push(parseInt(vKey, 10));
            if (candidates.length >= limit) {
                break;
            }
        }
    }
    if (candidates.length === 0) {
        return 0;
    }

    var splitCount = 0;
    for (var ci = 0; ci < candidates.length; ci++) {
        var v = candidates[ci];
        var incident = vertexFaces[v] || [];
        if (incident.length < 2) {
            continue;
        }
        var incidentSet = {};
        for (var ii = 0; ii < incident.length; ii++) {
            incidentSet[incident[ii]] = true;
        }
        var adj = {};
        for (var ia = 0; ia < incident.length; ia++) {
            adj[incident[ia]] = [];
        }

        for (var fi2 = 0; fi2 < incident.length; fi2++) {
            var fidx = incident[fi2];
            var f = geometry.faces[fidx];
            var fedges = [[f.a, f.b], [f.b, f.c], [f.c, f.a]];
            for (var fe = 0; fe < fedges.length; fe++) {
                var ea = fedges[fe][0];
                var eb = fedges[fe][1];
                if (ea !== v && eb !== v) {
                    continue;
                }
                var ek3 = edgeKey(ea, eb);
                // Connette i face fan solo attraverso edge interni (non boundary),
                // così eventuali fan separati sullo stesso vertice restano disgiunti.
                if (edgeUsage[ek3] !== 2) {
                    continue;
                }
                var refs = edgeFaces[ek3] || [];
                for (var ri = 0; ri < refs.length; ri++) {
                    var nf = refs[ri];
                    if (nf !== fidx && incidentSet[nf]) {
                        adj[fidx].push(nf);
                    }
                }
            }
        }

        var components = [];
        var seen = {};
        for (var si = 0; si < incident.length; si++) {
            var start = incident[si];
            if (seen[start]) {
                continue;
            }
            var queue = [start];
            seen[start] = true;
            var comp = [];
            for (var qi = 0; qi < queue.length; qi++) {
                var cur = queue[qi];
                comp.push(cur);
                var nbs = adj[cur] || [];
                for (var ni = 0; ni < nbs.length; ni++) {
                    var nxt = nbs[ni];
                    if (!seen[nxt]) {
                        seen[nxt] = true;
                        queue.push(nxt);
                    }
                }
            }
            components.push(comp);
        }

        if (components.length <= 1) {
            continue;
        }

        for (var compIdx = 1; compIdx < components.length; compIdx++) {
            var dupIdx = geometry.vertices.length;
            geometry.vertices.push(geometry.vertices[v].clone());
            var compFaces = components[compIdx];
            for (var cf = 0; cf < compFaces.length; cf++) {
                var faceIdx = compFaces[cf];
                var faceToEdit = geometry.faces[faceIdx];
                if (faceToEdit.a === v) faceToEdit.a = dupIdx;
                if (faceToEdit.b === v) faceToEdit.b = dupIdx;
                if (faceToEdit.c === v) faceToEdit.c = dupIdx;
            }
            splitCount++;
        }
    }
    return splitCount;
}

function finalizeGeometry(target, rotationMatrix, bodyCenter, options) {
    if (target.faceVertexUvs && target.faceVertexUvs.length) {
        target.faceVertexUvs[0] = [];
    }
    if (bodyCenter) {
        // Centra usando il centro del corpo (stabile indipendentemente da tacche/chamfer)
        target.translate(-bodyCenter.x, -bodyCenter.y, -bodyCenter.z);
    } else {
        target.center();
    }
    target.applyMatrix(rotationMatrix);
    var opts = options || {};
    var skipMerge = options && options.skipMergeVertices === true;
    if (opts.exactVertexReuse === true) {
        // Reuse identical positions without rounding away fine glyph detail.
        var positions = Object.create(null), vertices = [], remap = [];
        for (var vi = 0; vi < target.vertices.length; vi++) {
            var vertex = target.vertices[vi], key = vertex.x + '|' + vertex.y + '|' + vertex.z;
            if (positions[key] === undefined) {
                positions[key] = vertices.length;
                vertices.push(vertex);
            }
            remap[vi] = positions[key];
        }
        target.faces.forEach(function(face) {
            face.a = remap[face.a]; face.b = remap[face.b]; face.c = remap[face.c];
        });
        target.vertices = vertices;
    } else if (!skipMerge && typeof target.mergeVertices === 'function') {
        target.mergeVertices();
    }
    var skipDegenerateCleanup = opts.skipDegenerateCleanup === true;
    if (!skipDegenerateCleanup) {
        removeDegenerateFaces(target, 1e-12, opts.relativeDegenerateCleanup === true);
    }
    if (opts.autoCloseBoundaries === true) {
        splitPinchedBoundaryVertices(target, 256);
        var planarClosed = closePlanarBoundaryHoles(target, 1e-2, 2048);
        if (planarClosed === 0) {
            closeBoundaryLoopsByCentroid(target, 1024, 128);
        }
        splitPinchedBoundaryVertices(target, 256);
        closePlanarBoundaryHoles(target, 1e-2, 2048);
        closeBoundaryLoopsByCentroid(target, 1024, 128);
        if (!skipDegenerateCleanup) {
            removeDegenerateFaces(target, 1e-12, opts.relativeDegenerateCleanup === true);
        }
    }
    orientGeometryFacesConsistently(target);
    target.computeFaceNormals();
    target.computeVertexNormals();
}

function assignGeometry(target, source) {
    target.vertices = source.vertices;
    target.faces = source.faces;
}

function csgSubtractInto(target, subtractGeom) {
    if (typeof THREE.CSG === 'undefined') {
        return false;
    }
    var baseMesh = new THREE.Mesh(target.clone(), new THREE.MeshBasicMaterial());
    var subMesh = new THREE.Mesh(subtractGeom.clone(), new THREE.MeshBasicMaterial());
    baseMesh.updateMatrix();
    subMesh.updateMatrix();
    var baseCSG = new THREE.CSG.fromMesh(baseMesh);
    var subCSG = new THREE.CSG.fromMesh(subMesh);
    var resultCSG = baseCSG.subtract(subCSG);
    var resultGeometry = null;
    if (typeof THREE.CSG.toGeometry === 'function') {
        resultGeometry = THREE.CSG.toGeometry(resultCSG);
    } else {
        resultGeometry = THREE.CSG.toMesh(resultCSG, new THREE.MeshBasicMaterial()).geometry;
    }
    assignGeometry(target, resultGeometry);
    return true;
}

function csgUnionInto(target, addGeom) {
    if (typeof THREE.CSG === 'undefined') {
        return false;
    }
    var baseMesh = new THREE.Mesh(target.clone(), new THREE.MeshBasicMaterial());
    var addMesh = new THREE.Mesh(addGeom.clone(), new THREE.MeshBasicMaterial());
    baseMesh.updateMatrix();
    addMesh.updateMatrix();
    var baseCSG = new THREE.CSG.fromMesh(baseMesh);
    var addCSG = new THREE.CSG.fromMesh(addMesh);
    var resultCSG = baseCSG.union(addCSG);
    var resultGeometry = null;
    if (typeof THREE.CSG.toGeometry === 'function') {
        resultGeometry = THREE.CSG.toGeometry(resultCSG);
    } else {
        resultGeometry = THREE.CSG.toMesh(resultCSG, new THREE.MeshBasicMaterial()).geometry;
    }
    assignGeometry(target, resultGeometry);
    return true;
}

function buildChamferWedge(totalLength, width, height, chamferDepth, baseWall, reversed) {
    var wedge = new THREE.Geometry();
    var eps = 0.1;   // margine XY
    var zTop = height + 1; // margine Z: deve coprire le tacche positive (~height + 0.35)

    if (!reversed) {
        // Scalanatura sul lato y=0 (lato tacche)
        wedge.vertices.push(new THREE.Vector3(-eps, -eps, baseWall));                        // 0
        wedge.vertices.push(new THREE.Vector3(-eps, -eps, zTop));                            // 1
        wedge.vertices.push(new THREE.Vector3(-eps, chamferDepth, zTop));                    // 2
        wedge.vertices.push(new THREE.Vector3(totalLength + eps, -eps, baseWall));           // 3
        wedge.vertices.push(new THREE.Vector3(totalLength + eps, -eps, zTop));               // 4
        wedge.vertices.push(new THREE.Vector3(totalLength + eps, chamferDepth, zTop));       // 5
    } else {
        // Scalanatura sul lato y=width (lato tacche quando reversed)
        wedge.vertices.push(new THREE.Vector3(-eps, width + eps, baseWall));                         // 0
        wedge.vertices.push(new THREE.Vector3(-eps, width + eps, zTop));                             // 1
        wedge.vertices.push(new THREE.Vector3(-eps, width - chamferDepth, zTop));                    // 2
        wedge.vertices.push(new THREE.Vector3(totalLength + eps, width + eps, baseWall));            // 3
        wedge.vertices.push(new THREE.Vector3(totalLength + eps, width + eps, zTop));                // 4
        wedge.vertices.push(new THREE.Vector3(totalLength + eps, width - chamferDepth, zTop));       // 5
    }

    if (!reversed) {
        // Normali verso esterno del wedge (lato y=0)
        wedge.faces.push(new THREE.Face3(0, 1, 2));  // frontale
        wedge.faces.push(new THREE.Face3(3, 5, 4));  // posteriore
        wedge.faces.push(new THREE.Face3(0, 5, 3));  // inclinata
        wedge.faces.push(new THREE.Face3(0, 2, 5));  // inclinata
        wedge.faces.push(new THREE.Face3(0, 4, 1));  // esterna verticale
        wedge.faces.push(new THREE.Face3(0, 3, 4));  // esterna verticale
        wedge.faces.push(new THREE.Face3(1, 5, 2));  // superiore
        wedge.faces.push(new THREE.Face3(1, 4, 5));  // superiore
    } else {
        // Winding invertito per il wedge specchiato (lato y=width)
        wedge.faces.push(new THREE.Face3(0, 2, 1));  // frontale
        wedge.faces.push(new THREE.Face3(3, 4, 5));  // posteriore
        wedge.faces.push(new THREE.Face3(0, 3, 5));  // inclinata
        wedge.faces.push(new THREE.Face3(0, 5, 2));  // inclinata
        wedge.faces.push(new THREE.Face3(0, 1, 4));  // esterna verticale
        wedge.faces.push(new THREE.Face3(0, 4, 3));  // esterna verticale
        wedge.faces.push(new THREE.Face3(1, 2, 5));  // superiore
        wedge.faces.push(new THREE.Face3(1, 5, 4));  // superiore
    }

    wedge.computeFaceNormals();
    return wedge;
}

function mergeGeometryList(list) {
    var merged = new THREE.Geometry();
    for (var i = 0; i < list.length; i++) {
        merged.merge(list[i]);
    }
    return merged;
}


function applySideChamferShear(geometry, width, chamferWidth, topZ, reversed, minZ) {
    if (!geometry || !geometry.vertices || !geometry.faces || chamferWidth <= 0 || topZ <= 0) {
        return;
    }
    var minLevel = minZ !== undefined ? minZ : 0;
    var zRange = Math.max(1e-6, topZ - minLevel);
    for (var i = 0; i < geometry.vertices.length; i++) {
        var v = geometry.vertices[i];
        if (v.z <= minLevel + 1e-6) {
            continue;
        }
        var zRatio = Math.max(0, Math.min(1, (v.z - minLevel) / zRange));
        if (zRatio <= 0) {
            continue;
        }
        var band;
        if (reversed) {
            var distFromEdge = width - v.y;
            band = 1 - Math.max(0, Math.min(chamferWidth, distFromEdge)) / chamferWidth;
            band = Math.max(0, Math.min(1, band));
            v.y -= chamferWidth * zRatio * band;
        } else {
            band = 1 - Math.max(0, Math.min(chamferWidth, v.y)) / chamferWidth;
            band = Math.max(0, Math.min(1, band));
            v.y += chamferWidth * zRatio * band;
        }
    }
    geometry.computeFaceNormals();
    geometry.computeVertexNormals();
}

function clampGeometryToChamferSide(geometry, width, chamferWidth, topZ, reversed, minZ, padding) {
    if (!geometry || !geometry.vertices || !geometry.faces || chamferWidth <= 0 || topZ <= 0) {
        return;
    }
    var minLevel = minZ !== undefined ? minZ : 0;
    var zRange = Math.max(1e-6, topZ - minLevel);
    var extraPad = padding !== undefined ? Math.max(0, padding) : 0;
    for (var i = 0; i < geometry.vertices.length; i++) {
        var v = geometry.vertices[i];
        if (v.z <= minLevel + 1e-6) {
            continue;
        }
        var zRatio = Math.max(0, Math.min(1, (v.z - minLevel) / zRange));
        if (zRatio <= 0) {
            continue;
        }
        var chamferOffset = chamferWidth * zRatio;
        if (reversed) {
            var maxY = width - chamferOffset - extraPad;
            if (v.y > maxY) {
                v.y = maxY;
            }
        } else {
            var minY = chamferOffset + extraPad;
            if (v.y < minY) {
                v.y = minY;
            }
        }
    }
    geometry.computeFaceNormals();
    geometry.computeVertexNormals();
}

function clampGeometryToChamferSideRounded(geometry, totalLength, width, roundRadius, chamferWidth, topZ, reversed, minZ, padding) {
    if (!geometry || !geometry.vertices || !geometry.faces || chamferWidth <= 0 || topZ <= 0) {
        return;
    }
    var radius = Math.max(0, Math.min(roundRadius || 0, width / 2 - 0.1, totalLength / 2 - 0.1));
    if (radius <= 0) {
        clampGeometryToChamferSide(geometry, width, chamferWidth, topZ, reversed, minZ, padding);
        return;
    }
    var minLevel = minZ !== undefined ? minZ : 0;
    var zRange = Math.max(1e-6, topZ - minLevel);
    var extraPad = padding !== undefined ? Math.max(0, padding) : 0;
    var r = Math.max(0.05, radius - extraPad);
    var leftCx = r;
    var rightCx = totalLength - r;

    for (var i = 0; i < geometry.vertices.length; i++) {
        var v = geometry.vertices[i];
        if (v.z <= minLevel + 1e-6) {
            continue;
        }
        var zRatio = Math.max(0, Math.min(1, (v.z - minLevel) / zRange));
        if (zRatio <= 0) {
            continue;
        }
        var d = chamferWidth * zRatio + extraPad;
        var arcSq = 0;
        if (reversed) {
            var yMax;
            if (v.x < leftCx) {
                arcSq = (v.x - leftCx) * (v.x - leftCx);
                yMax = (width - r - d) + Math.sqrt(Math.max(0, r * r - arcSq));
            } else if (v.x > rightCx) {
                arcSq = (v.x - rightCx) * (v.x - rightCx);
                yMax = (width - r - d) + Math.sqrt(Math.max(0, r * r - arcSq));
            } else {
                yMax = width - d;
            }
            if (v.y > yMax) {
                v.y = yMax;
            }
        } else {
            var yMin;
            if (v.x < leftCx) {
                arcSq = (v.x - leftCx) * (v.x - leftCx);
                yMin = (r + d) - Math.sqrt(Math.max(0, r * r - arcSq));
            } else if (v.x > rightCx) {
                arcSq = (v.x - rightCx) * (v.x - rightCx);
                yMin = (r + d) - Math.sqrt(Math.max(0, r * r - arcSq));
            } else {
                yMin = d;
            }
            if (v.y < yMin) {
                v.y = yMin;
            }
        }
    }
    geometry.computeFaceNormals();
    geometry.computeVertexNormals();
}

function morphRoundedToRectTransition(geometry, totalLength, width, roundRadius, startZ, endZ) {
    if (!geometry || !geometry.vertices || !geometry.faces) {
        return;
    }
    var r0 = Math.max(0, Math.min(roundRadius || 0, width / 2 - 0.1, totalLength / 2 - 0.1));
    if (r0 <= 0) {
        return;
    }
    var z0 = startZ !== undefined ? startZ : 0;
    var z1 = endZ !== undefined ? endZ : 0;
    var zRange = z1 - z0;
    if (zRange <= 1e-6) {
        return;
    }
    var eps = 1e-6;

    for (var i = 0; i < geometry.vertices.length; i++) {
        var v = geometry.vertices[i];
        if (!v || v.z <= z0 + eps) {
            continue;
        }
        // ExtrudeGeometry stores the terminal layer in Float32. Recognise that
        // exact stored endpoint rather than leaving an unintended epsilon-radius
        // corner when the requested endZ (e.g. .95) is not Float32-exact.
        var t = v.z === Math.fround(z1) ? 1 : (v.z - z0) / zRange;
        if (t < 0) t = 0;
        if (t > 1) t = 1;
        // smoothstep: smussa sia attacco basso che attacco alto del raccordo
        var tSmooth = t * t * (3 - (2 * t));
        var r = r0 * (1 - tSmooth);

        var x = v.x;
        var y = v.y;

        var leftBand = x < r0 + eps;
        var rightBand = x > (totalLength - r0 - eps);
        var bottomBand = y < r0 + eps;
        var topBand = y > (width - r0 - eps);

        if (leftBand && bottomBand) {
            var nx = (r0 - x) / r0;
            var ny = (r0 - y) / r0;
            if (nx < 0) nx = 0; if (nx > 1) nx = 1;
            if (ny < 0) ny = 0; if (ny > 1) ny = 1;
            x = r - (nx * r);
            y = r - (ny * r);
        } else if (rightBand && bottomBand) {
            var rx = (x - (totalLength - r0)) / r0;
            var rny = (r0 - y) / r0;
            if (rx < 0) rx = 0; if (rx > 1) rx = 1;
            if (rny < 0) rny = 0; if (rny > 1) rny = 1;
            x = (totalLength - r) + (rx * r);
            y = r - (rny * r);
        } else if (leftBand && topBand) {
            var lnx = (r0 - x) / r0;
            var ty = (y - (width - r0)) / r0;
            if (lnx < 0) lnx = 0; if (lnx > 1) lnx = 1;
            if (ty < 0) ty = 0; if (ty > 1) ty = 1;
            x = r - (lnx * r);
            y = (width - r) + (ty * r);
        } else if (rightBand && topBand) {
            var rrx = (x - (totalLength - r0)) / r0;
            var rty = (y - (width - r0)) / r0;
            if (rrx < 0) rrx = 0; if (rrx > 1) rrx = 1;
            if (rty < 0) rty = 0; if (rty > 1) rty = 1;
            x = (totalLength - r) + (rrx * r);
            y = (width - r) + (rty * r);
        }

        if (x < 0) x = 0;
        if (x > totalLength) x = totalLength;
        if (y < 0) y = 0;
        if (y > width) y = width;

        v.x = x;
        v.y = y;
    }

    geometry.computeFaceNormals();
    geometry.computeVertexNormals();
}

function appendHolePathFromPoints(shape, points, dx, dy) {
    if (!shape || !points || points.length < 3) {
        return;
    }
    var path = new THREE.Path();
    var first = points[0];
    path.moveTo(first.x + dx, first.y + dy);
    for (var i = 1; i < points.length; i++) {
        path.lineTo(points[i].x + dx, points[i].y + dy);
    }
    path.closePath();
    shape.holes.push(path);
}


function buildTextGeometryFromFont(text, font, size, depth, curveSegments) {
    if (!font || !text) {
        return null;
    }
    var shapes = font.generateShapes(text, size);
    if (!shapes || shapes.length === 0) {
        return null;
    }
    var extrudeOptions = {
        steps: 1,
        depth: depth,
        bevelEnabled: false,
        curveSegments: curveSegments || 3
    };
    return new THREE.ExtrudeGeometry(shapes, extrudeOptions);
}


function getRulerTickHeight(index, mmTickExtra) {
    if (index % 10 === 0) {
        return 7;
    }
    if (index % 5 === 0) {
        return 5;
    }
    return 3 + mmTickExtra;
}

function buildRulerTickDescriptors(length, margin, tickWidth, mmTickExtra) {
    var descriptors = [];
    var mmCount = Math.floor(length);
    for (var i = 0; i <= mmCount; i++) {
        var x = margin + i;
        descriptors.push({
            index: i,
            x: x,
            width: tickWidth,
            height: getRulerTickHeight(i, mmTickExtra),
            xMin: x - tickWidth / 2,
            xMax: x + tickWidth / 2
        });
    }
    return descriptors;
}

function buildRulerNumberDescriptors(length, units, margin) {
    var descriptors = [];
    var numberStep = (units === 'inches') ? 25.4 : 10;
    var maxNumber = Math.floor(length / numberStep);
    for (var n = 1; n <= maxNumber; n++) {
        descriptors.push({
            text: String(n),
            centerX: margin + (n * numberStep)
        });
    }
    return descriptors;
}

function addTextAsTopHoles(topShape, text, font, size, centerX, centerY, islandShapes) {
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

    for (var si = 0; si < shapes.length; si++) {
        var extracted = shapes[si].extractPoints(6);
        appendHolePathFromPoints(topShape, extracted.shape, dx, dy);
        if (islandShapes && extracted.holes && extracted.holes.length) {
            for (var hi = 0; hi < extracted.holes.length; hi++) {
                var holePts = extracted.holes[hi];
                if (!holePts || holePts.length < 3) {
                    continue;
                }
                var island = new THREE.Shape();
                island.moveTo(holePts[0].x + dx, holePts[0].y + dy);
                for (var hp = 1; hp < holePts.length; hp++) {
                    island.lineTo(holePts[hp].x + dx, holePts[hp].y + dy);
                }
                island.closePath();
                islandShapes.push(island);
            }
        }
    }
}

function unionOrMerge(target, addGeom) {
    if (!addGeom || addGeom.vertices.length === 0) {
        return;
    }
    // Percorso stabile realtime: no CSG su tacche/feature positive
    // (evita freeze browser e triangoli degeneri sui profili scanalati).
    target.merge(addGeom);
}

// The stock cap triangulator may simplify collinear hole partitions that the
// extrusion walls still use. Refine only affected caps using those SAME contour
// vertices; no epsilon, new profile points, global triangulator change or CSG.
function buildConformingRulerTopExtrusion(shapes, options) {
    var geometry = new THREE.ExtrudeGeometry(shapes, options);
    var shapeList = Array.isArray(shapes) ? shapes : [shapes], capData = [], changed = false;
    shapeList.forEach(function(shape) {
        var extracted = shape.extractPoints(12), contour = extracted.shape, holes = extracted.holes;
        if (!THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
        holes.forEach(function(hole) { if (THREE.ShapeUtils.isClockWise(hole)) hole.reverse(); });
        var triangles = THREE.ShapeUtils.triangulateShape(contour, holes);
        var rings = [contour].concat(holes), points = [], edgeSet = Object.create(null);
        rings.forEach(function(ring) { points = points.concat(ring); });
        function edgeKey(a, b) { return a < b ? a + ':' + b : b + ':' + a; }
        triangles.forEach(function(f) { for (var e = 0; e < 3; e++) edgeSet[edgeKey(f[e], f[(e+1)%3])] = true; });
        var required = Object.create(null), offset = 0;
        rings.forEach(function(ring) {
            for (var i = 0; i < ring.length; i++) {
                var a = offset + i, b = offset + (i+1)%ring.length;
                if (!edgeSet[edgeKey(a,b)]) { required[a] = true; required[b] = true; }
            }
            offset += ring.length;
        });
        Object.keys(required).forEach(function(index) {
            var pi = Number(index), p = points[pi], refined = [];
            triangles.forEach(function(f) {
                var split = false;
                for (var e = 0; e < 3; e++) {
                    var ai=f[e], bi=f[(e+1)%3], ci=f[(e+2)%3];
                    if (ai===pi || bi===pi || ci===pi) continue;
                    var a=points[ai], b=points[bi], dx=b.x-a.x, dy=b.y-a.y, px=p.x-a.x, py=p.y-a.y;
                    var t=(px*dx+py*dy)/(dx*dx+dy*dy);
                    if (t>0 && t<1 && dx*py-dy*px===0) {
                        refined.push([ai,pi,ci],[pi,bi,ci]); split=true; changed=true; break;
                    }
                }
                if (!split) refined.push(f);
            });
            triangles = refined;
        });
        capData.push({points:points, triangles:triangles});
    });
    if (!changed) return geometry;
    var depth = Math.fround(options.depth), lookup = Object.create(null);
    geometry.vertices.forEach(function(v,i) { lookup[v.x+'|'+v.y+'|'+v.z]=i; });
    geometry.faces = geometry.faces.filter(function(f) {
        var a=geometry.vertices[f.a], b=geometry.vertices[f.b], c=geometry.vertices[f.c];
        return !(a.z===b.z && b.z===c.z && (a.z===0 || a.z===depth));
    });
    capData.forEach(function(data) {
        data.triangles.forEach(function(f) {
            var p=data.points[f[0]], q=data.points[f[1]], r=data.points[f[2]];
            var indices=f.slice();
            if ((q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x)<0) indices.reverse();
            function at(index,z) {
                var point=data.points[index], found=lookup[Math.fround(point.x)+'|'+Math.fround(point.y)+'|'+z];
                if (found===undefined) throw new Error('Ruler cap partition has no matching wall vertex');
                return found;
            }
            geometry.faces.push(new THREE.Face3(at(indices[2],0),at(indices[1],0),at(indices[0],0)));
            geometry.faces.push(new THREE.Face3(at(indices[0],depth),at(indices[1],depth),at(indices[2],depth)));
        });
    });
    geometry.faceVertexUvs[0]=[];
    geometry.computeFaceNormals(); geometry.computeVertexNormals();
    return geometry;
}

THREE.RulerGeometry = function(options) {
    THREE.Geometry.call(this);

    this.type = 'RulerGeometry';

    var params = {
        length: options.length !== undefined ? parseNumber(options.length, 100) : 100,
        width: options.width !== undefined ? parseNumber(options.width, 25) : 25,
        height: options.height !== undefined ? parseNumber(options.height, 2.5) : 2.5,
        units: options.units !== undefined ? options.units : 'millimeters',
        withHole: options.withHole !== undefined ? options.withHole : true,
        holeRadius: options.holeRadius !== undefined ? parseNumber(options.holeRadius, 2.5) : 2.5,
        roundCorners: options.roundCorners !== undefined ? parseNumber(options.roundCorners, 2) : 2,
        subdivisionDepth: options.subdivisionDepth !== undefined ? parseNumber(options.subdivisionDepth, 0.4) : 0.4,
        mainLineWidth: options.mainLineWidth !== undefined ? parseNumber(options.mainLineWidth, 0.5) : 0.5,
        subLineWidth: options.subLineWidth !== undefined ? parseNumber(options.subLineWidth, 0.4) : 0.4
    };

    this.parameters = params;

    var length = params.length;
    var width = params.width;
    var height = params.height;
    var units = params.units;
    var withHole = params.withHole;
    var holeRadius = params.holeRadius;
    var roundCorners = params.roundCorners;
    var subdivisionDepth = params.subdivisionDepth;
    var mainLineWidth = params.mainLineWidth;
    var subLineWidth = params.subLineWidth;

    var margin = 5;
    var totalLength = length + margin * 2;

    var bodyGeometry = buildBodyGeometry(totalLength, width, height, roundCorners);
    var booleanBody = bodyGeometry.clone();
    this.merge(bodyGeometry);

    var subtractGeometries = [];
    var createTick = function(x, tickHeight, tickWidth, tickDepth) {
        var tickGeo = new THREE.BoxGeometry(tickWidth, tickHeight, tickDepth);
        tickGeo.translate(x, tickHeight / 2, height - tickDepth / 2 + 0.01);
        return tickGeo;
    };

    if (units === 'millimeters' || units === 'centimeters') {
        for (var i = 0; i <= length; i++) {
            var x = margin + i;
            var tickHeight;
            var tickWidth;
            if (i % 10 === 0) {
                tickHeight = 8;
                tickWidth = mainLineWidth;
            } else if (i % 5 === 0) {
                tickHeight = 6;
                tickWidth = subLineWidth;
            } else {
                tickHeight = 4;
                tickWidth = subLineWidth;
            }
            subtractGeometries.push(createTick(x, tickHeight, tickWidth, subdivisionDepth));
        }
    } else if (units === 'inches') {
        var inchCount = Math.floor(length / 25.4);
        for (var inch = 0; inch <= inchCount; inch++) {
            var baseX = margin + inch * 25.4;
            subtractGeometries.push(createTick(baseX, 8, mainLineWidth, subdivisionDepth));
            if (inch < inchCount) {
                subtractGeometries.push(createTick(baseX + 12.7, 7, subLineWidth, subdivisionDepth));
                subtractGeometries.push(createTick(baseX + 6.35, 5.5, subLineWidth, subdivisionDepth));
                subtractGeometries.push(createTick(baseX + 19.05, 5.5, subLineWidth, subdivisionDepth));
                for (var eighth = 1; eighth < 8; eighth += 2) {
                    subtractGeometries.push(createTick(baseX + eighth * 3.175, 4, subLineWidth, subdivisionDepth));
                }
                for (var sixteenth = 1; sixteenth < 16; sixteenth += 2) {
                    subtractGeometries.push(createTick(baseX + sixteenth * 1.5875, 2.5, subLineWidth, subdivisionDepth));
                }
            }
        }
    } else if (units === 'both') {
        for (var mm = 0; mm <= length; mm++) {
            var xTop = margin + mm;
            var tickHeightTop;
            var tickWidthTop;
            if (mm % 10 === 0) {
                tickHeightTop = 6;
                tickWidthTop = mainLineWidth;
            } else if (mm % 5 === 0) {
                tickHeightTop = 4.5;
                tickWidthTop = subLineWidth;
            } else {
                tickHeightTop = 3;
                tickWidthTop = subLineWidth;
            }
            var topTick = new THREE.BoxGeometry(tickWidthTop, tickHeightTop, subdivisionDepth);
            topTick.translate(xTop, width - tickHeightTop / 2, height - subdivisionDepth / 2 + 0.01);
            subtractGeometries.push(topTick);
        }

        var inchCountBoth = Math.floor(length / 25.4);
        var createBottomTick = function(x, tickHeight) {
            var geo = new THREE.BoxGeometry(subLineWidth, tickHeight, subdivisionDepth);
            geo.translate(x, tickHeight / 2, height - subdivisionDepth / 2 + 0.01);
            return geo;
        };
        for (var inch2 = 0; inch2 <= inchCountBoth; inch2++) {
            var baseX2 = margin + inch2 * 25.4;
            subtractGeometries.push(createBottomTick(baseX2, 6));
            if (inch2 < inchCountBoth) {
                subtractGeometries.push(createBottomTick(baseX2 + 12.7, 5));
                subtractGeometries.push(createBottomTick(baseX2 + 6.35, 4));
                subtractGeometries.push(createBottomTick(baseX2 + 19.05, 4));
                for (var eighth2 = 1; eighth2 < 8; eighth2 += 2) {
                    subtractGeometries.push(createBottomTick(baseX2 + eighth2 * 3.175, 3));
                }
            }
        }
    }

    if (subtractGeometries.length > 0) {
        var ticksGeometry = mergeGeometryList(subtractGeometries);
        if (!csgSubtractInto(this, ticksGeometry)) {
            console.warn('RulerGeometry: THREE.CSG non disponibile, tacche non sottratte');
        }
    }

    if (withHole && typeof THREE.CSG !== 'undefined') {
        var holeX = margin / 2 + holeRadius;
        var holeY = width / 2;
        var holeGeometry = new THREE.CylinderGeometry(holeRadius, holeRadius, height + 1, 16);
        holeGeometry.rotateX(Math.PI / 2);
        holeGeometry.translate(holeX, holeY, height / 2);
        csgSubtractInto(this, holeGeometry);
    }

    var rotationMatrix = getStandardRotationMatrix();
    finalizeGeometry(this, rotationMatrix);

    if (booleanBody) {
        finalizeGeometry(booleanBody, rotationMatrix);
        this.booleanBody = booleanBody;
    }
};

THREE.RulerGeometry.prototype = Object.create(THREE.Geometry.prototype);
THREE.RulerGeometry.prototype.constructor = THREE.RulerGeometry;

// ==========================================
// VERSIONE SEMPLIFICATA SENZA CSG
// Per uso immediato senza dipendenza da ThreeCSG
// ==========================================

// Deprecated construction reference only. Current parametric routing is Direct.
THREE.LegacySimpleRulerGeometry = function(length, width, height, units, showNumbers, reversed, roundCorners) {
    THREE.Geometry.call(this);

    this.type = 'SimpleRulerGeometry';

    length = parseNumber(length, 100);
    width = parseNumber(width, 25);
    height = parseNumber(height, 2.5);
    units = units || 'centimeters';
    showNumbers = showNumbers !== undefined ? showNumbers : false;
    reversed = reversed !== undefined ? reversed : false;
    roundCorners = parseNumber(roundCorners, 0);
    var negativeMarks = false;
    var tickWidth = 0.4;
    var enableChamfer = false;
    var chamferDepth = 3;
    var negativeDepth = 0.8;
    var mmTickExtra = 0;
    var baseWall = 1;
    if (arguments.length > 7 && arguments[7] && typeof arguments[7] === 'object') {
        negativeMarks = arguments[7].negativeMarks !== undefined ? !!arguments[7].negativeMarks : negativeMarks;
        tickWidth = arguments[7].tickWidth !== undefined ? parseNumber(arguments[7].tickWidth, tickWidth) : tickWidth;
        enableChamfer = arguments[7].enableChamfer !== undefined ? !!arguments[7].enableChamfer : enableChamfer;
        chamferDepth = arguments[7].chamferDepth !== undefined ? parseNumber(arguments[7].chamferDepth, 3) : chamferDepth;
        negativeDepth = arguments[7].negativeDepth !== undefined ? parseNumber(arguments[7].negativeDepth, 0.8) : negativeDepth;
        mmTickExtra = arguments[7].mmTickExtra !== undefined ? parseNumber(arguments[7].mmTickExtra, 0) : mmTickExtra;
        baseWall = arguments[7].baseWall !== undefined ? parseNumber(arguments[7].baseWall, 1) : baseWall;
    }
    if (negativeMarks) {
        console.log('[RulerDebug] negative-marks options', {
            showNumbers: showNumbers,
            enableChamfer: enableChamfer,
            roundCorners: roundCorners,
            tickWidth: tickWidth,
            negativeDepth: negativeDepth
        });
    }

    this.parameters = {
        length: length,
        width: width,
        height: height,
        units: units,
        showNumbers: showNumbers,
        reversed: reversed,
        roundCorners: roundCorners,
        negativeMarks: negativeMarks,
        tickWidth: tickWidth,
        enableChamfer: enableChamfer,
        chamferDepth: chamferDepth,
        negativeDepth: negativeDepth,
        mmTickExtra: mmTickExtra,
        baseWall: baseWall
    };

    var margin = 5;
    var totalLength = length + margin * 2;
    var tickDepth = 0.4;
    var tickEmbed = 0.05;
    var negativeTextExtra = 0.4;
    var effectiveTickDepth = negativeMarks ? negativeDepth : tickDepth;

    var topWidth = width - 1;
    var topOffset = 0.5;
    // In modalità tacche negative usiamo un corpo box pieno:
    // la variante con fianchi inclinati produce spesso buchi topologici con ThreeCSG.
    var forceBoxBody = !!negativeMarks || roundCorners <= 0;
    if (forceBoxBody) {
        topWidth = width;
        topOffset = 0;
    }

    var bodyGeometry = null;
    var booleanBody = null;

    if (forceBoxBody) {
        bodyGeometry = new THREE.BoxGeometry(totalLength, width, height);
        bodyGeometry.translate(totalLength / 2, width / 2, height / 2);
        this.merge(bodyGeometry);
    } else if (roundCorners > 0) {
        var r = Math.min(roundCorners, width / 2 - 1, margin);
        var shape = buildRoundedRectShape(totalLength, width, r);
        bodyGeometry = new THREE.ExtrudeGeometry(shape, {steps: 1, depth: height, bevelEnabled: false});
        this.merge(bodyGeometry);
    } else {
        var vertices = [
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(totalLength, 0, 0),
            new THREE.Vector3(totalLength, width, 0),
            new THREE.Vector3(0, width, 0),
            new THREE.Vector3(0, topOffset, height),
            new THREE.Vector3(totalLength, topOffset, height),
            new THREE.Vector3(totalLength, topOffset + topWidth, height),
            new THREE.Vector3(0, topOffset + topWidth, height)
        ];
        this.vertices = vertices;
        var uv00 = new THREE.Vector2(0, 0);
        var uv10 = new THREE.Vector2(1, 0);
        var uv01 = new THREE.Vector2(0, 1);
        var uv11 = new THREE.Vector2(1, 1);
        this.faceVertexUvs[0] = [];
        this.faces.push(new THREE.Face3(0, 2, 1));
        this.faceVertexUvs[0].push([uv00, uv11, uv10]);
        this.faces.push(new THREE.Face3(0, 3, 2));
        this.faceVertexUvs[0].push([uv00, uv01, uv11]);
        this.faces.push(new THREE.Face3(4, 5, 6));
        this.faceVertexUvs[0].push([uv00, uv10, uv11]);
        this.faces.push(new THREE.Face3(4, 6, 7));
        this.faceVertexUvs[0].push([uv00, uv11, uv01]);
        this.faces.push(new THREE.Face3(0, 1, 5));
        this.faceVertexUvs[0].push([uv00, uv10, uv11]);
        this.faces.push(new THREE.Face3(0, 5, 4));
        this.faceVertexUvs[0].push([uv00, uv11, uv01]);
        this.faces.push(new THREE.Face3(3, 7, 6));
        this.faceVertexUvs[0].push([uv00, uv01, uv11]);
        this.faces.push(new THREE.Face3(3, 6, 2));
        this.faceVertexUvs[0].push([uv00, uv11, uv10]);
        this.faces.push(new THREE.Face3(0, 4, 7));
        this.faceVertexUvs[0].push([uv00, uv01, uv11]);
        this.faces.push(new THREE.Face3(0, 7, 3));
        this.faceVertexUvs[0].push([uv00, uv11, uv10]);
        this.faces.push(new THREE.Face3(1, 2, 6));
        this.faceVertexUvs[0].push([uv00, uv10, uv11]);
        this.faces.push(new THREE.Face3(1, 6, 5));
        this.faceVertexUvs[0].push([uv00, uv11, uv01]);
        bodyGeometry = this.clone();
    }

    // booleanBody: clone del corpo prima di tacche e chamfer
    if (bodyGeometry) {
        booleanBody = bodyGeometry.clone();
    }

    // Percorso robusto senza CSG per tacche negative (con/ senza numeri, chamfer, round corners):
    // costruisce un volume a due strati (base + top inciso), evitando buchi topologici.
    if (negativeMarks) {
        console.log('[RulerDebug] using safe negative builder (no CSG)');
        var safeTickDepth = Math.min(effectiveTickDepth, Math.max(0.1, height - 0.05));
        var lowerHeight = Math.max(0.05, height - safeTickDepth);
        var topThickness = safeTickDepth;
        if (enableChamfer && height > 0.2) {
            var safeBaseWall = Math.max(0.05, Math.min(baseWall, height - 0.05));
            lowerHeight = safeBaseWall;
            topThickness = Math.max(0.05, height - safeBaseWall);
        }

        this.vertices = [];
        this.faces = [];
        this.faceVertexUvs = this.faceVertexUvs || [[]];
        this.faceVertexUvs[0] = [];

        var safeRound = Math.max(0, roundCorners || 0);
        var lowerGeom = null;
        if (safeRound > 0) {
            var lowerRound = Math.min(safeRound, width / 2 - 0.1, totalLength / 2 - 0.1);
            var lowerShape = buildRoundedRectShapeAt(0, 0, totalLength, width, lowerRound);
            lowerGeom = new THREE.ExtrudeGeometry(lowerShape, {
                steps: 1,
                depth: lowerHeight,
                bevelEnabled: false
            });
            if (enableChamfer && lowerHeight > 0.1) {
                var transitionHeightNeg = Math.min(lowerHeight, Math.max(0.2, Math.min(lowerRound, lowerHeight)));
                var transitionStartNeg = Math.max(0, lowerHeight - transitionHeightNeg);
                morphRoundedToRectTransition(lowerGeom, totalLength, width, lowerRound, transitionStartNeg, lowerHeight);
            }
        } else {
            lowerGeom = new THREE.BoxGeometry(totalLength, width, lowerHeight);
            lowerGeom.translate(totalLength / 2, width / 2, lowerHeight / 2);
        }

        var chamferWidth = Math.max(0.2, Math.min(chamferDepth, width / 2 - 0.2));
        if (enableChamfer || safeRound > 0) {
            console.log('[RulerDebug] safe negative profile', {
                enableChamfer: enableChamfer,
                chamferWidth: chamferWidth,
                roundCorners: safeRound
            });
        }
        var marks = [];
        var tickDescriptorsNeg = buildRulerTickDescriptors(length, margin, tickWidth, mmTickExtra);
        for (var td = 0; td < tickDescriptorsNeg.length; td++) {
            var tickDescNeg = tickDescriptorsNeg[td];
            var xMinTop = Math.max(0, Math.min(totalLength, tickDescNeg.xMin));
            var xMaxTop = Math.max(0, Math.min(totalLength, tickDescNeg.xMax));
            if (xMaxTop <= xMinTop) {
                continue;
            }
            marks.push({
                xMin: xMinTop,
                xMax: xMaxTop,
                depth: Math.max(0, Math.min(width - 0.01, tickDescNeg.height))
            });
        }

        marks.sort(function(a, b) {
            return a.xMin - b.xMin;
        });

        var topShape = null;
        var useRoundedTopShape = (safeRound > 0) && !enableChamfer;
        if (useRoundedTopShape) {
            topShape = buildNotchedRoundedRectShape(totalLength, width, safeRound, marks, reversed);
        } else {
            topShape = buildNotchedRectShape(totalLength, width, marks, reversed);
        }

        var numberIslandShapes = [];
        if (showNumbers && typeof window !== 'undefined' && window.loadedFonts) {
            var font = window.loadedFonts["lato-bold"] || window.loadedFonts["lato-regular"];
            if (font) {
                var numberDescriptorsNeg = buildRulerNumberDescriptors(length, units, margin);
                var numberY = reversed ? (width - 10) : 10;
                numberY = Math.max(2, Math.min(width - 2, numberY));
                for (var nd = 0; nd < numberDescriptorsNeg.length; nd++) {
                    var numberDescNeg = numberDescriptorsNeg[nd];
                    addTextAsTopHoles(
                        topShape,
                        numberDescNeg.text,
                        font,
                        4,
                        numberDescNeg.centerX,
                        numberY,
                        numberIslandShapes
                    );
                }
            }
        }

        var topShapes = topShape;
        if (numberIslandShapes.length > 0) {
            topShapes = [topShape].concat(numberIslandShapes);
            console.log('[RulerDebug] negative-numbers: preserving inner counters, islands=', numberIslandShapes.length);
        }

        var topLayer = buildConformingRulerTopExtrusion(topShapes, {
            steps: 1,
            depth: topThickness,
            bevelEnabled: false
        });
        if (enableChamfer && chamferWidth > 0.01) {
            if (safeRound > 0) {
                // Con round+chamfer lo shear puo' collassare una strip di triangoli.
                // Il clamp mantiene il profilo inclinato ma evita facce mancanti lineari.
                clampGeometryToChamferSide(
                    topLayer,
                    width,
                    chamferWidth,
                    topThickness + 1e-6,
                    reversed,
                    0,
                    0
                );
            } else {
                for (var tv = 0; tv < topLayer.vertices.length; tv++) {
                    var v = topLayer.vertices[tv];
                    // Pendenza pulita: shearing su Y in funzione della quota Z.
                    // In questo modo il piano inclinato non dipende dalla triangolazione in X
                    // (evita gli "scavetti" in corrispondenza delle tacche).
                    if (v.z <= 1e-6) {
                        continue;
                    }
                    var zRatio = Math.max(0, Math.min(1, v.z / topThickness));
                    var band;
                    if (reversed) {
                        var distFromEdge = width - v.y;
                        band = 1 - Math.max(0, Math.min(chamferWidth, distFromEdge)) / chamferWidth;
                        band = Math.max(0, Math.min(1, band));
                        v.y -= chamferWidth * zRatio * band;
                    } else {
                        band = 1 - Math.max(0, Math.min(chamferWidth, v.y)) / chamferWidth;
                        band = Math.max(0, Math.min(1, band));
                        v.y += chamferWidth * zRatio * band;
                    }
                }
                topLayer.computeFaceNormals();
                topLayer.computeVertexNormals();
            }
        }
        topLayer.translate(0, 0, lowerHeight);
        // Facciamo intersecare leggermente i volumi per robustezza slicer.
        topLayer.translate(0, 0, -0.02);

        // NOTA: i buchi interni dei numeri vengono preservati direttamente
        // inserendoli come "holes" nella shape principale. Evitiamo qualsiasi
        // CSG additiva qui perché ha introdotto frammentazioni/open edges.
        if (showNumbers) {
            console.log('[RulerDebug] negative-numbers: glyph inner holes preserved in top shape');
        }

        // Lower + top finale: merge diretto (scelta piu' stabile per STL negativo con numeri).
        // La fusione CSG dei layer introduce artefatti/top duplicati in alcuni casi.
        this.merge(lowerGeom);
        this.merge(topLayer);

        var bodyCenterNoCsg = new THREE.Vector3(totalLength / 2, width / 2, height / 2);
        var rotationMatrixNoCsg = getStandardRotationMatrix();
        // Chamfer + roundCorners richiede saldatura dei vertici tra layer
        // (altrimenti restano piccoli boundary loops nel risultato STL).
        var needsLayerWeldNoCsg = !!(enableChamfer && safeRound > 0);
        var finalizeOptionsNoCsg = {
            relativeDegenerateCleanup: true,
            exactVertexReuse: true,
            skipMergeVertices: !needsLayerWeldNoCsg,
            // Exact reuse + angular validity removes collapsed groove strips,
            // not legitimate thin caps. No post-hoc boundary capping is needed.
            skipDegenerateCleanup: false,
            autoCloseBoundaries: false
        };
        finalizeGeometry(this, rotationMatrixNoCsg, bodyCenterNoCsg, finalizeOptionsNoCsg);

        if (booleanBody) {
            finalizeGeometry(booleanBody, rotationMatrixNoCsg, bodyCenterNoCsg, {
                skipMergeVertices: !needsLayerWeldNoCsg,
                skipDegenerateCleanup: needsLayerWeldNoCsg,
                autoCloseBoundaries: needsLayerWeldNoCsg
            });
            this.booleanBody = booleanBody;
        }
        return;
    }

    // Parametri chamfer
    var chamferWidth = 0;
    var chamferBaseZ = 0;
    // Margine minimo per tenere tacche/numeri leggermente entro il profilo inclinato
    // ed evitare micro-sporgenze visive sul bordo scanalato.
    var featureChamferInset = 0.05;
    if (enableChamfer && height > 0.2) {
        chamferWidth = Math.max(0.2, Math.min(chamferDepth, width / 2 - 0.2));
        chamferBaseZ = Math.max(0.05, Math.min(baseWall, height - 0.05));
    }

    // Modalita positiva: usiamo lo stesso principio del percorso "negative"
    // (corpo a due strati), cosi' baseWall ha effetto reale anche sulla mesh finale.
    if (!negativeMarks && chamferWidth > 0) {
        var safeBaseWallPos = Math.max(0.05, Math.min(chamferBaseZ, height - 0.05));
        var topLayerHeightPos = Math.max(0.05, height - safeBaseWallPos);
        var effectiveRoundPos = forceBoxBody ? 0 : roundCorners;
        // In presenza di scanalatura, il layer superiore arrotondato puo' riaprire la seam.
        // Manteniamo il top rettilineo per chiusura manifold stabile.
        var topRoundPos = (effectiveRoundPos > 0 && chamferWidth > 0) ? 0 : effectiveRoundPos;

        var lowerBodyPos = buildBodyGeometry(totalLength, width, safeBaseWallPos, effectiveRoundPos);
        if (effectiveRoundPos > 0 && safeBaseWallPos > 0.1) {
            var transitionHeightPos = Math.min(safeBaseWallPos, Math.max(0.2, Math.min(effectiveRoundPos, safeBaseWallPos)));
            var transitionStartPos = Math.max(0, safeBaseWallPos - transitionHeightPos);
            morphRoundedToRectTransition(lowerBodyPos, totalLength, width, effectiveRoundPos, transitionStartPos, safeBaseWallPos);
        }
        var upperBodyPos = buildBodyGeometry(totalLength, width, topLayerHeightPos, topRoundPos);

        if (effectiveRoundPos > 0) {
            clampGeometryToChamferSide(
                upperBodyPos,
                width,
                chamferWidth,
                topLayerHeightPos + 1e-6,
                reversed,
                0,
                0
            );
        } else {
            applySideChamferShear(upperBodyPos, width, chamferWidth, topLayerHeightPos, reversed, 0);
        }
        // Piccolo overlap Z per evitare facce coplanari tra i 2 strati
        // (edge non-manifold all'interfaccia).
        upperBodyPos.translate(0, 0, safeBaseWallPos - 0.02);

        this.vertices = [];
        this.faces = [];
        this.faceVertexUvs = this.faceVertexUvs || [[]];
        this.faceVertexUvs[0] = [];
        this.merge(lowerBodyPos);
        this.merge(upperBodyPos);

        // Aggiorna base usata anche da tacche/numeri per aderire allo stesso profilo.
        chamferBaseZ = safeBaseWallPos;
        booleanBody = this.clone();
    }

    var tickDescriptorsPos = buildRulerTickDescriptors(length, margin, tickWidth, mmTickExtra);

    var ticksGeometry = new THREE.Geometry();
    for (var t = 0; t < tickDescriptorsPos.length; t++) {
        var tickDesc = tickDescriptorsPos[t];
        var tickGeo = new THREE.BoxGeometry(tickDesc.width, tickDesc.height, effectiveTickDepth);
        var tickY = reversed
            ? (topOffset + topWidth - tickDesc.height / 2)
            : (topOffset + tickDesc.height / 2);
        var tickZ = height + effectiveTickDepth / 2 - tickEmbed;
        tickGeo.translate(tickDesc.x, tickY, tickZ);

        if (chamferWidth > 0) {
            var tickChamferWidth = chamferWidth + featureChamferInset;
            var tickTopZ = height + effectiveTickDepth + 0.001;
            if (roundCorners > 0) {
                var tickRoundPadding = Math.max(0.15, featureChamferInset);
                clampGeometryToChamferSide(
                    tickGeo,
                    width,
                    tickChamferWidth,
                    height + 0.001,
                    reversed,
                    chamferBaseZ,
                    tickRoundPadding
                );
            } else {
                applySideChamferShear(
                    tickGeo,
                    width,
                    tickChamferWidth,
                    tickTopZ,
                    reversed,
                    chamferBaseZ
                );
            }
        }

        ticksGeometry.merge(tickGeo);
    }

    if (ticksGeometry.vertices.length > 0) {
        unionOrMerge(this, ticksGeometry);
    }

    if (showNumbers && typeof window !== 'undefined' && window.loadedFonts) {
        var font = window.loadedFonts["lato-bold"] || window.loadedFonts["lato-regular"];
        var numbersGeometry = new THREE.Geometry();
        var textDefaults = {
            font: font,
            size: 4,
            height: 0.3,
            curveSegments: 2,
            bevelEnabled: false
        };
        var effectiveTextHeight = textDefaults.height;
        var numberY = reversed ? (topOffset + topWidth - 10) : (topOffset + 10);
        var numberDescriptorsPos = buildRulerNumberDescriptors(length, units, margin);

        for (var n = 0; n < numberDescriptorsPos.length; n++) {
            var numberDesc = numberDescriptorsPos[n];
            var numberGeo = buildTextGeometryFromFont(
                numberDesc.text,
                font,
                textDefaults.size,
                effectiveTextHeight,
                textDefaults.curveSegments
            );
            if (!numberGeo) {
                continue;
            }

            numberGeo.computeBoundingBox();
            var textWidth = numberGeo.boundingBox.max.x - numberGeo.boundingBox.min.x;
            var textHeight = numberGeo.boundingBox.max.y - numberGeo.boundingBox.min.y;
            var numberX = numberDesc.centerX - textWidth / 2;
            var textZ = height - tickEmbed;
            numberGeo.translate(numberX, numberY - textHeight / 2, textZ);

            if (chamferWidth > 0) {
                var numberChamferWidth = chamferWidth + featureChamferInset;
                var numberTopZ = height + effectiveTextHeight + 0.001;
                if (roundCorners > 0) {
                    var numberRoundPadding = Math.max(0.15, featureChamferInset);
                    clampGeometryToChamferSide(
                        numberGeo,
                        width,
                        numberChamferWidth,
                        height + 0.001,
                        reversed,
                        chamferBaseZ,
                        numberRoundPadding
                    );
                } else {
                    applySideChamferShear(
                        numberGeo,
                        width,
                        numberChamferWidth,
                        numberTopZ,
                        reversed,
                        chamferBaseZ
                    );
                }
            }

            numbersGeometry.merge(numberGeo);
        }

        if (numbersGeometry.vertices.length > 0) {
            // Numeri positivi: merge diretto.
            // Il percorso CSG qui ha reintrodotto buchi topologici negli STL esportati.
            this.merge(numbersGeometry);
        }
    }

    // Centro stabile basato sul corpo (non dipende da tacche/chamfer)
    var bodyCenter = new THREE.Vector3(totalLength / 2, width / 2, height / 2);

    var rotationMatrix = getStandardRotationMatrix();
    // Chamfer + roundCorners: serve merge per chiudere la seam tra base e top layer.
    // Negli altri casi teniamo skipMergeVertices per preservare i dettagli fini.
    var needsLayerWeld = !!(enableChamfer && roundCorners > 0);
    var finalizeOptions = {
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

THREE.LegacySimpleRulerGeometry.prototype = Object.create(THREE.Geometry.prototype);
THREE.LegacySimpleRulerGeometry.prototype.constructor = THREE.LegacySimpleRulerGeometry;

// Preserve the public positional/options contract. Failure is explicit: never
// substitute the deprecated overlapping-shell constructor for a Direct error.
THREE.SimpleRulerGeometry = function(length, width, height, units, showNumbers, reversed, roundCorners, options) {
    THREE.Geometry.call(this);
    var runtime = typeof RulerDirect !== 'undefined' ? RulerDirect : window.RulerDirect;
    if (!runtime) throw new Error('RULER_DIRECT_RUNTIME_NOT_LOADED');
    var input = Object.assign({}, options || {});
    var positional = {length:length,width:width,height:height,units:units,
        showNumbers:showNumbers,reversed:reversed,roundCorners:roundCorners};
    Object.keys(positional).forEach(function(key){input[key] = positional[key];});
    var ctx = typeof globalThis !== 'undefined' ? globalThis : window;
    var output = runtime.build(ctx, input);
    this.copy(output.geometry);
    this.type = 'SimpleRulerGeometry';
    this.parameters = Object.assign({}, output.parameters);
    runtime.register(this);
};
THREE.SimpleRulerGeometry.prototype = Object.create(THREE.Geometry.prototype);
THREE.SimpleRulerGeometry.prototype.constructor = THREE.SimpleRulerGeometry;
