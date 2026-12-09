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

THREE.Workplane = function ( size, step, font, color1, color2, noaddon, interface ) {
	this.size = size;
	this.step = step;
	this.decimals = false;
	this.font = font;
	this.interface = interface;
	THREE.Workplane.instances = THREE.Workplane.instances || [];
	THREE.Workplane.instances.push(this);
	if(typeof(color1) == "undefined"){
		this.color1 = new THREE.Color( 0xc4d8ea );	
	}else{
		this.color1 = new THREE.Color(color1);
	}
	
	if(typeof(color2) == "undefined"){
		this.color2 = new THREE.Color( 0xe2e9f2 );	
	}else{
		this.color2 = new THREE.Color(color2);
	}
	
	if(typeof(noaddon) == "undefined"){
		this.noaddon = false;	
	}else{
		this.noaddon = noaddon;
	}

	if(typeof(interface) == "undefined"){
		this.interface = 1;	
	}

	this.gradients = {
		v : [
			0x2D94C6,
			0x2D94C6,
			0x2C86C8,
			0x2E74BA, 
			0x2F66AF, 
			0x2B4F9E,
			0x2A4596,
			0x2D4294,
			0x354093,
			0x453E92,
			0x543C90,
			0x5F3C90,
			0x663C90,
			0x733D90,
			0x813F91,
			0x944292,
			0xA53E8F,
			0xBA3089,
			0xCB0470,
			0xCB0767,
			0xCC0A5E,
			0xCC0E50,
			0xCC1417
		],
		h : [
			0xCC1417,
			0xCD181A,
			0xCD3A1A,
			0xCC4A1A,
			0xCC621E,
			0xCC711E,
			0xCB8221,
			0xCC8B24,
			0xCC9424,
			0xCDAC26,
			0xCDCC28,
			0xACCA2E,
			0x93C136,
			0x75B838,
			0x5FB23D,
			0x49AD3D,
			0x40AE60,
			0x3BB08A,
			0x3BAF9C,
			0x3AADAD,
			0x3CA5AA,
			0x3C9EA7,
			0x3D92A5,
			0x3F8BA3,
			0x407DA0,
			0x3F779F,
			0x3E6A9C
		]
	}
	
	this.boundsColor = new THREE.Color(0x79bcd2);
	this.setSize(this.size);
};


THREE.Workplane.prototype = Object.create( THREE.LineSegments.prototype );

// Local +Y is the workplane normal. Use the direction of the rays for
// orthography and the camera's position relative to the plane in perspective.
THREE.Workplane.prototype.undersideWeight = (function(){
	var origin = new THREE.Vector3(), direction = new THREE.Vector3(), normal = new THREE.Vector3();
	var normalMatrix = new THREE.Matrix3();
	return function(camera){
		this.updateMatrixWorld(true);
		normal.set(0,1,0).applyMatrix3(normalMatrix.getNormalMatrix(this.matrixWorld)).normalize();
		if(camera.isOrthographicCamera){
			camera.getWorldDirection(direction).negate();
		}else{
			origin.setFromMatrixPosition(this.matrixWorld);
			direction.setFromMatrixPosition(camera.matrixWorld).sub(origin).normalize();
		}
		var t = Math.max(0, Math.min(1, -direction.dot(normal) / .55));
		return t*t*(3-2*t);
	};
})();

THREE.Workplane.prototype.renderWithUnderside = function(camera, fill, draw){
	var weight = this.undersideWeight(camera);
	if(!weight || !this.visible) return draw();
	var channels = [[this.material,.09]];
	this.children.forEach(function(child){
		if(child.isMesh && child.material) channels.push([child.material,.18]);
	});
	if(fill && fill.material) channels.push([fill.material,.12]);
	var states = channels.map(function(entry){
		var material = entry[0], state = [material,material.opacity,material.transparent,material.depthWrite];
		material.opacity *= 1-weight*(1-entry[1]);
		material.transparent = true;
		material.depthWrite = false;
		return state;
	});
	try { return draw(); }
	finally {
		states.forEach(function(state){
			var material = state[0];
			material.opacity = state[1];
			material.transparent = state[2];
			material.depthWrite = state[3];
		});
	}
};
THREE.Workplane.prototype.constructor = THREE.Workplane;

THREE.Workplane.prototype.setDecimals = function(toggle){
	this.decimals = toggle;
	//this.setSize(this.size);
}

THREE.Workplane.prototype.setSize = function(size){
	this.children = [];
	var geometry = new THREE.Geometry();
	var material = new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } );
	var labelsSize = JSON.parse(JSON.stringify(size));
	var fakeSize = JSON.parse(JSON.stringify(size));
	var kidsIndex = {
		h : [],
		v : []
	}
	// Assicura che siano pari (per centrare correttamente)
	if(fakeSize.w % 2 != 0){
		fakeSize.w += 1;
	}
	
	if(fakeSize.h % 2 != 0){
		fakeSize.h += 1;
	}
	
	//horizontal lines
	for ( var i = - (fakeSize.h/2); i <= fakeSize.h/2; i += this.step ) {
		var draw = false;
		
		if(this.decimals){
			draw = true;
		}else{
			if(i%(this.step*10) === 0){
				draw = true;
			}	
		}
		
		if(draw){
			if(this.interface === 0){
				kidsIndex.v.push(i);
			}
			geometry.vertices.push(
				new THREE.Vector3( - (fakeSize.w/2), 0, i ),
				new THREE.Vector3( (fakeSize.w/2), 0, i )
			);
			var color = (i%(this.step*10)) === 0 ? this.color1 : this.color2;
			geometry.colors.push( color, color );
		}
	}
	
	//vertical lines
	for ( var i = - (fakeSize.w/2); i <= fakeSize.w/2; i += this.step ) {
		var draw = false;
		
		if(this.decimals){
			draw = true;
		}else{
			if(i%(this.step*10) === 0){
				draw = true;
			}	
		}
		
		if(draw){
			if(this.interface === 0){
				kidsIndex.h.push(i);
			}
			geometry.vertices.push(
				new THREE.Vector3( i, 0, - (fakeSize.h/2)), 
				new THREE.Vector3( i, 0, (fakeSize.h/2))
			);
			var color = (i%(this.step*10)) === 0 ? this.color1 : this.color2;
			
			geometry.colors.push( color, color );
		}
	}
	/*
		kidsIndex.h.push(
					[
						new THREE.Vector3( - (fakeSize.w/2), 0, i ),
						new THREE.Vector3( - (fakeSize.w/2), 0, i ),
						new THREE.Vector3( - (fakeSize.w/2), 0, i ),
						new THREE.Vector3( - (fakeSize.w/2), 0, i )
					]
				);

		kidsIndex.v.push(
					[
						new THREE.Vector3( i, 0, - (fakeSize.h/2)),
						new THREE.Vector3( i+10, 0, - (fakeSize.h/2)),
						new THREE.Vector3( i+10, 0, - (fakeSize.h/2) + 5),
						new THREE.Vector3( i, 0, - (fakeSize.h/2) + 5)
					]
				);

	*/
	
	//bounds
	geometry.vertices.push(
		new THREE.Vector3( - (fakeSize.w/2), 0, - (fakeSize.h/2)), 
		new THREE.Vector3(   (fakeSize.w/2), 0, - (fakeSize.h/2))
	);
	var color = this.color1;
	geometry.colors.push( color, color);
	
	geometry.vertices.push(
		new THREE.Vector3(   (fakeSize.w/2), 0, - (fakeSize.h/2)), 
		new THREE.Vector3(   (fakeSize.w/2), 0,   (fakeSize.h/2))
	);
	geometry.colors.push( color, color);
	
	geometry.vertices.push(
		new THREE.Vector3(   (fakeSize.w/2) , 0,  (fakeSize.h/2)), 
		new THREE.Vector3( - (fakeSize.w/2) , 0,  (fakeSize.h/2))
	);
	geometry.colors.push( color, color);
	
	geometry.vertices.push(
		new THREE.Vector3( - (fakeSize.w/2), 0,   (fakeSize.h/2)), 
		new THREE.Vector3( - (fakeSize.w/2), 0, - (fakeSize.h/2))
	);
	geometry.colors.push( color, color);
	
	
	if(typeof(this.geometry) != "undefined" ){
		this.geometry.dispose();
		this.geometry = geometry;
		this.geometry.computeBoundingBox();
	}else{
		THREE.LineSegments.call( this, geometry, material );	
	}
	
	if(!this.noaddon){
		//left bound stripe
		
		if(this.interface === 0){
			var planeGeometry = new THREE.PlaneGeometry( 5, fakeSize.h,1,22);

			for(var i=0;i<planeGeometry.faces.length;i++){
				var face = planeGeometry.faces[i];

				if(i%2 == 0){
					planeGeometry.faces[i].vertexColors[0] = new THREE.Color( this.gradients.v[this.gradients.v.length-1-parseInt(i/2)] );
					planeGeometry.faces[i].vertexColors[1] = new THREE.Color( this.gradients.v[(this.gradients.v.length-1-parseInt(i/2))-1] );
					planeGeometry.faces[i].vertexColors[2] = new THREE.Color( this.gradients.v[this.gradients.v.length-1-parseInt(i/2)] );
				}else{
					planeGeometry.faces[i].vertexColors[0] = new THREE.Color( this.gradients.v[(this.gradients.v.length-1-parseInt(i/2))-1] );
					planeGeometry.faces[i].vertexColors[1] = new THREE.Color( this.gradients.v[(this.gradients.v.length-1-parseInt(i/2))-1] );
					planeGeometry.faces[i].vertexColors[2] = new THREE.Color( this.gradients.v[this.gradients.v.length-1-parseInt(i/2)] );
				}
			}
			var material = new THREE.MeshBasicMaterial( {color:0xffffff,transparent:true, opacity:1,side: THREE.DoubleSide, vertexColors: THREE.VertexColors} );
		}else{
			var planeGeometry = new THREE.PlaneGeometry( 5, fakeSize.h);
			var material = new THREE.MeshBasicMaterial( {color: color, transparent:true, opacity:0.3,side: THREE.DoubleSide} );
		}
		var plane = new THREE.Mesh( planeGeometry, material );
		planeGeometry.computeVertexNormals();
		plane.rotation.x = THREE.Math.degToRad(90);
		plane.position.x = -(fakeSize.w/2) + 2.5; 
		if(this.interface === 0){
			plane.position.y = -0.001;
		}else{
			plane.position.y = 0;
		}
		
		this.add( plane );
		
		//right bound stripe

		if(this.interface === 0){
			var planeGeometry = new THREE.Geometry();
			var vertexCount = 0;
			for(var i=0;i<kidsIndex.v.length;i++){
				if(i%2 == 0){
					var thisVertex = kidsIndex.v[i];
					var nextVertex = kidsIndex.v[i+1];

					if(typeof(nextVertex) != "undefined"){
						planeGeometry.vertices.push(
							new THREE.Vector3( - 2.5, 0, thisVertex),
							new THREE.Vector3( + 2.5, 0, thisVertex),
							new THREE.Vector3( + 2.5, 0, nextVertex),
							new THREE.Vector3( - 2.5, 0, nextVertex)
						)
						var face = new THREE.Face3( vertexCount, vertexCount + 1, vertexCount+2, new THREE.Vector3( 0, 1, 0 ));
						planeGeometry.faces.push( face );
						var face = new THREE.Face3( vertexCount, vertexCount+2, vertexCount+3, new THREE.Vector3( 0, 1, 0 ));
						
						planeGeometry.faces.push( face );
						vertexCount += 4;	
					}
					
				}
			}
			var material = new THREE.MeshBasicMaterial( {color: new THREE.Color(0xc8e6ef), transparent:true, opacity:1,side: THREE.DoubleSide} );
		}else{
			var planeGeometry = new THREE.PlaneGeometry( 5, fakeSize.h,1,size.h);
			var material = new THREE.MeshBasicMaterial( {color: color, transparent:true, opacity:0.3,side: THREE.DoubleSide} );
		}
		var plane = new THREE.Mesh( planeGeometry, material );
		if(this.interface !== 0){
			plane.rotation.x = THREE.Math.degToRad(90);
		}
		plane.position.x = (fakeSize.w/2) - 2.5;
		if(this.interface === 0){
			plane.position.y = -0.002;
		}else{
			plane.position.y = 0;
		} 
		this.add( plane );
		
		//top bound stripe

		if(this.interface === 0){
			var planeGeometry = new THREE.Geometry();
			var vertexCount = 0;
			for(var i=0;i<kidsIndex.h.length;i++){
				if(i%2 == 0){
					var thisVertex = kidsIndex.h[i];
					var nextVertex = kidsIndex.h[i+1];
					if(typeof(nextVertex) != "undefined"){
						planeGeometry.vertices.push(
							new THREE.Vector3( thisVertex, 0, -2.5),
							new THREE.Vector3( thisVertex, 0, +2.5),
							new THREE.Vector3( nextVertex, 0, -2.5),
							new THREE.Vector3( nextVertex, 0, +2.5)
						)
						var face = new THREE.Face3( vertexCount, vertexCount + 1, vertexCount+2, new THREE.Vector3( 0, 1, 0 ));
						planeGeometry.faces.push( face );
						var face = new THREE.Face3( vertexCount+2, vertexCount+1, vertexCount+3, new THREE.Vector3( 0, 1, 0 ));
						
						planeGeometry.faces.push( face );
						vertexCount += 4;	
					}
					
				}
			}
			var material = new THREE.MeshBasicMaterial( {color: new THREE.Color(0xc8e6ef), transparent:true, opacity:1,side: THREE.DoubleSide} );
		}else{
			var planeGeometry = new THREE.PlaneGeometry( fakeSize.w - 10, 5,size.w,1);
			var material = new THREE.MeshBasicMaterial( {color: color, transparent:true, opacity:0.3,side: THREE.DoubleSide} );
		}
		var plane = new THREE.Mesh( planeGeometry, material );
		if(this.interface !== 0){
			plane.rotation.x = THREE.Math.degToRad(90);
		}
		plane.position.z = - (fakeSize.h/2) + 2.5; 
		
		if(this.interface === 0){
			plane.position.y = -0.01;
		}else{
			plane.position.y = 0;
		}
		this.add( plane );
		
		//bottom bound stripe
		/*var planeGeometry = new THREE.PlaneGeometry( fakeSize.w - 10 , 5);
		var material = new THREE.MeshBasicMaterial( {color: color, transparent:true, opacity:0.3,side: THREE.DoubleSide} );*/
		if(this.interface === 0){
			var planeGeometry = new THREE.PlaneGeometry( fakeSize.w , 5,26,1);
			
			for(var i=0;i<planeGeometry.faces.length;i++){
				var face = planeGeometry.faces[i];

				if(i%2 == 0){
					planeGeometry.faces[i].vertexColors[0] = new THREE.Color( this.gradients.h[parseInt(i/2)] );
					planeGeometry.faces[i].vertexColors[1] = new THREE.Color( this.gradients.h[parseInt(i/2)] );
					planeGeometry.faces[i].vertexColors[2] = new THREE.Color( this.gradients.h[parseInt(i/2)+1] );
				}else{
					planeGeometry.faces[i].vertexColors[0] = new THREE.Color( this.gradients.h[parseInt(i/2)] );
					planeGeometry.faces[i].vertexColors[1] = new THREE.Color( this.gradients.h[parseInt(i/2)+1] );
					planeGeometry.faces[i].vertexColors[2] = new THREE.Color( this.gradients.h[parseInt(i/2)+1] );
				}
			}
			planeGeometry.mergeVertices();
			var material = new THREE.MeshBasicMaterial( {color:0xffffff,transparent:true, opacity:1,side: THREE.DoubleSide, vertexColors: THREE.VertexColors} );
		}else{
			var planeGeometry = new THREE.PlaneGeometry( fakeSize.w - 10 , 5);
			var material = new THREE.MeshBasicMaterial( {color: color, transparent:true, opacity:0.3,side: THREE.DoubleSide} );
		}
		var plane = new THREE.Mesh( planeGeometry, material );
		plane.rotation.x = THREE.Math.degToRad(90);
		plane.position.z = (fakeSize.h/2) - 2.5; 
		if(this.interface === 0){
			plane.position.y = -0.001;
		}else{
			plane.position.y = 0;
		}
		this.add( plane );
		
		//bounds labels 
		var textDefaults = {
			font: this.font,
			size: 4,
			height: 0,
			curveSegments:12,
			bevelEnabled:false
			
		};
		var textDefaultsSizes = {
			font: this.font,
			size: 3,
			height: 0,
			curveSegments:12,
			bevelEnabled:false
			
		};
		
		this.addLocaleLabel("front", textDefaults, color, function(textObject){
			textObject.rotation.x = THREE.Math.degToRad(-90);
			textObject.position.z = (fakeSize.h/2) + 5;
		});
		
		if(this.interface !== 0){
			var textGeometry = new THREE.TextGeometry( labelsSize.w+" mm", textDefaultsSizes );
			textGeometry.center();
			var textObject = new THREE.Mesh( textGeometry, new THREE.MeshBasicMaterial( {color:color,side: THREE.DoubleSide} ));
			textObject.rotation.x = THREE.Math.degToRad(-90);
			textObject.position.z = (fakeSize.h/2) - 2.5;
			this.add(textObject);
		}
		
		this.addLocaleLabel("back", textDefaults, color, function(textObject){
			textObject.rotation.x = THREE.Math.degToRad(90);
			textObject.rotation.y = THREE.Math.degToRad(180);
			textObject.position.z = -(fakeSize.h/2) - 5;
		});
		
		if(this.interface !== 0){
			var textGeometry = new THREE.TextGeometry( labelsSize.w+" mm", textDefaultsSizes );
			textGeometry.center();
			var textObject = new THREE.Mesh( textGeometry, new THREE.MeshBasicMaterial( {color:color,side: THREE.DoubleSide} ));
			textObject.rotation.x = THREE.Math.degToRad(90);
			textObject.rotation.y = THREE.Math.degToRad(180);
			textObject.position.z = -(fakeSize.h/2) + 2.5;
			this.add(textObject);
		}
		
		this.addLocaleLabel("left", textDefaults, color, function(textObject){
			textObject.rotation.x = THREE.Math.degToRad(-90);
			textObject.rotation.z = THREE.Math.degToRad(270);
			textObject.position.x = -(fakeSize.w/2) - 5;
		});
		
		if(this.interface !== 0){
			var textGeometry = new THREE.TextGeometry( labelsSize.h+" mm", textDefaultsSizes );
			textGeometry.center();		
			var textObject = new THREE.Mesh( textGeometry, new THREE.MeshBasicMaterial( {color:color,side: THREE.DoubleSide} ));
			textObject.rotation.x = THREE.Math.degToRad(-90);
			textObject.rotation.z = THREE.Math.degToRad(270);
			textObject.position.x = -(fakeSize.w/2) + 2.5;
			this.add(textObject);
		}
		
		this.addLocaleLabel("right", textDefaults, color, function(textObject){
			textObject.rotation.x = THREE.Math.degToRad(-90);
			textObject.rotation.z = THREE.Math.degToRad(90);
			textObject.position.x = (fakeSize.w/2) + 5;
		});
		
		if(this.interface !== 0){
			var textGeometry = new THREE.TextGeometry( labelsSize.h+" mm", textDefaultsSizes );
			textGeometry.center();		
			var textObject = new THREE.Mesh( textGeometry, new THREE.MeshBasicMaterial( {color:color,side: THREE.DoubleSide} ));
			textObject.rotation.x = THREE.Math.degToRad(-90);
			textObject.rotation.z = THREE.Math.degToRad(90);
			textObject.position.x = (fakeSize.w/2) - 2.5;
			this.add(textObject);
		}
	}
}

THREE.Workplane.prototype.localeLabelText = function(labelId){
	var key = "workplane.label." + labelId;
	return (window.ScholastiCADI18n && typeof window.ScholastiCADI18n.t === "function") ? window.ScholastiCADI18n.t(key) : key;
};

THREE.Workplane.prototype.addLocaleLabel = function(labelId, textDefaults, color, positionLabel){
	var textGeometry = new THREE.TextGeometry(this.localeLabelText(labelId), textDefaults);
	textGeometry.center();
	var textObject = new THREE.Mesh(textGeometry, new THREE.MeshBasicMaterial({color:color, side:THREE.DoubleSide}));
	textObject.userData.workplaneLocaleLabel = labelId;
	positionLabel(textObject);
	this.add(textObject);
};

THREE.Workplane.prototype.rebuildLabelsForLocale = function(){
	var labels = this.children.filter(function(child){ return child.userData && child.userData.workplaneLocaleLabel; });
	labels.forEach(function(label){
		this.remove(label);
		if(label.geometry){ label.geometry.dispose(); }
		if(label.material){
			if(Array.isArray(label.material)){ label.material.forEach(function(material){ material.dispose(); }); }
			else { label.material.dispose(); }
		}
	}, this);
	var size = this.size || {w:0, h:0};
	var fakeSize = {w:size.w, h:size.h};
	if(fakeSize.w % 2 !== 0){ fakeSize.w += 1; }
	if(fakeSize.h % 2 !== 0){ fakeSize.h += 1; }
	var textDefaults = {font:this.font, size:4, height:0, curveSegments:12, bevelEnabled:false};
	var color = this.color1;
	this.addLocaleLabel("front", textDefaults, color, function(label){ label.rotation.x = THREE.Math.degToRad(-90); label.position.z = (fakeSize.h / 2) + 5; });
	this.addLocaleLabel("back", textDefaults, color, function(label){ label.rotation.x = THREE.Math.degToRad(90); label.rotation.y = THREE.Math.degToRad(180); label.position.z = -(fakeSize.h / 2) - 5; });
	this.addLocaleLabel("left", textDefaults, color, function(label){ label.rotation.x = THREE.Math.degToRad(-90); label.rotation.z = THREE.Math.degToRad(270); label.position.x = -(fakeSize.w / 2) - 5; });
	this.addLocaleLabel("right", textDefaults, color, function(label){ label.rotation.x = THREE.Math.degToRad(-90); label.rotation.z = THREE.Math.degToRad(90); label.position.x = (fakeSize.w / 2) + 5; });
};

if(window.ScholastiCADI18n && !THREE.Workplane.localeRefreshRegistered){
	THREE.Workplane.localeRefreshRegistered = true;
	window.ScholastiCADI18n.onLocaleChanged(function(){
		THREE.Workplane.instances.slice().forEach(function(workplane){ workplane.rebuildLabelsForLocale(); });
	});
}

THREE.Workplane.prototype.setColors = function( colorCenterLine, colorGrid ) {

	this.color1.set( colorCenterLine );
	this.color2.set( colorGrid );

	this.geometry.colorsNeedUpdate = true;
};
