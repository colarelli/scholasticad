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

THREE.HalfsphereGeometry = function( radius, widthSegments, heightSegments ) {

	THREE.Geometry.call( this );

	this.type = 'HalfsphereGeometry';

	this.parameters = {
		radius: radius,
		widthSegments: widthSegments,
		heightSegments: heightSegments
	};

	this.fromBufferGeometry( new THREE.SphereBufferGeometry( radius, widthSegments, heightSegments, 0, Math.PI, 0, Math.PI ) );
	
	// The phi=0..PI cut follows both meridians: its perimeter has twice
	// SphereBufferGeometry's effective heightSegments, starting at a pole.
	// Starting the cap at PI/2 matches that phase for odd as well as even counts.
	var effectiveHeightSegments = Math.max( 2, Math.floor( heightSegments ) || 6 );
	var circleGeometry = new THREE.CircleGeometry( radius, effectiveHeightSegments * 2, Math.PI / 2 );
	circleGeometry.scale( - 1, 1, 1 );
	
	this.merge(circleGeometry);
	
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
	this.applyMatrix( rotationMatrix );
	
	this.center();
	this.mergeVertices();
}

THREE.HalfsphereGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.HalfsphereGeometry.prototype.constructor = THREE.HalfsphereGeometry;
