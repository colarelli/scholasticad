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

THREE.MaxHeightPlane = function ( size, font) {
	this.size = size;
	this.font = font;
	this.color1 = new THREE.Color( 0xc4d8ea );	
	this.color2 = new THREE.Color( 0xe2e9f2 );	
	this.visible = true;
	THREE.MaxHeightPlane.instances = THREE.MaxHeightPlane.instances || [];
	THREE.MaxHeightPlane.instances.push(this);
	this.setSize(this.size);
};


THREE.MaxHeightPlane.prototype = Object.create( THREE.LineSegments.prototype );
THREE.MaxHeightPlane.prototype.constructor = THREE.MaxHeightPlane;

THREE.MaxHeightPlane.prototype.setSize = function(size){
	// Valida i parametri per evitare NaN
	if(!size || typeof size.w === 'undefined' || typeof size.h === 'undefined'){
		console.warn('MaxHeightPlane.setSize: parametri non validi', size);
		return;
	}
	if(isNaN(size.w) || isNaN(size.h) || size.w <= 0 || size.h <= 0){
		console.warn('MaxHeightPlane.setSize: dimensioni non valide (w:', size.w, 'h:', size.h, ')');
		return;
	}
	
	this.size = size;
	this.children = [];
	var geometry = new THREE.Geometry();
	var material = new THREE.LineDashedMaterial( {
		color: 0xc4d8ea,
		linewidth: 1,
		scale: 1,
		dashSize: 2,
		gapSize: 2,
	} );
	
	//bounds
	geometry.vertices.push(
		new THREE.Vector3( - (size.w/2), - (size.h/2), 0), 
		new THREE.Vector3(   (size.w/2), - (size.h/2), 0)
	);
	var color = this.color1;
	geometry.colors.push( color, color);
	
	geometry.vertices.push(
		new THREE.Vector3(   (size.w/2), - (size.h/2), 0), 
		new THREE.Vector3(   (size.w/2), (size.h/2) , 0)
	);
	geometry.colors.push( color, color);
	
	geometry.vertices.push(
		new THREE.Vector3(   (size.w/2) , (size.h/2), 0), 
		new THREE.Vector3( - (size.w/2) , (size.h/2), 0)
	);
	geometry.colors.push( color, color);
	
	geometry.vertices.push(
		new THREE.Vector3( - (size.w/2), (size.h/2), 0), 
		new THREE.Vector3( - (size.w/2), - (size.h/2), 0)
	);
	geometry.colors.push( color, color);
	
	
	
	if(typeof(this.geometry) != "undefined" ){
		this.geometry.dispose();
		this.geometry = geometry;
		this.geometry.computeBoundingBox();
	}else{
		THREE.LineSegments.call( this, geometry, material );	
		this.computeLineDistances();
	}
	
	var plane = new THREE.Mesh(
		new THREE.PlaneBufferGeometry( this.size.w, this.size.h, 1, 1 ),
		new THREE.MeshBasicMaterial({ visible: true,color:new THREE.Color( 0xc4d8ea ), side: THREE.DoubleSide,transparent: true, opacity: 0.3 })
	);
	
	// Assicurati che il piano interno sia visibile se il parent è visibile
	plane.visible = this.visible !== false;
	this.add(plane);
	
	var textDefaults = {
		font: this.font,
		size: 4,
		height: 0,
		curveSegments:12,
		bevelEnabled:false
		
	};
	this.addLocaleLabel(textDefaults);
	
	// Crea griglia con linee bianche sottili seguendo la stessa logica del Workplane
	// Dissolvenza verticale: alfa 8% in basso, 4% in alto
	var step = 1; // Step di 1mm (come Workplane)
	var cmStep = step * 10; // 10mm = 1cm
	var minX = -size.w/2;
	var maxX = size.w/2;
	var minY = -size.h/2;
	var maxY = size.h/2;
	var alphaBottom = 0.88; // 8% in basso
	var alphaTop = 0.24;    // 4% in alto
	
	// Colore bianco per le linee
	var whiteColor = new THREE.Color(0xffffff);
	
	// Linee verticali (parallele all'asse Y) - seguono la stessa logica del Workplane
	var verticalGridGeometry = new THREE.Geometry();
	for(var x = minX; x <= maxX; x += step){
		// Disegna solo linee cm (multipli di 10mm), come nel Workplane
		if(x % cmStep === 0){
			verticalGridGeometry.vertices.push(
				new THREE.Vector3(x, minY, 0),
				new THREE.Vector3(x, maxY, 0)
			);
			verticalGridGeometry.colors.push(whiteColor, whiteColor);
		}
	}
	
	// Linee orizzontali (parallele all'asse X) - seguono la stessa logica del Workplane
	// Per la dissolvenza verticale, creiamo linee separate con opacità diverse
	var horizontalGridGroup = new THREE.Group();
	for(var y = minY; y <= maxY; y += step){
		// Disegna solo linee cm (multipli di 10mm), come nel Workplane
		if(y % cmStep === 0){
			// Calcola alfa in base alla posizione Y (dissolvenza verticale)
			var t = (y - minY) / (maxY - minY); // t va da 0 (basso) a 1 (alto)
			var alpha = alphaBottom + (alphaTop - alphaBottom) * t;
			
			var lineGeometry = new THREE.Geometry();
			lineGeometry.vertices.push(
				new THREE.Vector3(minX, y, 0),
				new THREE.Vector3(maxX, y, 0)
			);
			lineGeometry.colors.push(whiteColor, whiteColor);
			
			var lineMaterial = new THREE.LineBasicMaterial({
				color: whiteColor,
				transparent: true,
				opacity: alpha,
				depthWrite: false
			});
			
			var line = new THREE.Line(lineGeometry, lineMaterial);
			horizontalGridGroup.add(line);
		}
	}
	
	// Crea materiale per le linee verticali con opacità media
	var verticalGridMaterial = new THREE.LineBasicMaterial({
		color: whiteColor,
		transparent: true,
		opacity: (alphaBottom + alphaTop) / 2, // Opacità media
		depthWrite: false
	});
	
	var verticalGridLines = new THREE.LineSegments(verticalGridGeometry, verticalGridMaterial);
	this.add(verticalGridLines);
	this.add(horizontalGridGroup);
	
	// Aggiorna la visibilità dei figli in base alla visibilità del parent
	this.updateChildrenVisibility();
}

THREE.MaxHeightPlane.prototype.localeLabelText = function(){
	var key = "workplane.label.maxHeight";
	return (window.ScholastiCADI18n && typeof window.ScholastiCADI18n.t === "function") ? window.ScholastiCADI18n.t(key) : key;
};

THREE.MaxHeightPlane.prototype.addLocaleLabel = function(textDefaults){
	var textGeometry = new THREE.TextGeometry(this.localeLabelText(), textDefaults);
	textGeometry.center();
	var textObject = new THREE.Mesh(textGeometry, new THREE.MeshBasicMaterial({color:this.color1, side:THREE.DoubleSide}));
	textObject.userData.maxHeightLocaleLabel = true;
	textObject.position.y = this.size.h / 2 - 5;
	this.add(textObject);
};

THREE.MaxHeightPlane.prototype.rebuildLabelsForLocale = function(){
	var labels = this.children.filter(function(child){ return child.userData && child.userData.maxHeightLocaleLabel; });
	labels.forEach(function(label){
		this.remove(label);
		if(label.geometry){ label.geometry.dispose(); }
		if(label.material){
			if(Array.isArray(label.material)){ label.material.forEach(function(material){ material.dispose(); }); }
			else { label.material.dispose(); }
		}
	}, this);
	this.addLocaleLabel({font:this.font, size:4, height:0, curveSegments:12, bevelEnabled:false});
};

if(window.ScholastiCADI18n && !THREE.MaxHeightPlane.localeRefreshRegistered){
	THREE.MaxHeightPlane.localeRefreshRegistered = true;
	window.ScholastiCADI18n.onLocaleChanged(function(){
		THREE.MaxHeightPlane.instances.slice().forEach(function(plane){ plane.rebuildLabelsForLocale(); });
	});
}

// Metodo per aggiornare la visibilità dei figli in base alla visibilità del parent
THREE.MaxHeightPlane.prototype.updateChildrenVisibility = function(){
	if(this.children && this.children.length > 0){
		var parentVisible = this.visible !== false;
		for(var i = 0; i < this.children.length; i++){
			var child = this.children[i];
			// Aggiorna visibilità per Mesh, LineSegments, Line e Group
			if(child.type === 'Mesh' || child.type === 'LineSegments' || child.type === 'Line' || child.type === 'Group'){
				child.visible = parentVisible;
				// Se è un Group, aggiorna anche i suoi figli
				if(child.type === 'Group' && child.children){
					for(var j = 0; j < child.children.length; j++){
						child.children[j].visible = parentVisible;
					}
				}
			}
		}
	}
}
