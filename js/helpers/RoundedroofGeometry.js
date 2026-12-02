/**   Software di modellazione 3D ScholastiCAD
 *    
 *    Basato su: SugarCAD - Copyright (C) 2017 Alessandro Ferrini (INDIRE) - a.ferrini@indire.it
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
**/

THREE.RoundedroofGeometry = function( width, depth, widthSegments, radialSegments, depthSegments ) {

	THREE.Geometry.call( this );

	this.type = 'RoundedroofGeometry';

	this.parameters = {
		width: width,
		depth: depth,
		widthSegments : widthSegments,
		radialSegments : radialSegments,
		depthSegments : depthSegments
	};

	this.fromBufferGeometry( new THREE.CylinderBufferGeometry( width/2, width/2, depth, radialSegments, depthSegments, false, 0, Math.PI ) );
	
	
	
	var rotationMatrix = new THREE.Matrix4();
		
	//quaterna di base
	var quaternion = new THREE.Quaternion();
	
	//traslazione di base
	var translation = new THREE.Vector3(0,0,0);
	
	//setto la scala a seconda della scala della mesh
	var scale = new THREE.Vector3(1,1,1);
	
	//setto la quaterna a seconda della rotazione della mesh
	quaternion.setFromEuler(new THREE.Euler(
		0,
		Math.PI / 2,
		Math.PI / 2,
		"XYZ"	
	));
	//compongo la matrice ed aggiornaro la mesh
	rotationMatrix.compose(translation,quaternion,scale);
	this.applyMatrix( rotationMatrix );
	
	this.center();
	
	// La mezza-cylinder lascia un'apertura inferiore: chiudiamola una sola volta
	// via loop boundary per evitare superfici duplicate/non-manifold sul fondo.
	this.mergeVertices();
	closeRoundedRoofBoundaryLoopsByCentroid(this);
	ensureFaceVertexUvs(this);
	this.computeFaceNormals();
	this.computeVertexNormals();
}

THREE.RoundedroofGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.RoundedroofGeometry.prototype.constructor = THREE.RoundedroofGeometry;

function closeRoundedRoofBoundaryLoopsByCentroid(geometry){
	if(!geometry || !geometry.vertices || !geometry.faces){
		return 0;
	}
	var edgeUsage = {};
	var oriented = [];
	for(var i = 0; i < geometry.faces.length; i++){
		var f = geometry.faces[i];
		if(!f){ continue; }
		var tri = [[f.a, f.b], [f.b, f.c], [f.c, f.a]];
		for(var t = 0; t < 3; t++){
			var a = tri[t][0];
			var b = tri[t][1];
			var key = a < b ? (a + "_" + b) : (b + "_" + a);
			edgeUsage[key] = (edgeUsage[key] || 0) + 1;
			oriented.push([a, b, key]);
		}
	}

	var adjacency = {};
	var boundaryEdges = [];
	for(var e = 0; e < oriented.length; e++){
		var oe = oriented[e];
		if(edgeUsage[oe[2]] !== 1){ continue; }
		boundaryEdges.push([oe[0], oe[1]]);
		if(!adjacency[oe[0]]) adjacency[oe[0]] = [];
		if(!adjacency[oe[1]]) adjacency[oe[1]] = [];
		adjacency[oe[0]].push(oe[1]);
		adjacency[oe[1]].push(oe[0]);
	}
	if(boundaryEdges.length === 0){
		return 0;
	}

	var used = {};
	var normEdge = function(a, b){ return a < b ? (a + "_" + b) : (b + "_" + a); };
	var loopsClosed = 0;

	for(var be = 0; be < boundaryEdges.length; be++){
		var startA = boundaryEdges[be][0];
		var startB = boundaryEdges[be][1];
		var startKey = normEdge(startA, startB);
		if(used[startKey]){ continue; }

		var loop = [startA, startB];
		var loopVertices = {};
		loopVertices[startA] = true;
		loopVertices[startB] = true;
		used[startKey] = true;
		var prev = startA;
		var cur = startB;
		var isClosedLoop = false;

		// A cap is safe only for a simple closed boundary ring. The edge count
		// bounds malformed traversals while allowing any valid tessellation size.
		if((adjacency[startA] || []).length !== 2){ continue; }

		for(var guard = 0; guard < boundaryEdges.length; guard++){
			var neigh = adjacency[cur] || [];
			if(neigh.length !== 2){ break; }
			var next = -1;
			for(var ni = 0; ni < neigh.length; ni++){
				var cand = neigh[ni];
				if(cand !== prev){
					next = cand;
					break;
				}
			}
			if(next < 0){ break; }

			var nextKey = normEdge(cur, next);
			if(next === startA){
				if(!used[nextKey] && loop.length >= 3){
					used[nextKey] = true;
					isClosedLoop = true;
				}
				break;
			}
			if(loopVertices[next] || used[nextKey]){ break; }

			used[nextKey] = true;
			loop.push(next);
			loopVertices[next] = true;
			prev = cur;
			cur = next;
		}

		if(!isClosedLoop || loop.length < 3){
			continue;
		}

		var cx = 0, cy = 0, cz = 0, count = 0;
		for(var li = 0; li < loop.length; li++){
			var vv = geometry.vertices[loop[li]];
			if(!vv){ continue; }
			cx += vv.x; cy += vv.y; cz += vv.z;
			count++;
		}
		if(count < 3){
			continue;
		}

		var centerIdx = geometry.vertices.length;
		geometry.vertices.push(new THREE.Vector3(cx / count, cy / count, cz / count));
		for(var ei2 = 0; ei2 < loop.length; ei2++){
			var a2 = loop[ei2];
			var b2 = loop[(ei2 + 1) % loop.length];
			if(a2 === b2){ continue; }
			// Reverse the open shell edge so the closure shares consistent winding
			// and its flat bottom face points outward.
			geometry.faces.push(new THREE.Face3(b2, a2, centerIdx));
		}
		loopsClosed++;
	}

	if(loopsClosed > 0){
		if(typeof geometry.verticesNeedUpdate !== "undefined"){
			geometry.verticesNeedUpdate = true;
		}
		if(typeof geometry.elementsNeedUpdate !== "undefined"){
			geometry.elementsNeedUpdate = true;
		}
	}
	return loopsClosed;
}

function ensureFaceVertexUvs(geometry){
	if(!geometry || !geometry.faces){
		return;
	}

	if(!geometry.faceVertexUvs){
		geometry.faceVertexUvs = [[]];
	}
	if(!geometry.faceVertexUvs[0]){
		geometry.faceVertexUvs[0] = [];
	}

	var bbox = geometry.boundingBox;
	if(!bbox && typeof geometry.computeBoundingBox === "function"){
		geometry.computeBoundingBox();
		bbox = geometry.boundingBox;
	}

	var size = bbox ? bbox.max.clone().sub(bbox.min.clone()) : new THREE.Vector3(1, 1, 1);
	var sx = Math.abs(size.x) > 1e-9 ? size.x : 1;
	var sz = Math.abs(size.z) > 1e-9 ? size.z : 1;

	for(var i = geometry.faceVertexUvs[0].length; i < geometry.faces.length; i++){
		var face = geometry.faces[i];
		if(!face){
			geometry.faceVertexUvs[0][i] = [
				new THREE.Vector2(0, 0),
				new THREE.Vector2(1, 0),
				new THREE.Vector2(0, 1)
			];
			continue;
		}

		var va = geometry.vertices[face.a];
		var vb = geometry.vertices[face.b];
		var vc = geometry.vertices[face.c];
		geometry.faceVertexUvs[0][i] = [
			new THREE.Vector2((va.x - bbox.min.x) / sx, (va.z - bbox.min.z) / sz),
			new THREE.Vector2((vb.x - bbox.min.x) / sx, (vb.z - bbox.min.z) / sz),
			new THREE.Vector2((vc.x - bbox.min.x) / sx, (vc.z - bbox.min.z) / sz)
		];
	}

	geometry.uvsNeedUpdate = true;
}
