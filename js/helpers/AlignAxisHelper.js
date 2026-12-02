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

THREE.AlignAxisHelper = function ( size,camera,font ) {

	this.size = size || 1;

	var vertices = new Float32Array( [
		0, 0, 0,  this.size, 0, 0,
		0, 0, 0,  0, this.size, 0,
		0, 0, 0,  0, 0, this.size
	] );
	
	

	var colors = new Float32Array( [
		22/255, 111/255, 46/255,  	51/255, 255/255, 106/255,
		0, 165/255, 182/255,  		0, 231/255, 255/255,
		167/255, 21/255, 120/255,  	255/255, 34/255, 184/255
	] );

	var geometry = new THREE.BufferGeometry();
	geometry.addAttribute( 'position', new THREE.BufferAttribute( vertices, 3 ) );
	geometry.addAttribute( 'color', new THREE.BufferAttribute( colors, 3 ) );

	var material = new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } );
	var that = this;

	THREE.LineSegments.call( this, geometry, material );
	
	//aggiunta nomi degli assi
	var textDefaults = {
		font: font,
		size: 6,
		height: 0,
		curveSegments:12,
		bevelEnabled:false
		
	};
	var geometry = new THREE.TextGeometry( "X", textDefaults );
	geometry.center();
			
	var object = new THREE.Mesh( geometry, new THREE.MeshBasicMaterial( {color:0x166F2E,side: THREE.DoubleSide} ));
	
	object.position.x = this.size + 6;
	object.position.y = 3;
	object.position.z = 0;
	
	object.rotation.x = camera.rotation.x;
	object.rotation.y = camera.rotation.y;
	object.rotation.z = camera.rotation.z;
	
	object.castShadow = false;
	object.receiveShadow = false;
	this.camera
	
	that.add(object);
	
	var geometry = new THREE.TextGeometry( "Z", textDefaults );
	geometry.center();
			
	var object = new THREE.Mesh( geometry, new THREE.MeshBasicMaterial( {color:0x00a5b6,side: THREE.DoubleSide} ));
	
	object.position.x = 0;
	object.position.y = this.size + 6;
	object.position.z = 0;
	
	object.rotation.x = camera.rotation.x;
	object.rotation.y = camera.rotation.y;
	object.rotation.z = camera.rotation.z;
	
	object.castShadow = false;
	object.receiveShadow = false;
	
	that.add(object);
	
	var geometry = new THREE.TextGeometry( "Y", textDefaults );
	geometry.center();
			
	var object = new THREE.Mesh( geometry, new THREE.MeshBasicMaterial( {color:0xE67E22,side: THREE.DoubleSide} ));
	
	object.position.x = 0;
	object.position.y = 3;
	object.position.z = this.size + 6;
	
	object.rotation.x = camera.rotation.x;
	object.rotation.y = camera.rotation.y;
	object.rotation.z = camera.rotation.z;
	
	object.castShadow = false;
	object.receiveShadow = false;
	
	that.add(object);
};

THREE.AlignAxisHelper.prototype = Object.create( THREE.LineSegments.prototype );
THREE.AlignAxisHelper.prototype.constructor = THREE.AlignAxisHelper;
