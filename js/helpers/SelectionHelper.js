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

THREE.SelectionHelper = function(camera,scene) {
	//THREE.Geometry.call( this );
	this.active = false;
	this.bigGhost = "#big-ghost";
	this.ghostSelect = ".ghost-select";
	this.ghostActive = "ghost-active";
	this.initialW = 0;
	this.initialH = 0;
	this.raycaster = new THREE.Raycaster(new THREE.Vector3(0,0,0));
	this.sceneObjects = [];
	this.camera = camera;
	this.scene = scene;
	
	this.point = {
		x : 0,
		y : 0
	}
	
	var scope = this;

	this.setCamera = function(newCamera){
		scope.camera = newCamera;
	};
	
	this.findAncestor = function(obj){
		if(typeof(obj) != "undefined"){
			if(obj.parent.type == "Mesh"){
				return this.findAncestor(obj.parent);
			}else{
				return obj;
			}
		}
	}
	
	this.open = function(event,sceneObjects){	
		scope.sceneObjects = sceneObjects;
		scope.active = true;
		
		$(scope.bigGhost).remove();
	    $(scope.ghostSelect).addClass(this.ghostActive);
	    
	    var isTouch = 'ontouchstart' in document.documentElement;

	    if(isTouch && event.touches){
			var touch = event.touches[0] || event.changedTouches[0];
			$(scope.ghostSelect).css({
		    	'left': touch.pageX,
		        'top': touch.pageY-$(".cad-stuff").offset().top
		    });
		    scope.initialW = touch.pageX;
			scope.initialH = touch.pageY;
		}else{
			$(scope.ghostSelect).css({
		    	'left': event.pageX,
		        'top': event.pageY-$(".cad-stuff").offset().top
		    });
		    scope.initialW = event.pageX;
			scope.initialH = event.pageY;
		}
		
	    document.addEventListener("mouseup",scope.close,false);
	    document.addEventListener("touchend",scope.close,false);
	    document.addEventListener("mousemove",scope.draw,false);
	    document.addEventListener("touchmove",scope.draw,false);
	    
	    //render();
	}
	
	this.draw = function(event){
		
		var isTouch = 'ontouchstart' in document.documentElement;
		if(isTouch && event.touches){
			var touch = event.touches[0] || event.changedTouches[0];
			scope.point.x = touch.pageX;
			scope.point.y = touch.pageY;
		}else{
			scope.point.x = event.clientX;
			scope.point.y = event.clientY;
		}
		
		var w = Math.abs(scope.initialW - scope.point.x);
	    var h = Math.abs(scope.initialH - scope.point.y);
	
	    $(scope.ghostSelect).css({
	        'width': w,
	        'height': h
	    });
	    if (scope.point.x <= scope.initialW && scope.point.y >= scope.initialH) {
	        $(scope.ghostSelect).css({
	            'left': scope.point.x
	        });
	    } else if (scope.point.y <= scope.initialH && scope.point.x >= scope.initialW) {
	        $(scope.ghostSelect).css({
	            'top': scope.point.y-$(".cad-stuff").offset().top
	        });
	    } else if (scope.point.y < scope.initialH && scope.point.x < scope.initialW) {
	        $(scope.ghostSelect).css({
	            'left': scope.point.x,
	            "top": scope.point.y-$(".cad-stuff").offset().top
	        });
	    }
	}
	
	
	this.close = function(e){			
		
		document.removeEventListener("mousemove", scope.draw);
		document.removeEventListener("touchmove", scope.draw);
	    document.removeEventListener("mouseup", scope.close);
	    document.removeEventListener("touchend", scope.close);
	    
	    //punti in alto a sinistra e in basso a destra della selezione   
	    
	    var selectionPoints = [
	    	{
			    x : $(scope.ghostSelect).offset().left,
				y : $(scope.ghostSelect).offset().top
		    },
		    {
			    x : $(scope.ghostSelect).offset().left+$(scope.ghostSelect).width(),
			    y : $(scope.ghostSelect).offset().top+$(scope.ghostSelect).height()
		    }
	    ];
	    
	    var allObjects = scope.sceneObjects;
	    _.each(scope.sceneObjects,function(sceneObj){
		    if(sceneObj.children.length > 0 && sceneObj.geometry.type != "BooledGeometry"){
				_.each(sceneObj.children,function(child){
					allObjects.push(child);
				});    
		    }
	    });

		var marqueedObjects = [];
		
		for(var o=0;o<allObjects.length;o++){
			var obj = allObjects[o];
			//clono la posizione del centro dell'oggetto
			var objPos = obj.position.clone();
			//var meshNow = scene.getObjectByName(obj.name,true);
			
			//se è un modifier o è selezionata ricalcolo la posizione nel globale della mesh
			if(scope.isModifier(obj) || scope.isSelected(obj)){
				obj.parent.updateMatrixWorld();	
				var vector = new THREE.Vector3();
				vector.setFromMatrixPosition( obj.matrixWorld );	
				objPos = vector.clone();
			}
			
			//deproietto la posizione in 2d
			objPos.project( scope.camera );

			objPos.x = Math.round( (   objPos.x + 1 ) * $("#draw-area").width()  / 2 );
			objPos.y = Math.round( ( - objPos.y + 1 ) * $("#draw-area").height() / 2 ) + $("#draw-area").offset().top;
			objPos.z = 0;
			
			//controllo che il centro sia all'interno della marquee di selezione
			if(
				objPos.x >= selectionPoints[0].x &&
				objPos.x <= selectionPoints[1].x &&
				objPos.y >= selectionPoints[0].y &&
				objPos.y <= selectionPoints[1].y 
			){
				var objName = obj.name;
				if(obj.replicaOf){
					objName = obj.replicaOf;
				}
				marqueedObjects.push({
				 	name : objName,
				 	//center : obj.position.clone()
				 	center : new THREE.Vector2(
				 		((objPos.x-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1,
				 		- ((objPos.y-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1
				 	)
				});
			}
		}
		
		//var rayableObjects = scope.sceneObjects;
		var rayableObjects = allObjects;
		
		$(".ghost-select").removeClass("ghost-active");
		$(".ghost-select").width(0).height(0);
		
		var foundMeshes = [];
		var mainMeshes = [];
		var modifiersFound = false;
		
		for(m = 0;m<marqueedObjects.length;m++){
			marqueedMesh = marqueedObjects[m];
			
			var checkMesh = scope.scene.getObjectByName(marqueedMesh.name,true);

			if(!scope.isModifier(checkMesh)){
				foundMeshes.push(marqueedMesh.name);
				mainMeshes.push(marqueedMesh.name);
			}else{			
				scope.raycaster.setFromCamera(marqueedMesh.center,scope.camera);
				var intersects = scope.raycaster.intersectObjects( rayableObjects,true );
				if(intersects.length > 0){
					var firstIntersected = intersects[0];
					
					//prendo la mesh che sto analizzando
					var meshNow = scope.scene.getObjectByName(marqueedMesh.name,true);
					
					if(scope.isModifier(meshNow)){
						if(firstIntersected.object.name == meshNow.name){
							foundMeshes.push(firstIntersected.object.name);
							modifiersFound = true;
						}
					}else{
						var meshAncestor = this.findAncestor(meshNow);
						var intersect = scope.raycaster.intersectObject( meshAncestor,true );
						
						if(intersect.length > 0){
							foundMeshes.push(meshAncestor.name);
							mainMeshes.push(meshAncestor.name);
						}
					}
				}
			}
		}	 
		
		//rimuovo i duplicati delle mesh trovate
		foundMeshesApp = _.uniq(foundMeshes);
		
		//rimuovo i duplicati delle mesh principali trovate
		mainMeshes = _.uniq(mainMeshes);
		
		//se ci sono dei modifers selezionati allora togli le mesh principali di riferimento da quelle selezionate
		foundMeshesDiff = foundMeshesApp;
		if(modifiersFound){
			foundMeshesDiff = _.difference(foundMeshesApp,mainMeshes);
		}
		
		
		var endevent = new CustomEvent(
			"marqueeEnd", 
			{
				bubbles: true,
				cancelable: true
			}
		);
		endevent.foundMeshes = foundMeshesDiff;
		
		
		window.dispatchEvent(endevent);
		
		
		//controls.enable();
		this.active = false;
		
	}
	
	this.isModifier = function(object){
		return (object.geometry.type == "ModifierGeometry");
	}
	
	this.isSelected = function(object){
		return (object.parent != null && typeof(object.parent) != "undefined" && object.parent.type == "SelectionGroup");
	}
};

//THREE.SelectionHelper.prototype = Object.create( THREE.Geometry.prototype );
THREE.SelectionHelper.constructor = THREE.SelectionHelper;
