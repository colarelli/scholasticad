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

THREE.RoofGeometry = function( width, height, depth, widthSegments, heightSegments, depthSegments ) {
	THREE.Geometry.call( this );
	this.type = 'RoofGeometry';
	widthSegments = Math.floor( widthSegments ) || 1;
	heightSegments = Math.floor( heightSegments ) || 1;
	depthSegments = Math.floor( depthSegments ) || 1;
	this.parameters = {
		width: width, height: height, depth: depth,
		widthSegments: widthSegments, heightSegments: heightSegments, depthSegments: depthSegments
	};

	// One cross-section owns every shared edge. W subdivides the base width,
	// H subdivides both slopes/profile rows, and D subdivides the ridge/depth.
	var points = [], rows = [], capFaces = [];
	for (var row = 0; row <= heightSegments; row++) {
		var count = row === heightSegments ? widthSegments : row;
		var fraction = row / heightSegments;
		var indices = [];
		for (var column = 0; column <= count; column++) {
			indices.push(points.length);
			points.push(new THREE.Vector2(
				row === 0 ? 0 : width * fraction * (column / count - 0.5),
				height / 2 - height * fraction
			));
		}
		rows.push(indices);
	}

	// Triangulate each profile strip by advancing through its ordered rows.
	// The final row may have an independent W count: retain every collinear
	// boundary vertex rather than letting polygon ear-clipping discard it.
	for (row = 0; row < heightSegments; row++) {
		var upper = rows[row], lower = rows[row + 1], u = 0, l = 0;
		while (u < upper.length - 1 || l < lower.length - 1) {
			if (l < lower.length - 1 &&
				(u === upper.length - 1 || (l + 1) / (lower.length - 1) <= (u + 1) / (upper.length - 1))) {
				capFaces.push([upper[u], lower[l], lower[l + 1]]);
				l++;
			} else {
				capFaces.push([upper[u], lower[l], upper[u + 1]]);
				u++;
			}
		}
	}

	// Counter-clockwise perimeter: base, right slope, left slope.
	var perimeter = rows[heightSegments].slice();
	for (row = heightSegments - 1; row >= 0; row--) perimeter.push(rows[row][rows[row].length - 1]);
	for (row = 1; row < heightSegments; row++) perimeter.push(rows[row][0]);

	var ends = [];
	for (var end = 0; end < 2; end++) {
		var endIndices = [];
		for (var p = 0; p < points.length; p++) {
			endIndices.push(this.vertices.length);
			this.vertices.push(new THREE.Vector3(points[p].x, points[p].y, end === 0 ? -depth / 2 : depth / 2));
		}
		ends.push(endIndices);
		for (var f = 0; f < capFaces.length; f++) {
			var face = capFaces[f];
			this.faces.push(end === 0 ?
				new THREE.Face3(endIndices[face[2]], endIndices[face[1]], endIndices[face[0]]) :
				new THREE.Face3(endIndices[face[0]], endIndices[face[1]], endIndices[face[2]]));
		}
	}

	// Extrude the same perimeter; end layers reuse the cap indices literally.
	var layers = [];
	for (var layer = 0; layer <= depthSegments; layer++) {
		var layerIndices = [];
		for (p = 0; p < perimeter.length; p++) {
			var index = perimeter[p];
			if (layer === 0 || layer === depthSegments) {
				layerIndices.push(ends[layer === 0 ? 0 : 1][index]);
			} else {
				layerIndices.push(this.vertices.length);
				this.vertices.push(new THREE.Vector3(points[index].x, points[index].y, depth * (layer / depthSegments - 0.5)));
			}
		}
		layers.push(layerIndices);
	}
	for (layer = 0; layer < depthSegments; layer++) {
		for (p = 0; p < perimeter.length; p++) {
			var next = (p + 1) % perimeter.length;
			var a = layers[layer][p], b = layers[layer][next];
			var c = layers[layer + 1][p], d = layers[layer + 1][next];
			this.faces.push(new THREE.Face3(a, b, c), new THREE.Face3(b, d, c));
		}
	}
	this.computeFaceNormals();
};

THREE.RoofGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.RoofGeometry.prototype.constructor = THREE.RoofGeometry;

