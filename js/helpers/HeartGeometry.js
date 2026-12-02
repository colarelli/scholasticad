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

THREE.HeartGeometry = function( size, height, segments, bevelEnabled, bevelThickness, bevelSize, bevelSegments, heightSegments) {

	THREE.Geometry.call( this );

	this.type = 'HeartGeometry';

	this.parameters = {
		size: parseFloat(size),
		height : parseFloat(height),
		segments: parseFloat(segments),
		bevelEnabled : bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments),
		heightSegments : parseFloat(heightSegments)
	};

	var heartShape = new THREE.Shape();
	var x = 0;
	var y = 0;
	
	heartShape.moveTo( x + this.refactor(5), y + this.refactor(5) );
	heartShape.bezierCurveTo( x + this.refactor(5), y + this.refactor(5), x + this.refactor(4), y, x, y );
	heartShape.bezierCurveTo( x - this.refactor(6), y, x - this.refactor(6), y + this.refactor(7),x - this.refactor(6), y + this.refactor(7) );
	heartShape.bezierCurveTo( x - this.refactor(6), y + this.refactor(11), x - this.refactor(3), y + this.refactor(15.4), x + this.refactor(5), y + this.refactor(19) );
	heartShape.bezierCurveTo( x + this.refactor(12), y + this.refactor(15.4), x + this.refactor(16), y + this.refactor(11), x + this.refactor(16), y + this.refactor(7) );
	heartShape.bezierCurveTo( x + this.refactor(16), y + this.refactor(7), x + this.refactor(16), y, x + this.refactor(10), y );
	heartShape.bezierCurveTo( x + this.refactor(7), y, x + this.refactor(5), y + this.refactor(5), x + this.refactor(5), y + this.refactor(5) );

	var extrudeSettings = {
		steps: parseFloat(heightSegments),
		depth: parseFloat(height),
		bevelEnabled: bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments)
	};
	
	//var heartGeometry = new THREE.ShapeGeometry( heartShape,12 );
	
	var heartPoints = heartShape.extractPoints(segments);
	heartShape = new THREE.Shape(heartPoints.shape);
	
	var geometry = new THREE.ExtrudeGeometry( heartShape, extrudeSettings );
	this.merge(geometry);

	var rotationMatrix = new THREE.Matrix4();
		
	//quaterna di base
	var quaternion = new THREE.Quaternion();
	
	//traslazione di base
	var translation = new THREE.Vector3(0,0,0);
	
	//setto la scala a seconda della scala della mesh
	var scale = new THREE.Vector3(1,1,1);
	
	//setto la quaterna a seconda della rotazione della mesh
	quaternion.setFromEuler(new THREE.Euler(
		Math.PI / 2,
		0,
		0,
		"XYZ"	
	));
	//compongo la matrice ed aggiornaro la mesh
	rotationMatrix.compose(translation,quaternion,scale);
	this.applyMatrix( rotationMatrix );
	
	this.center();
	this.mergeVertices();
}

THREE.HeartGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.HeartGeometry.prototype.constructor = THREE.HeartGeometry;

THREE.HeartGeometry.prototype.refactor = function(num){
	return ((num * this.parameters.size) / 5);
}