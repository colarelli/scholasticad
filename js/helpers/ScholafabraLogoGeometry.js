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
**/

(function installBooleanBodyMatrixSync(){
	if(
		typeof THREE === "undefined" ||
		!THREE.Geometry ||
		!THREE.Geometry.prototype ||
		THREE.Geometry.prototype.__scholasticadBooleanBodyMatrixSync
	){
		return;
	}

	var proto = THREE.Geometry.prototype;
	var originalApplyMatrix = proto.applyMatrix;
	var originalApplyMatrix4 = proto.applyMatrix4;

	function refreshGeometryState(geometry){
		if(!geometry){
			return;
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
	}

	function applyMatrixToBooleanBody(geometry, matrix, methodName){
		var booleanBody = geometry && geometry.booleanBody;
		if(!booleanBody || booleanBody === geometry || booleanBody.__scholasticadBooleanBodySyncing){
			return;
		}
		var applyMethod = null;
		if(methodName === "applyMatrix4" && typeof booleanBody.applyMatrix4 === "function"){
			applyMethod = booleanBody.applyMatrix4;
		}else if(typeof booleanBody.applyMatrix === "function"){
			applyMethod = booleanBody.applyMatrix;
		}
		if(!applyMethod){
			return;
		}
		booleanBody.__scholasticadBooleanBodySyncing = true;
		try{
			applyMethod.call(booleanBody, matrix && matrix.clone ? matrix.clone() : matrix);
			refreshGeometryState(booleanBody);
		}finally{
			delete booleanBody.__scholasticadBooleanBodySyncing;
		}
	}

	if(typeof originalApplyMatrix === "function"){
		proto.applyMatrix = function(matrix){
			var result = originalApplyMatrix.apply(this, arguments);
			applyMatrixToBooleanBody(this, matrix, "applyMatrix");
			return result;
		};
	}

	if(typeof originalApplyMatrix4 === "function"){
		proto.applyMatrix4 = function(matrix){
			var result = originalApplyMatrix4.apply(this, arguments);
			applyMatrixToBooleanBody(this, matrix, "applyMatrix4");
			return result;
		};
	}

	THREE.Geometry.prototype.__scholasticadBooleanBodyMatrixSync = true;
})();

(function(){
// Private immutable SVG-space data, never geometry or instance state.
var sourcePaths;
var sourceTriangulations = {legacy: Object.create(null), cad: Object.create(null)};
var cadGenerator = "cad-v1";

// SVG-space chord deviation, independent of the size of an individual instance.
var chordTolerance = 0.10;
var outlineTolerance = 0.025;
function chordDistance(point, start, end){
	var dx = end[0] - start[0], dy = end[1] - start[1];
	var lengthSquared = dx * dx + dy * dy;
	var fraction = lengthSquared ? Math.max(0, Math.min(1,
		((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / lengthSquared)) : 0;
	return Math.hypot(point[0] - start[0] - dx * fraction, point[1] - start[1] - dy * fraction);
}
function midpoint(a, b){
	return [a[0] + (b[0] - a[0]) / 2, a[1] + (b[1] - a[1]) / 2];
}
function sampleCubic(points, start, controlA, controlB, end){
	if(Math.max(chordDistance(controlA, start, end), chordDistance(controlB, start, end)) <= chordTolerance){
		points.push(end);
		return;
	}
	var a = midpoint(start, controlA), b = midpoint(controlA, controlB), c = midpoint(controlB, end);
	var left = midpoint(a, b), right = midpoint(b, c), split = midpoint(left, right);
	sampleCubic(points, start, a, left, split);
	sampleCubic(points, split, right, c, end);
}
function simplifyCADRings(rings){
	function cross(a, b, c){
		return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
	}
	function touches(a, b, c, d){
		return [0, 1].every(axis => Math.max(a[axis], b[axis]) >= Math.min(c[axis], d[axis]) &&
			Math.max(c[axis], d[axis]) >= Math.min(a[axis], b[axis])) &&
			cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0;
	}
	function inside(point, loop){
		var hit = false;
		for(var i = 0, j = loop.length - 1; i < loop.length; j = i++){
			var a = loop[j].point, b = loop[i].point;
			if((a[1] > point[1]) !== (b[1] > point[1]) &&
				point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
		}
		return hit;
	}
	var loops = rings.map(ring => ring.map(point => ({point: point, removed: []})));
	var nesting = loops.map((loop, i) => loops.map((other, j) => i !== j && inside(loop[0].point, other)));
	loops.forEach(loop => {
		// Keep each ring's start and check the whole replaced chain to bound cumulative error.
		loop.slice(1).forEach(vertex => {
			var index = loop.indexOf(vertex);
			if(loop.length <= 3) return;
			var previous = loop[index - 1], next = loop[(index + 1) % loop.length];
			var chain = previous.removed.concat([vertex.point], vertex.removed);
			if(chain.some(point => chordDistance(point, previous.point, next.point) > outlineTolerance)) return;
			if(loops.some(other => other.some((start, edge) => {
				var end = other[(edge + 1) % other.length];
				var adjacent = [previous, vertex, next];
				return !adjacent.includes(start) && !adjacent.includes(end) &&
					touches(previous.point, next.point, start.point, end.point);
			}))) return;
			loop.splice(index, 1);
			if(!loops.every((a, i) => loops.every((b, j) => i === j || inside(a[0].point, b) === nesting[i][j]))){
				loop.splice(index, 0, vertex);
				return;
			}
			previous.removed = chain;
		});
	});
	return loops.map(loop => loop.map(vertex => vertex.point));
}
function sampleCADContours(commands, pathId){
	var rings = [];
	commands.forEach(function(command){
		if(command[0] === "M") rings.push([]);
		rings[rings.length - 1].push(command);
	});
	if(pathId === "lettering"){
		// Trim the crossing of the first and last straight edges of the C.
		// The artwork is unchanged. Only the CAD representation loses the tiny lobe.
		var ring = rings[7], last = ring.length - 1;
		var crossing = [132.47439062499998, 30.263003125000015];
		var firstEnd = ring[1].slice(5);
		var lastStart = ring[last - 1].slice(5);
		ring[0] = ["M"].concat(crossing);
		ring[1] = ["C"].concat(crossing, firstEnd, firstEnd);
		ring[last] = ["C"].concat(lastStart, crossing, crossing);

		// Round off the explicit h-.01 in the CAD profile only. Its neighbors
		// meet at the midpoint of that segment; the SVG artwork stays intact.
		var detail = rings[10], incoming = detail[236].slice(), shortEdge = detail[237];
		if(Math.abs(incoming[5] - 94.21) > 1e-8 || Math.abs(shortEdge[5] - 94.20) > 1e-8 ||
			Math.abs(incoming[6] - 40.34) > 1e-8 || incoming[6] !== shortEdge[6]){
			throw new Error("Logo CAD: unexpected SVG lettering detail");
		}
		var midpointX = (incoming[5] + shortEdge[5]) / 2;
		incoming[3] = incoming[5] = midpointX;
		incoming[4] = incoming[6];
		detail[236] = incoming;
		detail.splice(237, 1);
	}
	var sampled = rings.map(function(ring){
		var pen = ring[0].slice(1), points = [pen];
		for(var i = 1; i < ring.length; i++){
			var command = ring[i], end = command.slice(5);
			if(command[1] !== pen[0] || command[2] !== pen[1] || command[3] !== pen[0] ||
				command[4] !== pen[1] || end[0] !== pen[0] || end[1] !== pen[1]){
				sampleCubic(points, pen, command.slice(1, 3), command.slice(3, 5), end);
			}
			pen = end;
		}
		if(pen[0] === points[0][0] && pen[1] === points[0][1]) points.pop();
		return points;
	});
	return simplifyCADRings(sampled);
}
function freezeRows(rows){
	return Object.freeze(rows.map(function(row){ return Object.freeze(row.slice()); }));
}
THREE.ScholafabraLogoGeometry = function( size, height, segments, bevelEnabled, bevelThickness, bevelSize, bevelSegments, heightSegments, showPittogramma, showLettering, logoGenerator) {

	THREE.Geometry.call( this );
	console.warn("[LogoRepair] ScholafabraLogoGeometry pipeline active");

	this.type = 'ScholafabraLogoGeometry';

	this.parameters = {
		size: parseFloat(size),
		height : parseFloat(height),
		segments: parseFloat(segments),
		bevelEnabled : bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments),
		heightSegments : parseFloat(heightSegments),
		showPittogramma: showPittogramma !== undefined ? showPittogramma : true,
		showLettering: showLettering !== undefined ? showLettering : true
	};

	if(logoGenerator === cadGenerator) this.parameters.logoGenerator = cadGenerator;
	var useCAD = logoGenerator === cadGenerator && !bevelEnabled;
	var profileCache = useCAD ? sourceTriangulations.cad : sourceTriangulations.legacy;

	// SVG del logo Scholafabra
	var svgString = '<?xml version="1.0" encoding="UTF-8"?>' +
		'<svg id="svg1" xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 259.23 122.03">' +
		'<path id="lettering" class="st0" d="M229.46,41.78h4.34l-2.15-5.02-2.47-5.77h0s-4.62,10.79-4.62,10.79l-1.53,3.57-.08.18-1.5,3.46-.89,2.06h-4.68l.93-2.06,5.22-11.61.92-2.04,4.02-8.93h4.51l11.14,24.63h-4.85l-2.44-5.7h-7.43l1.56-3.57M243.95,56.58l1.81,4.03,5.79,12.9,4.85,10.8h-6.72l-2.49-5.92h-7.88l2.01-4.88h3.86l-4.39-10.57-4.39,10.57-2.04,4.88-2.47,5.92h-6.58l4.8-10.8,5.74-12.9,1.79-4.03h6.32M198.96,26.42v20.78h12.9v3.86h-17.46v-24.63h4.56M189.72,36.73l.08.65.05.66.02.67-.02.67-.05.66-.08.65-.11.64-.14.63-.17.61-.2.6h0s-.23.58-.23.58l-.26.56-.28.55-.21.37-.09.16-.33.51-.12.17-.23.32-.38.48-.41.46-.43.45-.45.42-.47.4-.49.37h-.02s-.5.34-.5.34l-.54.32-.56.29-.58.27-.6.25-.35.13-.36.12-.36.11-.37.1-.37.09-.37.08-.38.07-.38.06v-4.11h0s.15-.03.15-.03l.14-.03.14-.04.14-.04.14-.05.13-.05.13-.05.13-.05.39-.17.37-.18.36-.2.21-.13.14-.09.33-.23.32-.25.11-.1.2-.17.29-.28.28-.29.27-.31.25-.33.24-.34.22-.35.1-.18.11-.19.19-.38.17-.39.15-.4.13-.41.11-.42.09-.43.07-.44.05-.45.03-.46v-.47s0-.47,0-.47l-.03-.46-.05-.43v-.02s-.07-.44-.07-.44l-.09-.43-.11-.42-.13-.41-.15-.4-.17-.39-.18-.38v-.02s-.2-.35-.2-.35l-.22-.35-.24-.34-.25-.33-.27-.31-.29-.29-.3-.28-.22-.18-.1-.08-.32-.25-.21-.15-.12-.09-.35-.22-.36-.2-.37-.18-.39-.17-.4-.15-.41-.13-.41-.11-.43-.09-.43-.07-.44-.05-.45.03h-.46s-.14,0-.14,0h-.32s-.45.03-.45.03l-.44.05-.43.07-.43.09-.42.11-.41.13-.41.15-.39.17-.38.18-.36.2-.35.22-.12.08-.22.15-.33.25-.31.27-.04.04-.26.25-.29.3-.27.31-.26.32-.24.34-.22.35-.18.31-.03.05-.19.37-.18.39-.16.4-.14.41-.12.42-.1.43-.07.44-.05.45-.03.45v.46s0,.46,0,.46l.03.45.05.45.07.44.1.43.12.42.14.41.16.4.18.39.19.37.13.22.08.14.22.35.24.34.25.32.27.31.28.3.26.25.04.04.31.27.32.25.34.24.14.09.21.13.37.2.38.18.4.17.15.05.15.05.15.05.15.05.15.05.15.04.16.04.16.03h0v4.11l-.4-.07-.39-.08-.39-.09-.39-.09-.38-.1-.37-.11-.37-.12-.36-.13-.61-.25-.58-.27-.56-.29-.54-.32-.5-.33h-.02s-.5-.38-.5-.38l-.48-.4-.46-.42-.43-.44-.41-.46-.39-.48-.24-.33-.12-.16-.34-.52-.27-.47-.03-.06-.28-.55-.26-.57-.23-.58h0s-.2-.6-.2-.6l-.17-.61-.14-.62-.11-.63-.08-.65-.05-.66-.02-.67.02-.67.05-.66v-.03s.08-.62.08-.62l.11-.64.14-.62.17-.61.2-.6.23-.58.26-.58.28-.55.03-.06.27-.47.31-.46.03-.05.36-.49.39-.47.41-.45.43-.43.46-.41.48-.39.5-.37.52-.35.54-.32.56-.3.55-.26h.03s.6-.26.6-.26l.62-.23.63-.2.65-.17.66-.13.67-.1.68-.07.7-.05h.56s.14-.01.14-.01h.71s.69.06.69.06l.68.07.67.1.65.13.64.16.63.19.61.22.39.16.21.09.58.27.55.29.53.32.51.34.5.37.47.39.46.41.43.43.4.45.38.47.36.49.07.1.27.41.1.17.21.36.28.55.26.58.23.59.2.6.17.62.14.63.11.64M219.64,59.97l.54.63.11.13.55.82.45.89.35.95.25,1.01.15,1.07.04.93v.2s-.01.76-.01.76l-.07.74-.11.71-.16.69-.21.66-.25.63-.3.6-.35.57-.18.24-.21.29-.43.51-.46.48-.5.45-.54.41-.58.38-.61.34-.65.31.03.03h-.03l.16.23,5.67,8.19.35.5h-6.89l-.35-.5-3.29-4.75-1.74-2.51h-1.25v-5.1h.6l.7-.02.66-.06.27-.04.35-.06.58-.14.53-.18.49-.22.44-.26.4-.3.35-.33.3-.37.26-.4.21-.43.17-.46.12-.5.07-.52.02-.56v-.2s-.02-.35-.02-.35l-.07-.52-.12-.49-.17-.46-.21-.43-.26-.39-.3-.36-.35-.33-.39-.29-.44-.25-.48-.22-.53-.18-.57-.14-.36-.06-.26-.04-.67-.06-.71-.02h-5.19v22.51h-6.46v-27.72h11.85l1.41.04,1.33.12,1.24.21,1.17.29,1.08.37,1,.46.92.54.84.63.75.7M191.07,60.25l.21.36.16.28.29.67.21.71.12.75.04.79-.02.53-.05.52-.09.5-.12.48-.15.46-.05.12-.14.33-.22.43-.25.41-.25.34-.27.33-.29.31-.31.29-.33.27-.26.19-.1.07-.38.24-.22.12-.09.05-.06.03h-.02s0,.01,0,.01h0s.1.03.1.03l.09.03.1.03.09.03.09.04.18.07.09.04h.06l.26.12.23.11.46.25.16.1.27.17.4.3h0s.38.33.38.33l.35.35.3.34.03.03.3.4.27.43.23.45.2.48.16.5.12.52.09.54.05.57.02.6-.04.87-.07.42-.06.4-.22.77-.31.72-.39.67-.48.62-.57.57-.66.52-.74.47-.82.41-.91.35-.12.03-.88.25-.15.03-.92.19-1.16.16-1.24.1-1.33.03h-14.34v-27.72h6.38v22.9h8.11s.56-.05.56-.05l.52-.06.49-.09.45-.11.42-.14.38-.17.35-.2.31-.22.27-.25.13-.17.09-.11.18-.3.14-.33.1-.37.06-.4.02-.43-.02-.43-.06-.4-.04-.13-.07-.24-.14-.34-.18-.31-.22-.28-.27-.25-.31-.22-.35-.19-.38-.16-.42-.14-.45-.12-.49-.09-.52-.07-.56-.04h-.27s-.33-.01-.33-.01h-2.95v-4.68h2.35s.53-.05.53-.05l.5-.07.46-.09.43-.12.39-.14.36-.16.33-.19.29-.22.25-.24.22-.27v-.02s.18-.28.18-.28l.14-.32.1-.35.06-.37.02-.4-.02-.4-.06-.37-.1-.35-.02-.05-.11-.27-.18-.29-.22-.27-.25-.24-.29-.22-.33-.19-.36-.16-.39-.14-.43-.11-.46-.09h-.1s-.39-.06-.39-.06l-.53-.04h-.57s-1.79-.01-1.79-.01v-4.82h2.58l1.27.03,1.18.1,1.1.16,1.02.22.94.28.86.34.13.07.65.33.7.46.62.51.54.55.45.59M158.83,26.42v24.63h-4.54v-10.54h-12.76v10.54h-4.56v-24.63h4.56v10.18h12.76v-10.18h4.54M132.52,30.22l-2.45,2.31-.5.47-.35-.35-.35-.33-.37-.3-.38-.28-.24-.16-.14-.1-.39-.24-.4-.21-.41-.19-.42-.16-.42-.14-.43-.12-.43-.1-.44-.08-.14-.02-.32-.04-.47-.04h-.48s-.48,0-.48,0l-.47.03-.46.05-.45.07-.44.09-.43.11-.42.13-.41.15-.4.17-.38.18-.22.12-.15.08-.35.22-.08.06-.26.18-.33.25-.31.26-.3.28-.29.29-.27.31-.26.33-.24.34-.22.35-.18.32-.03.05-.19.38-.18.39-.16.4-.14.41-.12.42-.1.43-.07.43h0s-.05.46-.05.46l-.03.46v.47s0,.47,0,.47l.03.46.05.45.07.44.1.43.12.42.14.41.16.4.18.39.19.38.09.16.11.2.22.35.24.34.26.33.27.31.29.29.3.28.31.26.33.25.34.23.09.06.26.16.15.08.22.12.38.18.4.17.41.15.42.13.43.11.44.09.45.07.46.05.46.03h.46s.46,0,.46,0l.46-.03.34-.04h.11s.45-.09.45-.09l.44-.1.43-.12.43-.14.42-.17.41-.19.4-.22.39-.24.38-.26.38-.29.37-.31.35-.34.35-.36.02.02.04.04.13.12.31.29,2.45,2.31-.45.49-.47.46-.49.43-.51.4-.53.37h0s-.56.34-.56.34l-.59.31-.62.28-.63.25-.65.21-.67.18-.68.15-.7.11-.69.08h-.03s-.74.05-.74.05l-.76.02h-.71s-.69-.06-.69-.06l-.68-.07-.66-.1-.65-.13-.63-.16-.26-.08-.36-.11-.6-.22-.03.06-.59-.25-.29-.14-.28-.13-.55-.29-.53-.32-.51-.34-.1-.07-.4-.3-.47-.4-.46-.42-.43-.45-.22-.26-.18-.2-.38-.48-.36-.49-.33-.51-.31-.53-.28-.55-.26-.56-.23-.58-.03-.08-.17-.51-.17-.61-.14-.62-.11-.64-.08-.66-.05-.67-.02-.69.02-.69.05-.67v-.03s.08-.63.08-.63l.11-.64.14-.62.17-.61.2-.6.23-.58.26-.56.28-.55.31-.53.32-.49.02-.03.36-.49.39-.48.17-.19.24-.27.43-.45.46-.42.48-.4.5-.37.52-.34.54-.32.56-.29.57-.27.59-.25.6-.22.33-.1.29-.09.63-.16.65-.13.66-.1.68-.07.69-.05h.71s.75,0,.75,0l.73.05h.02s.7.09.7.09l.7.12.68.15.67.18.65.21.63.24.62.28.59.31.56.34h0s.53.37.53.37l.51.4.49.43.47.46.45.49M151.63,56.58l1.66,3.72.14.31,7.96,17.77,2.44,5.45.21.48h-6.72l-.2-.48-2.27-5.45h-7.91l2.01-4.88h3.86l-4.39-10.57-4.39,10.57-2.01,4.88-2.29,5.45-.2.48h-6.58l.21-.48,2.42-5.45,2.17-4.88,5.74-12.9,1.79-4.03h6.35M131.3,74.21h-12.78v10.09h-6.46v-27.72h20.95v5.16h-14.49v7.31h12.78v5.16M105.39,28.29l-.16.39-1.18,2.9-.1.26-.41-.25h-.02s-.4-.23-.4-.23l-.42-.21-.43-.19-.43-.17-.43-.16-.37-.12-.06-.02-.44-.12-.43-.11-.43-.1-.43-.08-.42-.07-.42-.05-.41-.04-.41-.02h-.41s-.46,0-.46,0l-.44.02-.41.03-.39.05-.24.04-.14.02-.35.08-.33.09-.31.11-.29.12-.27.13-.25.14-.22.15-.21.16-.18.16-.17.18-.15.19-.02.03-.11.16-.11.2-.09.2-.08.2-.06.21-.04.22-.02.22v.23s0,.28,0,.28l.04.26.06.25.09.23.11.22v.02s.14.19.14.19l.16.19.19.18.2.17.22.16.24.15.25.14.27.13.28.12.3.11.31.1.32.1.21.06.13.04.35.1.35.09.36.09.37.09.27.06.11.03.39.09.39.09.39.09.39.1.37.1h.02s.39.11.39.11l.17.05.61.17.38.12.35.11h.03s.38.14.38.14l.37.14.36.15.35.16.34.16.34.18.2.11.13.07h-.01s-.02.03-.02.03l.32.2.3.22.28.23.27.25.25.26.19.22.05.06.22.29.21.3.19.32.16.34.14.36.11.38.09.41.06.43h0s.04.45.04.45v.48s0,.48,0,.48l-.05.48-.09.47-.12.46-.03.1-.12.35-.18.44-.22.43-.25.42-.28.41-.32.38-.36.36-.12.11-.27.23-.43.32-.47.3-.5.28-.54.26-.57.23-.61.2-.65.17-.68.14-.72.11-.75.08-.79.05-.82.02h-.72s-.51-.04-.51-.04h-.2s-.7-.08-.7-.08l-.69-.09-.68-.12-.67-.14-.67-.16-.66-.19-.63-.21-.6-.23-.57-.24-.54-.26-.51-.27-.48-.29-.11-.08-.33-.23-.41-.32,1.56-3.48.03-.06.38.28.4.27.29.18.14.08.45.25.47.24.49.22.51.21.53.2.55.18.55.16.56.13.56.1.56.09.45.05h.12s.57.05.57.05h.57s.48,0,.48,0l.45-.02.43-.03.29-.03h.12s.38-.07.38-.07l.36-.07.33-.09.31-.1.29-.11.27-.12.25-.13.23-.14.21-.14.15-.13.04-.03.17-.16.1-.12.05-.06.13-.18.11-.19.1-.2.08-.2.06-.21.05-.21.03-.22v-.23s0-.28,0-.28l-.04-.26-.07-.25-.09-.23-.1-.18-.02-.04-.14-.2-.16-.19-.19-.18-.1-.08-.11-.09-.23-.16-.24-.14-.26-.14-.27-.13-.29-.12-.3-.12-.31-.11-.33-.1-.34-.09-.23-.07-.11-.03-.35-.09-.36-.09-.37-.09-.38-.09-.39-.09-.79-.18-.16-.04-.24-.06-.39-.1-.39-.1h-.01s-.38-.11-.38-.11l-.39-.12-.39-.12-.39-.13-.38-.14-.37-.14-.36-.15-.35-.16-.34-.17-.34-.18-.33-.19-.32-.19-.3-.21-.12-.09-.17-.13-.27-.24-.25-.26-.16-.18-.08-.1-.22-.29-.21-.31-.19-.33-.16-.35-.14-.37-.11-.39-.09-.41-.06-.44-.04-.46v-.49s0-.5,0-.5l.05-.49.09-.48.1-.41v-.06s.17-.46.17-.46l.18-.45.22-.43.25-.42.28-.41.32-.38.35-.36.12-.1.27-.24.43-.32.46-.3.5-.28.53-.26.57-.23.61-.2.65-.17.68-.14.72-.11.4-.04.35-.04.79-.05.82-.02h.55s.55.04.55.04l.55.05.55.06.55.08.55.1.54.11h0s.54.13.54.13l.53.15.52.16.5.18.48.19.46.21.45.23.43.24.41.26"/>' +
		'<path id="pittogramma" class="st0" d="M49.91,3.21l.77.64.67.75.55.84.42.92,2.76,6.93,3.05,7.68,6.18,15.54,9.23,23.22.45,1.13,2.91,7.31,2.05,5.16,4.93,12.42-1.08,6.83,6.26,25.74-8.09-14.16-5.06-8.86-5.47-4.22-7.03-17.65-.04-.09-2.05-5.16-2.91-7.31-.45-1.13-4.04-10.15,1.29-1.01,1.16-1.15,1.02-1.29.86-1.4.69-1.51.51-1.6.32-1.67.11-1.74-.17-1.71-.11-1.09-.81-2.6-1.28-2.36-1.7-2.05-2.05-1.69-2.36-1.28-2.6-.81-2.79-.28-2.79.28-2.6.81-2.36,1.28-.96.79-1.09.9-1.69,2.05-1.28,2.36-.81,2.6-.28,2.79.11,1.74.32,1.67.51,1.6.69,1.51.86,1.4,1.02,1.29,1.16,1.15.49.38.8.63-.8,2.01-3.24,8.13-12.48,31.35-5.47,4.22-5.06,8.86-8.09,14.16,6.26-25.74-1.08-6.83,10.36-26.02,7.74-19.45,2.16-5.43,8.9-22.35,2.45-6.15.42-.92.55-.84.67-.75.77-.64.86-.52.94-.39,1.01-.24,1.06-.09,1.06.09,1.01.24.8.33.14.06.86.52Z"/>' +
		'</svg>';

	// Determina quali path includere
	// Se nessuno è selezionato, mostra solo il pittogramma
	var includePittogramma = this.parameters.showPittogramma || (!this.parameters.showPittogramma && !this.parameters.showLettering);
	var includeLettering = this.parameters.showLettering;

	// Parsa l'SVG usando DOMParser
	if (!sourcePaths) {
		var svgDoc = new DOMParser().parseFromString(svgString, 'image/svg+xml');
		sourcePaths = Object.freeze(Array.prototype.map.call(svgDoc.querySelectorAll('path'), function(path){
			return Object.freeze({ id: path.getAttribute('id') || '', data: path.getAttribute('d') || '' });
		}));
	}

	var extrudeSettings = {
		steps: parseFloat(heightSegments),
		depth: parseFloat(height),
		bevelEnabled: bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments)
	};

	// Scala per normalizzare il viewBox (259.23 x 122.03) a size
	var scaleFactor = this.parameters.size / 259.23; // Usa la larghezza come riferimento

	// Funzione helper per convertire path SVG in THREE.Shape
	// Usa un parser più robusto che gestisce comandi relativi/assoluti e curve complesse
	// scaleFactor: fattore di scala da applicare ai punti (default: 1)
	var svgPathToShape = function(pathData, scaleFactor) {
		if (!pathData || pathData.length === 0) return null;
		if (scaleFactor === undefined) scaleFactor = 1;
		
		var shape = new THREE.Shape();
		var currentX = 0, currentY = 0;
		var startX = 0, startY = 0;
		var lastControlX = 0, lastControlY = 0;
		
		// Normalizza il path: rimuovi spazi extra e separa i comandi
		pathData = pathData.replace(/([MLCZmlcz])/g, ' $1 ').replace(/\s+/g, ' ').trim();
		
		// Parsa i comandi
		var tokens = pathData.split(/\s+/);
		var i = 0;
		
		while (i < tokens.length) {
			var cmd = tokens[i];
			if (!cmd) {
				i++;
				continue;
			}
			
			var type = cmd[0].toUpperCase();
			var isRelative = (cmd[0] === cmd[0].toLowerCase());
			
			// Estrai coordinate
			var coords = [];
			i++;
			while (i < tokens.length && !/[MLCZmlcz]/.test(tokens[i])) {
				var num = parseFloat(tokens[i]);
				if (!isNaN(num)) {
					coords.push(num);
				}
				i++;
			}
			
			if (type === 'M') {
				// Move to
				if (coords.length >= 2) {
					if (isRelative) {
						currentX += coords[0];
						currentY += coords[1];
					} else {
						currentX = coords[0];
						currentY = coords[1];
					}
					startX = currentX * scaleFactor;
					startY = currentY * scaleFactor;
					shape.moveTo(startX, startY);
					
					// Gestisci coordinate multiple (linee implicite)
					for (var j = 2; j < coords.length; j += 2) {
						if (isRelative) {
							currentX += coords[j];
							currentY += coords[j + 1];
						} else {
							currentX = coords[j];
							currentY = coords[j + 1];
						}
						shape.lineTo(currentX * scaleFactor, currentY * scaleFactor);
					}
				}
			} else if (type === 'L') {
				// Line to
				for (var j = 0; j < coords.length; j += 2) {
					if (isRelative) {
						currentX += coords[j];
						currentY += coords[j + 1];
					} else {
						currentX = coords[j];
						currentY = coords[j + 1];
					}
					shape.lineTo(currentX * scaleFactor, currentY * scaleFactor);
				}
			} else if (type === 'C') {
				// Cubic Bezier curve
				for (var j = 0; j < coords.length; j += 6) {
					var cp1x, cp1y, cp2x, cp2y, endx, endy;
					if (isRelative) {
						cp1x = currentX + coords[j];
						cp1y = currentY + coords[j + 1];
						cp2x = currentX + coords[j + 2];
						cp2y = currentY + coords[j + 3];
						endx = currentX + coords[j + 4];
						endy = currentY + coords[j + 5];
					} else {
						cp1x = coords[j];
						cp1y = coords[j + 1];
						cp2x = coords[j + 2];
						cp2y = coords[j + 3];
						endx = coords[j + 4];
						endy = coords[j + 5];
					}
					shape.bezierCurveTo(
						cp1x * scaleFactor, cp1y * scaleFactor,
						cp2x * scaleFactor, cp2y * scaleFactor,
						endx * scaleFactor, endy * scaleFactor
					);
					lastControlX = cp2x;
					lastControlY = cp2y;
					currentX = endx;
					currentY = endy;
				}
			} else if (type === 'S') {
				// Smooth cubic Bezier (continua da ultimo punto di controllo)
				for (var j = 0; j < coords.length; j += 4) {
					var cp2x, cp2y, endx, endy;
					// Il primo punto di controllo è il riflesso dell'ultimo
					var cp1x = 2 * currentX - lastControlX;
					var cp1y = 2 * currentY - lastControlY;
					
					if (isRelative) {
						cp2x = currentX + coords[j];
						cp2y = currentY + coords[j + 1];
						endx = currentX + coords[j + 2];
						endy = currentY + coords[j + 3];
					} else {
						cp2x = coords[j];
						cp2y = coords[j + 1];
						endx = coords[j + 2];
						endy = coords[j + 3];
					}
					shape.bezierCurveTo(
						cp1x * scaleFactor, cp1y * scaleFactor,
						cp2x * scaleFactor, cp2y * scaleFactor,
						endx * scaleFactor, endy * scaleFactor
					);
					lastControlX = cp2x;
					lastControlY = cp2y;
					currentX = endx;
					currentY = endy;
				}
			} else if (type === 'Z' || type === 'z') {
				// Close path
				shape.lineTo(startX, startY);
				currentX = startX / scaleFactor;
				currentY = startY / scaleFactor;
			}
		}
		
		return shape;
	};

	// Trova tutti i path nell'SVG
	var paths = sourcePaths;

	// Costruisce shape con fori dalle triangolazioni di svgMesh3d
	var buildShapesFromTriangulation = function(triangulation, scaleFactor) {
		var edgeCount = {};
		_.each(triangulation.cells, function(face) {
			for (var f = 0; f < face.length; f++) {
				var v1 = face[f];
				var v2 = face[(f + 1) % face.length];
				var edgeKey = v1 < v2 ? v1 + ',' + v2 : v2 + ',' + v1;
				edgeCount[edgeKey] = (edgeCount[edgeKey] || 0) + 1;
			}
		});

		var boundaryEdges = [];
		for (var edgeKey in edgeCount) {
			if (edgeCount[edgeKey] === 1) {
				var parts = edgeKey.split(',');
				boundaryEdges.push([parseInt(parts[0]), parseInt(parts[1])]);
			}
		}

		if (boundaryEdges.length === 0) return [];

		var adjacency = {};
		for (var e = 0; e < boundaryEdges.length; e++) {
			var a = boundaryEdges[e][0];
			var b = boundaryEdges[e][1];
			adjacency[a] = adjacency[a] || [];
			adjacency[b] = adjacency[b] || [];
			adjacency[a].push(b);
			adjacency[b].push(a);
		}

		var used = {};
		var loops = [];
		for (var iEdge = 0; iEdge < boundaryEdges.length; iEdge++) {
			var edge = boundaryEdges[iEdge];
			var key = edge[0] < edge[1] ? edge[0] + ',' + edge[1] : edge[1] + ',' + edge[0];
			if (used[key]) continue;

			var loop = [edge[0]];
			var start = edge[0];
			var prev = edge[0];
			var curr = edge[1];
			var safety = boundaryEdges.length * 2;
			while (safety-- > 0) {
				loop.push(curr);
				var edgeKey2 = prev < curr ? prev + ',' + curr : curr + ',' + prev;
				used[edgeKey2] = true;
				if (curr === start) break;

				var neighbors = adjacency[curr] || [];
				var next = null;
				for (var n = 0; n < neighbors.length; n++) {
					if (neighbors[n] === prev) continue;
					var candidateKey = curr < neighbors[n] ? curr + ',' + neighbors[n] : neighbors[n] + ',' + curr;
					if (!used[candidateKey]) {
						next = neighbors[n];
						break;
					}
				}
				if (next === null) {
					for (var n2 = 0; n2 < neighbors.length; n2++) {
						if (neighbors[n2] !== prev) {
							next = neighbors[n2];
							break;
						}
					}
				}
				if (next === null) break;
				prev = curr;
				curr = next;
			}

			if (loop.length > 2 && curr === start) {
				loops.push(loop);
			}
		}

		if (loops.length === 0) return [];

		var outerContours = [];
		var holeContours = [];
		for (var l = 0; l < loops.length; l++) {
			var loopPoints = [];
			for (var p = 0; p < loops[l].length; p++) {
				var pos = triangulation.positions[loops[l][p]];
				loopPoints.push(new THREE.Vector2(
					pos[0] * scaleFactor,
					-pos[1] * scaleFactor
				));
			}

			if (loopPoints.length > 1) {
				var first = loopPoints[0];
				var last = loopPoints[loopPoints.length - 1];
				if (first.x === last.x && first.y === last.y) {
					loopPoints.pop();
				}
			}

			if (loopPoints.length < 3) continue;

			if (THREE.ShapeUtils.isClockWise(loopPoints)) {
				outerContours.push(loopPoints);
			} else {
				holeContours.push(loopPoints);
			}
		}

		if (outerContours.length === 0 && holeContours.length > 0) {
			for (var hc = 0; hc < holeContours.length; hc++) {
				holeContours[hc].reverse();
				outerContours.push(holeContours[hc]);
			}
			holeContours = [];
		}

		var pointInPolygon = function(point, polygon) {
			var inside = false;
			for (var i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
				var xi = polygon[i].x, yi = polygon[i].y;
				var xj = polygon[j].x, yj = polygon[j].y;
				var intersect = ((yi > point.y) !== (yj > point.y)) &&
					(point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
				if (intersect) inside = !inside;
			}
			return inside;
		};

		var outerShapes = outerContours.map(function(points) {
			return { points: points, holes: [] };
		});

		for (var h = 0; h < holeContours.length; h++) {
			var hole = holeContours[h];
			var holePoint = hole[0];
			var bestOuter = null;
			var bestArea = Infinity;
			for (var o = 0; o < outerShapes.length; o++) {
				if (pointInPolygon(holePoint, outerShapes[o].points)) {
					var area = Math.abs(THREE.ShapeUtils.area(outerShapes[o].points));
					if (area < bestArea) {
						bestArea = area;
						bestOuter = outerShapes[o];
					}
				}
			}
			if (bestOuter) {
				bestOuter.holes.push(hole);
			} else {
				outerShapes.push({ points: hole, holes: [] });
			}
		}

		var shapes = [];
		for (var s = 0; s < outerShapes.length; s++) {
			var outer = outerShapes[s];
			var shape = new THREE.Shape(outer.points);
			for (var hh = 0; hh < outer.holes.length; hh++) {
				shape.holes.push(new THREE.Path(outer.holes[hh]));
			}
			shapes.push(shape);
		}

		return shapes;
	};

	// Estrusione robusta direttamente dalla triangolazione 2D.
	// Evita seam/edge non-manifold che a volte compaiono in ExtrudeGeometry
	// quando il logo viene ricostruito da shape complesse.
	var buildSolidFromTriangulation = function(triangulation, scaleFactor, depth) {
		if (!triangulation || !triangulation.positions || !triangulation.cells) return null;

		var positions = triangulation.positions;
		var cells = triangulation.cells;
		if (!positions.length || !cells.length) return null;

		var geometry = new THREE.Geometry();
		geometry.faceVertexUvs = geometry.faceVertexUvs || [[]];
		geometry.faceVertexUvs[0] = [];
		var vertexCount = positions.length;
		var xy = new Array(vertexCount);
		var uvA = new THREE.Vector2(0, 0);
		var uvB = new THREE.Vector2(1, 0);
		var uvC = new THREE.Vector2(0, 1);
		var pushUv = function() {
			geometry.faceVertexUvs[0].push([uvA.clone(), uvB.clone(), uvC.clone()]);
		};

		for (var iPos = 0; iPos < vertexCount; iPos++) {
			var px = positions[iPos][0] * scaleFactor;
			var py = -positions[iPos][1] * scaleFactor;
			xy[iPos] = { x: px, y: py };
			// Bottom
			geometry.vertices.push(new THREE.Vector3(px, py, 0));
		}
		for (var iTop = 0; iTop < vertexCount; iTop++) {
			// Top
			geometry.vertices.push(new THREE.Vector3(xy[iTop].x, xy[iTop].y, depth));
		}

		var edgeUse = {};
		var markDirectedEdge = function(a, b) {
			var key = a < b ? a + ',' + b : b + ',' + a;
			var rec = edgeUse[key];
			if (!rec) {
				edgeUse[key] = { count: 1, a: a, b: b };
				return;
			}
			rec.count += 1;
			// Non boundary edge.
			rec.a = -1;
			rec.b = -1;
		};

		for (var iCell = 0; iCell < cells.length; iCell++) {
			var face = cells[iCell];
			if (!face || face.length < 3) continue;

			var a = face[0] | 0;
			var b = face[1] | 0;
			var c = face[2] | 0;
			if (a === b || b === c || c === a) continue;
			if (a < 0 || b < 0 || c < 0 || a >= vertexCount || b >= vertexCount || c >= vertexCount) continue;

			// Forza winding CCW sul piano XY per top Z+.
			var ax = xy[a].x, ay = xy[a].y;
			var bx = xy[b].x, by = xy[b].y;
			var cx = xy[c].x, cy = xy[c].y;
			var crossZ = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
			if (crossZ < 0) {
				var tmp = b; b = c; c = tmp;
			}

			// Top / bottom caps
			geometry.faces.push(new THREE.Face3(a + vertexCount, b + vertexCount, c + vertexCount));
			pushUv();
			geometry.faces.push(new THREE.Face3(a, c, b));
			pushUv();

			// Boundary detection via directed top edges
			markDirectedEdge(a, b);
			markDirectedEdge(b, c);
			markDirectedEdge(c, a);
		}

		// Side walls from boundary edges
		for (var edgeKey in edgeUse) {
			if (!edgeUse.hasOwnProperty(edgeKey)) continue;
			var edge = edgeUse[edgeKey];
			if (edge.count !== 1) continue;
			if (edge.a < 0 || edge.b < 0) continue;

			var ea = edge.a;
			var eb = edge.b;
			var eat = ea + vertexCount;
			var ebt = eb + vertexCount;

			geometry.faces.push(new THREE.Face3(ea, eb, ebt));
			pushUv();
			geometry.faces.push(new THREE.Face3(ea, ebt, eat));
			pushUv();
		}

		return geometry;
	};
	
	for (var i = 0; i < paths.length; i++) {
		var pathElement = paths[i];
		var pathId = pathElement.id;
		var pathData = pathElement.data;
		
		// Filtra i path in base alle opzioni
		if (pathId === 'pittogramma' && !includePittogramma) continue;
		if (pathId === 'lettering' && !includeLettering) continue;
		
		if (!pathData) continue;
		
		// Usa svgMesh3d come fa l'importazione per convertire il path in shape
		// Rimuovi i comandi Z/z per svgMesh3d
		var pathForMesh = pathData.replace(/[Zz]/g, '');
		
		try {
			var triangulation = profileCache[pathId];
			if (!triangulation) {
				var generatedTriangulation = svgMesh3d(pathForMesh, {
					scale: 1,
					normalize: false,
					// Lettering needs source-index event order before PSLG point
					// creation. Symbol/import defaults keep their existing path.
					sourceOrder: pathId === 'lettering',
					sampleContours: useCAD ? function(commands){ return sampleCADContours(commands, pathId); } : null,
					// Preserve the existing source sampling without simplification.
					simplify: 0
				});
				triangulation = Object.freeze({
					positions: freezeRows(generatedTriangulation.positions),
					cells: freezeRows(generatedTriangulation.cells)
				});
				profileCache[pathId] = triangulation;
			}

			// Percorso principale (bevel OFF): estrusione robusta da triangolazione.
			if (!extrudeSettings.bevelEnabled) {
				var triGeometry = buildSolidFromTriangulation(triangulation, scaleFactor, parseFloat(height));
				if (triGeometry && triGeometry.faces.length > 0) {
					triGeometry.computeFlatVertexNormals();
					triGeometry.computeFaceNormals();
					triGeometry.computeVertexNormals();
					this.merge(triGeometry);
					continue;
				}
			}

			if(useCAD) throw new Error("Logo CAD: missing solid triangulation for " + pathId);

			// Fallback (bevel ON o triangolazione non valida): ricostruzione shape.
			var shapes = buildShapesFromTriangulation(triangulation, scaleFactor);
			if (shapes.length > 0) {
				// Estrudi ogni shape singolarmente per evitare weld accidentali tra componenti.
				for (var si = 0; si < shapes.length; si++) {
					var shapeGeometry = new THREE.ExtrudeGeometry(shapes[si], extrudeSettings);
					shapeGeometry.computeFlatVertexNormals();
					shapeGeometry.computeFaceNormals();
					shapeGeometry.computeVertexNormals();
					this.merge(shapeGeometry);
				}
			}
		} catch (e) {
			if(useCAD) throw e;
			console.error("Errore nel parsing del path SVG con svgMesh3d:", e, pathId);
			// Fallback: usa il parser manuale
			var shape = svgPathToShape(pathData, scaleFactor);
			if (shape) {
				var shapePoints = shape.extractPoints(segments);
				shape = new THREE.Shape(shapePoints.shape);
				var geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
				geometry.computeFlatVertexNormals();
				geometry.computeFaceNormals();
				geometry.computeVertexNormals();
				this.merge(geometry);
			}
		}
	}

	if(useCAD){
		// Map the extrusion axis to -Y exactly. A trigonometric rotation leaves
		// a nonzero Y coefficient on the SVG ordinate, tilting the local caps.
		this.applyMatrix(new THREE.Matrix4().set(
			1, 0, 0, 0,
			0, 0, -1, 0,
			0, 1, 0, 0,
			0, 0, 0, 1
		));
	}else{
		var rotationMatrix = new THREE.Matrix4();
		var quaternion = new THREE.Quaternion();
		var translation = new THREE.Vector3(0,0,0);
		var scale = new THREE.Vector3(1,1,1);

		// Ruota di 90 gradi su X per metterlo in piedi
		quaternion.setFromEuler(new THREE.Euler(
			Math.PI / 2,
			0,
			0,
			"XYZ"
		));

		rotationMatrix.compose(translation, quaternion, scale);
		this.applyMatrix( rotationMatrix );

	}
	this.center();
	// Evita il weld globale tra componenti del logo:
	// su alcuni path SVG genera edge condivisi non-manifold.
	// Manteniamo i vertici separati come estrusi.
	// this.mergeVertices();

	var cleanupDegenerateFaces = function(geometry) {
		// Solo triangoli realmente nulli: soglia molto piccola
		// per non aprire fori sui dettagli sottili del logo.
		// Relative collinearity test: an absolute area cutoff opens small SVG caps.
		var eps = Number.EPSILON * Number.EPSILON;
		var cleanedFaces = [];
		var cleanedUvs = geometry.faceVertexUvs && geometry.faceVertexUvs[0] ? [] : null;
		var defaultUv = [new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(0, 1)];
		for (var i = 0; i < geometry.faces.length; i++) {
			var face = geometry.faces[i];
			if (face.a === face.b || face.b === face.c || face.c === face.a) continue;
			var va = geometry.vertices[face.a];
			var vb = geometry.vertices[face.b];
			var vc = geometry.vertices[face.c];
			if (!va || !vb || !vc) continue;
			if (!isFinite(va.x) || !isFinite(va.y) || !isFinite(va.z) ||
				!isFinite(vb.x) || !isFinite(vb.y) || !isFinite(vb.z) ||
				!isFinite(vc.x) || !isFinite(vc.y) || !isFinite(vc.z)) {
				continue;
			}
			var ab = new THREE.Vector3().subVectors(vb, va);
			var ac = new THREE.Vector3().subVectors(vc, va);
			var cross = new THREE.Vector3().crossVectors(ab, ac);
			if (cross.lengthSq() <= eps * ab.lengthSq() * ac.lengthSq()) continue;
			cleanedFaces.push(face);
			if (cleanedUvs) {
				var srcUv = geometry.faceVertexUvs[0][i];
				if (srcUv && srcUv.length === 3 && srcUv[0] && srcUv[1] && srcUv[2]) {
					cleanedUvs.push(srcUv);
				} else {
					cleanedUvs.push([defaultUv[0].clone(), defaultUv[1].clone(), defaultUv[2].clone()]);
				}
			}
		}
		geometry.faces = cleanedFaces;
		if (cleanedUvs) geometry.faceVertexUvs[0] = cleanedUvs;
	};

	// Ripara edge non-manifold (>2 facce sullo stesso edge).
	// Caso tipico: contorni SVG che si toccano in un punto/edge.
	// Strategia: separa i fan locali attorno all'edge in componenti e
	// sposta lievemente i vertici duplicati delle componenti secondarie.
	var splitNonManifoldVerticalEdges = function(geometry) {
		if (!geometry || !geometry.faces || !geometry.vertices) return;
		if (geometry.faces.length === 0 || geometry.vertices.length === 0) return;

		var faces = geometry.faces;
		var vertices = geometry.vertices;
		var edgeFaces = {};
		var vertexFaces = {};
		var edgeToOther = {};

		var edgeKey = function(a, b) {
			return a < b ? a + "," + b : b + "," + a;
		};

		var addVertexFace = function(v, fi) {
			if (!vertexFaces[v]) vertexFaces[v] = [];
			vertexFaces[v].push(fi);
		};

		for (var fi = 0; fi < faces.length; fi++) {
			var f = faces[fi];
			var a = f.a, b = f.b, c = f.c;
			addVertexFace(a, fi);
			addVertexFace(b, fi);
			addVertexFace(c, fi);
			var e1 = edgeKey(a, b), e2 = edgeKey(b, c), e3 = edgeKey(c, a);
			(edgeFaces[e1] = edgeFaces[e1] || []).push(fi);
			(edgeFaces[e2] = edgeFaces[e2] || []).push(fi);
			(edgeFaces[e3] = edgeFaces[e3] || []).push(fi);
		}

		var nonManifoldEdges = [];
		var over2Edges = 0;
		for (var ek in edgeFaces) {
			if (!edgeFaces.hasOwnProperty(ek)) continue;
			var list = edgeFaces[ek];
			if (!list || list.length <= 2) continue;
			over2Edges++;
			var parts = ek.split(",");
			var va = parseInt(parts[0], 10);
			var vb = parseInt(parts[1], 10);
			var p1 = vertices[va];
			var p2 = vertices[vb];
			if (!p1 || !p2) continue;
			nonManifoldEdges.push({ a: va, b: vb, faces: list.slice() });
		}
		if (nonManifoldEdges.length === 0) {
			console.warn("[LogoRepair] split non-manifold scan", {
				over2Edges: over2Edges,
				candidateEdges: 0,
				splitComponents: 0
			});
			return;
		}

		var getOtherVertex = function(face, vA, vB) {
			if (face.a !== vA && face.a !== vB) return face.a;
			if (face.b !== vA && face.b !== vB) return face.b;
			return face.c;
		};

		var totalMoved = 0;
		for (var nmi = 0; nmi < nonManifoldEdges.length; nmi++) {
			var nm = nonManifoldEdges[nmi];
			var vA = nm.a, vB = nm.b;

			var incidentMap = {};
			var incident = [];
			var vaFaces = vertexFaces[vA] || [];
			var vbFaces = vertexFaces[vB] || [];
			for (var ia = 0; ia < vaFaces.length; ia++) {
				var fida = vaFaces[ia];
				if (!incidentMap[fida]) {
					incidentMap[fida] = true;
					incident.push(fida);
				}
			}
			for (var ib = 0; ib < vbFaces.length; ib++) {
				var fidb = vbFaces[ib];
				if (!incidentMap[fidb]) {
					incidentMap[fidb] = true;
					incident.push(fidb);
				}
			}
			if (incident.length === 0) continue;

			// Componenti locali: connessione tramite edge che include vA o vB,
			// escluso l'edge problematico (vA,vB).
			var incidentSet = {};
			for (var is = 0; is < incident.length; is++) incidentSet[incident[is]] = true;
			var adj = {};
			for (var i0 = 0; i0 < incident.length; i0++) adj[incident[i0]] = [];

			for (var i1 = 0; i1 < incident.length; i1++) {
				var f1i = incident[i1];
				var f1 = faces[f1i];
				var f1v = [f1.a, f1.b, f1.c];
				var edges1 = [
					[f1v[0], f1v[1]],
					[f1v[1], f1v[2]],
					[f1v[2], f1v[0]]
				];
				for (var ee = 0; ee < edges1.length; ee++) {
					var ea = edges1[ee][0], eb = edges1[ee][1];
					var hasAorB = (ea === vA || ea === vB || eb === vA || eb === vB);
					if (!hasAorB) continue;
					var isProblemEdge = (ea === vA && eb === vB) || (ea === vB && eb === vA);
					if (isProblemEdge) continue;
					var ek2 = edgeKey(ea, eb);
					var neigh = edgeFaces[ek2] || [];
					for (var nn = 0; nn < neigh.length; nn++) {
						var nf = neigh[nn];
						if (nf !== f1i && incidentSet[nf]) adj[f1i].push(nf);
					}
				}
			}

			var comps = [];
			var seen = {};
			for (var ic = 0; ic < incident.length; ic++) {
				var start = incident[ic];
				if (seen[start]) continue;
				var queue = [start];
				seen[start] = true;
				var comp = [];
				for (var qi = 0; qi < queue.length; qi++) {
					var cur = queue[qi];
					comp.push(cur);
					var nbs = adj[cur] || [];
					for (var nbsi = 0; nbsi < nbs.length; nbsi++) {
						var nxt = nbs[nbsi];
						if (!seen[nxt]) {
							seen[nxt] = true;
							queue.push(nxt);
						}
					}
				}
				comps.push(comp);
			}

			if (comps.length <= 1) {
				// Fallback: anche con una sola componente locale possiamo avere
				// >2 facce sullo stesso edge. Duplichiamo endpoint per le facce extra.
				if (nm.faces.length <= 2) continue;
				var baseAF = vertices[vA];
				var baseBF = vertices[vB];
				if (!baseAF || !baseBF) continue;
				var movedFallback = 0;
				for (var extra = 2; extra < nm.faces.length; extra++) {
					var fidxExtra = nm.faces[extra];
					var fextra = faces[fidxExtra];
					if (!fextra) continue;
					var angF = 0.61803398875 * (extra + 1 + nmi) * Math.PI * 2;
					var dxF = Math.cos(angF) * splitEps;
					var dyF = Math.sin(angF) * splitEps;
					var newAF = vertices.length;
					vertices.push(new THREE.Vector3(baseAF.x + dxF, baseAF.y + dyF, baseAF.z));
					var newBF = vertices.length;
					vertices.push(new THREE.Vector3(baseBF.x + dxF, baseBF.y + dyF, baseBF.z));

					if (fextra.a === vA) fextra.a = newAF;
					else if (fextra.a === vB) fextra.a = newBF;
					if (fextra.b === vA) fextra.b = newAF;
					else if (fextra.b === vB) fextra.b = newBF;
					if (fextra.c === vA) fextra.c = newAF;
					else if (fextra.c === vB) fextra.c = newBF;
					movedFallback++;
				}
				totalMoved += movedFallback;
				if (movedFallback > 0) {
					console.warn("[LogoRepair] split non-manifold edge (fallback)", {
						edge: [vA, vB],
						components: 1,
						splitComponents: movedFallback
					});
				}
				continue;
			}

			// Mantieni invariata la componente del primo face problematico.
			var keepComp = 0;
			var firstNmFace = nm.faces[0];
			for (var ci = 0; ci < comps.length; ci++) {
				for (var cj = 0; cj < comps[ci].length; cj++) {
					if (comps[ci][cj] === firstNmFace) {
						keepComp = ci;
						ci = comps.length;
						break;
					}
				}
			}

			var baseA = vertices[vA];
			var baseB = vertices[vB];
			var splitEps = 3e-4;
			var moved = 0;

			for (var ci2 = 0; ci2 < comps.length; ci2++) {
				if (ci2 === keepComp) continue;
				// Offset piccolo, preferibilmente ortogonale all'edge sul piano XY.
				var eDx = baseB.x - baseA.x;
				var eDy = baseB.y - baseA.y;
				var pDx = -eDy;
				var pDy = eDx;
				var pLen = Math.sqrt(pDx * pDx + pDy * pDy);
				if (pLen < 1e-12) {
					var angle = 0.61803398875 * (ci2 + 1 + nmi) * Math.PI * 2;
					pDx = Math.cos(angle);
					pDy = Math.sin(angle);
					pLen = 1;
				}
				var dx = (pDx / pLen) * splitEps;
				var dy = (pDy / pLen) * splitEps;
				var newA = vertices.length;
				vertices.push(new THREE.Vector3(baseA.x + dx, baseA.y + dy, baseA.z));
				var newB = vertices.length;
				vertices.push(new THREE.Vector3(baseB.x + dx, baseB.y + dy, baseB.z));

				var compFaces = comps[ci2];
				for (var cf = 0; cf < compFaces.length; cf++) {
					var cfi = compFaces[cf];
					var fchg = faces[cfi];
					if (fchg.a === vA) fchg.a = newA;
					else if (fchg.a === vB) fchg.a = newB;
					if (fchg.b === vA) fchg.b = newA;
					else if (fchg.b === vB) fchg.b = newB;
					if (fchg.c === vA) fchg.c = newA;
					else if (fchg.c === vB) fchg.c = newB;
				}
				moved++;
			}
			totalMoved += moved;

			if (moved > 0) {
				console.warn("[LogoRepair] split non-manifold edge", {
					edge: [vA, vB],
					components: comps.length,
					splitComponents: moved
				});
			}
		}
		console.warn("[LogoRepair] split non-manifold scan", {
			over2Edges: over2Edges,
			candidateEdges: nonManifoldEdges.length,
			splitComponents: totalMoved
		});
	};

	// Alcuni componenti del logo possono toccarsi esattamente lungo un edge
	// (stessa coordinata XYZ dell'edge ma indici vertice diversi), e lo slicer
	// li interpreta come non-manifold. Se succede, separiamo i componenti
	// coinvolti con un offset XY microscopico.
	var nudgeCoincidentVerticalEdgesAcrossComponents = function(geometry) {
		if (!geometry || !geometry.faces || !geometry.vertices) return;
		var faces = geometry.faces;
		var vertices = geometry.vertices;
		if (faces.length === 0 || vertices.length === 0) return;

		// 1) Component id per vertice (componenti connesse per indici).
		var vertAdj = {};
		for (var vi = 0; vi < vertices.length; vi++) vertAdj[vi] = [];
		for (var fi = 0; fi < faces.length; fi++) {
			var f = faces[fi];
			var tri = [f.a, f.b, f.c];
			for (var t = 0; t < 3; t++) {
				var a = tri[t];
				var b = tri[(t + 1) % 3];
				vertAdj[a].push(b);
				vertAdj[b].push(a);
			}
		}

		var vertComp = new Array(vertices.length);
		for (var iv = 0; iv < vertices.length; iv++) vertComp[iv] = -1;
		var compCount = 0;
		for (var sv = 0; sv < vertices.length; sv++) {
			if (vertComp[sv] !== -1) continue;
			var queue = [sv];
			vertComp[sv] = compCount;
			for (var qi = 0; qi < queue.length; qi++) {
				var cur = queue[qi];
				var nbs = vertAdj[cur] || [];
				for (var ni = 0; ni < nbs.length; ni++) {
					var nb = nbs[ni];
					if (vertComp[nb] === -1) {
						vertComp[nb] = compCount;
						queue.push(nb);
					}
				}
			}
			compCount++;
		}
		if (compCount <= 1) return;

		// 2) Trova edge verticali coincidenti tra componenti diverse.
		var quant = function(v, step) { return Math.round(v / step); };
		var keyStep = 1e-7;
		var edgeSeen = {};
		var edgeMap = {}; // key -> [{comp, a, b}]
		for (var ff = 0; ff < faces.length; ff++) {
			var face = faces[ff];
			var triV = [face.a, face.b, face.c];
			for (var e = 0; e < 3; e++) {
				var aidx = triV[e];
				var bidx = triV[(e + 1) % 3];
				var ek = aidx < bidx ? aidx + "," + bidx : bidx + "," + aidx;
				if (edgeSeen[ek]) continue;
				edgeSeen[ek] = true;
				var va = vertices[aidx];
				var vb = vertices[bidx];
				if (!va || !vb) continue;
				var sameXY = Math.abs(va.x - vb.x) < 1e-12 && Math.abs(va.y - vb.y) < 1e-12;
				var diffZ = Math.abs(va.z - vb.z) > 1e-12;
				if (!sameXY || !diffZ) continue;
				var minZ = Math.min(va.z, vb.z);
				var maxZ = Math.max(va.z, vb.z);
				var key = quant(va.x, keyStep) + "|" + quant(va.y, keyStep) + "|" + quant(minZ, keyStep) + "|" + quant(maxZ, keyStep);
				var comp = vertComp[aidx];
				(edgeMap[key] = edgeMap[key] || []).push({ comp: comp, a: aidx, b: bidx });
			}
		}

		var compsToNudge = {};
		var collisions = 0;
		for (var k in edgeMap) {
			if (!edgeMap.hasOwnProperty(k)) continue;
			var arr = edgeMap[k];
			if (!arr || arr.length <= 1) continue;
			var byComp = {};
			for (var ai = 0; ai < arr.length; ai++) byComp[arr[ai].comp] = true;
			var compList = [];
			for (var ck in byComp) if (byComp.hasOwnProperty(ck)) compList.push(parseInt(ck, 10));
			if (compList.length <= 1) continue;
			collisions++;
			compList.sort(function(a, b) { return a - b; });
			for (var ci = 1; ci < compList.length; ci++) {
				compsToNudge[compList[ci]] = true;
			}
		}
		if (collisions === 0) return;

		// 3) Applica offset microscopico ai componenti secondari.
		var compOffset = {};
		var nudgeBase = 2e-4; // 0.0002 unità: invisibile, ma rompe coincidenze esatte.
		for (var c = 0; c < compCount; c++) {
			if (!compsToNudge[c]) continue;
			var angle = (c + 1) * 2.399963229728653; // golden angle
			compOffset[c] = {
				dx: Math.cos(angle) * nudgeBase,
				dy: Math.sin(angle) * nudgeBase
			};
		}

		var movedVerts = 0;
		for (var vv = 0; vv < vertices.length; vv++) {
			var cid = vertComp[vv];
			var off = compOffset[cid];
			if (!off) continue;
			vertices[vv].x += off.dx;
			vertices[vv].y += off.dy;
			movedVerts++;
		}

		console.warn("[LogoRepair] nudged touching components", {
			components: compCount,
			collisions: collisions,
			movedVertices: movedVerts
		});
	};

	// Split di edge verticali non-manifold rilevati per COORDINATE (non per indice).
	// Necessario quando facce di componenti diversi condividono esattamente lo stesso
	// segmento nello spazio pur avendo indici vertice distinti.
	var splitCoordinateNonManifoldVerticalEdges = function(geometry) {
		if (!geometry || !geometry.faces || !geometry.vertices) return;
		var faces = geometry.faces;
		var vertices = geometry.vertices;
		if (faces.length === 0 || vertices.length === 0) return;

		// Quantizzazione volutamente più ampia: gli edge problematici
		// possono differire di pochi micron per floating point.
		var vk = function(v) {
			return v.x.toPrecision(17) + "|" + v.y.toPrecision(17) + "|" + v.z.toPrecision(17);
		};

		var coordByKey = {};
		var vkeyByIndex = new Array(vertices.length);
		for (var i = 0; i < vertices.length; i++) {
			var key = vk(vertices[i]);
			vkeyByIndex[i] = key;
			if (!coordByKey[key]) coordByKey[key] = { x: vertices[i].x, y: vertices[i].y, z: vertices[i].z };
		}

		var makeEdgeKey = function(ka, kb) {
			return ka < kb ? ka + "||" + kb : kb + "||" + ka;
		};

		var edgeFaces = {};   // coord-edge -> [faceIndex]
		var vertexFaces = {}; // coord-vertex -> {faceIndex:true}
		var faceEdgeKeys = new Array(faces.length);
		var faceVertKeys = new Array(faces.length);

		for (var fi = 0; fi < faces.length; fi++) {
			var f = faces[fi];
			var ids = [f.a, f.b, f.c];
			var ks = [vkeyByIndex[ids[0]], vkeyByIndex[ids[1]], vkeyByIndex[ids[2]]];
			faceVertKeys[fi] = ks;
			for (var vkIdx = 0; vkIdx < 3; vkIdx++) {
				vertexFaces[ks[vkIdx]] = vertexFaces[ks[vkIdx]] || {};
				vertexFaces[ks[vkIdx]][fi] = true;
			}
			var e0 = makeEdgeKey(ks[0], ks[1]);
			var e1 = makeEdgeKey(ks[1], ks[2]);
			var e2 = makeEdgeKey(ks[2], ks[0]);
			faceEdgeKeys[fi] = [e0, e1, e2];
			(edgeFaces[e0] = edgeFaces[e0] || []).push(fi);
			(edgeFaces[e1] = edgeFaces[e1] || []).push(fi);
			(edgeFaces[e2] = edgeFaces[e2] || []).push(fi);
		}

		var splitEps = 3e-4;
		var fixedEdges = 0;
		var totalSplits = 0;
		var over2Edges = 0;

		for (var ek in edgeFaces) {
			if (!edgeFaces.hasOwnProperty(ek)) continue;
			var edgeFaceList = edgeFaces[ek];
			if (!edgeFaceList || edgeFaceList.length <= 2) continue;
			over2Edges++;

			var parts = ek.split("||");
			if (parts.length !== 2) continue;
			var ka = parts[0], kb = parts[1];
			var ca = coordByKey[ka], cb = coordByKey[kb];
			if (!ca || !cb) continue;

			// Incident faces = tutte quelle che toccano uno dei due endpoint (per coordinate).
			var incidentMap = {};
			var vaFaces = vertexFaces[ka] || {};
			var vbFaces = vertexFaces[kb] || {};
			for (var fka in vaFaces) if (vaFaces.hasOwnProperty(fka)) incidentMap[fka] = true;
			for (var fkb in vbFaces) if (vbFaces.hasOwnProperty(fkb)) incidentMap[fkb] = true;
			var incident = [];
			for (var ifi in incidentMap) if (incidentMap.hasOwnProperty(ifi)) incident.push(parseInt(ifi, 10));
			if (incident.length < 2) continue;

			// Adiacenza locale: edge che tocca ka/kb ma non l'edge problematico.
			var incidentSet = {};
			for (var is = 0; is < incident.length; is++) incidentSet[incident[is]] = true;
			var adj = {};
			for (var ia = 0; ia < incident.length; ia++) adj[incident[ia]] = {};

			for (var iif = 0; iif < incident.length; iif++) {
				var curFi = incident[iif];
				var curEdges = faceEdgeKeys[curFi] || [];
				var curVerts = faceVertKeys[curFi] || [];
				for (var ce = 0; ce < curEdges.length; ce++) {
					var cek = curEdges[ce];
					if (cek === ek) continue;
					// considera solo edge che toccano endpoint problematici
					var p = cek.split("||");
					if (p.length !== 2) continue;
					var touches = (p[0] === ka || p[0] === kb || p[1] === ka || p[1] === kb);
					if (!touches) continue;
					var neigh = edgeFaces[cek] || [];
					for (var ni = 0; ni < neigh.length; ni++) {
						var nf = neigh[ni];
						if (nf !== curFi && incidentSet[nf]) adj[curFi][nf] = true;
					}
				}
			}

			// Componenti locali.
			var seen = {};
			var comps = [];
			for (var ic = 0; ic < incident.length; ic++) {
				var start = incident[ic];
				if (seen[start]) continue;
				var queue = [start];
				seen[start] = true;
				var comp = [];
				for (var qi = 0; qi < queue.length; qi++) {
					var cur = queue[qi];
					comp.push(cur);
					var nbs = adj[cur] || {};
					for (var nb in nbs) {
						if (!nbs.hasOwnProperty(nb)) continue;
						var nbInt = parseInt(nb, 10);
						if (!seen[nbInt]) {
							seen[nbInt] = true;
							queue.push(nbInt);
						}
					}
				}
				comps.push(comp);
			}

			if (comps.length <= 1) {
				// Fallback: edge condiviso per coordinate da >2 facce nella stessa
				// componente locale. Duplica endpoint per le facce oltre le prime due.
				if (edgeFaceList.length <= 2) continue;
				var splitFallback = 0;
				for (var er = 2; er < edgeFaceList.length; er++) {
					var efi = edgeFaceList[er];
					var ef = faces[efi];
					if (!ef) continue;
					var hasKa = (vkeyByIndex[ef.a] === ka || vkeyByIndex[ef.b] === ka || vkeyByIndex[ef.c] === ka);
					var hasKb = (vkeyByIndex[ef.a] === kb || vkeyByIndex[ef.b] === kb || vkeyByIndex[ef.c] === kb);
					if (!hasKa || !hasKb) continue;

					var angE = (er + 1 + totalSplits) * 2.399963229728653;
					var offxE = Math.cos(angE) * splitEps;
					var offyE = Math.sin(angE) * splitEps;

					var newAE = vertices.length;
					vertices.push(new THREE.Vector3(ca.x + offxE, ca.y + offyE, ca.z));
					var newBE = vertices.length;
					vertices.push(new THREE.Vector3(cb.x + offxE, cb.y + offyE, cb.z));

					var newKaE = (ca.x + offxE).toPrecision(17) + "|" + (ca.y + offyE).toPrecision(17) + "|" + ca.z.toPrecision(17);
					var newKbE = (cb.x + offxE).toPrecision(17) + "|" + (cb.y + offyE).toPrecision(17) + "|" + cb.z.toPrecision(17);
					vkeyByIndex.push(newKaE);
					vkeyByIndex.push(newKbE);
					coordByKey[newKaE] = { x: ca.x + offxE, y: ca.y + offyE, z: ca.z };
					coordByKey[newKbE] = { x: cb.x + offxE, y: cb.y + offyE, z: cb.z };

					if (vkeyByIndex[ef.a] === ka) ef.a = newAE;
					else if (vkeyByIndex[ef.a] === kb) ef.a = newBE;
					if (vkeyByIndex[ef.b] === ka) ef.b = newAE;
					else if (vkeyByIndex[ef.b] === kb) ef.b = newBE;
					if (vkeyByIndex[ef.c] === ka) ef.c = newAE;
					else if (vkeyByIndex[ef.c] === kb) ef.c = newBE;

					splitFallback++;
				}
				if (splitFallback > 0) {
					fixedEdges++;
					totalSplits += splitFallback;
				}
				continue;
			}
			fixedEdges++;

			// Mantieni la componente del primo face dell'edge non-manifold.
			var keepComp = 0;
			var firstFace = edgeFaceList[0];
			for (var ci = 0; ci < comps.length; ci++) {
				for (var cj = 0; cj < comps[ci].length; cj++) {
					if (comps[ci][cj] === firstFace) {
						keepComp = ci;
						ci = comps.length;
						break;
					}
				}
			}

			for (var cidx = 0; cidx < comps.length; cidx++) {
				if (cidx === keepComp) continue;
				var compFaces = comps[cidx];
				if (!compFaces || !compFaces.length) continue;

				// Direzione offset dalla media dei terzi vertici.
				var dx = 0, dy = 0;
				for (var cfi = 0; cfi < compFaces.length; cfi++) {
					var cface = faces[compFaces[cfi]];
					var vids = [cface.a, cface.b, cface.c];
					for (var tv = 0; tv < 3; tv++) {
						var ckey = vkeyByIndex[vids[tv]];
						if (ckey !== ka && ckey !== kb) {
							dx += (vertices[vids[tv]].x - ca.x);
							dy += (vertices[vids[tv]].y - ca.y);
							break;
						}
					}
				}
				var dlen = Math.sqrt(dx * dx + dy * dy);
				if (dlen < 1e-12) {
					var ang = (cidx + 1) * 2.399963229728653;
					dx = Math.cos(ang);
					dy = Math.sin(ang);
				} else {
					dx /= dlen;
					dy /= dlen;
				}

				var offx = dx * splitEps;
				var offy = dy * splitEps;

				var newA = vertices.length;
				vertices.push(new THREE.Vector3(ca.x + offx, ca.y + offy, ca.z));
				var newB = vertices.length;
				vertices.push(new THREE.Vector3(cb.x + offx, cb.y + offy, cb.z));

				var newKa = (ca.x + offx).toPrecision(17) + "|" + (ca.y + offy).toPrecision(17) + "|" + ca.z.toPrecision(17);
				var newKb = (cb.x + offx).toPrecision(17) + "|" + (cb.y + offy).toPrecision(17) + "|" + cb.z.toPrecision(17);
				vkeyByIndex.push(newKa);
				vkeyByIndex.push(newKb);
				coordByKey[newKa] = { x: ca.x + offx, y: ca.y + offy, z: ca.z };
				coordByKey[newKb] = { x: cb.x + offx, y: cb.y + offy, z: cb.z };

				for (var rf = 0; rf < compFaces.length; rf++) {
					var rfi = compFaces[rf];
					var rfObj = faces[rfi];
					if (vkeyByIndex[rfObj.a] === ka) rfObj.a = newA;
					else if (vkeyByIndex[rfObj.a] === kb) rfObj.a = newB;
					if (vkeyByIndex[rfObj.b] === ka) rfObj.b = newA;
					else if (vkeyByIndex[rfObj.b] === kb) rfObj.b = newB;
					if (vkeyByIndex[rfObj.c] === ka) rfObj.c = newA;
					else if (vkeyByIndex[rfObj.c] === kb) rfObj.c = newB;
				}
				totalSplits++;
			}
		}

		if (totalSplits > 0) {
			console.warn("[LogoRepair] split coordinate non-manifold edges", {
				edges: fixedEdges,
				splits: totalSplits
			});
		} else {
			console.warn("[LogoRepair] coordinate non-manifold scan", {
				over2Edges: over2Edges,
				splits: totalSplits
			});
		}
	};

	var buildLogoTopologyReport = function(geometry, quantStep) {
		var report = {
			boundaryEdges: 0,
			nonManifoldEdges: 0,
			coordBoundaryEdges: 0,
			coordOver2Edges: 0
		};
		if (!geometry || !geometry.faces || !geometry.vertices) {
			return report;
		}
		var step = quantStep || 1e-7;
		var inv = 1 / step;
		var edgeUse = {};
		var coordEdgeUse = {};
		var coordKeys = new Array(geometry.vertices.length);
		for (var vi = 0; vi < geometry.vertices.length; vi++) {
			var vv = geometry.vertices[vi];
			if (!vv) {
				coordKeys[vi] = null;
				continue;
			}
			coordKeys[vi] =
				Math.round(vv.x * inv) + "|" +
				Math.round(vv.y * inv) + "|" +
				Math.round(vv.z * inv);
		}

		for (var fi = 0; fi < geometry.faces.length; fi++) {
			var f = geometry.faces[fi];
			if (!f) continue;
			var tri = [f.a, f.b, f.c];
			for (var ei = 0; ei < 3; ei++) {
				var a = tri[ei];
				var b = tri[(ei + 1) % 3];
				var ek = a < b ? a + "," + b : b + "," + a;
				edgeUse[ek] = (edgeUse[ek] || 0) + 1;

				var ka = coordKeys[a];
				var kb = coordKeys[b];
				if (!ka || !kb) continue;
				if (ka === kb) continue;
				var cek = ka < kb ? ka + "||" + kb : kb + "||" + ka;
				coordEdgeUse[cek] = (coordEdgeUse[cek] || 0) + 1;
			}
		}

		for (var ek1 in edgeUse) {
			if (!edgeUse.hasOwnProperty(ek1)) continue;
			var use = edgeUse[ek1];
			if (use === 1) report.boundaryEdges++;
			else if (use > 2) report.nonManifoldEdges++;
		}
		for (var ek2 in coordEdgeUse) {
			if (!coordEdgeUse.hasOwnProperty(ek2)) continue;
			var cuse = coordEdgeUse[ek2];
			if (cuse === 1) report.coordBoundaryEdges++;
			else if (cuse > 2) report.coordOver2Edges++;
		}
		return report;
	};

	var logoReportScore = function(report) {
		if (!report) return Number.MAX_SAFE_INTEGER;
		return (
			(report.nonManifoldEdges || 0) * 1000000 +
			(report.coordOver2Edges || 0) * 100000 +
			(report.boundaryEdges || 0) * 1000 +
			(report.coordBoundaryEdges || 0) * 10
		);
	};

	var buildLogoComponentMaps = function(geometry) {
		var vertexToFaces = {};
		var componentByFace = {};
		var componentCount = 0;
		if (!geometry || !geometry.faces || !geometry.vertices) {
			return {
				componentByFace: componentByFace,
				componentCount: componentCount
			};
		}
		for (var fi = 0; fi < geometry.faces.length; fi++) {
			var face = geometry.faces[fi];
			if (!face) continue;
			var ids = [face.a, face.b, face.c];
			for (var ii = 0; ii < ids.length; ii++) {
				var vi = ids[ii];
				if (!vertexToFaces[vi]) vertexToFaces[vi] = [];
				vertexToFaces[vi].push(fi);
			}
		}
		for (var start = 0; start < geometry.faces.length; start++) {
			if (componentByFace.hasOwnProperty(start)) continue;
			var stack = [start];
			componentByFace[start] = componentCount;
			while (stack.length > 0) {
				var faceIndex = stack.pop();
				var currentFace = geometry.faces[faceIndex];
				if (!currentFace) continue;
				var currentIds = [currentFace.a, currentFace.b, currentFace.c];
				for (var ci = 0; ci < currentIds.length; ci++) {
					var adjacentFaces = vertexToFaces[currentIds[ci]] || [];
					for (var ai = 0; ai < adjacentFaces.length; ai++) {
						var nextFaceIndex = adjacentFaces[ai];
						if (!componentByFace.hasOwnProperty(nextFaceIndex)) {
							componentByFace[nextFaceIndex] = componentCount;
							stack.push(nextFaceIndex);
						}
					}
				}
			}
			componentCount++;
		}
		return {
			componentByFace: componentByFace,
			componentCount: componentCount
		};
	};

	var collectLogoComponentVertices = function(geometry, componentMaps, componentId) {
		var vertices = {};
		if (!geometry || !geometry.faces || !componentMaps || !componentMaps.componentByFace) {
			return vertices;
		}
		for (var fi = 0; fi < geometry.faces.length; fi++) {
			if (componentMaps.componentByFace[fi] !== componentId) continue;
			var face = geometry.faces[fi];
			if (!face) continue;
			vertices[face.a] = true;
			vertices[face.b] = true;
			vertices[face.c] = true;
		}
		return vertices;
	};

	var minLogoComponentDistance = function(geometry, componentAVertices, componentBVertices) {
		var minDistance = Infinity;
		if (!geometry || !geometry.vertices) return minDistance;
		for (var aKey in componentAVertices) {
			if (!componentAVertices.hasOwnProperty(aKey)) continue;
			var va = geometry.vertices[parseInt(aKey, 10)];
			if (!va) continue;
			for (var bKey in componentBVertices) {
				if (!componentBVertices.hasOwnProperty(bKey)) continue;
				var vb = geometry.vertices[parseInt(bKey, 10)];
				if (!vb) continue;
				var d = va.distanceTo(vb);
				if (d < minDistance) minDistance = d;
			}
		}
		return minDistance;
	};

	var microSeparateLogoBooleanBodyComponents = function(body) {
		if (!body || !body.faces || !body.vertices) return body;
		var componentMaps = buildLogoComponentMaps(body);
		if (componentMaps.componentCount <= 8) return body;
		var component7Vertices = collectLogoComponentVertices(body, componentMaps, 7);
		var component8Vertices = collectLogoComponentVertices(body, componentMaps, 8);
		var has7 = Object.keys(component7Vertices).length > 0;
		var has8 = Object.keys(component8Vertices).length > 0;
		if (!has7 || !has8) return body;
		var minDistance = minLogoComponentDistance(body, component7Vertices, component8Vertices);
		if (!isFinite(minDistance) || minDistance >= 0.0006) return body;
		for (var vertexKey in component8Vertices) {
			if (!component8Vertices.hasOwnProperty(vertexKey)) continue;
			var vertex = body.vertices[parseInt(vertexKey, 10)];
			if (vertex) vertex.x -= 0.0005;
		}
		if (typeof body.computeFaceNormals === "function") body.computeFaceNormals();
		if (typeof body.computeVertexNormals === "function") body.computeVertexNormals();
		if (typeof body.computeBoundingBox === "function") body.computeBoundingBox();
		if (typeof body.computeBoundingSphere === "function") body.computeBoundingSphere();
		return body;
	};

	var buildBooleanSafeLogoBody = function(sourceGeometry) {
		if (!sourceGeometry || !sourceGeometry.clone) return null;
		var body = sourceGeometry.clone();
		cleanupDegenerateFaces(body);
		var boolUtils = (THREE && THREE.BooleanGeometryUtils) ? THREE.BooleanGeometryUtils : null;

		// Pipeline robusta per uso booleano (hole): privilegia manifold stabile.
		for (var pass = 0; pass < 4; pass++) {
			splitCoordinateNonManifoldVerticalEdges(body);
			splitNonManifoldVerticalEdges(body);
			splitCoordinateNonManifoldVerticalEdges(body);
			nudgeCoincidentVerticalEdgesAcrossComponents(body);
			cleanupDegenerateFaces(body);

			if (typeof body.computeFaceNormals === "function") body.computeFaceNormals();
			if (typeof body.computeVertexNormals === "function") body.computeVertexNormals();

			var rep = buildLogoTopologyReport(body, 1e-7);
			if (rep.boundaryEdges > 0 && boolUtils) {
				var planarClosed = 0;
				var centroidClosed = 0;
				if (typeof boolUtils.closePlanarBoundaryHoles === "function") {
					planarClosed = boolUtils.closePlanarBoundaryHoles(body, {
						maxPlaneRange: 1e-2,
						maxLoopVertices: 4096
					});
					if (planarClosed > 0) {
						cleanupDegenerateFaces(body);
					}
				}
				var repAfterPlanar = buildLogoTopologyReport(body, 1e-7);
				if (
					repAfterPlanar.boundaryEdges > 0 &&
					repAfterPlanar.boundaryEdges <= 8192 &&
					typeof boolUtils.closeBoundaryHolesByCentroid === "function"
				) {
					centroidClosed = boolUtils.closeBoundaryHolesByCentroid(body, {
						maxLoopVertices: 256,
						maxLoops: 2048
					});
					if (centroidClosed > 0) {
						cleanupDegenerateFaces(body);
					}
				}
				if (planarClosed > 0 || centroidClosed > 0) {
					var repAfterClose = buildLogoTopologyReport(body, 1e-7);
					console.warn("[LogoRepair] booleanBody boundary close", {
						planarClosed: planarClosed,
						centroidClosed: centroidClosed,
						afterBoundary: repAfterClose.boundaryEdges,
						afterCoordBoundary: repAfterClose.coordBoundaryEdges,
						afterCoordOver2: repAfterClose.coordOver2Edges,
						afterNonManifold: repAfterClose.nonManifoldEdges
					});
				}
				rep = buildLogoTopologyReport(body, 1e-7);
			}
			if (
				rep.boundaryEdges === 0 &&
				rep.nonManifoldEdges === 0 &&
				rep.coordBoundaryEdges === 0 &&
				rep.coordOver2Edges === 0
			) {
				break;
			}
		}

		if (THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean === "function") {
			var probe = new THREE.Mesh(body, new THREE.MeshBasicMaterial({ color: 0xffffff }));
			probe.position.set(0, 0, 0);
			probe.rotation.set(0, 0, 0);
			probe.scale.set(1, 1, 1);
			probe.updateMatrix();

			var sourceReport = THREE.BooleanGeometryUtils.buildTopologyReport(body);
			var preparedBase = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(probe, { autoRepair: false, skipWeld: true });
			var preparedRepair = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(probe, { autoRepair: true, skipWeld: true });
			var baseScore = preparedBase && preparedBase.report ? logoReportScore(preparedBase.report) : Number.MAX_SAFE_INTEGER;
			var repairScore = preparedRepair && preparedRepair.report ? logoReportScore(preparedRepair.report) : Number.MAX_SAFE_INTEGER;
			if (preparedRepair && preparedRepair.geometry && repairScore <= baseScore &&
				THREE.BooleanGeometryUtils.isTopologyCandidateNoWorse(preparedRepair.report, sourceReport)) {
				body = preparedRepair.geometry;
			}
		}

		microSeparateLogoBooleanBodyComponents(body);

		if (typeof body.computeFaceNormals === "function") body.computeFaceNormals();
		if (typeof body.computeVertexNormals === "function") body.computeVertexNormals();
		return body;
	};
	THREE.ScholafabraLogoGeometry._buildBooleanSafeLogoBody = buildBooleanSafeLogoBody;

	cleanupDegenerateFaces(this);
	splitCoordinateNonManifoldVerticalEdges(this);
	nudgeCoincidentVerticalEdgesAcrossComponents(this);
	splitNonManifoldVerticalEdges(this);
	// Second pass: dopo gli split per indice possono emergere/rimanere
	// edge problematici per coordinate condivise.
	splitCoordinateNonManifoldVerticalEdges(this);
	this.__preserveThinChamferStrip = true;
	THREE.ScholafabraLogoGeometry.setBooleanBodyState(this, "absent");
	this.computeFaceNormals();
	this.computeVertexNormals();
	
	// Verifica che la geometria abbia facce valide
	if(this.faces.length === 0){
		console.warn("ScholafabraLogoGeometry: geometria senza facce!");
	}
}

THREE.ScholafabraLogoGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.ScholafabraLogoGeometry.prototype.constructor = THREE.ScholafabraLogoGeometry;
THREE.ScholafabraLogoGeometry.CAD_GENERATOR = cadGenerator;
THREE.ScholafabraLogoGeometry.isCAD = function(geometry){
	return geometry && geometry.type === "ScholafabraLogoGeometry" &&
		geometry.parameters && geometry.parameters.logoGenerator === cadGenerator &&
		!geometry.parameters.bevelEnabled;
};
THREE.ScholafabraLogoGeometry.prototype.clone = function(){
	var copy = new THREE.Geometry().copy(this);
	return this.parameters && this.parameters.logoGenerator === cadGenerator
		? THREE.ScholafabraLogoGeometry.restoreSnapshot(copy, this.parameters)
		: copy;
};
THREE.ScholafabraLogoGeometry.restoreSnapshot = function(geometry, parameters){
	Object.setPrototypeOf(geometry, THREE.ScholafabraLogoGeometry.prototype);
	geometry.type = "ScholafabraLogoGeometry";
	geometry.parameters = Object.assign({}, parameters);
	geometry.__preserveThinChamferStrip = true;
	return geometry;
};

// The visible/final Logo mesh is authoritative. The Boolean representation is
// an independently-owned derivative and is intentionally absent until a
// Boolean operand actually requests it.
THREE.ScholafabraLogoGeometry.setBooleanBodyState = function(geometry, state){
	if(!geometry || geometry.type !== "ScholafabraLogoGeometry") return;
	try{
		Object.defineProperty(geometry, "__scholafabraBooleanBodyState", {
			value: state,
			writable: true,
			configurable: true,
			enumerable: false
		});
	}catch(error){
		geometry.__scholafabraBooleanBodyState = state;
	}
};

THREE.ScholafabraLogoGeometry.getBooleanBodyState = function(geometry){
	if(!geometry || geometry.type !== "ScholafabraLogoGeometry") return "unsupported";
	return geometry.__scholafabraBooleanBodyState || (geometry.booleanBody ? "dirty" : "absent");
};

THREE.ScholafabraLogoGeometry.hasValidBooleanBody = function(geometry){
	return !!(
		geometry &&
		geometry.type === "ScholafabraLogoGeometry" &&
		geometry.__scholafabraBooleanBodyState === "valid" &&
		geometry.booleanBody &&
		geometry.booleanBody !== geometry
	);
};

THREE.ScholafabraLogoGeometry.invalidateBooleanBody = function(geometry){
	if(!geometry || geometry.type !== "ScholafabraLogoGeometry") return;
	if(geometry.booleanBody && geometry.booleanBody !== geometry && typeof geometry.booleanBody.dispose === "function"){
		geometry.booleanBody.dispose();
	}
	delete geometry.booleanBody;
	THREE.ScholafabraLogoGeometry.setBooleanBodyState(geometry, "absent");
};

THREE.ScholafabraLogoGeometry.ensureBooleanBody = function(geometry){
	if(!geometry || geometry.type !== "ScholafabraLogoGeometry") return null;
	// Height=0 is a supported historical compatibility state, but it is not a
	// valid solid. Never let Boolean-safe cleanup/micro-separation turn that
	// degenerate visible state into a positive-volume derived body.
	if(geometry.parameters && Number(geometry.parameters.height) === 0){
		THREE.ScholafabraLogoGeometry.invalidateBooleanBody(geometry);
		return null;
	}
	if(THREE.ScholafabraLogoGeometry.hasValidBooleanBody(geometry)) return geometry.booleanBody;
	if(geometry.booleanBody){
		THREE.ScholafabraLogoGeometry.invalidateBooleanBody(geometry);
	}

	// Derive the Boolean-safe representation from the current final coordinates.
	// This intentionally uses the established Logo-specific cleanup/preparation
	// pipeline (including its proven component separation), never stale params or
	// modifier replay. The expensive work now happens only at first Boolean use.
	var body = THREE.ScholafabraLogoGeometry._buildBooleanSafeLogoBody(geometry);
	if(!body){
		body = new THREE.Geometry();
		body.copy(geometry);
	}
	// Preserve the legacy auxiliary body's plain-Geometry classification; its
	// explicit marker below carries the Logo-specific Boolean cleanup policy.
	body.type = "Geometry";
	body.__preserveThinChamferStrip = true;
	body._isScholafabraLogoBooleanBody = true;
	if(typeof body.computeFaceNormals === "function") body.computeFaceNormals();
	if(typeof body.computeVertexNormals === "function") body.computeVertexNormals();
	if(typeof body.computeBoundingBox === "function") body.computeBoundingBox();
	if(typeof body.computeBoundingSphere === "function") body.computeBoundingSphere();
	geometry.booleanBody = body;
	THREE.ScholafabraLogoGeometry.setBooleanBodyState(geometry, "valid");
	return body;
};

// Keep the old entry point safe for downstream callers: synchronization is now
// invalidation, never eager construction. Boolean preparation uses ensure.
THREE.ScholafabraLogoGeometry.syncBooleanBody = function(geometry){
	THREE.ScholafabraLogoGeometry.invalidateBooleanBody(geometry);
};
})();
