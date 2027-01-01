/**
 * Boolean engine facade for ScholastiCAD.
 * - Unified API: union(a,b), subtract(a,b), intersect(a,b)
 * - Backend registry + fallback strategy
 * - Shared geometry conversion/sanitization utilities
 */
(function(global){
	"use strict";

	if(!global || !global.THREE){
		return;
	}

	var THREE = global.THREE;

	function toPromise(value){
		return Promise.resolve(value);
	}

	function isFiniteNumber(value){
		return typeof value === "number" && isFinite(value);
	}

	function toNumber(value, fallback){
		var n = parseFloat(value);
		return isFiniteNumber(n) ? n : fallback;
	}

	// Relative collinearity, not an absolute area: thin valid faces are
	// equally valid at every model scale (including small SVG lettering).
	function isFlatFace(va, vb, vc){
		var ab = new THREE.Vector3().subVectors(vb, va);
		var ac = new THREE.Vector3().subVectors(vc, va);
		var area2 = new THREE.Vector3().crossVectors(ab, ac).lengthSq();
		return !(isFiniteNumber(area2) && area2 > Number.EPSILON * Number.EPSILON * ab.lengthSq() * ac.lengthSq());
	}

	function removeDegenerateFaces(geometry, epsilon){
		if(!geometry || !geometry.faces || !geometry.vertices){
			return;
		}
		var validFaces = [];
		for(var i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			var va = geometry.vertices[face.a];
			var vb = geometry.vertices[face.b];
			var vc = geometry.vertices[face.c];
			if(!va || !vb || !vc){
				continue;
			}

			if(!isFlatFace(va, vb, vc)){
				validFaces.push(face);
			}
		}
		geometry.faces = validFaces;
		if(typeof geometry.elementsNeedUpdate !== "undefined"){
			geometry.elementsNeedUpdate = true;
		}
	}

	// A flat face covers nothing, but it joins its long side to the two short ones: without it the surface opens.
	// The face across the long side is divided at the middle vertex instead, and the solid does not change.
	function splitFlatFaces(geometry){
		var vertices = geometry.vertices;
		var flat = new Set(geometry.faces.filter(function(face){
			return isFlatFace(vertices[face.a], vertices[face.b], vertices[face.c]);
		}));
		if(!flat.size){ return; }
		var owners = new Map();
		function setCorners(face, a, b, c){
			face.a = a; face.b = b; face.c = c;
			owners.set(a + ":" + b, face); owners.set(b + ":" + c, face); owners.set(c + ":" + a, face);
		}
		geometry.faces.forEach(function(face){ setCorners(face, face.a, face.b, face.c); });
		var remaining;
		do{
			remaining = flat.size;
			flat.forEach(function(face){
				var corners = [face.a, face.b, face.c];
				var sides = corners.map(function(corner, index){
					return vertices[corner].distanceToSquared(vertices[corners[(index + 1) % 3]]);
				});
				var longest = sides.indexOf(Math.max.apply(null, sides));
				var from = corners[longest], to = corners[(longest + 1) % 3], middle = corners[(longest + 2) % 3];
				var across = owners.get(to + ":" + from);
				// Beside another flat face, that one goes first.
				if(!across || flat.has(across)){ return; }
				var opposite = [across.a, across.b, across.c].find(function(corner){ return corner !== from && corner !== to; });
				if(owners.has(middle + ":" + opposite) || owners.has(opposite + ":" + middle)){ return; }
				owners.delete(from + ":" + to);
				owners.delete(to + ":" + from);
				setCorners(face, from, opposite, middle);
				setCorners(across, opposite, to, middle);
				flat.delete(face);
			});
		}while(flat.size && flat.size < remaining);
	}

	function weldVerticesByTolerance(geometry, tolerance){
		if(!geometry || !geometry.vertices || !geometry.faces){
			return;
		}
		var tol = isFiniteNumber(tolerance) ? Math.max(tolerance, 1e-9) : 1e-6;
		var inv = 1 / tol;
		var oldVertices = geometry.vertices;
		var newVertices = [];
		var remap = new Array(oldVertices.length);
		var buckets = {};
		var i;

		for(i = 0; i < oldVertices.length; i++){
			var v = oldVertices[i];
			if(!v){
				remap[i] = -1;
				continue;
			}
			var qx = Math.round(v.x * inv);
			var qy = Math.round(v.y * inv);
			var qz = Math.round(v.z * inv);
			var key = qx + "|" + qy + "|" + qz;
			var mapped = buckets[key];
			if(typeof mapped === "undefined"){
				mapped = newVertices.length;
				buckets[key] = mapped;
				newVertices.push(v.clone ? v.clone() : new THREE.Vector3(v.x, v.y, v.z));
			}
			remap[i] = mapped;
		}

		var newFaces = [];
		for(i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			var a = remap[face.a];
			var b = remap[face.b];
			var c = remap[face.c];
			if(a === b || b === c || a === c || a < 0 || b < 0 || c < 0){
				continue;
			}
			var nf = new THREE.Face3(a, b, c);
			if(face.normal){
				nf.normal.copy(face.normal);
			}
			if(face.vertexNormals && face.vertexNormals.length){
				nf.vertexNormals = face.vertexNormals.slice(0);
			}
			if(face.color){
				nf.color.copy(face.color);
			}
			if(face.vertexColors && face.vertexColors.length){
				nf.vertexColors = face.vertexColors.slice(0);
			}
			nf.materialIndex = face.materialIndex;
			newFaces.push(nf);
		}

		geometry.vertices = newVertices;
		geometry.faces = newFaces;
		if(typeof geometry.verticesNeedUpdate !== "undefined"){
			geometry.verticesNeedUpdate = true;
		}
		if(typeof geometry.elementsNeedUpdate !== "undefined"){
			geometry.elementsNeedUpdate = true;
		}
	}

	function normalizedEdgeKey(a, b){
		return a < b ? (a + "_" + b) : (b + "_" + a);
	}

	function collectBoundaryLoops(geometry){
		if(!geometry || !geometry.faces){
			return [];
		}

		var edgeUsage = {};
		var orientedEdges = [];
		for(var i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			var tri = [[face.a, face.b], [face.b, face.c], [face.c, face.a]];
			for(var e = 0; e < 3; e++){
				var a = tri[e][0];
				var b = tri[e][1];
				var key = normalizedEdgeKey(a, b);
				edgeUsage[key] = (edgeUsage[key] || 0) + 1;
				orientedEdges.push([a, b, key]);
			}
		}

		var adjacency = {};
		var boundaryEdges = [];
		for(var j = 0; j < orientedEdges.length; j++){
			var edge = orientedEdges[j];
			if(edgeUsage[edge[2]] !== 1){
				continue;
			}
			var u = edge[0];
			var v = edge[1];
			boundaryEdges.push([u, v]);
			if(!adjacency[u]) adjacency[u] = [];
			if(!adjacency[v]) adjacency[v] = [];
			adjacency[u].push(v);
			adjacency[v].push(u);
		}

		var used = {};
		var loops = [];
		function markUsed(a, b){
			used[normalizedEdgeKey(a, b)] = true;
		}
		function isUsed(a, b){
			return !!used[normalizedEdgeKey(a, b)];
		}

		for(var be = 0; be < boundaryEdges.length; be++){
			var startA = boundaryEdges[be][0];
			var startB = boundaryEdges[be][1];
			if(isUsed(startA, startB)){
				continue;
			}

			var loop = [startA, startB];
			markUsed(startA, startB);
			var prev = startA;
			var curr = startB;
			var guard = 0;
			while(guard < 10000){
				guard++;
				var neigh = adjacency[curr] || [];
				var next = -1;
				for(var ni = 0; ni < neigh.length; ni++){
					var cand = neigh[ni];
					if(cand === prev){
						continue;
					}
					if(!isUsed(curr, cand)){
						next = cand;
						break;
					}
				}
				if(next < 0){
					break;
				}
				loop.push(next);
				markUsed(curr, next);
				prev = curr;
				curr = next;
				if(curr === startA){
					break;
				}
			}

			if(loop.length >= 4 && loop[loop.length - 1] === loop[0]){
				loop.pop();
			}
			if(loop.length >= 3){
				loops.push(loop);
			}
		}

		return loops;
	}

	function bestProjectionAxis(vertices, loop){
		var minX = Infinity, minY = Infinity, minZ = Infinity;
		var maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
		for(var i = 0; i < loop.length; i++){
			var v = vertices[loop[i]];
			if(!v) continue;
			if(v.x < minX) minX = v.x;
			if(v.x > maxX) maxX = v.x;
			if(v.y < minY) minY = v.y;
			if(v.y > maxY) maxY = v.y;
			if(v.z < minZ) minZ = v.z;
			if(v.z > maxZ) maxZ = v.z;
		}
		var rangeX = maxX - minX;
		var rangeY = maxY - minY;
		var rangeZ = maxZ - minZ;
		if(rangeX <= rangeY && rangeX <= rangeZ){
			return { axis: "x", range: rangeX };
		}
		if(rangeY <= rangeX && rangeY <= rangeZ){
			return { axis: "y", range: rangeY };
		}
		return { axis: "z", range: rangeZ };
	}

	function projectTo2D(v, axis){
		if(axis === "x"){
			return new THREE.Vector2(v.y, v.z);
		}
		if(axis === "y"){
			return new THREE.Vector2(v.x, v.z);
		}
		return new THREE.Vector2(v.x, v.y);
	}

function closePlanarBoundaryHoles(geometry, options){
		if(!geometry || !geometry.vertices || !geometry.faces || !THREE.ShapeUtils || typeof THREE.ShapeUtils.triangulateShape !== "function"){
			return 0;
		}
		var opts = options || {};
		var maxPlaneRange = isFiniteNumber(opts.maxPlaneRange) ? opts.maxPlaneRange : 1e-2;
		var maxLoopVertices = isFiniteNumber(opts.maxLoopVertices) ? opts.maxLoopVertices : 1024;
		var loops = collectBoundaryLoops(geometry);
		var closed = 0;

		for(var li = 0; li < loops.length; li++){
			var loop = loops[li];
			if(!loop || loop.length < 3 || loop.length > maxLoopVertices){
				continue;
			}
			var plane = bestProjectionAxis(geometry.vertices, loop);
			if(!plane || !isFiniteNumber(plane.range) || plane.range > maxPlaneRange){
				continue;
			}

			var contour = [];
			for(var vi = 0; vi < loop.length; vi++){
				var vv = geometry.vertices[loop[vi]];
				if(!vv){
					contour = null;
					break;
				}
				contour.push(projectTo2D(vv, plane.axis));
			}
			if(!contour || contour.length < 3){
				continue;
			}

			var tris = THREE.ShapeUtils.triangulateShape(contour, []);
			if((!tris || tris.length === 0) && contour.length >= 3){
				contour.reverse();
				loop = loop.slice().reverse();
				tris = THREE.ShapeUtils.triangulateShape(contour, []);
			}
			if(!tris || tris.length === 0){
				continue;
			}

			for(var ti = 0; ti < tris.length; ti++){
				var tri = tris[ti];
				var a = loop[tri[0]];
				var b = loop[tri[1]];
				var c = loop[tri[2]];
				if(a === b || b === c || a === c){
					continue;
				}
				geometry.faces.push(new THREE.Face3(a, b, c));
			}
			closed++;
		}

		if(closed > 0 && typeof geometry.elementsNeedUpdate !== "undefined"){
			geometry.elementsNeedUpdate = true;
		}
		return closed;
	}

	function closeBoundaryHolesByCentroid(geometry, options){
		if(!geometry || !geometry.vertices || !geometry.faces){
			return 0;
		}
		var opts = options || {};
		var maxLoopVertices = isFiniteNumber(opts.maxLoopVertices) ? opts.maxLoopVertices : 1024;
		var maxLoops = isFiniteNumber(opts.maxLoops) ? opts.maxLoops : 64;
		var loops = collectBoundaryLoops(geometry);
		var closed = 0;

		for(var li = 0; li < loops.length && closed < maxLoops; li++){
			var loop = loops[li];
			if(!loop || loop.length < 3 || loop.length > maxLoopVertices){
				continue;
			}
			var cx = 0, cy = 0, cz = 0, count = 0;
			for(var vi = 0; vi < loop.length; vi++){
				var vv = geometry.vertices[loop[vi]];
				if(!vv){
					continue;
				}
				cx += vv.x; cy += vv.y; cz += vv.z;
				count++;
			}
			if(count < 3){
				continue;
			}
			var center = new THREE.Vector3(cx / count, cy / count, cz / count);
			var centerIdx = geometry.vertices.length;
			geometry.vertices.push(center);

			for(var ei = 0; ei < loop.length; ei++){
				var a = loop[ei];
				var b = loop[(ei + 1) % loop.length];
				if(a === b || a === centerIdx || b === centerIdx){
					continue;
				}
				geometry.faces.push(new THREE.Face3(a, b, centerIdx));
			}
			closed++;
		}

		if(closed > 0){
			if(typeof geometry.verticesNeedUpdate !== "undefined"){
				geometry.verticesNeedUpdate = true;
			}
			if(typeof geometry.elementsNeedUpdate !== "undefined"){
				geometry.elementsNeedUpdate = true;
			}
		}
		return closed;
	}

	function splitNonManifoldEdgesByComponent(geometry, options){
		if(!geometry || !geometry.faces || !geometry.vertices || geometry.faces.length === 0){
			return 0;
		}
		var opts = options || {};
		var splitOffset = isFiniteNumber(opts.splitOffset) ? Math.max(opts.splitOffset, 1e-7) : 3e-4;
		var maxEdges = isFiniteNumber(opts.maxEdges) ? opts.maxEdges : 64;
		var forceSingleComponentSplit = opts.forceSingleComponentSplit === true;
		var closeGeneratedBoundaries = opts.closeGeneratedBoundaries === true;

		var faces = geometry.faces;
		var vertices = geometry.vertices;
		var edgeFaces = {};
		var vertexFaces = {};

		function ek(a, b){
			return a < b ? (a + "_" + b) : (b + "_" + a);
		}
		function addVertexFace(v, fi){
			if(!vertexFaces[v]){
				vertexFaces[v] = [];
			}
			vertexFaces[v].push(fi);
		}

		for(var fi = 0; fi < faces.length; fi++){
			var f = faces[fi];
			addVertexFace(f.a, fi);
			addVertexFace(f.b, fi);
			addVertexFace(f.c, fi);
			var e1 = ek(f.a, f.b);
			var e2 = ek(f.b, f.c);
			var e3 = ek(f.c, f.a);
			(edgeFaces[e1] = edgeFaces[e1] || []).push(fi);
			(edgeFaces[e2] = edgeFaces[e2] || []).push(fi);
			(edgeFaces[e3] = edgeFaces[e3] || []).push(fi);
		}

		var nonManifoldEdges = [];
		for(var edgeKey in edgeFaces){
			if(!edgeFaces.hasOwnProperty(edgeKey)){
				continue;
			}
			var refs = edgeFaces[edgeKey];
			if(refs && refs.length > 2){
				var parts = edgeKey.split("_");
				nonManifoldEdges.push({
					a: parseInt(parts[0], 10),
					b: parseInt(parts[1], 10),
					faces: refs.slice(0)
				});
				if(nonManifoldEdges.length >= maxEdges){
					break;
				}
			}
		}
		if(nonManifoldEdges.length === 0){
			return 0;
		}

		var movedComponents = 0;
		for(var nmi = 0; nmi < nonManifoldEdges.length; nmi++){
			var nm = nonManifoldEdges[nmi];
			var vA = nm.a;
			var vB = nm.b;
			var vaFaces = vertexFaces[vA] || [];
			var vbFaces = vertexFaces[vB] || [];
			if(vaFaces.length === 0 || vbFaces.length === 0){
				continue;
			}

			var incidentMap = {};
			var incident = [];
			for(var ia = 0; ia < vaFaces.length; ia++){
				var fida = vaFaces[ia];
				if(!incidentMap[fida]){
					incidentMap[fida] = true;
					incident.push(fida);
				}
			}
			for(var ib = 0; ib < vbFaces.length; ib++){
				var fidb = vbFaces[ib];
				if(!incidentMap[fidb]){
					incidentMap[fidb] = true;
					incident.push(fidb);
				}
			}
			if(incident.length === 0){
				continue;
			}

			var incidentSet = {};
			var adjacency = {};
			for(var i0 = 0; i0 < incident.length; i0++){
				incidentSet[incident[i0]] = true;
				adjacency[incident[i0]] = [];
			}

			for(var i1 = 0; i1 < incident.length; i1++){
				var f1i = incident[i1];
				var f1 = faces[f1i];
				var edges = [[f1.a, f1.b], [f1.b, f1.c], [f1.c, f1.a]];
				for(var ee = 0; ee < edges.length; ee++){
					var ea = edges[ee][0];
					var eb = edges[ee][1];
					var hasAorB = (ea === vA || ea === vB || eb === vA || eb === vB);
					if(!hasAorB){
						continue;
					}
					var isProblem = (ea === vA && eb === vB) || (ea === vB && eb === vA);
					if(isProblem){
						continue;
					}
					var refs2 = edgeFaces[ek(ea, eb)] || [];
					for(var rr = 0; rr < refs2.length; rr++){
						var nf = refs2[rr];
						if(nf !== f1i && incidentSet[nf]){
							adjacency[f1i].push(nf);
						}
					}
				}
			}

			var components = [];
			var seen = {};
			for(var is = 0; is < incident.length; is++){
				var start = incident[is];
				if(seen[start]){
					continue;
				}
				var queue = [start];
				seen[start] = true;
				var comp = [];
				for(var qi = 0; qi < queue.length; qi++){
					var cur = queue[qi];
					comp.push(cur);
					var nbs = adjacency[cur] || [];
					for(var ni = 0; ni < nbs.length; ni++){
						var nxt = nbs[ni];
						if(!seen[nxt]){
							seen[nxt] = true;
							queue.push(nxt);
						}
					}
				}
				components.push(comp);
			}
			if(components.length <= 1){
				if(!forceSingleComponentSplit || nm.faces.length <= 2){
					continue;
				}
				var baseAFallback = vertices[vA];
				var baseBFallback = vertices[vB];
				if(!baseAFallback || !baseBFallback){
					continue;
				}
				var eDxFallback = baseBFallback.x - baseAFallback.x;
				var eDyFallback = baseBFallback.y - baseAFallback.y;
				var pDxFallback = -eDyFallback;
				var pDyFallback = eDxFallback;
				var pLenFallback = Math.sqrt(pDxFallback * pDxFallback + pDyFallback * pDyFallback);
				if(pLenFallback < 1e-12){
					pDxFallback = 1;
					pDyFallback = 0;
					pLenFallback = 1;
				}
				var dxFallback = (pDxFallback / pLenFallback) * splitOffset;
				var dyFallback = (pDyFallback / pLenFallback) * splitOffset;
				for(var extraIdx = 2; extraIdx < nm.faces.length; extraIdx++){
					var extraFaceIndex = nm.faces[extraIdx];
					var newAFallback = vertices.length;
					vertices.push(new THREE.Vector3(
						baseAFallback.x + dxFallback * (extraIdx - 1),
						baseAFallback.y + dyFallback * (extraIdx - 1),
						baseAFallback.z
					));
					var newBFallback = vertices.length;
					vertices.push(new THREE.Vector3(
						baseBFallback.x + dxFallback * (extraIdx - 1),
						baseBFallback.y + dyFallback * (extraIdx - 1),
						baseBFallback.z
					));
					var extraFace = faces[extraFaceIndex];
					if(!extraFace){
						continue;
					}
					if(extraFace.a === vA) extraFace.a = newAFallback;
					else if(extraFace.a === vB) extraFace.a = newBFallback;
					if(extraFace.b === vA) extraFace.b = newAFallback;
					else if(extraFace.b === vB) extraFace.b = newBFallback;
					if(extraFace.c === vA) extraFace.c = newAFallback;
					else if(extraFace.c === vB) extraFace.c = newBFallback;
					movedComponents++;
				}
				continue;
			}

			var keepComp = 0;
			var firstProblemFace = nm.faces[0];
			for(var ci = 0; ci < components.length; ci++){
				for(var cj = 0; cj < components[ci].length; cj++){
					if(components[ci][cj] === firstProblemFace){
						keepComp = ci;
						ci = components.length;
						break;
					}
				}
			}

			var baseA = vertices[vA];
			var baseB = vertices[vB];
			if(!baseA || !baseB){
				continue;
			}
			var eDx = baseB.x - baseA.x;
			var eDy = baseB.y - baseA.y;
			var pDx = -eDy;
			var pDy = eDx;
			var pLen = Math.sqrt(pDx * pDx + pDy * pDy);
			if(pLen < 1e-12){
				pDx = 1;
				pDy = 0;
				pLen = 1;
			}
			var dx = (pDx / pLen) * splitOffset;
			var dy = (pDy / pLen) * splitOffset;

			for(var ci2 = 0; ci2 < components.length; ci2++){
				if(ci2 === keepComp){
					continue;
				}
				var newA = vertices.length;
				vertices.push(new THREE.Vector3(baseA.x + dx, baseA.y + dy, baseA.z));
				var newB = vertices.length;
				vertices.push(new THREE.Vector3(baseB.x + dx, baseB.y + dy, baseB.z));
				var compFaces = components[ci2];
				for(var cf = 0; cf < compFaces.length; cf++){
					var face = faces[compFaces[cf]];
					if(face.a === vA) face.a = newA;
					else if(face.a === vB) face.a = newB;
					if(face.b === vA) face.b = newA;
					else if(face.b === vB) face.b = newB;
					if(face.c === vA) face.c = newA;
					else if(face.c === vB) face.c = newB;
				}
				movedComponents++;
			}
		}

		if(movedComponents > 0){
			if(closeGeneratedBoundaries){
				closeBoundaryHolesByCentroid(geometry, {
					maxLoopVertices: 32,
					maxLoops: 256
				});
			}
			if(typeof geometry.verticesNeedUpdate !== "undefined"){
				geometry.verticesNeedUpdate = true;
			}
			if(typeof geometry.elementsNeedUpdate !== "undefined"){
				geometry.elementsNeedUpdate = true;
			}
		}
		return movedComponents;
	}


	function computeSignedVolume(geometry){
		if(!geometry || !geometry.faces || !geometry.vertices){
			return 0;
		}
		var volume = 0;
		for(var i = 0; i < geometry.faces.length; i++){
			var f = geometry.faces[i];
			var a = geometry.vertices[f.a];
			var b = geometry.vertices[f.b];
			var c = geometry.vertices[f.c];
			if(!a || !b || !c){
				continue;
			}
			volume += (
				a.x * (b.y * c.z - b.z * c.y) -
				a.y * (b.x * c.z - b.z * c.x) +
				a.z * (b.x * c.y - b.y * c.x)
			) / 6;
		}
		return volume;
	}

	function orientGeometryFacesConsistently(geometry){
		if(!geometry || !geometry.faces || !geometry.vertices || geometry.faces.length === 0){
			return;
		}
		var edgeMap = {};
		for(var i = 0; i < geometry.faces.length; i++){
			var face = geometry.faces[i];
			var tri = [face.a, face.b, face.c];
			for(var e = 0; e < 3; e++){
				var u = tri[e];
				var v = tri[(e + 1) % 3];
				var key = (u < v) ? (u + "_" + v) : (v + "_" + u);
				var sign = (u < v) ? 1 : -1;
				if(!edgeMap[key]){
					edgeMap[key] = [];
				}
				edgeMap[key].push({ face: i, sign: sign });
			}
		}
		var neighbors = {};
		var addNeighbor = function(from, to, xorFlip){
			if(!neighbors[from]){
				neighbors[from] = [];
			}
			neighbors[from].push({ face: to, xorFlip: xorFlip });
		};
		for(var edgeKey in edgeMap){
			if(!edgeMap.hasOwnProperty(edgeKey)) continue;
			var refs = edgeMap[edgeKey];
			if(refs.length !== 2) continue;
			var r0 = refs[0], r1 = refs[1];
			var xorFlip = (r0.sign === r1.sign) ? 1 : 0;
			addNeighbor(r0.face, r1.face, xorFlip);
			addNeighbor(r1.face, r0.face, xorFlip);
		}
		var flips = [];
		for(var fi = 0; fi < geometry.faces.length; fi++) flips.push(-1);
		for(var start = 0; start < geometry.faces.length; start++){
			if(flips[start] !== -1) continue;
			flips[start] = 0;
			var q = [start];
			for(var qi = 0; qi < q.length; qi++){
				var cur = q[qi];
				var adjs = neighbors[cur] || [];
				for(var ai = 0; ai < adjs.length; ai++){
					var next = adjs[ai];
					var expected = flips[cur] ^ next.xorFlip;
					if(flips[next.face] === -1){
						flips[next.face] = expected;
						q.push(next.face);
					}
				}
			}
		}
		for(var fidx = 0; fidx < geometry.faces.length; fidx++){
			if(flips[fidx] === 1){
				var ff = geometry.faces[fidx];
				var tmp = ff.b; ff.b = ff.c; ff.c = tmp;
			}
		}
		if(computeSignedVolume(geometry) < 0){
			for(var j = 0; j < geometry.faces.length; j++){
				var f2 = geometry.faces[j];
				var s = f2.b; f2.b = f2.c; f2.c = s;
			}
		}
	}

	function ensureGeometry(inputGeometry){
		if(!inputGeometry){
			return null;
		}

		if(inputGeometry.type === "Geometry" || inputGeometry.isGeometry){
			return inputGeometry.clone();
		}

		if((inputGeometry.type === "BufferGeometry" || inputGeometry.isBufferGeometry) && THREE.Geometry){
			var converted = new THREE.Geometry();
			if(typeof converted.fromBufferGeometry === "function"){
				converted.fromBufferGeometry(inputGeometry);
			}
			return converted;
		}

		return null;
	}

	function cleanupGeometry(geometry, options){
		if(!geometry){
			return geometry;
		}
		var tolerance = options && isFiniteNumber(options.weldTolerance) ? options.weldTolerance : undefined;
		var skipWeld = options && options.skipWeld === true;
		var skipDegenerateRemoval = options && options.skipDegenerateRemoval === true;
		if(options && isFiniteNumber(options.customWeldTolerance)){
			weldVerticesByTolerance(geometry, options.customWeldTolerance);
		}else if(!skipWeld && typeof geometry.mergeVertices === "function"){
			geometry.mergeVertices(tolerance);
		}
		if(!skipDegenerateRemoval){
			removeDegenerateFaces(geometry, options && options.degenerateEpsilon);
		}
		orientGeometryFacesConsistently(geometry);
		if(typeof geometry.computeFaceNormals === "function"){
			geometry.computeFaceNormals();
		}
		if(typeof geometry.computeVertexNormals === "function"){
			geometry.computeVertexNormals();
		}
		if(typeof geometry.computeBoundingBox === "function"){
			geometry.computeBoundingBox();
		}
		if(typeof geometry.computeBoundingSphere === "function"){
			geometry.computeBoundingSphere();
		}
		return geometry;
	}

	function prepareImportedGeometryForBoolean(geometry){
		if(!geometry){
			return geometry;
		}
		if(typeof geometry.mergeVertices === "function"){
			geometry.mergeVertices();
		}
		if(typeof geometry.computeFaceNormals === "function"){
			geometry.computeFaceNormals();
		}
		if(typeof geometry.computeVertexNormals === "function"){
			geometry.computeVertexNormals();
		}
		if(typeof geometry.computeBoundingBox === "function"){
			geometry.computeBoundingBox();
		}
		if(typeof geometry.computeBoundingSphere === "function"){
			geometry.computeBoundingSphere();
		}
		return geometry;
	}

	function resolveSourceGeometry(mesh, options){
		if(!mesh || !mesh.geometry){
			return null;
		}
		var source = mesh.geometry;
		if(isCADLogo(source)) return source;
		var preferBooleanBody = !options || options.preferBooleanBody !== false;
		if(preferBooleanBody && mesh.hole && source.type === "ScholafabraLogoGeometry" && THREE.ScholafabraLogoGeometry.ensureBooleanBody){
			var booleanBody = THREE.ScholafabraLogoGeometry.ensureBooleanBody(source);
			if(booleanBody) source = booleanBody;
		}else if(preferBooleanBody && mesh.hole && source.booleanBody){
			source = source.booleanBody;
		}
		return source;
	}

	function isPointPathGeometry(geometry){
		if(geometry.type !== "ExtrudeGeometry" && geometry.type !== "Geometry"){
			return false;
		}
		var points = geometry.splineVertices;
		if(typeof geometry.splineClosedPath !== "boolean" ||
			!Array.isArray(points) || points.length < (geometry.splineClosedPath ? 3 : 2)){
			return false;
		}
		function finitePoint(point){
			return point && Number.isFinite(point.x) && Number.isFinite(point.y);
		}
		return points.every(function(point){
			return finitePoint(point) && (point.type === "linear" ||
				(point.type === "bezier" && finitePoint(point.cp1) && finitePoint(point.cp2)));
		});
	}

	function isCADLogo(geometry){
		return THREE.ScholafabraLogoGeometry?.isCAD?.(geometry);
	}

	function resolveBooleanEmbedZ(mesh){
		if(!mesh || !mesh.geometry){
			return 0;
		}
		var geometry = mesh.geometry;
		if(typeof geometry.booleanEmbedZ === "number"){
			return geometry.booleanEmbedZ;
		}
		if(isCADLogo(geometry)) return 0;
		// What Hi-Storia digs stays where it was drawn.
		if(mesh.userData && mesh.userData.wiring) return 0;
		// SPJ keeps the point path source even when loading the final mesh as Geometry.
		if(isPointPathGeometry(geometry)){
			return 0;
		}
		if(
			geometry.type === "ExtrudeGeometry" ||
			geometry.type === "TextGeometry" ||
			geometry.type === "ScholafabraLogoGeometry" ||
			geometry.type === "ImportedGeometry"
		){
			return -0.05;
		}
		return 0;
	}

	function applyMeshTransform(geometry, mesh, options){
		if(!geometry || !mesh){
			return geometry;
		}
		var useWorldMatrix = options && options.useWorldMatrix === true;
		if(useWorldMatrix){
			mesh.updateMatrixWorld(true);
			if(typeof geometry.applyMatrix4 === "function"){
				geometry.applyMatrix4(mesh.matrixWorld.clone());
			}else if(typeof geometry.applyMatrix === "function"){
				geometry.applyMatrix(mesh.matrixWorld.clone());
			}
		}else{
			mesh.updateMatrix();
			if(typeof geometry.applyMatrix4 === "function"){
				geometry.applyMatrix4(mesh.matrix.clone());
			}else if(typeof geometry.applyMatrix === "function"){
				geometry.applyMatrix(mesh.matrix.clone());
			}
		}
		return geometry;
	}

	function isDirectRulerGeometry(geometry){
		return typeof RulerDirect !== 'undefined' && RulerDirect.isDirect(geometry);
	}
	function prepareDirectGeometry(mesh, options){
		var geometry = mesh.geometry.clone();
		if(options && options.useWorldMatrix){mesh.updateMatrixWorld(true);}else{mesh.updateMatrix();}
		var matrix = (options && options.useWorldMatrix ? mesh.matrixWorld : mesh.matrix).clone();
		geometry.applyMatrix(matrix);
		if(matrix.determinant() < 0){
			geometry.faces.forEach(function(face){var a=face.a;face.a=face.c;face.c=a;});
		}
		geometry.computeFaceNormals();geometry.computeVertexNormals();
		geometry.computeBoundingBox();geometry.computeBoundingSphere();
		return geometry;
	}
	function prepareGeometry(mesh, options){
		if(mesh && isDirectRulerGeometry(mesh.geometry)){
			return prepareDirectGeometry(mesh, options);
		}
		var sourceGeometry = resolveSourceGeometry(mesh, options);
		var geometry = ensureGeometry(sourceGeometry);
		if(!geometry){
			return null;
		}

		var cleanupOptions = {};
		if(options){
			for(var optKey in options){
				if(options.hasOwnProperty(optKey)){
					cleanupOptions[optKey] = options[optKey];
				}
			}
		}
		if(sourceGeometry && (sourceGeometry.type === "SimpleRulerGeometry" || sourceGeometry.type === "SimpleSetSquareGeometry")){
			var isSetSquareSource = sourceGeometry.type === "SimpleSetSquareGeometry";
			var hasNegativeMarks = !!(sourceGeometry.parameters && sourceGeometry.parameters.negativeMarks);
			var hasNumbers = !!(sourceGeometry.parameters && sourceGeometry.parameters.showNumbers);
			var hasChamfer = !!(sourceGeometry.parameters && sourceGeometry.parameters.enableChamfer);
			var hasRoundCorners = !!(sourceGeometry.parameters && toNumber(sourceGeometry.parameters.roundCorners, 0) > 0);
			// Evita mergeVertices di THREE (tolleranza fissa ampia), che puo'
			// collassare dettagli fini dei numeri e creare buchi topologici.
			// Usiamo un weld custom a tolleranza controllata.
			cleanupOptions.skipWeld = true;
			if(hasChamfer && hasRoundCorners){
				// Chamfer + angoli arrotondati crea una micro-strip di triangoli molto sottili.
				// Se rimossi durante cleanup si apre una seam lineare (boundary edges > 0).
				cleanupOptions.skipDegenerateRemoval = true;
				cleanupOptions.degenerateEpsilon = 0;
				if(!hasNegativeMarks){
					// Positivo: seam tra layer da saldare in modo piu deciso.
					cleanupOptions.customWeldTolerance = 1e-2;
				}else{
					// Negativo: teniamo weld conservativo per non collassare i dettagli delle tacche.
					cleanupOptions.customWeldTolerance = 2e-6;
				}
			}else if(hasNumbers && !hasNegativeMarks){
				cleanupOptions.customWeldTolerance = 1e-7;
			}else if(hasChamfer || hasNegativeMarks){
				cleanupOptions.customWeldTolerance = 2e-6;
			}else{
				cleanupOptions.customWeldTolerance = 1e-6;
			}
			if(isSetSquareSource && hasChamfer){
				// La squadra con scalanatura genera una strip triangolare molto sottile
				// sui cateti: il cleanup degenerati la rimuove e apre boundary edge.
				cleanupOptions.skipDegenerateRemoval = true;
				cleanupOptions.degenerateEpsilon = 0;
			}
			if(hasChamfer && !cleanupOptions.skipDegenerateRemoval){
				cleanupOptions.degenerateEpsilon = isFiniteNumber(cleanupOptions.degenerateEpsilon)
					? Math.min(cleanupOptions.degenerateEpsilon, 1e-14)
					: 1e-14;
			}
			cleanupOptions._isRulerLike = true;
			cleanupOptions._hasNegativeMarks = hasNegativeMarks;
			cleanupOptions._hasChamfer = hasChamfer;
			cleanupOptions._hasRoundCorners = hasRoundCorners;
		}
		if(sourceGeometry && (sourceGeometry.type === "ScholafabraLogoGeometry" || sourceGeometry._isScholafabraLogoBooleanBody)){
			// Il logo contiene dettagli sottili e contorni coincidenti:
			// il merge/weld aggressivo apre micro-seam non manifold.
			cleanupOptions.skipWeld = true;
			cleanupOptions._isLogoLike = true;
		}
		if(
			sourceGeometry &&
			sourceGeometry.type === "BooledGeometry" &&
			sourceGeometry.__preserveThinChamferStrip === true
		){
			// Un risultato booleano "fine-detail" non deve essere ri-weldato in ingresso
			// a una booleana successiva: il merge aggressivo puo' aprire centinaia di boundary.
			cleanupOptions.skipWeld = true;
			cleanupOptions.skipDegenerateRemoval = true;
			cleanupOptions.degenerateEpsilon = 0;
			cleanupOptions._isFineBooled = true;
		}
		if(sourceGeometry && sourceGeometry.type === "RoundedroofGeometry"){
			// Roundedroof: il cleanup standard puo' trasformare piccoli coord-overlap
			// in boundary edge aperti. Manteniamo la topologia originale e lasciamo
			// al repair coord-only (prepareWorkerPayload) la risoluzione locale.
			cleanupOptions.skipWeld = true;
			cleanupOptions.skipDegenerateRemoval = true;
			cleanupOptions.degenerateEpsilon = 0;
			cleanupOptions._isRoundedRoofLike = true;
		}
		if(sourceGeometry && sourceGeometry.type === "ImportedGeometry"){
			// Alcuni STL importati arrivano gia' chiusi e manifold.
			// Il cleanup standard puo' eliminare una faccia valida e aprire boundary.
			cleanupOptions._isImportedLike = true;
		}

		if(mesh.hole && mesh.userData && mesh.userData.wiring && THREE.WiringPlan){
			THREE.WiringPlan.lengthen(geometry, mesh.userData.wiring);
		}
		var embedZ = resolveBooleanEmbedZ(mesh);
		if(embedZ !== 0 && typeof geometry.translate === "function"){
			geometry.translate(0, 0, embedZ);
		}
		var meshGeometryType = mesh && mesh.geometry ? mesh.geometry.type : null;
		if(
			meshGeometryType === "ScholafabraLogoGeometry" &&
			!isCADLogo(mesh.geometry) &&
			mesh &&
			mesh.hole === true &&
			typeof geometry.translate === "function" &&
			(!options || options.disableLogoMicroNudge !== true)
		){
			// Evita casi di tangenza esatta logo/solido che in booleana
			// possono produrre edge coordinate-over2 (non-manifold per slicer).
			// Offset microscopico: invisibile a video/stampa, ma rompe la coincidenza.
			geometry.translate(1e-4, -1e-4, 1e-4);
		}

		applyMeshTransform(geometry, mesh, cleanupOptions);
		if(cleanupOptions && cleanupOptions._isImportedLike){
			prepareImportedGeometryForBoolean(geometry);
		}else{
			cleanupGeometry(geometry, cleanupOptions || {});
		}
		if(cleanupOptions && cleanupOptions._isLogoLike){
			// Il logo puo' uscire con micro-aperture residue: prima della booleana
			// tentiamo una chiusura esplicita dei boundary loop.
			var logoReportBefore = buildTopologyReport(geometry);
			var logoCleanupOptions = {
				skipWeld: true,
				skipDegenerateRemoval: true,
				degenerateEpsilon: 0
			};
			var logoPlanarClosed = 0;
			var logoCentroidClosed = 0;
			if(logoReportBefore.boundaryEdges > 0 && logoReportBefore.boundaryEdges <= 4096){
				logoPlanarClosed = closePlanarBoundaryHoles(geometry, {
					maxPlaneRange: 1e-2,
					maxLoopVertices: 4096
				});
				if(logoPlanarClosed > 0){
					cleanupGeometry(geometry, logoCleanupOptions);
				}
				var logoReportAfterPlanar = buildTopologyReport(geometry);
				if(logoReportAfterPlanar.boundaryEdges > 0 && logoReportAfterPlanar.boundaryEdges <= 8192){
					logoCentroidClosed = closeBoundaryHolesByCentroid(geometry, {
						maxLoopVertices: 256,
						maxLoops: 2048
					});
					if(logoCentroidClosed > 0){
						cleanupGeometry(geometry, logoCleanupOptions);
					}
				}
				var logoReportAfter = buildTopologyReport(geometry);
				console.log("[BooleanPrep] logo boundary repair", {
					beforeBoundary: logoReportBefore.boundaryEdges,
					planarClosed: logoPlanarClosed,
					centroidClosed: logoCentroidClosed,
					afterBoundary: logoReportAfter.boundaryEdges,
					afterNonManifold: logoReportAfter.nonManifoldEdges
				});
			}
		}
		if(
			cleanupOptions &&
			cleanupOptions._isRulerLike &&
			!cleanupOptions._hasNegativeMarks &&
			cleanupOptions._hasChamfer &&
			cleanupOptions._hasRoundCorners
		){
			var reportBeforeRepair = buildTopologyReport(geometry);
			var postRepairCleanupOptions = {};
			for(var ck in cleanupOptions){
				if(cleanupOptions.hasOwnProperty(ck)){
					postRepairCleanupOptions[ck] = cleanupOptions[ck];
				}
			}
			// Dopo la chiusura dei bordi evitiamo ulteriore weld aggressivo:
			// rischia di collassare i nuovi triangoli di chiusura.
			postRepairCleanupOptions.skipWeld = true;
			delete postRepairCleanupOptions.customWeldTolerance;

			// Caso noto: piccoli fori planari residui su profilo
			// scalanatura+arrotondamenti.
			var closedHoles = closePlanarBoundaryHoles(geometry, {
				maxPlaneRange: 1e-2,
				maxLoopVertices: 1024
			});
			if(closedHoles > 0){
				cleanupGeometry(geometry, postRepairCleanupOptions);
			}
			var reportAfterPlanarClose = buildTopologyReport(geometry);
			if(reportAfterPlanarClose.boundaryEdges > 0 && reportAfterPlanarClose.boundaryEdges <= 512){
				var centroidClosed = closeBoundaryHolesByCentroid(geometry, {
					maxLoopVertices: 1024,
					maxLoops: 128
				});
				if(centroidClosed > 0){
					cleanupGeometry(geometry, postRepairCleanupOptions);
				}
			}
			var reportAfterRepair = buildTopologyReport(geometry);
			console.log("[BooleanPrep] ruler chamfer+round repair", {
				beforeBoundary: reportBeforeRepair.boundaryEdges,
				planarClosed: closedHoles,
				afterPlanarBoundary: reportAfterPlanarClose.boundaryEdges,
				afterBoundary: reportAfterRepair.boundaryEdges,
				afterNonManifold: reportAfterRepair.nonManifoldEdges
			});
		}
		return geometry;
	}

	function prepareMesh(mesh, options){
		if(!mesh){
			return null;
		}
		var geometry = prepareGeometry(mesh, options);
		if(!geometry){
			return null;
		}

		var prepared = new THREE.Mesh(
			geometry,
			new THREE.MeshBasicMaterial({ color: 0xffffff })
		);
		prepared.position.set(0, 0, 0);
		prepared.rotation.set(0, 0, 0);
		prepared.scale.set(1, 1, 1);
		prepared.updateMatrix();
		return prepared;
	}

	function isFinitePositive(value){
		return isFiniteNumber(value) && value > 0;
	}

	function isKnownManifoldHardCaseMesh(mesh){
		if(!mesh || !mesh.geometry){
			return false;
		}
		var geom = mesh.geometry;
		if(geom.type !== "SimpleRulerGeometry"){
			return false;
		}
		var p = geom.parameters || {};
		var hasNegativeMarks = !!p.negativeMarks;
		var hasChamfer = !!p.enableChamfer;
		var hasRound = isFinitePositive(toNumber(p.roundCorners, 0));
		return !hasNegativeMarks && hasChamfer && hasRound;
	}

	// A solid that was turned rests on the workplane only up to some 1e-15, and near zero a Float32 keeps it.
	// A hole level with the plane would leave a film there: for both solids zero must be the same.
	function settleZero(value){
		return Math.abs(value) < 1e-7 ? 0 : value;
	}

	function createWorkerPayloadFromGeometry(geometry){
		if(!geometry || !geometry.vertices || !geometry.faces){
			return null;
		}

		var positions = new Float32Array(geometry.vertices.length * 3);
		for(var v = 0; v < geometry.vertices.length; v++){
			var vv = geometry.vertices[v];
			positions[(v * 3) + 0] = settleZero(vv.x);
			positions[(v * 3) + 1] = settleZero(vv.y);
			positions[(v * 3) + 2] = settleZero(vv.z);
		}

		var triVerts = new Uint32Array(geometry.faces.length * 3);
		for(var f = 0; f < geometry.faces.length; f++){
			var ff = geometry.faces[f];
			triVerts[(f * 3) + 0] = ff.a;
			triVerts[(f * 3) + 1] = ff.b;
			triVerts[(f * 3) + 2] = ff.c;
		}

		return {
			positions: positions,
			triVerts: triVerts
		};
	}

	function buildCoordinateEdgeStats(geometry, quantStep){
		var stats = { over2Edges: 0, boundaryEdges: 0 };
		if(!geometry || !geometry.faces || !geometry.vertices){
			return stats;
		}
		var step = isFiniteNumber(quantStep) ? quantStep : 1e-7;
		var inv = 1 / step;
		var vertexKeys = new Array(geometry.vertices.length);
		for(var vi = 0; vi < geometry.vertices.length; vi++){
			var vv = geometry.vertices[vi];
			if(!vv){
				vertexKeys[vi] = null;
				continue;
			}
			vertexKeys[vi] =
				Math.round(vv.x * inv) + "|" +
				Math.round(vv.y * inv) + "|" +
				Math.round(vv.z * inv);
		}
		var edgeUsage = {};
		for(var fi = 0; fi < geometry.faces.length; fi++){
			var f = geometry.faces[fi];
			if(!f){ continue; }
			var ka = vertexKeys[f.a];
			var kb = vertexKeys[f.b];
			var kc = vertexKeys[f.c];
			if(!ka || !kb || !kc){ continue; }
			var e1 = ka < kb ? ka + "||" + kb : kb + "||" + ka;
			var e2 = kb < kc ? kb + "||" + kc : kc + "||" + kb;
			var e3 = kc < ka ? kc + "||" + ka : ka + "||" + kc;
			edgeUsage[e1] = (edgeUsage[e1] || 0) + 1;
			edgeUsage[e2] = (edgeUsage[e2] || 0) + 1;
			edgeUsage[e3] = (edgeUsage[e3] || 0) + 1;
		}
		for(var edgeKey in edgeUsage){
			if(!edgeUsage.hasOwnProperty(edgeKey)){ continue; }
			var use = edgeUsage[edgeKey];
			if(use === 1){
				stats.boundaryEdges++;
			}else if(use > 2){
				stats.over2Edges++;
			}
		}
		return stats;
	}

	function splitCoordinateNonManifoldEdgesByComponent(geometry, quantStep, options){
		if(!geometry || !geometry.faces || !geometry.vertices){
			return 0;
		}
		var opts = options || {};
		var step = isFiniteNumber(quantStep) ? quantStep : 1e-7;
		var inv = 1 / step;
		var splitOffset = isFiniteNumber(opts.splitOffset) ? opts.splitOffset : 3e-4;
		var maxPasses = isFiniteNumber(opts.maxPasses) ? opts.maxPasses : 3;
		var maxSplits = isFiniteNumber(opts.maxSplits) ? opts.maxSplits : 128;
		var maxEdges = isFiniteNumber(opts.maxEdges) ? opts.maxEdges : 64;
		var forceSingleComponentSplit = opts.forceSingleComponentSplit === true;
		var totalSplits = 0;

		var makeEdgeKey = function(ka, kb){
			return ka < kb ? ka + "||" + kb : kb + "||" + ka;
		};

		for(var pass = 0; pass < maxPasses; pass++){
			if(totalSplits >= maxSplits){
				break;
			}
			var faces = geometry.faces;
			var vertices = geometry.vertices;
			var coordByKey = {};
			var vkeyByIndex = new Array(vertices.length);
			for(var vi = 0; vi < vertices.length; vi++){
				var vv = vertices[vi];
				if(!vv){
					vkeyByIndex[vi] = null;
					continue;
				}
				var vKey =
					Math.round(vv.x * inv) + "|" +
					Math.round(vv.y * inv) + "|" +
					Math.round(vv.z * inv);
				vkeyByIndex[vi] = vKey;
				if(!coordByKey[vKey]){
					coordByKey[vKey] = { x: vv.x, y: vv.y, z: vv.z };
				}
			}

			var edgeFaces = {};
			var vertexFaces = {};
			var faceEdgeKeys = new Array(faces.length);
			for(var fi = 0; fi < faces.length; fi++){
				var face = faces[fi];
				if(!face){ continue; }
				var ids = [face.a, face.b, face.c];
				var ks = [vkeyByIndex[ids[0]], vkeyByIndex[ids[1]], vkeyByIndex[ids[2]]];
				for(var kvi = 0; kvi < 3; kvi++){
					var kv = ks[kvi];
					if(!kv){ continue; }
					vertexFaces[kv] = vertexFaces[kv] || {};
					vertexFaces[kv][fi] = true;
				}
				var e0 = makeEdgeKey(ks[0], ks[1]);
				var e1 = makeEdgeKey(ks[1], ks[2]);
				var e2 = makeEdgeKey(ks[2], ks[0]);
				faceEdgeKeys[fi] = [e0, e1, e2];
				(edgeFaces[e0] = edgeFaces[e0] || []).push(fi);
				(edgeFaces[e1] = edgeFaces[e1] || []).push(fi);
				(edgeFaces[e2] = edgeFaces[e2] || []).push(fi);
			}

			var passSplits = 0;
			var processedEdges = 0;
			var splitDoneInPass = false;
			for(var edgeKey in edgeFaces){
				if(!edgeFaces.hasOwnProperty(edgeKey)){ continue; }
				var refs = edgeFaces[edgeKey];
				if(!refs || refs.length <= 2){ continue; }
				if(processedEdges >= maxEdges){ break; }

				var parts = edgeKey.split("||");
				if(parts.length !== 2){ continue; }
				var keyA = parts[0];
				var keyB = parts[1];
				var baseA = coordByKey[keyA];
				var baseB = coordByKey[keyB];
				if(!baseA || !baseB){ continue; }

				var incidentMap = {};
				var vaFaces = vertexFaces[keyA] || {};
				var vbFaces = vertexFaces[keyB] || {};
				for(var fka in vaFaces){ if(vaFaces.hasOwnProperty(fka)){ incidentMap[fka] = true; } }
				for(var fkb in vbFaces){ if(vbFaces.hasOwnProperty(fkb)){ incidentMap[fkb] = true; } }
				var incident = [];
				for(var ifi in incidentMap){
					if(incidentMap.hasOwnProperty(ifi)){ incident.push(parseInt(ifi, 10)); }
				}
				if(incident.length <= 1){ continue; }

				var incidentSet = {};
				var adjacency = {};
				for(var ii = 0; ii < incident.length; ii++){
					incidentSet[incident[ii]] = true;
					adjacency[incident[ii]] = {};
				}

				for(var ia = 0; ia < incident.length; ia++){
					var curFi = incident[ia];
					var curEdges = faceEdgeKeys[curFi] || [];
					for(var ce = 0; ce < curEdges.length; ce++){
						var cek = curEdges[ce];
						if(!cek || cek === edgeKey){ continue; }
						var p = cek.split("||");
						if(p.length !== 2){ continue; }
						var touches = (p[0] === keyA || p[0] === keyB || p[1] === keyA || p[1] === keyB);
						if(!touches){ continue; }
						var neigh = edgeFaces[cek] || [];
						for(var ni = 0; ni < neigh.length; ni++){
							var nf = neigh[ni];
							if(nf !== curFi && incidentSet[nf]){
								adjacency[curFi][nf] = true;
							}
						}
					}
				}

				var components = [];
				var seen = {};
				for(var ic = 0; ic < incident.length; ic++){
					var start = incident[ic];
					if(seen[start]){ continue; }
					var queue = [start];
					seen[start] = true;
					var comp = [];
					for(var qi = 0; qi < queue.length; qi++){
						var cur = queue[qi];
						comp.push(cur);
						var nbs = adjacency[cur] || {};
						for(var nb in nbs){
							if(!nbs.hasOwnProperty(nb)){ continue; }
							var nbInt = parseInt(nb, 10);
							if(!seen[nbInt]){
								seen[nbInt] = true;
								queue.push(nbInt);
							}
						}
					}
					components.push(comp);
				}
				if(components.length <= 1){
					if(!forceSingleComponentSplit || refs.length <= 2){
						continue;
					}
					var eDxFallback = baseB.x - baseA.x;
					var eDyFallback = baseB.y - baseA.y;
					var pDxFallback = -eDyFallback;
					var pDyFallback = eDxFallback;
					var pLenFallback = Math.sqrt((pDxFallback * pDxFallback) + (pDyFallback * pDyFallback));
					if(pLenFallback < 1e-12){
						pDxFallback = 1;
						pDyFallback = 0;
						pLenFallback = 1;
					}
					pDxFallback /= pLenFallback;
					pDyFallback /= pLenFallback;
					for(var extra = 2; extra < refs.length; extra++){
						if(totalSplits + passSplits >= maxSplits){
							break;
						}
						var extraFaceIndex = refs[extra];
						var extraFace = faces[extraFaceIndex];
						if(!extraFace){
							continue;
						}
						var fallbackScale = splitOffset * (1 + (totalSplits + passSplits) * 0.1);
						var fallbackX = pDxFallback * fallbackScale;
						var fallbackY = pDyFallback * fallbackScale;
						var newAFallback = vertices.length;
						vertices.push(new THREE.Vector3(baseA.x + fallbackX, baseA.y + fallbackY, baseA.z));
						var newBFallback = vertices.length;
						vertices.push(new THREE.Vector3(baseB.x + fallbackX, baseB.y + fallbackY, baseB.z));
						var newKeyAFallback =
							Math.round((baseA.x + fallbackX) * inv) + "|" +
							Math.round((baseA.y + fallbackY) * inv) + "|" +
							Math.round(baseA.z * inv);
						var newKeyBFallback =
							Math.round((baseB.x + fallbackX) * inv) + "|" +
							Math.round((baseB.y + fallbackY) * inv) + "|" +
							Math.round(baseB.z * inv);
						vkeyByIndex.push(newKeyAFallback);
						vkeyByIndex.push(newKeyBFallback);

						if(vkeyByIndex[extraFace.a] === keyA) extraFace.a = newAFallback;
						else if(vkeyByIndex[extraFace.a] === keyB) extraFace.a = newBFallback;
						if(vkeyByIndex[extraFace.b] === keyA) extraFace.b = newAFallback;
						else if(vkeyByIndex[extraFace.b] === keyB) extraFace.b = newBFallback;
						if(vkeyByIndex[extraFace.c] === keyA) extraFace.c = newAFallback;
						else if(vkeyByIndex[extraFace.c] === keyB) extraFace.c = newBFallback;

						passSplits++;
						splitDoneInPass = true;
					}
					processedEdges++;
					if(splitDoneInPass){
						break;
					}
					continue;
				}

				var keepComp = 0;
				var firstFace = refs[0];
				for(var kc = 0; kc < components.length; kc++){
					for(var kj = 0; kj < components[kc].length; kj++){
						if(components[kc][kj] === firstFace){
							keepComp = kc;
							kc = components.length;
							break;
						}
					}
				}

				for(var cc = 0; cc < components.length; cc++){
					if(cc === keepComp){ continue; }
					if(totalSplits + passSplits >= maxSplits){ break; }
					var compFaces = components[cc];
					if(!compFaces || !compFaces.length){ continue; }

					var dx = 0;
					var dy = 0;
					for(var cfi = 0; cfi < compFaces.length; cfi++){
						var cFace = faces[compFaces[cfi]];
						if(!cFace){ continue; }
						var vids = [cFace.a, cFace.b, cFace.c];
						for(var tv = 0; tv < 3; tv++){
							var curKey = vkeyByIndex[vids[tv]];
							if(curKey !== keyA && curKey !== keyB){
								var third = vertices[vids[tv]];
								dx += (third.x - baseA.x);
								dy += (third.y - baseA.y);
								break;
							}
						}
					}
					var dLen = Math.sqrt(dx * dx + dy * dy);
					if(dLen < 1e-12){
						var angle = (pass + cc + totalSplits + 1) * 2.399963229728653;
						dx = Math.cos(angle);
						dy = Math.sin(angle);
					}else{
						dx /= dLen;
						dy /= dLen;
					}

					var offScale = splitOffset * (1 + (totalSplits + passSplits) * 0.1);
					var offx = dx * offScale;
					var offy = dy * offScale;
					var newA = vertices.length;
					vertices.push(new THREE.Vector3(baseA.x + offx, baseA.y + offy, baseA.z));
					var newB = vertices.length;
					vertices.push(new THREE.Vector3(baseB.x + offx, baseB.y + offy, baseB.z));
					var newKeyA =
						Math.round((baseA.x + offx) * inv) + "|" +
						Math.round((baseA.y + offy) * inv) + "|" +
						Math.round(baseA.z * inv);
					var newKeyB =
						Math.round((baseB.x + offx) * inv) + "|" +
						Math.round((baseB.y + offy) * inv) + "|" +
						Math.round(baseB.z * inv);
					vkeyByIndex.push(newKeyA);
					vkeyByIndex.push(newKeyB);

					for(var rf = 0; rf < compFaces.length; rf++){
						var rFace = faces[compFaces[rf]];
						if(!rFace){ continue; }
						if(vkeyByIndex[rFace.a] === keyA) rFace.a = newA;
						else if(vkeyByIndex[rFace.a] === keyB) rFace.a = newB;
						if(vkeyByIndex[rFace.b] === keyA) rFace.b = newA;
						else if(vkeyByIndex[rFace.b] === keyB) rFace.b = newB;
						if(vkeyByIndex[rFace.c] === keyA) rFace.c = newA;
						else if(vkeyByIndex[rFace.c] === keyB) rFace.c = newB;
					}
					passSplits++;
					splitDoneInPass = true;
				}

				processedEdges++;
				if(splitDoneInPass){
					break;
				}
			}
			totalSplits += passSplits;
			if(!splitDoneInPass){
				break;
			}
		}
		return totalSplits;
	}

	function introducesHardTopologyDefects(baseReport, candidateReport){
		if(!baseReport || !candidateReport){
			return false;
		}
		if((baseReport.boundaryEdges || 0) === 0 && (candidateReport.boundaryEdges || 0) > 0){
			return true;
		}
		if((baseReport.nonManifoldEdges || 0) === 0 && (candidateReport.nonManifoldEdges || 0) > 0){
			return true;
		}
		if((baseReport.coordBoundaryEdges || 0) === 0 && (candidateReport.coordBoundaryEdges || 0) > 0){
			return true;
		}
		return false;
	}

	function nudgeCoordinateOverlapsAcrossIndexComponents(geometry, quantStep, options){
		if(!geometry || !geometry.faces || !geometry.vertices){
			return 0;
		}
		var opts = options || {};
		var step = isFiniteNumber(quantStep) ? quantStep : 1e-7;
		var inv = 1 / step;
		var nudgeBase = isFiniteNumber(opts.nudgeOffset) ? opts.nudgeOffset : 2e-4;
		if(nudgeBase <= 0){
			return 0;
		}

		var faces = geometry.faces;
		var vertices = geometry.vertices;
		if(!faces.length || !vertices.length){
			return 0;
		}

		var idxEdgeFaces = {};
		var faceAdj = new Array(faces.length);
		for(var fi = 0; fi < faces.length; fi++){
			faceAdj[fi] = {};
			var ff = faces[fi];
			if(!ff){ continue; }
			var e1 = ff.a < ff.b ? ff.a + "_" + ff.b : ff.b + "_" + ff.a;
			var e2 = ff.b < ff.c ? ff.b + "_" + ff.c : ff.c + "_" + ff.b;
			var e3 = ff.c < ff.a ? ff.c + "_" + ff.a : ff.a + "_" + ff.c;
			(idxEdgeFaces[e1] = idxEdgeFaces[e1] || []).push(fi);
			(idxEdgeFaces[e2] = idxEdgeFaces[e2] || []).push(fi);
			(idxEdgeFaces[e3] = idxEdgeFaces[e3] || []).push(fi);
		}
		for(var idxEdge in idxEdgeFaces){
			if(!idxEdgeFaces.hasOwnProperty(idxEdge)){ continue; }
			var refs = idxEdgeFaces[idxEdge];
			if(!refs || refs.length < 2){ continue; }
			for(var ra = 0; ra < refs.length; ra++){
				for(var rb = ra + 1; rb < refs.length; rb++){
					faceAdj[refs[ra]][refs[rb]] = true;
					faceAdj[refs[rb]][refs[ra]] = true;
				}
			}
		}

		var faceComp = new Array(faces.length);
		for(var fci = 0; fci < faceComp.length; fci++){
			faceComp[fci] = -1;
		}
		var compCount = 0;
		for(var s = 0; s < faces.length; s++){
			if(faceComp[s] !== -1){ continue; }
			var queue = [s];
			faceComp[s] = compCount;
			for(var qi = 0; qi < queue.length; qi++){
				var cur = queue[qi];
				var nbs = faceAdj[cur] || {};
				for(var nb in nbs){
					if(!nbs.hasOwnProperty(nb)){ continue; }
					var nbInt = parseInt(nb, 10);
					if(faceComp[nbInt] === -1){
						faceComp[nbInt] = compCount;
						queue.push(nbInt);
					}
				}
			}
			compCount++;
		}
		if(compCount <= 1){
			return 0;
		}

		var vKeys = new Array(vertices.length);
		for(var vi = 0; vi < vertices.length; vi++){
			var vv = vertices[vi];
			if(!vv){
				vKeys[vi] = null;
				continue;
			}
			vKeys[vi] =
				Math.round(vv.x * inv) + "|" +
				Math.round(vv.y * inv) + "|" +
				Math.round(vv.z * inv);
		}

		var coordEdges = {};
		var makeCoordEdge = function(ka, kb){
			return ka < kb ? ka + "||" + kb : kb + "||" + ka;
		};
		for(var fidx = 0; fidx < faces.length; fidx++){
			var f = faces[fidx];
			if(!f){ continue; }
			var tri = [f.a, f.b, f.c];
			for(var ei = 0; ei < 3; ei++){
				var a = tri[ei];
				var b = tri[(ei + 1) % 3];
				var ka = vKeys[a];
				var kb = vKeys[b];
				if(!ka || !kb || ka === kb){ continue; }
				var ck = makeCoordEdge(ka, kb);
				(coordEdges[ck] = coordEdges[ck] || []).push({
					face: fidx,
					component: faceComp[fidx]
				});
			}
		}

		var compsToNudge = {};
		for(var cek in coordEdges){
			if(!coordEdges.hasOwnProperty(cek)){ continue; }
			var carr = coordEdges[cek];
			if(!carr || carr.length <= 2){ continue; }
			var byComp = {};
			for(var ci = 0; ci < carr.length; ci++){
				byComp[carr[ci].component] = true;
			}
			var compIds = [];
			for(var cid in byComp){
				if(byComp.hasOwnProperty(cid)){ compIds.push(parseInt(cid, 10)); }
			}
			if(compIds.length <= 1){ continue; }
			compIds.sort(function(a, b){ return a - b; });
			for(var cix = 1; cix < compIds.length; cix++){
				compsToNudge[compIds[cix]] = true;
			}
		}

		var movedComps = 0;
		for(var compIdKey in compsToNudge){
			if(compsToNudge.hasOwnProperty(compIdKey)){ movedComps++; }
		}
		if(movedComps === 0){
			return 0;
		}

		var vertsToMove = {};
		var vertexOwnerComp = {};
		for(var fvi = 0; fvi < faces.length; fvi++){
			var compId = faceComp[fvi];
			if(!compsToNudge[compId]){ continue; }
			var mf = faces[fvi];
			if(!mf){ continue; }
			vertsToMove[mf.a] = true;
			vertsToMove[mf.b] = true;
			vertsToMove[mf.c] = true;
			if(typeof vertexOwnerComp[mf.a] === "undefined"){ vertexOwnerComp[mf.a] = compId; }
			if(typeof vertexOwnerComp[mf.b] === "undefined"){ vertexOwnerComp[mf.b] = compId; }
			if(typeof vertexOwnerComp[mf.c] === "undefined"){ vertexOwnerComp[mf.c] = compId; }
		}

		var movedVerts = 0;
		for(var vidxKey in vertsToMove){
			if(!vertsToMove.hasOwnProperty(vidxKey)){ continue; }
			var vidx = parseInt(vidxKey, 10);
			var ownerComp = vertexOwnerComp[vidx];
			if(ownerComp < 0 || !compsToNudge[ownerComp]){ continue; }
			var offIndex = ownerComp + 1;
			var angle = offIndex * 2.399963229728653;
			var dx = Math.cos(angle) * nudgeBase;
			var dy = Math.sin(angle) * nudgeBase;
			vertices[vidx].x += dx;
			vertices[vidx].y += dy;
			movedVerts++;
		}
		return movedVerts > 0 ? movedComps : 0;
	}

	function buildTopologyReport(geometry){
		var report = {
			vertexCount: 0,
			faceCount: 0,
			invalidVertices: 0,
			invalidNormals: 0,
			degenerateFaces: 0,
			boundaryEdges: 0,
			coordBoundaryEdges: 0,
			coordOver2Edges: 0,
			nonManifoldEdges: 0,
			validForManifold: false
		};

		if(!geometry || !geometry.vertices || !geometry.faces){
			return report;
		}

		report.vertexCount = geometry.vertices.length;
		report.faceCount = geometry.faces.length;

		var edgeUsage = {};
		var face, va, vb, vc;
		var i;
		for(i = 0; i < geometry.faces.length; i++){
			face = geometry.faces[i];
			if(!face.normal || !isFiniteNumber(face.normal.x) || !isFiniteNumber(face.normal.y) || !isFiniteNumber(face.normal.z) ||
				(face.vertexNormals || []).some(function(n){ return !isFiniteNumber(n.x) || !isFiniteNumber(n.y) || !isFiniteNumber(n.z); })){
				report.invalidNormals++;
			}
			va = geometry.vertices[face.a];
			vb = geometry.vertices[face.b];
			vc = geometry.vertices[face.c];
			if(!va || !vb || !vc){
				report.degenerateFaces++;
				continue;
			}
			var ab = new THREE.Vector3().subVectors(vb, va);
			var ac = new THREE.Vector3().subVectors(vc, va);
			var areaSquared = new THREE.Vector3().crossVectors(ab, ac).lengthSq();
			if(!isFiniteNumber(areaSquared) || areaSquared <= Number.EPSILON * Number.EPSILON * ab.lengthSq() * ac.lengthSq()){
				report.degenerateFaces++;
			}
			if(!isFiniteNumber(va.x) || !isFiniteNumber(va.y) || !isFiniteNumber(va.z) ||
				!isFiniteNumber(vb.x) || !isFiniteNumber(vb.y) || !isFiniteNumber(vb.z) ||
				!isFiniteNumber(vc.x) || !isFiniteNumber(vc.y) || !isFiniteNumber(vc.z)){
				report.invalidVertices++;
			}

			var e1 = face.a < face.b ? face.a + "_" + face.b : face.b + "_" + face.a;
			var e2 = face.b < face.c ? face.b + "_" + face.c : face.c + "_" + face.b;
			var e3 = face.c < face.a ? face.c + "_" + face.a : face.a + "_" + face.c;
			edgeUsage[e1] = (edgeUsage[e1] || 0) + 1;
			edgeUsage[e2] = (edgeUsage[e2] || 0) + 1;
			edgeUsage[e3] = (edgeUsage[e3] || 0) + 1;
		}

		Object.keys(edgeUsage).forEach(function(key){
			var usage = edgeUsage[key];
			if(usage === 1){
				report.boundaryEdges++;
			}else if(usage > 2){
				report.nonManifoldEdges++;
			}
		});

		var coordStats = buildCoordinateEdgeStats(geometry, 1e-7);
		report.coordBoundaryEdges = coordStats.boundaryEdges;
		report.coordOver2Edges = coordStats.over2Edges;

		report.validForManifold =
			report.faceCount > 0 &&
			report.invalidVertices === 0 &&
			report.invalidNormals === 0 &&
			report.degenerateFaces === 0 &&
			report.boundaryEdges === 0 &&
			report.nonManifoldEdges === 0 &&
			report.coordBoundaryEdges === 0 &&
			report.coordOver2Edges === 0;

		return report;
	}

	function reportScore(report){
		if(!report){
			return Number.MAX_SAFE_INTEGER;
		}
		return (
			(report.invalidVertices * 1000000) +
			(report.degenerateFaces * 100000) +
			(report.nonManifoldEdges * 1000) +
			(report.coordOver2Edges * 100) +
			(report.coordBoundaryEdges * 50) +
			(report.boundaryEdges * 10) +
			(Math.max(0, 1 - report.faceCount) * 10000000)
		);
	}

	// Pareto safety gate: improving one metric cannot excuse opening a closed
	// source or introducing a different defect. Scores only rank safe candidates.
	function isTopologyCandidateNoWorse(candidate, source){
		if(!candidate || !source || !isFiniteNumber(candidate.faceCount) || candidate.faceCount <= 0) return false;
		return ["boundaryEdges", "coordBoundaryEdges", "nonManifoldEdges",
			"coordOver2Edges", "invalidVertices", "invalidNormals", "degenerateFaces"].every(function(key){
			var next = candidate[key] === undefined ? 0 : candidate[key];
			var previous = source[key] === undefined ? 0 : source[key];
			return isFiniteNumber(next) && isFiniteNumber(previous) && next <= previous;
		});
	}

	function prepareWorkerPayload(mesh, options){
		var opts = options || {};
		if(mesh && isDirectRulerGeometry(mesh.geometry)){
			var directGeometry = prepareDirectGeometry(mesh, opts);
			var directReport = buildTopologyReport(directGeometry);
			var positions = new Float32Array(directGeometry.vertices.length * 3);
			var triVerts = new Uint32Array(directGeometry.faces.length * 3);
			directGeometry.vertices.forEach(function(v,i){positions.set(v.toArray(),i*3);});
			directGeometry.faces.forEach(function(f,i){triVerts.set([f.a,f.b,f.c],i*3);});
			return {ok:directReport.validForManifold,geometry:directGeometry,report:directReport,
				repaired:false,payload:{positions:positions,triVerts:triVerts},
				error:directReport.validForManifold ? null : 'BOOLEAN_INPUT_NON_MANIFOLD'};
		}
		var geometry = prepareGeometry(mesh, opts);
		if(!geometry){
			return {
				ok: false,
				payload: null,
				geometry: null,
				report: null,
				repaired: false,
				error: "BOOLEAN_PREPARE_FAILED"
			};
		}

		var report = buildTopologyReport(geometry);
		var bestGeometry = geometry;
		var bestReport = report;
		var repaired = false;
		var coordRepairMeta = {
			attempted: false,
			splitComponents: 0,
			nudgedComponents: 0,
			nonManifoldSplitComponents: 0
		};
		var repairTolerances = [1e-7, 2e-7, 5e-7, 1e-6, 2e-6, 5e-6, 1e-5];
		var meshType = mesh && mesh.geometry ? mesh.geometry.type : null;
		if(!bestReport.validForManifold && opts.autoRepair !== false && meshType === "ScholafabraLogoGeometry"){
			var logoCloseCandidate = bestGeometry.clone();
			var planarClosedLogo = 0;
			var centroidClosedLogo = 0;
			if(typeof closePlanarBoundaryHoles === "function"){
				planarClosedLogo = closePlanarBoundaryHoles(logoCloseCandidate, {
					maxPlaneRange: 1e-2,
					maxLoopVertices: 4096
				});
				if(planarClosedLogo > 0){
					cleanupGeometry(logoCloseCandidate, {
						skipWeld: true,
						skipDegenerateRemoval: true,
						degenerateEpsilon: 0
					});
				}
			}
			var logoAfterPlanarReport = buildTopologyReport(logoCloseCandidate);
			if(
				logoAfterPlanarReport.boundaryEdges > 0 &&
				logoAfterPlanarReport.boundaryEdges <= 8192 &&
				typeof closeBoundaryHolesByCentroid === "function"
			){
				centroidClosedLogo = closeBoundaryHolesByCentroid(logoCloseCandidate, {
					maxLoopVertices: 256,
					maxLoops: 2048
				});
				if(centroidClosedLogo > 0){
					cleanupGeometry(logoCloseCandidate, {
						skipWeld: true,
						skipDegenerateRemoval: true,
						degenerateEpsilon: 0
					});
				}
			}
			var logoCloseReport = buildTopologyReport(logoCloseCandidate);
			if(isTopologyCandidateNoWorse(logoCloseReport, bestReport) && reportScore(logoCloseReport) < reportScore(bestReport)){
				bestGeometry = logoCloseCandidate;
				bestReport = logoCloseReport;
				repaired = true;
			}
			if(planarClosedLogo > 0 || centroidClosedLogo > 0){
				console.warn("[BooleanPrep] logo close repair", {
					beforeBoundary: report.boundaryEdges,
					planarClosed: planarClosedLogo,
					centroidClosed: centroidClosedLogo,
					afterBoundary: bestReport.boundaryEdges,
					afterCoordBoundary: bestReport.coordBoundaryEdges,
					afterCoordOver2: bestReport.coordOver2Edges,
					afterNonManifold: bestReport.nonManifoldEdges
				});
			}
		}
		if(mesh && mesh.geometry){
			if(meshType === "SimpleRulerGeometry" || meshType === "SimpleSetSquareGeometry"){
				var rp = mesh.geometry.parameters || {};
				var rpHasNegative = !!rp.negativeMarks;
				var rpHasNumbers = !!rp.showNumbers;
				var rpHasChamfer = !!rp.enableChamfer;
				var rpHasRound = toNumber(rp.roundCorners, 0) > 0;
				if(rpHasChamfer && rpHasRound && !rpHasNegative){
					repairTolerances = [1e-3, 2e-3, 5e-3, 1e-2, 2e-2];
				}else if(rpHasNumbers && !rpHasChamfer && !rpHasNegative){
					repairTolerances = [1e-7, 2e-7, 5e-7, 1e-6, 2e-6];
				}else if(rpHasChamfer || rpHasNegative){
					repairTolerances = [5e-7, 1e-6, 2e-6, 5e-6, 1e-5, 2e-5];
				}
			}else if(meshType === "ScholafabraLogoGeometry"){
				// Il logo puo' arrivare con micro-seam residue dopo split locali:
				// consentiamo sweep un po' piu ampio per agganciare il caso borderline.
				repairTolerances = [2e-7, 5e-7, 1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4];
			}else if(meshType === "BooledGeometry" && mesh.geometry.__preserveThinChamferStrip === true){
				// Risultati booleani con dettagli fini (numeri/scanalature/logo):
				// tolleranze leggermente piu alte possono chiudere seam residue
				// senza collassare il dettaglio.
				repairTolerances = [1e-6, 2e-6, 5e-6, 1e-5, 2e-5, 5e-5, 1e-4, 2e-4];
			}
		}

		if(!bestReport.validForManifold && opts.autoRepair !== false){
			var canAttemptSmallSplitRepair =
				bestReport.invalidVertices === 0 &&
				bestReport.degenerateFaces === 0 &&
				bestReport.boundaryEdges === 0 &&
				bestReport.coordBoundaryEdges === 0 &&
				(
					((bestReport.nonManifoldEdges || 0) > 0 && (bestReport.nonManifoldEdges || 0) <= 32) ||
					((bestReport.coordOver2Edges || 0) > 0 && (bestReport.coordOver2Edges || 0) <= 256)
				);
			if(canAttemptSmallSplitRepair){
				var splitRepairCandidate = bestGeometry.clone();
				var splitNmComponents = 0;
				var splitCoordComponents = 0;
				var splitNudgedComponents = 0;

				if((bestReport.nonManifoldEdges || 0) > 0){
					splitNmComponents = splitNonManifoldEdgesByComponent(splitRepairCandidate, {
						splitOffset: 3e-4,
						maxEdges: 64,
						forceSingleComponentSplit: true,
						closeGeneratedBoundaries: true
					});
					if(splitNmComponents > 0){
						cleanupGeometry(splitRepairCandidate, {
							skipWeld: true,
							skipDegenerateRemoval: true,
							degenerateEpsilon: 0
						});
					}
				}

				var splitRepairReport = buildTopologyReport(splitRepairCandidate);
				if((splitRepairReport.coordOver2Edges || 0) > 0){
					splitCoordComponents = splitCoordinateNonManifoldEdgesByComponent(splitRepairCandidate, 1e-7, {
						maxPasses: 3,
						maxSplits: 256,
						maxEdges: 128,
						splitOffset: 3e-4,
						forceSingleComponentSplit: true
					});
					if(splitCoordComponents > 0){
						cleanupGeometry(splitRepairCandidate, {
							skipWeld: true,
							skipDegenerateRemoval: true,
							degenerateEpsilon: 0
						});
					}
				}

				splitRepairReport = buildTopologyReport(splitRepairCandidate);
				if(
					(splitRepairReport.coordOver2Edges || 0) > 0 &&
					splitRepairReport.boundaryEdges === 0 &&
					splitRepairReport.nonManifoldEdges === 0 &&
					splitRepairReport.coordBoundaryEdges === 0
				){
					splitNudgedComponents = nudgeCoordinateOverlapsAcrossIndexComponents(splitRepairCandidate, 1e-7, {
						nudgeOffset: 2e-4
					});
					if(splitNudgedComponents > 0){
						cleanupGeometry(splitRepairCandidate, {
							skipWeld: true,
							skipDegenerateRemoval: true,
							degenerateEpsilon: 0
						});
					}
					splitRepairReport = buildTopologyReport(splitRepairCandidate);
				}

				if(
					splitNmComponents > 0 ||
					splitCoordComponents > 0 ||
					splitNudgedComponents > 0
				){
					coordRepairMeta.attempted = true;
					coordRepairMeta.nonManifoldSplitComponents += splitNmComponents;
					coordRepairMeta.splitComponents += splitCoordComponents;
					coordRepairMeta.nudgedComponents += splitNudgedComponents;
					console.warn("[BooleanPrep] local manifold split repair", {
						meshType: mesh && mesh.geometry ? mesh.geometry.type : null,
						beforeBoundary: bestReport.boundaryEdges,
						beforeNonManifold: bestReport.nonManifoldEdges,
						beforeCoordBoundary: bestReport.coordBoundaryEdges,
						beforeCoordOver2: bestReport.coordOver2Edges,
						splitNonManifoldComponents: splitNmComponents,
						splitCoordComponents: splitCoordComponents,
						nudgedComponents: splitNudgedComponents,
						afterBoundary: splitRepairReport.boundaryEdges,
						afterNonManifold: splitRepairReport.nonManifoldEdges,
						afterCoordBoundary: splitRepairReport.coordBoundaryEdges,
						afterCoordOver2: splitRepairReport.coordOver2Edges
					});
				}
				if(isTopologyCandidateNoWorse(splitRepairReport, bestReport) && reportScore(splitRepairReport) < reportScore(bestReport)){
					bestGeometry = splitRepairCandidate;
					bestReport = splitRepairReport;
					repaired = true;
				}
			}

			var isCoordOnlyOverlap =
				bestReport.invalidVertices === 0 &&
				bestReport.degenerateFaces === 0 &&
				bestReport.boundaryEdges === 0 &&
				bestReport.nonManifoldEdges === 0 &&
				bestReport.coordBoundaryEdges === 0 &&
				bestReport.coordOver2Edges > 0;
			if(isCoordOnlyOverlap){
				coordRepairMeta.attempted = true;
				var coordCandidate = bestGeometry.clone();
				var splitByCoord = splitCoordinateNonManifoldEdgesByComponent(coordCandidate, 1e-7, {
					maxPasses: 3,
					maxSplits: 256,
					maxEdges: 128,
					splitOffset: 3e-4,
					forceSingleComponentSplit: true
				});
				var nudgedCoordComponents = 0;
				if(splitByCoord > 0){
					cleanupGeometry(coordCandidate, {
						skipWeld: true,
						skipDegenerateRemoval: true,
						degenerateEpsilon: 0
					});
				}
				var coordCandidateReport = buildTopologyReport(coordCandidate);
				if(
					coordCandidateReport.coordOver2Edges > 0 &&
					coordCandidateReport.boundaryEdges === 0 &&
					coordCandidateReport.nonManifoldEdges === 0 &&
					coordCandidateReport.coordBoundaryEdges === 0
				){
					nudgedCoordComponents = nudgeCoordinateOverlapsAcrossIndexComponents(coordCandidate, 1e-7, {
						nudgeOffset: 2e-4
					});
					if(nudgedCoordComponents > 0){
						cleanupGeometry(coordCandidate, {
							skipWeld: true,
							skipDegenerateRemoval: true,
							degenerateEpsilon: 0
						});
					}
					coordCandidateReport = buildTopologyReport(coordCandidate);
				}

				coordRepairMeta.splitComponents = splitByCoord;
				coordRepairMeta.nudgedComponents = nudgedCoordComponents;
				if(isTopologyCandidateNoWorse(coordCandidateReport, bestReport) && reportScore(coordCandidateReport) < reportScore(bestReport)){
					bestGeometry = coordCandidate;
					bestReport = coordCandidateReport;
					repaired = true;
				}
				if(splitByCoord > 0 || nudgedCoordComponents > 0){
					console.warn("[BooleanPrep] coord-over2 repair", {
						meshType: mesh && mesh.geometry ? mesh.geometry.type : null,
						beforeCoordOver2: report.coordOver2Edges,
						splitComponents: splitByCoord,
						nudgedComponents: nudgedCoordComponents,
						afterCoordOver2: bestReport.coordOver2Edges,
						afterNonManifold: bestReport.nonManifoldEdges,
						afterBoundary: bestReport.boundaryEdges
					});
				}
			}
		}

		// Riparazione leggera: solo merge/weld aggiuntivo + rimozione degenerati.
		if(!bestReport.validForManifold && opts.autoRepair !== false){
			for(var m = 0; m < repairTolerances.length; m++){
				var candidate = bestGeometry.clone();
				weldVerticesByTolerance(candidate, repairTolerances[m]);
				var repairEpsilon = isFiniteNumber(opts.degenerateEpsilon) ? opts.degenerateEpsilon : 1e-12;
				removeDegenerateFaces(candidate, repairEpsilon);
				orientGeometryFacesConsistently(candidate);
				if(typeof candidate.computeFaceNormals === "function"){
					candidate.computeFaceNormals();
				}
				if(typeof candidate.computeVertexNormals === "function"){
					candidate.computeVertexNormals();
				}
				var candidateReport = buildTopologyReport(candidate);
				if(introducesHardTopologyDefects(bestReport, candidateReport)){
					continue;
				}
				if(isTopologyCandidateNoWorse(candidateReport, bestReport) && reportScore(candidateReport) < reportScore(bestReport)){
					bestGeometry = candidate;
					bestReport = candidateReport;
					repaired = true;
					if(candidateReport.validForManifold){
						break;
					}
				}
			}
		}

		var payload = createWorkerPayloadFromGeometry(bestGeometry);
		return {
			ok: !!payload && bestReport.validForManifold,
			payload: payload,
			geometry: bestGeometry,
			report: bestReport,
			repaired: repaired,
			coordRepair: coordRepairMeta,
			error: bestReport.validForManifold ? null : "BOOLEAN_INPUT_NON_MANIFOLD"
		};
	}

	function geometryToWorkerPayload(mesh, options){
		var prepared = prepareWorkerPayload(mesh, options);
		if(!prepared || !prepared.ok){
			return null;
		}
		return prepared.payload;
	}

	function workerPayloadToGeometry(payload, options){
		if(!payload || !payload.positions || !payload.triVerts){
			return null;
		}
		if(!THREE.Geometry){
			return null;
		}

		var geometry = new THREE.Geometry();
		var i;
		for(i = 0; i < payload.positions.length; i += 3){
			geometry.vertices.push(new THREE.Vector3(
				payload.positions[i + 0],
				payload.positions[i + 1],
				payload.positions[i + 2]
			));
		}

		for(i = 0; i < payload.triVerts.length; i += 3){
			geometry.faces.push(new THREE.Face3(
				payload.triVerts[i + 0],
				payload.triVerts[i + 1],
				payload.triVerts[i + 2]
			));
		}

		return cleanupGeometry(geometry, options || {});
	}

	// Admission check only: no geometry mutation, repair, topology certification or area tolerance.
	// Binary64 coordinates are dyadic rationals. Axis-wise integer scaling makes collinearity exact,
	// including valid tiny triangles whose floating area computation would underflow.
	function validateBooleanResultGeometry(geometry){
		var report = { ok: false, reason: null, vertexCount: 0, triangleCount: 0, invalidVertices: 0, invalidIndices: 0, invalidTriangles: 0, zeroAreaTriangles: 0 };
		if(!geometry || !Array.isArray(geometry.vertices) || !Array.isArray(geometry.faces)){
			report.reason = "malformed-geometry";
			return report;
		}
		var vertices = geometry.vertices, faces = geometry.faces;
		report.vertexCount = vertices.length;
		report.triangleCount = faces.length;
		var integers = new Array(vertices.length * 3);
		var exponents = new Int16Array(vertices.length * 3);
		var invalid = new Uint8Array(vertices.length);
		var minimum = [Infinity, Infinity, Infinity];
		var bits = new DataView(new ArrayBuffer(8));
		var axes = ["x", "y", "z"];
		for(var i = 0; i < vertices.length; i++){
			var vertex = vertices[i];
			for(var axis = 0; axis < 3; axis++){
				var index = i * 3 + axis;
				var value = vertex && vertex[axes[axis]];
				integers[index] = 0n;
				if(typeof value !== "number" || !isFinite(value)){
					invalid[i] = 1;
					continue;
				}
				if(value === 0){ continue; }
				var mantissa, exponent, sign;
				if(Math.fround(value) === value){
					bits.setFloat32(0, value);
					var word = bits.getUint32(0);
					var field = (word >>> 23) & 255;
					mantissa = BigInt((word & 8388607) + (field ? 8388608 : 0));
					exponent = field ? field - 150 : -149;
					sign = word >>> 31;
				}else{
					bits.setFloat64(0, value);
					var high = bits.getUint32(0), low = bits.getUint32(4);
					var field64 = (high >>> 20) & 2047;
					mantissa = (BigInt(high & 1048575) << 32n) | BigInt(low);
					if(field64){ mantissa |= 1n << 52n; }
					exponent = field64 ? field64 - 1075 : -1074;
					sign = high >>> 31;
				}
				integers[index] = sign ? -mantissa : mantissa;
				exponents[index] = exponent;
				if(exponent < minimum[axis]){ minimum[axis] = exponent; }
			}
			report.invalidVertices += invalid[i];
		}
		for(var j = 0; j < integers.length; j++){
			if(integers[j] !== 0n){ integers[j] <<= BigInt(exponents[j] - minimum[j % 3]); }
		}
		for(var f = 0; f < faces.length; f++){
			var face = faces[f];
			var a = face && face.a, b = face && face.b, c = face && face.c;
			if(!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(c) || a < 0 || b < 0 || c < 0 || a >= vertices.length || b >= vertices.length || c >= vertices.length){
				report.invalidIndices++;
				report.invalidTriangles++;
				continue;
			}
			if(invalid[a] || invalid[b] || invalid[c]){ report.invalidTriangles++; continue; }
			a *= 3; b *= 3; c *= 3;
			var ux = integers[b] - integers[a], uy = integers[b + 1] - integers[a + 1], uz = integers[b + 2] - integers[a + 2];
			var vx = integers[c] - integers[a], vy = integers[c + 1] - integers[a + 1], vz = integers[c + 2] - integers[a + 2];
			if(ux * vy === uy * vx && ux * vz === uz * vx && uy * vz === uz * vy){
				report.zeroAreaTriangles++;
				report.invalidTriangles++;
			}
		}
		report.reason = report.invalidVertices ? "non-finite-coordinate" : report.invalidIndices ? "invalid-index" : report.zeroAreaTriangles ? "zero-area-triangle" : null;
		report.ok = report.reason === null;
		return report;
	}

	// Exact coordinate incidence only. This linear check does not certify
	// triangle intersections or the material represented by the boundary.
	function inspectBoundaryIncidence(geometry){
		var positions = new Map(), links = [], edges = new Map();
		var ids = geometry.vertices.map(function(vertex){
			var key = vertex.x + "," + vertex.y + "," + vertex.z;
			if(!positions.has(key)){ positions.set(key, links.length); links.push(new Map()); }
			return positions.get(key);
		});
		for(var f = 0; f < geometry.faces.length; f++){
			var face = geometry.faces[f], triangle = [ids[face.a], ids[face.b], ids[face.c]];
			for(var k = 0; k < 3; k++){
				var vertex = triangle[k], a = triangle[(k + 1) % 3], b = triangle[(k + 2) % 3];
				var link = links[vertex];
				if(!link.has(a)){ link.set(a, []); }
				if(!link.has(b)){ link.set(b, []); }
				link.get(a).push(b); link.get(b).push(a);
				var key = vertex < a ? vertex + ":" + a : a + ":" + vertex;
				var edge = edges.get(key) || {count: 0, orientation: 0};
				edge.count++; edge.orientation += vertex < a ? 1 : -1; edges.set(key, edge);
			}
		}
		for(var edge of edges.values()){
			if(edge.count !== 2 || edge.orientation !== 0){ return {ok: false, reason: "edge-incidence"}; }
		}
		for(var link of links){
			if(!link.size){ continue; }
			if(link.size < 3){ return {ok: false, reason: "vertex-link"}; }
			for(var neighbors of link.values()){
				if(neighbors.length !== 2){ return {ok: false, reason: "vertex-link"}; }
			}
			var seen = new Set(), queue = [link.keys().next().value];
			while(queue.length){
				var next = queue.pop();
				if(seen.has(next)){ continue; }
				seen.add(next);
				for(var neighbor of link.get(next)){ if(!seen.has(neighbor)){ queue.push(neighbor); } }
			}
			if(seen.size !== link.size){ return {ok: false, reason: "vertex-link"}; }
		}
		return {ok: true, reason: null};
	}

	THREE.BooleanGeometryUtils = THREE.BooleanGeometryUtils || {
		validateBooleanResultGeometry: validateBooleanResultGeometry,
		inspectBoundaryIncidence: inspectBoundaryIncidence,
		ensureGeometry: ensureGeometry,
		cleanupGeometry: cleanupGeometry,
		splitFlatFaces: splitFlatFaces,
		splitNonManifoldEdgesByComponent: splitNonManifoldEdgesByComponent,
		closePlanarBoundaryHoles: closePlanarBoundaryHoles,
		closeBoundaryHolesByCentroid: closeBoundaryHolesByCentroid,
		buildTopologyReport: buildTopologyReport,
		isTopologyCandidateNoWorse: isTopologyCandidateNoWorse,
		prepareMeshForBoolean: prepareMesh,
		prepareGeometryForBoolean: prepareGeometry,
		prepareWorkerPayloadForBoolean: prepareWorkerPayload,
		geometryToWorkerPayload: geometryToWorkerPayload,
		workerPayloadToGeometry: workerPayloadToGeometry
	};

	function BooleanEngine(options){
		this.options = options || {};
		this.backends = {};
		this.activeBackend = this.options.backend || "legacyThreeCSG";
		this.fallbackBackend = this.options.fallbackBackend || "legacyThreeCSG";
		this.onWarning = typeof this.options.onWarning === "function" ? this.options.onWarning : function(){};
	}

	BooleanEngine.prototype.registerBackend = function(name, backend){
		if(!name || !backend || typeof backend.run !== "function"){
			return;
		}
		this.backends[name] = backend;
	};

	BooleanEngine.prototype.setBackend = function(name){
		if(this.backends[name]){
			this.activeBackend = name;
			return true;
		}
		return false;
	};

	BooleanEngine.prototype.getBackendName = function(){
		return this.activeBackend;
	};

	BooleanEngine.prototype.getRegisteredBackends = function(){
		return Object.keys(this.backends);
	};

	BooleanEngine.prototype._runWithBackend = function(backendName, operation, a, b, options){
		var backend = this.backends[backendName];
		if(!backend){
			return Promise.reject(new Error("BOOLEAN_BACKEND_NOT_FOUND: " + backendName));
		}
		return toPromise(backend.run(operation, a, b, options || {}));
	};

	BooleanEngine.prototype.run = function(operation, a, b, options){
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			try { ScholastiCADGeometryAuthority.assertLegacyBoolean([a,b]); }
			catch(exactAuthorityError){ return Promise.reject(exactAuthorityError); }
		}
		var opts = options || {};
		var backendName = opts.backend || this.activeBackend;
		var allowFallback = opts.allowFallback !== false &&
			!isDirectRulerGeometry(a && a.geometry) && !isDirectRulerGeometry(b && b.geometry);
		var self = this;
		var hardCaseMesh = (isKnownManifoldHardCaseMesh(a) || isKnownManifoldHardCaseMesh(b));
		// ATTENZIONE: il force-legacy per hard case e' ora opt-in esplicito.
		// Di default proviamo manifold, per evitare freeze sul backend legacy.
		var forceLegacyForHardCase =
			backendName === "manifold" &&
			opts.forceHardCaseLegacy === true &&
			hardCaseMesh;

		if(forceLegacyForHardCase){
			self.onWarning({
				type: "boolean-hardcase-legacy",
				from: backendName,
				to: self.fallbackBackend,
				error: new Error("BOOLEAN_HARDCASE_FORCE_LEGACY"),
				details: {
					reason: "simple-ruler-chamfer-round",
					meshAType: a && a.geometry ? a.geometry.type : null,
					meshBType: b && b.geometry ? b.geometry.type : null
				}
			});
			return self._runWithBackend(self.fallbackBackend, operation, a, b, opts).then(function(result){
				result = result || {};
				result.meta = result.meta || {};
				result.meta.fallbackFrom = backendName;
				result.meta.fallbackReason = "BOOLEAN_HARDCASE_FORCE_LEGACY";
				result.meta.forcedLegacyHardCase = true;
				return result;
			});
		}

		return this._runWithBackend(backendName, operation, a, b, opts).catch(function(err){
			var errMsg = err && err.message ? String(err.message) : "";
			if(err && (err.code === "MANIFOLD_ABORTED" || err.code === "BOOLEAN_ABORTED" ||
				err.code === "BOOLEAN_RESULT_INVALID" || err.code === "BOOLEAN_RESULT_VALIDATION_FAILED")){
				throw err;
			}
			var manifoldNotManifold =
				backendName === "manifold" &&
				(
					(err && err.code === "MANIFOLD_WORKER_ERROR") ||
					(errMsg.toLowerCase().indexOf("not manifold") !== -1)
				);

			// Hard-case noto: evitare fallback legacy automatico (blocca UI/browser).
			// Se serve davvero legacy su questo caso va richiesto esplicitamente con
			// opts.forceHardCaseLegacy / opts.allowHardCaseLegacy.
			if(
				hardCaseMesh &&
				manifoldNotManifold &&
				opts.allowHardCaseLegacy !== true
			){
				self.onWarning({
					type: "boolean-hardcase-no-fallback",
					from: backendName,
					to: null,
					error: err,
					details: {
						reason: "simple-ruler-chamfer-round-manifold-not-manifold",
						meshAType: a && a.geometry ? a.geometry.type : null,
						meshBType: b && b.geometry ? b.geometry.type : null
					}
				});
				throw err;
			}

			if(!allowFallback || backendName === self.fallbackBackend){
				if(!allowFallback && manifoldNotManifold){
					var disabledDetails = {
						reason: "manifold-not-manifold",
						meshAType: a && a.geometry ? a.geometry.type : null,
						meshBType: b && b.geometry ? b.geometry.type : null
					};
					if(err && err.details){
						disabledDetails.engine = err.details;
					}
					self.onWarning({
						type: "boolean-fallback-disabled",
						from: backendName,
						to: null,
						error: err,
						details: disabledDetails
					});
				}
				throw err;
			}
			self.onWarning({
				type: err && err.code === "BOOLEAN_INPUT_NON_MANIFOLD" ? "boolean-input-nonmanifold" : "boolean-backend-fallback",
				from: backendName,
				to: self.fallbackBackend,
				error: err,
				details: err && err.details ? err.details : null
			});
			return self._runWithBackend(self.fallbackBackend, operation, a, b, opts).then(function(result){
				result = result || {};
				result.meta = result.meta || {};
				result.meta.fallbackFrom = backendName;
				if(err && err.code){
					result.meta.fallbackReason = err.code;
				}
				return result;
			});
		});
	};

	BooleanEngine.prototype.abort = function(){
		var backendNames = Object.keys(this.backends || {});
		for(var i = 0; i < backendNames.length; i++){
			var backend = this.backends[backendNames[i]];
			if(backend && typeof backend.abort === "function"){
				try{
					backend.abort();
				}catch(backendAbortError){
					// noop
				}
			}
		}
	};

	BooleanEngine.prototype.union = function(a, b, options){
		return this.run("union", a, b, options);
	};

	BooleanEngine.prototype.subtract = function(a, b, options){
		return this.run("subtract", a, b, options);
	};

	BooleanEngine.prototype.intersect = function(a, b, options){
		return this.run("intersect", a, b, options);
	};

	THREE.BooleanBackends = THREE.BooleanBackends || {};
	THREE.BooleanEngine = BooleanEngine;
})(window);
