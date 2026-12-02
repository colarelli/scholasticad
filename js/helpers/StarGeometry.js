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

THREE.StarGeometry = function( peaks, size, height, bevelEnabled, bevelThickness, bevelSize, bevelSegments, heightSegments) {

	THREE.Geometry.call( this );

	this.type = 'StarGeometry';

	this.parameters = {
		peaks: parseFloat(peaks),
		size: parseFloat(size),
		height : parseFloat(height),
		bevelEnabled : bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments),
		heightSegments : parseFloat(heightSegments)
	};
	var pts = [];

	for ( var i = 0; i < peaks * 2; i ++ ) {
		var l = i % 2 == 1 ? size : size*2;
		var a = i / peaks * Math.PI;
		
		pts.push( new THREE.Vector2 ( Math.cos( a ) * l, Math.sin( a ) * l ) );
	}
	var starShape = new THREE.Shape( pts );
	
	var extrudeSettings = {
		steps: parseFloat(heightSegments),
		depth: parseFloat(height),
		bevelEnabled: bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments)
	};
	
	var geometry = new THREE.ExtrudeGeometry( starShape, extrudeSettings );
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
		Math.PI * 1.5,
		0,
		Math.PI/2*peaks,
		"XYZ"	
	));
	//compongo la matrice ed aggiornaro la mesh
	rotationMatrix.compose(translation,quaternion,scale);
	this.applyMatrix( rotationMatrix );
	
	this.center();
	this.mergeVertices();
}

THREE.StarGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.StarGeometry.prototype.constructor = THREE.StarGeometry;