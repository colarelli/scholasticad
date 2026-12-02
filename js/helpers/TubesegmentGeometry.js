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

THREE.TubesegmentGeometry = function( innerRadius, outerRadius, height, segments, bevelEnabled, bevelThickness, bevelSize, bevelSegments, heightSegments) {

	THREE.Geometry.call( this );

	this.type = 'TubesegmentGeometry';

	var radialSegments = parseInt(segments, 10);
	if(!isFinite(radialSegments)){
		radialSegments = 12;
	}
	radialSegments = Math.max(3, radialSegments);

	this.parameters = {
		innerRadius: parseFloat(innerRadius),
		outerRadius: parseFloat(outerRadius),
		height: parseFloat(height),
		segments: radialSegments,
		bevelEnabled : bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments),
		heightSegments : parseFloat(heightSegments)
	};
	
	var outerShape = new THREE.Shape();
	
	outerShape.moveTo( 0, -outerRadius);
	outerShape.absarc(0,0,outerRadius,0,Math.PI * 2,true);
	outerShape.moveTo( 0, -outerRadius);
	
	innerPath = new THREE.Path();
	innerPath.moveTo( 0, -innerRadius );
	innerPath.absarc(0,0,innerRadius,0,Math.PI * 2,false);
	innerPath.moveTo( 0, -innerRadius );
	
	outerShape.holes.push(innerPath);
	outerShape.closed = true;
	
	var extrudeSettings = {
		steps: parseFloat(heightSegments),
		curveSegments: radialSegments,
		depth: parseFloat(height),
		bevelEnabled: bevelEnabled,
		bevelThickness: parseFloat(bevelThickness),
		bevelSize: parseFloat(bevelSize),
		bevelSegments: parseFloat(bevelSegments)
	};
	
	var geometry = new THREE.ExtrudeGeometry( outerShape, extrudeSettings );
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
		0,
		"XYZ"	
	));
	//compongo la matrice ed aggiornaro la mesh
	rotationMatrix.compose(translation,quaternion,scale);

	//this.applyMatrix( rotationMatrix );
	
	this.center();
	this.applyMatrix( rotationMatrix );
	
	//this.mergeVertices();
}

THREE.TubesegmentGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.TubesegmentGeometry.prototype.constructor = THREE.TubesegmentGeometry;
