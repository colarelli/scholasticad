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

THREE.RotationCube = function (font) {
	var geometry = new THREE.BoxGeometry(20,20,20);
	var material = new THREE.MeshLambertMaterial( { visible: true,color:0xffffff, side: THREE.FrontSide,transparent:true,opacity:0 });

	this.geometry = geometry;
	this.intersectables = [];
	this.rotating = false;
	this.localeFont = font;

	THREE.Mesh.call( this, geometry, material );
	THREE.RotationCube.instances = THREE.RotationCube.instances || [];
	THREE.RotationCube.instances.push(this);

	this.name = "rotation-cube";
	this.type = "RotationCube";

	var outlineMaterial = new THREE.MeshBasicMaterial( { color: new THREE.Color("rgb(45,110,126)"), side: THREE.BackSide } );
	var outline = new THREE.Mesh( this.geometry, outlineMaterial );
	outline.scale.multiplyScalar(1.05);
	outline.name = "outline";
	this.add(outline);

	//bordi verticali
	var geometry = new THREE.BoxGeometry( 4, 12 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,0,8));
	plane.name = "right-center-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry( 4, 12 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,0,8));
	plane.name = "left-center-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry( 4, 12 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,0,-8));
	plane.name = "right-center-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry( 4, 12 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,0,-8));
	plane.name = "left-center-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);


	//bordi orizzontali
	var geometry = new THREE.BoxGeometry( 12, 4 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,8,8));
	plane.name = "center-top-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry( 12, 4 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,-8,8));
	plane.name = "center-bottom-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry( 12, 4 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,8,-8));
	plane.name = "center-top-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry( 12, 4 ,4 );
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,-8,-8));
	plane.name = "center-bottom-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	//bordi orizzontali
	var geometry = new THREE.BoxGeometry(4,4,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,8,0));
	plane.name = "right-top-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,8,0));
	plane.name = "left-top-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,-8,0));
	plane.name = "right-bottom-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,-8,0));
	plane.name = "left-bottom-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	//cubi angoli
	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,8,8));
	plane.name = "right-top-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,-8,8));
	plane.name = "right-bottom-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,-8,8));
	plane.name = "left-bottom-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,8,8));
	plane.name = "left-top-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,8,-8));
	plane.name = "right-top-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(8,-8,-8));
	plane.name = "right-bottom-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,-8,-8));
	plane.name = "left-bottom-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.BoxGeometry(4,4,4);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-8,8,-8));
	plane.name = "left-top-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);
	
	//piani
	var geometry = new THREE.PlaneGeometry(12,12,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,0,10));
	plane.name = "center-center-front";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.PlaneGeometry(12,12,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,0,-10));
	plane.rotation.y = THREE.Math.degToRad(180);
	plane.name = "center-center-back";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.PlaneGeometry(12,12,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(10,0,0));
	plane.rotation.y = THREE.Math.degToRad(90);
	plane.name = "right-center-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.PlaneGeometry(12,12,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(-10,0,0));
	plane.rotation.y = THREE.Math.degToRad(-90);
	plane.name = "left-center-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.PlaneGeometry(12,12,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,10,0));
	plane.rotation.x = THREE.Math.degToRad(-90);
	plane.name = "center-top-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var geometry = new THREE.PlaneGeometry(12,12,12);
	var material = new THREE.MeshLambertMaterial( {color: 0xffffff, side: THREE.FrontSide} );
	var plane = new THREE.Mesh( geometry, material );
	plane.position.copy(new THREE.Vector3(0,-10,0));
	plane.rotation.x = THREE.Math.degToRad(90);
	plane.name = "center-bottom-center";
	plane.role = "cp";
	this.add( plane );
	this.intersectables.push(plane);

	var textDefaults = {
		font: font,
		size: 3.2,
		height: 0,
		curveSegments:12,
		bevelEnabled:false
	};
		
	this.addLocaleLabel("front", textDefaults, function(textObject){ textObject.position.z = 10.001; });

	this.addLocaleLabel("top", textDefaults, function(textObject){ textObject.rotation.x = THREE.Math.degToRad(-90); textObject.position.y = 10.001; });

	this.addLocaleLabel("back", textDefaults, function(textObject){ textObject.rotation.y = THREE.Math.degToRad(180); textObject.position.z = -10.001; });

	this.addLocaleLabel("bottom", textDefaults, function(textObject){ textObject.rotation.x = THREE.Math.degToRad(90); textObject.position.y = -10.001; });

	this.addLocaleLabel("left", textDefaults, function(textObject){ textObject.rotation.y = THREE.Math.degToRad(-90); textObject.position.x = -10.001; });

	this.addLocaleLabel("right", textDefaults, function(textObject){ textObject.rotation.y = THREE.Math.degToRad(90); textObject.position.x = 10.001; });
};

THREE.RotationCube.prototype = Object.create( THREE.Mesh.prototype );
THREE.RotationCube.prototype.constructor = THREE.RotationCube;

THREE.RotationCube.prototype.localeLabelText = function(labelId){
	var key = "navigationCube.label." + labelId;
	return (window.ScholastiCADI18n && typeof window.ScholastiCADI18n.t === "function") ? window.ScholastiCADI18n.t(key) : key;
};

THREE.RotationCube.prototype.addLocaleLabel = function(labelId, textDefaults, positionLabel){
	var textGeometry = new THREE.TextGeometry(this.localeLabelText(labelId), textDefaults);
	textGeometry.center();
	var textObject = new THREE.Mesh(textGeometry, new THREE.MeshBasicMaterial({color:new THREE.Color("rgb(45,110,126)"), side:THREE.DoubleSide}));
	textObject.userData.rotationCubeLocaleLabel = labelId;
	positionLabel(textObject);
	this.add(textObject);
};

THREE.RotationCube.prototype.rebuildLabelsForLocale = function(){
	var labels = this.children.filter(function(child){ return child.userData && child.userData.rotationCubeLocaleLabel; });
	labels.forEach(function(label){
		this.remove(label);
		if(label.geometry){ label.geometry.dispose(); }
		if(label.material){ label.material.dispose(); }
	}, this);
	var textDefaults = {font:this.localeFont, size:3.2, height:0, curveSegments:12, bevelEnabled:false};
	this.addLocaleLabel("front", textDefaults, function(label){ label.position.z = 10.001; });
	this.addLocaleLabel("top", textDefaults, function(label){ label.rotation.x = THREE.Math.degToRad(-90); label.position.y = 10.001; });
	this.addLocaleLabel("back", textDefaults, function(label){ label.rotation.y = THREE.Math.degToRad(180); label.position.z = -10.001; });
	this.addLocaleLabel("bottom", textDefaults, function(label){ label.rotation.x = THREE.Math.degToRad(90); label.position.y = -10.001; });
	this.addLocaleLabel("left", textDefaults, function(label){ label.rotation.y = THREE.Math.degToRad(-90); label.position.x = -10.001; });
	this.addLocaleLabel("right", textDefaults, function(label){ label.rotation.y = THREE.Math.degToRad(90); label.position.x = 10.001; });
};

if(window.ScholastiCADI18n && !THREE.RotationCube.localeRefreshRegistered){
	THREE.RotationCube.localeRefreshRegistered = true;
	window.ScholastiCADI18n.onLocaleChanged(function(){
		THREE.RotationCube.instances.slice().forEach(function(cube){ cube.rebuildLabelsForLocale(); });
	});
}


THREE.RotationCube.prototype.highlightGuide = function(obj){
	this.resetGuides();
	if(obj.hasOwnProperty("role")){
		obj.material.color.setHex(0x8dd5e8);
	}
}

THREE.RotationCube.prototype.resetGuides = function(){
	this.traverse(function(child){
		if(child.hasOwnProperty("role")){
			child.material.color.setHex(0xffffff);		
		}
	});
}
