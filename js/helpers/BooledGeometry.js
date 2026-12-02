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

THREE.BooledGeometry = function(mode) {
	THREE.Geometry.call( this );
	this.type = 'BooledGeometry';
	this.mode = mode;
}

THREE.BooledGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.BooledGeometry.prototype.constructor = THREE.BooledGeometry;

THREE.BooledGeometry.prototype.importFromGeometry = function(fromGeometry){

	//importo le facce
	this.faces = [];
	for(var f=0 ; f<fromGeometry.faces.length; f++){
		this.faces.push(fromGeometry.faces[f].clone());
	}

	//importo i vertici
	this.vertices = [];
	for(var v=0 ; v<fromGeometry.vertices.length; v++){
		this.vertices.push(fromGeometry.vertices[v].clone());
	}
};

THREE.BooledGeometry.prototype.toJSON = function(){
	var output = THREE.Geometry.prototype.toJSON.call(this);

	output.mode = this.mode;
	output.booled = true;
	output.modifierGeometryRepresentation = "final";

	// Serializza vertici e facce come plain objects per customGeometryAttributes
	var serializedVertices = [];
	for(var v = 0; v < this.vertices.length; v++){
		serializedVertices.push({
			x: this.vertices[v].x,
			y: this.vertices[v].y,
			z: this.vertices[v].z
		});
	}

	var serializedFaces = [];
	for(var f = 0; f < this.faces.length; f++){
		var face = this.faces[f];
		var faceObj = {
			a: face.a,
			b: face.b,
			c: face.c,
			normal: {
				x: face.normal.x,
				y: face.normal.y,
				z: face.normal.z
			},
			vertexNormals: [],
			materialIndex: face.materialIndex
		};
		for(var vn = 0; vn < face.vertexNormals.length; vn++){
			faceObj.vertexNormals.push({
				x: face.vertexNormals[vn].x,
				y: face.vertexNormals[vn].y,
				z: face.vertexNormals[vn].z
			});
		}
		serializedFaces.push(faceObj);
	}

	output.customGeometryAttributes = {
		vertices: serializedVertices,
		faces: serializedFaces
	};

	// Warning se i vertici sono tutti zero (segnale di corruzione)
	if(this.vertices.length > 0){
		var allZero = true;
		for(var i = 0; i < Math.min(this.vertices.length, 10); i++){
			if(this.vertices[i].x !== 0 || this.vertices[i].y !== 0 || this.vertices[i].z !== 0){
				allZero = false;
				break;
			}
		}
		if(allZero){
			console.warn('[BooledGeometry.toJSON] ATTENZIONE: i vertici sembrano tutti zero, possibile corruzione dati');
		}
	}

	if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
		ScholastiCADGeometryAuthority.writeRecord(this, output);
	}
	return output;
};
