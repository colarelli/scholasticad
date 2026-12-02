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

THREE.Ruler = function ( width,height, step, domElement, orbit, transformer, scene, camera, settings, color, tacSize, sceneObjectsProvider ) { 
	
	var geometry = new THREE.Geometry();
	var material = new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } );
	
	THREE.LineSegments.call( this, geometry, material );
	
	var scope = this;
	
	scope.active = false;
	scope.color = (typeof(color) == "undefined")?new THREE.Color( 0x609caf ):new THREE.Color(color);
	scope.controlLast = new THREE.Vector3();
	scope.distanceColor = new THREE.Color( 0x467b8c );
	scope.objectDistanceColor = new THREE.Color( 0x2f7ea1 ); // quote aggiuntive oggetto-oggetto
	scope.domElement = ( domElement !== undefined ) ? domElement : document;
	scope.drawAreaOffsets = $("#draw-area").offset();
	scope.initialPos = new THREE.Vector3();
	scope.lines = {h : null,v : null};
	scope.name = "ruler";
	scope.obj = null;
	scope.size = {
		w : width,
		h : height
	};
	scope.maxPlainHeight;
	scope.prevPos = {
		x : -scope.size.w/2,
		y : 0,
		z : scope.size.h/2
	};
	scope.settings = settings;
	scope.snap = 1;
	scope.step = step;
	scope.tacSize = (typeof(tacSize) == "undefined")?2:tacSize;
	scope.type = "Ruler";
	scope.visible = false;
	scope.objectGuideThreshold = 1; // mm: mostra guide oggetto-oggetto solo in contatto/quasi contatto
	scope.objectGuidePerpTolerance = 0.5; // mm: tolleranza overlap sugli assi perpendicolari
	scope.objectGuideDedupTolerance = 0.05; // mm: evita doppie quote con stesso valore
	
	var camera = camera;
	var orbit = orbit;
	var nextForTab = {
		"x" : "y",
		"y" : "z",
		"z" : "x"
	}
	var scene = scene;
	var transformer = transformer;
	var getSceneObjects = (typeof sceneObjectsProvider === "function") ? sceneObjectsProvider : null;
	scope.objectGuideMeta = { x: null, y: null, z: null };

	this.setCamera = function(newCamera){
		camera = newCamera;
	};

	this.parseInputValue = function(rawValue){
		var parsed = parseFloat(rawValue);
		return isNaN(parsed) ? 0 : parsed;
	};

	this.applyPlaneGuideInput = function(axis, inputVal){
		scope.obj.geometry.computeBoundingBox();
		var bbox = scope.obj.geometry.boundingBox.clone();
		var objSize = bbox.max.sub(bbox.min);
		var ruleroffset = scope.control.position[axis];
		var newPos = scope.obj.position[axis];
		var sizeOffset = objSize[axis] / 2;

		if(inputVal < 0){
			sizeOffset *= -1;
		}

		switch(axis){
			case "x":
				newPos = ruleroffset + inputVal + sizeOffset;
				if(inputVal === 0 && scope.prevPos.x < 0){
					newPos = ruleroffset - objSize.x/2;
				}
				break;
			case "y":
				newPos = inputVal + sizeOffset;
				break;
			case "z":
				newPos = ruleroffset - inputVal - sizeOffset;
				if(inputVal === 0 && scope.prevPos.z < 0){
					newPos = ruleroffset - objSize.z/2;
				}
				break;
		}
		scope.obj.position[axis] = newPos;
	};

	this.applyObjectGuideInput = function(axis, inputVal){
		if(!scope.obj || !scope.objectGuideMeta){
			return false;
		}
		var meta = scope.objectGuideMeta[axis];
		if(!meta){
			return false;
		}

		var distance = Math.max(0, inputVal);
		var targetEdge = meta.edgeSide >= 0
			? (meta.referenceValue + distance)
			: (meta.referenceValue - distance);
		var delta = targetEdge - meta.selectedEdge;

		if(Math.abs(delta) <= 0.0001){
			return true;
		}

		scope.obj.position[axis] = scope.obj.position[axis] + delta;
		return true;
	};
	
	//listeners jquery
	$("#main").on("mouseup touchend",".ruler-label .input-number",function(event){
		scope.update(null,true);
		event.preventDefault();
		event.stopPropagation();
	});

	// Evita che click/touch sulle quote passino al canvas (selezione/move solidi sotto il label)
	$("#main").on("mousedown touchstart",".ruler-label, .ruler-label .measure-number, .ruler-label .measure-unit",function(event){
		event.preventDefault();
		event.stopPropagation();
	});

	$("#main").on("mousedown touchstart",".ruler-label .input-number",function(event){
		event.stopPropagation();
	});
	
	
	$("#main").on("keydown",".ruler-label .input-number",function(event){
		if(event.keyCode == 9){
			event.preventDefault();
			event.stopPropagation();
			
			var currentLabel = $(this).closest(".ruler-label");
			var axis = currentLabel.data("axis");
			var inputVal = scope.parseInputValue($(this).val());

			if(currentLabel.hasClass("ruler-label-object")){
				scope.applyObjectGuideInput(axis, inputVal);
			}else{
				scope.applyPlaneGuideInput(axis, inputVal);
			}
			scope.update(null,true);
			
			
			//mi sposto sul prossimo input
			var isTouch = 'ontouchstart' in document.documentElement;
			var visibleLabels = $(".ruler-label:visible");
			if(visibleLabels.length > 1){
				var currentIndex = visibleLabels.index(currentLabel);
				if(currentIndex < 0){
					currentIndex = 0;
				}
				var nextIndex = (currentIndex+1) % visibleLabels.length;
				var next = visibleLabels[nextIndex];
				if(isTouch){
					$(next).find(".measure-number").trigger("touchend");
				}else{
					$(next).find(".measure-number").trigger("mouseup");
				}
			}
			
			var ev = {"type":"rulerUpdated"};
			//scope.update(scope.control.position,false);
			scope.dispatchEvent( ev );
		}
	});
	
	//$("#main").on("input",".ruler-label .input-number",function(event){
	$("#main").on("keyup",".ruler-label .input-number",function(event){
		lastActionTime = new Date();
		if(event.keyCode == 13){
			var currentLabel = $(this).closest(".ruler-label");
			var axis = currentLabel.data("axis");
			var inputVal = scope.parseInputValue($(this).val());

			if(currentLabel.hasClass("ruler-label-object")){
				scope.applyObjectGuideInput(axis, inputVal);
			}else{
				scope.applyPlaneGuideInput(axis, inputVal);
			}
			scope.update(null,true);
			var ev = {"type":"rulerUpdated"};
			//scope.update(scope.control.position,false);
			scope.dispatchEvent( ev );
		}
	});
	
	$("#main").on("mouseup touchend",".ruler-label .measure-number",function(event){
		$(".ruler-label").removeClass("activeOn");
		$(this).closest(".ruler-label").addClass("activeOn");
		$(this).closest(".ruler-label").find(".input-number").trigger("focus");
		//scope.update(null,true);
		event.preventDefault();
		event.stopPropagation();
	});

	$("#main").on("mouseup touchend",".ruler-label",function(event){
		if($(event.target).hasClass("input-number")){
			return;
		}
		$(".ruler-label").removeClass("activeOn");
		$(this).addClass("activeOn");
		$(this).find(".input-number").trigger("focus");
		event.preventDefault();
		event.stopPropagation();
	});

	this.isObjectInsideSelection = function(candidate){
		if(!scope.obj || !candidate){
			return false;
		}
		if(candidate === scope.obj){
			return true;
		}
		if(scope.obj.children && scope.obj.children.length > 0){
			for(var i = 0; i < scope.obj.children.length; i++){
				if(scope.obj.children[i] === candidate || scope.obj.children[i].name === candidate.name){
					return true;
				}
			}
		}
		return false;
	};

	this.computeObjectWorldBox = function(object){
		if(!object || !object.visible){
			return null;
		}
		var worldBox = new THREE.Box3().setFromObject(object);
		if(worldBox.isEmpty()){
			return null;
		}
		return worldBox;
	};

	this.axisGap = function(aMin, aMax, bMin, bMax){
		if(aMax < bMin){
			return bMin - aMax;
		}
		if(bMax < aMin){
			return aMin - bMax;
		}
		return 0;
	};

	this.rangesOverlapWithTolerance = function(aMin, aMax, bMin, bMax, tolerance){
		return (aMax + tolerance) >= bMin && (bMax + tolerance) >= aMin;
	};

	this.getSelectedEdgeForAxis = function(axis, selectedBox, referenceValue){
		var selectedMin = selectedBox.min[axis];
		var selectedMax = selectedBox.max[axis];
		if(referenceValue <= selectedMin){
			return selectedMin;
		}
		if(referenceValue >= selectedMax){
			return selectedMax;
		}
		return (Math.abs(referenceValue - selectedMin) <= Math.abs(selectedMax - referenceValue)) ? selectedMin : selectedMax;
	};

	this.findClosestObjectGuideForAxis = function(axis, selectedBox){
		if(!getSceneObjects){
			return null;
		}

		var candidates = getSceneObjects();
		if(!candidates || candidates.length <= 0){
			return null;
		}

		var best = null;
		var threshold = Math.max(scope.objectGuideThreshold || 0, 0);
		var tolerance = Math.max(scope.objectGuidePerpTolerance || 0, 0);

		for(var c = 0; c < candidates.length; c++){
			var candidate = candidates[c];
			if(!candidate || !candidate.visible || scope.isObjectInsideSelection(candidate)){
				continue;
			}
			if(candidate.geometry && candidate.geometry.type === "ModifierGeometry"){
				continue;
			}

			var candidateBox = scope.computeObjectWorldBox(candidate);
			if(!candidateBox){
				continue;
			}

			var perpendicularOverlap = false;
			switch(axis){
				case "x":
					perpendicularOverlap =
						scope.rangesOverlapWithTolerance(selectedBox.min.y, selectedBox.max.y, candidateBox.min.y, candidateBox.max.y, tolerance) &&
						scope.rangesOverlapWithTolerance(selectedBox.min.z, selectedBox.max.z, candidateBox.min.z, candidateBox.max.z, tolerance);
					break;
				case "y":
					perpendicularOverlap =
						scope.rangesOverlapWithTolerance(selectedBox.min.x, selectedBox.max.x, candidateBox.min.x, candidateBox.max.x, tolerance) &&
						scope.rangesOverlapWithTolerance(selectedBox.min.z, selectedBox.max.z, candidateBox.min.z, candidateBox.max.z, tolerance);
					break;
				case "z":
					perpendicularOverlap =
						scope.rangesOverlapWithTolerance(selectedBox.min.x, selectedBox.max.x, candidateBox.min.x, candidateBox.max.x, tolerance) &&
						scope.rangesOverlapWithTolerance(selectedBox.min.y, selectedBox.max.y, candidateBox.min.y, candidateBox.max.y, tolerance);
					break;
			}

			if(!perpendicularOverlap){
				continue;
			}

			var gap = scope.axisGap(
				selectedBox.min[axis],
				selectedBox.max[axis],
				candidateBox.min[axis],
				candidateBox.max[axis]
			);
			if(gap > threshold){
				continue;
			}

			var referenceValue = null;
			if(candidateBox.max[axis] <= selectedBox.min[axis]){
				referenceValue = candidateBox.max[axis];
			}else if(candidateBox.min[axis] >= selectedBox.max[axis]){
				referenceValue = candidateBox.min[axis];
			}else{
				var distToMin = Math.abs(selectedBox.min[axis] - candidateBox.min[axis]);
				var distToMax = Math.abs(candidateBox.max[axis] - selectedBox.max[axis]);
				referenceValue = (distToMin <= distToMax) ? candidateBox.min[axis] : candidateBox.max[axis];
			}

			var selectedEdge = scope.getSelectedEdgeForAxis(axis, selectedBox, referenceValue);
			var distance = Math.abs(selectedEdge - referenceValue);
			if(best === null || distance < best.distance){
				best = {
					axis: axis,
					referenceValue: referenceValue,
					distance: distance
				};
			}
		}

		return best;
	};

	this.getObjectGuideReferences = function(selectedBox){
		var references = {
			x: null,
			y: null,
			z: null
		};
		references.x = scope.findClosestObjectGuideForAxis("x", selectedBox);
		references.y = scope.findClosestObjectGuideForAxis("y", selectedBox);
		references.z = scope.findClosestObjectGuideForAxis("z", selectedBox);
		return references;
	};

	this.hideAxisArrows = function(arrowSet, axis){
		if(!arrowSet || !arrowSet[axis]){
			return;
		}
		if(arrowSet[axis][0]){
			arrowSet[axis][0].visible = false;
		}
		if(arrowSet[axis][1]){
			arrowSet[axis][1].visible = false;
		}
	};

	this.setObjectGuideArrows = function(axis, start, end, zoom){
		if(!scope.objectArrows || !scope.objectArrows[axis]){
			return;
		}
		scope.objectArrows[axis][0].visible = true;
		scope.objectArrows[axis][1].visible = true;

		switch(axis){
			case "x":
				scope.objectArrows[axis][0].scale.x = zoom;
				scope.objectArrows[axis][0].scale.z = zoom;
				scope.objectArrows[axis][1].scale.x = zoom;
				scope.objectArrows[axis][1].scale.z = zoom;
				scope.objectArrows[axis][0].position.copy(start);
				scope.objectArrows[axis][1].position.copy(end);
				if((end.x - start.x) < 0){
					scope.objectArrows[axis][0].rotation.y = THREE.Math.degToRad(-180);
					scope.objectArrows[axis][1].rotation.y = THREE.Math.degToRad(-180);
				}else{
					scope.objectArrows[axis][0].rotation.y = THREE.Math.degToRad(0);
					scope.objectArrows[axis][1].rotation.y = THREE.Math.degToRad(0);
				}
				break;
			case "y":
				scope.objectArrows[axis][0].scale.x = zoom;
				scope.objectArrows[axis][0].scale.y = zoom;
				scope.objectArrows[axis][0].scale.z = zoom;
				scope.objectArrows[axis][1].scale.x = zoom;
				scope.objectArrows[axis][1].scale.y = zoom;
				scope.objectArrows[axis][1].scale.z = zoom;
				scope.objectArrows[axis][0].position.copy(start);
				scope.objectArrows[axis][1].position.copy(end);
				break;
			case "z":
				scope.objectArrows[axis][0].scale.x = zoom;
				scope.objectArrows[axis][0].scale.y = zoom;
				scope.objectArrows[axis][0].scale.z = zoom;
				scope.objectArrows[axis][1].scale.x = zoom;
				scope.objectArrows[axis][1].scale.y = zoom;
				scope.objectArrows[axis][1].scale.z = zoom;
				scope.objectArrows[axis][0].position.copy(start);
				scope.objectArrows[axis][1].position.copy(end);
				if((end.z - start.z) >= 0){
					scope.objectArrows[axis][0].rotation.y = THREE.Math.degToRad(-180);
					scope.objectArrows[axis][1].rotation.y = THREE.Math.degToRad(-180);
				}else{
					scope.objectArrows[axis][0].rotation.y = THREE.Math.degToRad(0);
					scope.objectArrows[axis][1].rotation.y = THREE.Math.degToRad(0);
				}
				break;
		}
	};
	
	//funzioni
	this.computeObjGuides = function(forceInputVal){
		if(scope.obj != null && scope.visible && (typeof(transformer.object) != "undefined") ){
			
			var axes = ["x","y","z"];
			
			scene.updateMatrixWorld(true);
			
			scope.obj.geometry.computeBoundingBox();
			var objPosition = new THREE.Vector3();
			objPosition.setFromMatrixPosition( scope.obj.matrixWorld );
			
			var bbox = scope.obj.geometry.boundingBox.clone(); 
			bbox.applyMatrix4(scope.obj.matrixWorld);
			var selectedBox = bbox.clone();
			var objSize = new THREE.Vector3().subVectors(selectedBox.max, selectedBox.min);
			
			for(var a=0;a<axes.length;a++){
				if($("#ruler-label-"+axes[a]).length <= 0){
					if(axes[a] == "x"){
						var min = -(scope.size.w);
						var max = (scope.size.w);
					}else if(axes[a] == "y"){
						var min = 0;
						var max = (scope.settings.maxPlaneHeight);
					}else{
						var min = -(scope.size.h);
						var max = (scope.size.h);
					}
					$("body").append("<div class='ruler-label' id='ruler-label-"+axes[a]+"' data-axis='"+axes[a]+"' data-prevval='0'><input type='number' class='input-number' value='0' step='"+scope.snap+"' min='"+min+"' max='"+max+"'/><span class='measure-number'>0</span><span class='measure-unit'>mm</span></div>");
				}else{
					if(transformer.planeBounds){				
						if(axes[a] == "x"){
							var min = -(scope.size.w/2) - scope.control.position.x;
							if(objPosition.x < scope.control.position.x){
								min += objSize.x;
							}
							
							var max = (scope.size.w/2) - scope.control.position.x - objSize.x;
							if(objPosition.x < scope.control.position.x){
								max += objSize.x;
							}
						}else if(axes[a] == "y"){
							var min = 0;
							var max = scope.settings.maxPlaneHeight - objSize.y;
						}else{
							var min = (scope.size.h/2) - scope.control.position.z;
							if(objPosition.z > scope.control.position.z){
								min -= objSize.z;
							}
							
							var max = -(scope.size.h/2) - scope.control.position.z + objSize.z;
							/*if(objPosition.z < scope.control.position.z){
								max += objSize.z;
							}*/
	
							min *= -1;
							max *= -1;
						}
					}else{
						min = -10000;
						max = 10000;
					}
					$("#ruler-label-"+axes[a]+" .input-number").attr("min",min);
					$("#ruler-label-"+axes[a]+" .input-number").attr("max",max);					
				}
			}
			
			if((typeof(transformer.object) != "undefined")){
				$(".ruler-label").show();
			}else{
				$(".ruler-label").hide();
			}
			
			
			
			var startPosition = scope.control.position.clone();
			var endPosition = objPosition.clone();
			
			var draw = {
				x : true,
				y : true,
				z : true
			}
			
			if(startPosition.x > (endPosition.x + objSize.x/2)){
				endPosition.x += objSize.x/2
			}else if(startPosition.x < (endPosition.x - objSize.x/2)){
				endPosition.x -= objSize.x/2;
			}else{
				endPosition.x = startPosition.x;
				draw.x = false;
			}
			
			if((endPosition.y - objSize.y/2) > 0){
				endPosition.y = endPosition.y - objSize.y/2;
			}else{
				endPosition.y = 0;
				draw.y = false;
			}
			
			if(startPosition.z > (endPosition.z + objSize.z/2)){
				endPosition.z += objSize.z/2
			}else if(startPosition.z < (endPosition.z - objSize.z/2)){
				endPosition.z -= objSize.z/2;
			}else{
				endPosition.z -= objSize.z/2;
				draw.z = false;
			}

			var objectReferences = scope.getObjectGuideReferences(selectedBox);
			var objectGuides = {
				x : null,
				y : null,
				z : null
			};
			var selectedCenter = selectedBox.getCenter(new THREE.Vector3());
			var guideOffset = Math.max(scope.snap * 0.2, 0.2);
			var horizontalGuideY = selectedBox.max.y + guideOffset;
			var verticalGuideX = selectedBox.max.x + guideOffset;
			var verticalGuideZ = selectedCenter.z;
			_.each(["x","y","z"], function(axis){
				if(!objectReferences[axis]){
					return;
				}
				var refValue = objectReferences[axis].referenceValue;
				var selectedEdge = scope.getSelectedEdgeForAxis(axis, selectedBox, refValue);
				var guideDistance = Math.abs(selectedEdge - refValue);

				var guideStart = new THREE.Vector3(selectedEdge, horizontalGuideY, selectedCenter.z);
				var guideEnd = new THREE.Vector3(selectedEdge, horizontalGuideY, selectedCenter.z);
				switch(axis){
					case "x":
						guideStart.set(refValue, horizontalGuideY, selectedCenter.z);
						guideEnd.set(selectedEdge, horizontalGuideY, selectedCenter.z);
						break;
					case "y":
						guideStart.set(verticalGuideX, refValue, verticalGuideZ);
						guideEnd.set(verticalGuideX, selectedEdge, verticalGuideZ);
						break;
					case "z":
						guideStart.set(selectedCenter.x, horizontalGuideY, refValue);
						guideEnd.set(selectedCenter.x, horizontalGuideY, selectedEdge);
						break;
				}
				objectGuides[axis] = {
					start: guideStart,
					end: guideEnd,
					distance: guideDistance,
					referenceValue: refValue,
					selectedEdge: selectedEdge,
					edgeSide: (selectedEdge >= refValue) ? 1 : -1
				};
			});
			
			var labelPoints = {
				x : new THREE.Vector3(startPosition.x + ((endPosition.x - startPosition.x)/ 2), startPosition.y, endPosition.z),
				y : new THREE.Vector3(endPosition.x, endPosition.y/2, endPosition.z),
				z : new THREE.Vector3(endPosition.x, startPosition.y, startPosition.z + ((endPosition.z - startPosition.z) / 2)),
			}
			var mainAxisDistances = {
				x: Math.abs(endPosition.x - startPosition.x),
				y: Math.abs(endPosition.y - startPosition.y),
				z: Math.abs(startPosition.z - endPosition.z)
			};
			scope.objectGuideMeta.x = null;
			scope.objectGuideMeta.y = null;
			scope.objectGuideMeta.z = null;
			for(axis in labelPoints){
				var pos = scope.getScreenXY(labelPoints[axis]);
				var labelId = "#ruler-label-"+axis;
				var objectLabelId = "#ruler-label-obj-"+axis;
				var zoom = 1/orbit.getZoomConstraint();
				if(draw[axis]){
					scope.arrows[axis][0].visible = true;
					scope.arrows[axis][1].visible = true;
					switch(axis){
						case "x":
							$(labelId+" .measure-number").text(scope.formatNumber((endPosition.x - startPosition.x),1));
							if(typeof(forceInputVal) == "undefined"){
								$(labelId+" .input-number").val(scope.formatNumber((endPosition.x - startPosition.x),1));
							}
							$(labelId).offset({ top: parseInt(pos.y)+scope.drawAreaOffsets.top, left: (parseInt(pos.x)+scope.drawAreaOffsets.top) - ($(labelId).width()/2 +20)});
							
							scope.prevPos.x = (endPosition.x - startPosition.x)/10;
							
							scope.geometry.vertices.push(
								new THREE.Vector3( startPosition.x, startPosition.y, endPosition.z ),
								new THREE.Vector3( endPosition.x, startPosition.y, endPosition.z )
							);
							
													
							scope.geometry.colors.push( scope.distanceColor, scope.distanceColor );
							
							scope.arrows[axis][0].scale.x = zoom;
							scope.arrows[axis][0].scale.z = zoom;
							
							scope.arrows[axis][0].position.copy(new THREE.Vector3(
								startPosition.x,
								startPosition.y,
								endPosition.z
							));
							
							scope.arrows[axis][1].scale.x = zoom;
							//scope.arrows[axis][1].scale.y = zoom;
							scope.arrows[axis][1].scale.z = zoom;
							
							scope.arrows[axis][1].position.copy(new THREE.Vector3(
								endPosition.x,
								startPosition.y,
								endPosition.z
							));
	
							if((endPosition.x - startPosition.x) < 0){
								scope.arrows[axis][0].rotation.y = THREE.Math.degToRad(-180);	
								scope.arrows[axis][1].rotation.y = THREE.Math.degToRad(-180);	
							}else{
								scope.arrows[axis][0].rotation.y = THREE.Math.degToRad(0);	
								scope.arrows[axis][1].rotation.y = THREE.Math.degToRad(0);	
							}
							
							break;
							
						case "y":
							$(labelId+" .measure-number").text(scope.formatNumber((endPosition.y - startPosition.y),1));
							if(typeof(forceInputVal) == "undefined"){
								$(labelId+" .input-number").val(scope.formatNumber((endPosition.y - startPosition.y),1));
							}
							$(labelId).offset({ top: parseInt(pos.y)+scope.drawAreaOffsets.top - ($(labelId).height() / 2), left: (parseInt(pos.x)+scope.drawAreaOffsets.top) - ($(labelId).width())});
							$(labelId).data("prevval",$(labelId+" .input-number").val());
							
							scope.prevPos.y = (endPosition.y - startPosition.y)/10;
							
							scope.geometry.vertices.push(
								new THREE.Vector3( endPosition.x, startPosition.y, endPosition.z ),
								new THREE.Vector3( endPosition.x, endPosition.y, endPosition.z )
							);
							
							
							scope.arrows[axis][0].scale.x = zoom;
							scope.arrows[axis][0].scale.y = zoom;
							scope.arrows[axis][0].scale.z = zoom;
							
							scope.arrows[axis][0].position.copy(new THREE.Vector3(
								endPosition.x,
								0,
								endPosition.z
							));
							
							scope.arrows[axis][1].scale.x = zoom;
							scope.arrows[axis][1].scale.y = zoom;
							scope.arrows[axis][1].scale.z = zoom;
							
							scope.arrows[axis][1].position.copy(new THREE.Vector3(
								endPosition.x,
								endPosition.y,
								endPosition.z
							));
													
							scope.geometry.colors.push( scope.distanceColor, scope.distanceColor );
							
							break;
							
						case "z":
							$(labelId+" .measure-number").text(scope.formatNumber((startPosition.z - endPosition.z),1));
							if(typeof(forceInputVal) == "undefined"){
								$(labelId+" .input-number").val(scope.formatNumber((startPosition.z - endPosition.z),1));
							}
							$(labelId).offset({ top: parseInt(pos.y)+scope.drawAreaOffsets.top - $(labelId).height()/2, left: (parseInt(pos.x)+scope.drawAreaOffsets.top) - ($(labelId).width()) });
							$(labelId).data("prevval",$(labelId+" .input-number").val());
							
							scope.prevPos.z = (startPosition.z - endPosition.z)/10;
							
							scope.geometry.vertices.push(
								new THREE.Vector3( endPosition.x , startPosition.y, startPosition.z ),
								new THREE.Vector3( endPosition.x , startPosition.y, endPosition.z )
							);
							
							scope.arrows[axis][0].scale.x = zoom;
							scope.arrows[axis][0].scale.y = zoom;
							scope.arrows[axis][0].scale.z = zoom;
							
							scope.arrows[axis][0].position.copy(new THREE.Vector3(
								endPosition.x,
								0,
								startPosition.z
							));
							
							scope.arrows[axis][1].scale.x = zoom;
							scope.arrows[axis][1].scale.y = zoom;
							scope.arrows[axis][1].scale.z = zoom;
							
							scope.arrows[axis][1].position.copy(new THREE.Vector3(
								endPosition.x,
								0,
								endPosition.z
							));
							
							if((endPosition.z - startPosition.z) >= 0){
								scope.arrows[axis][0].rotation.y = THREE.Math.degToRad(-180);	
								scope.arrows[axis][1].rotation.y = THREE.Math.degToRad(-180);	
							}else{
								scope.arrows[axis][0].rotation.y = THREE.Math.degToRad(0);	
								scope.arrows[axis][1].rotation.y = THREE.Math.degToRad(0);	
							}
							
							scope.geometry.colors.push( scope.distanceColor, scope.distanceColor );
						
							break;
					}
				}else{
					scope.arrows[axis][0].visible = false;
					scope.arrows[axis][1].visible = false;
					$(labelId).remove();
				}

				// Quote aggiuntive oggetto-oggetto: si sommano alle quote standard del piano.
				if(objectGuides[axis]){
					// Se la quota oggetto-oggetto coincide con la quota base non la duplico.
					if(Math.abs(objectGuides[axis].distance - mainAxisDistances[axis]) <= scope.objectGuideDedupTolerance){
						$(objectLabelId).remove();
						scope.objectGuideMeta[axis] = null;
						scope.hideAxisArrows(scope.objectArrows, axis);
						continue;
					}

					if($(objectLabelId).length <= 0){
						$("body").append("<div class='ruler-label ruler-label-object' id='ruler-label-obj-"+axis+"' data-axis='"+axis+"' data-prevval='0'><input type='number' class='input-number' value='0' step='"+scope.snap+"' min='0' max='10000'/><span class='measure-number'>0</span><span class='measure-unit'>mm</span></div>");
					}
					$(objectLabelId+" .measure-number").text(scope.formatNumber(objectGuides[axis].distance,1));
					if(typeof(forceInputVal) == "undefined"){
						$(objectLabelId+" .input-number").val(scope.formatNumber(objectGuides[axis].distance,1));
					}
					$(objectLabelId).data("prevval",$(objectLabelId+" .input-number").val());
					$(objectLabelId+" .input-number").attr("min",0);
					$(objectLabelId+" .input-number").attr("max",10000);
					scope.objectGuideMeta[axis] = {
						referenceValue: objectGuides[axis].referenceValue,
						selectedEdge: objectGuides[axis].selectedEdge,
						edgeSide: objectGuides[axis].edgeSide
					};

					var objectLabelPoint = objectGuides[axis].start.clone().add(objectGuides[axis].end).multiplyScalar(0.5);
					var objectPos = scope.getScreenXY(objectLabelPoint);
					switch(axis){
						case "x":
							$(objectLabelId).offset({ top: parseInt(objectPos.y)+scope.drawAreaOffsets.top + 20, left: (parseInt(objectPos.x)+scope.drawAreaOffsets.top) - ($(objectLabelId).width()/2 +20)});
							break;
						case "y":
							$(objectLabelId).offset({ top: parseInt(objectPos.y)+scope.drawAreaOffsets.top - ($(objectLabelId).height() / 2), left: (parseInt(objectPos.x)+scope.drawAreaOffsets.top) + 12});
							break;
						case "z":
							$(objectLabelId).offset({ top: parseInt(objectPos.y)+scope.drawAreaOffsets.top - $(objectLabelId).height()/2, left: (parseInt(objectPos.x)+scope.drawAreaOffsets.top) + 12});
							break;
					}

					scope.geometry.vertices.push(
						objectGuides[axis].start.clone(),
						objectGuides[axis].end.clone()
					);
					scope.geometry.colors.push( scope.objectDistanceColor, scope.objectDistanceColor );
					scope.setObjectGuideArrows(axis, objectGuides[axis].start, objectGuides[axis].end, zoom);
				}else{
					$(objectLabelId).remove();
					scope.objectGuideMeta[axis] = null;
					scope.hideAxisArrows(scope.objectArrows, axis);
				}
				
			}
			
			if((typeof(transformer.object) == "undefined")){
				scope.arrows["x"][0].visible = false;
				scope.arrows["x"][1].visible = false;
				scope.arrows["y"][0].visible = false;
				scope.arrows["y"][1].visible = false;
				scope.arrows["z"][0].visible = false;
				scope.arrows["z"][1].visible = false;
				scope.hideAxisArrows(scope.objectArrows, "x");
				scope.hideAxisArrows(scope.objectArrows, "y");
				scope.hideAxisArrows(scope.objectArrows, "z");
				scope.objectGuideMeta.x = null;
				scope.objectGuideMeta.y = null;
				scope.objectGuideMeta.z = null;
				$(".ruler-label").remove();
			}
			
		}else{
			scope.arrows["x"][0].visible = false;
			scope.arrows["x"][1].visible = false;
			scope.arrows["y"][0].visible = false;
			scope.arrows["y"][1].visible = false;
			scope.arrows["z"][0].visible = false;
			scope.arrows["z"][1].visible = false;
			scope.hideAxisArrows(scope.objectArrows, "x");
			scope.hideAxisArrows(scope.objectArrows, "y");
			scope.hideAxisArrows(scope.objectArrows, "z");
			scope.objectGuideMeta.x = null;
			scope.objectGuideMeta.y = null;
			scope.objectGuideMeta.z = null;
			$(".ruler-label").remove();
		}
		
		scope.controlLast = scope.control.position.clone();
	};
	
	this.formatNumber = function(number,decimals){
		var decimals = (decimals === undefined)?0:decimals;
		return parseFloat(Math.round(number * 100) / 100).toFixed(decimals);
	}
	
	this.getScreenXY = function(position){
		var pos = position.clone();
		projScreenMat = new THREE.Matrix4();
		projScreenMat.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse );
		pos.applyMatrix4( projScreenMat );
		
		return {
			x: ( pos.x + 1 ) * $("#draw-area").width() / 2,
			y: ( -pos.y + 1 ) * $("#draw-area").height() / 2 
		};
	}
	
	this.init = function(){
		var geometry = new THREE.Geometry();
		var material = new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } );
		var color = scope.color;
		
		
		//tacche orizzontali
		for ( var i = - (scope.size.h/2); i <= scope.size.h/2; i += scope.step ) {
			
			var stepOffset = (i%(scope.step*10)) === 0 ? scope.tacSize*2 : scope.tacSize;
			
			geometry.vertices.push(
				new THREE.Vector3( - (scope.size.w/2) - (stepOffset/2), 0, i ),
				new THREE.Vector3( - (scope.size.w/2) + (stepOffset/2), 0, i )
			);
			
			geometry.colors.push( color, color );
		}
		
		
		//tacche verticali
		for ( var i = - (scope.size.w/2); i <= scope.size.w/2; i += scope.step ) {
			
			var stepOffset = (i%(scope.step*10)) === 0 ? scope.tacSize*2 : scope.tacSize;
			
			geometry.vertices.push(
				new THREE.Vector3( i, 0, (scope.size.h/2) - (stepOffset/2) ), 
				new THREE.Vector3( i, 0, (scope.size.h/2) + (stepOffset/2) )
			);
			
			geometry.colors.push( color, color );
		}
		
		
		
		
		
		//asse orizzontale
		
		var lineMaterial = new THREE.LineBasicMaterial({color: color});
	
		var lineGeometry = new THREE.Geometry();
		lineGeometry.vertices.push(
			new THREE.Vector3( - (scope.size.w/2), 0, 0 ),
			new THREE.Vector3( (scope.size.w/2), 0 , 0 )
		);
		
		var line = new THREE.Line( lineGeometry, lineMaterial );
		
		line.name = "line-h";
		scope.lines.h = line;
		scope.add(line);
		
		//asse verticale	
		
		var lineMaterial = new THREE.LineBasicMaterial({color: color});
	
		var lineGeometry = new THREE.Geometry();
		lineGeometry.vertices.push(
			new THREE.Vector3( 0 , 0, - (scope.size.h/2) ),
			new THREE.Vector3( 0 , 0, (scope.size.h/2) )
		);
		
		var line = new THREE.Line( lineGeometry, lineMaterial );
		line.name = "line-v";
		scope.lines.v = line;
		scope.add(line);
		
		/*geometry.vertices.push(
			new THREE.Vector3( - (scope.size.w/2) , 0, - (scope.size.h/2) ), 
			new THREE.Vector3( - (scope.size.w/2) , 0, (scope.size.h/2) )
		);
		geometry.colors.push( color, color );*/
		
		var controlGeometry = new THREE.CircleGeometry( 4, 32 );
		var rotation = new THREE.Matrix4().makeRotationX(-Math.PI/2);
		controlGeometry.applyMatrix(rotation);
		
		var controlMaterial = new THREE.MeshBasicMaterial( { color: 0x609caf,side: THREE.DoubleSide,opacity:0.5,transparent:true,depthTest:false } );
		scope.control = new THREE.Mesh( controlGeometry, controlMaterial );
		scope.control.name = "ruler-control";
		scope.control.position.copy(
			new THREE.Vector3(- (scope.size.w/2),0.02,(scope.size.h/2))
		);
		scope.control.prevPos = scope.control.position.clone();
		scope.initialPos = new THREE.Vector3(- (scope.size.w/2),0.02,(scope.size.h/2));
		scope.arrows = {
			x : [],
			y : [],
			z : []
		};
		scope.objectArrows = {
			x : [],
			y : [],
			z : []
		};
		
		scope.add(scope.control);
		var arrowSize = 3;
		
		var geom = new THREE.Geometry();
		geom.vertices.push(new THREE.Vector3(arrowSize,0.02,-arrowSize/2));
		geom.vertices.push(new THREE.Vector3(arrowSize,0.02,arrowSize/2));
		geom.vertices.push(new THREE.Vector3(0,0.02,0));
		geom.faces.push( new THREE.Face3(0,1,2) );
		geom.computeFaceNormals();
		var arrowMesh = new THREE.Mesh( geom, new THREE.MeshBasicMaterial({color:scope.distanceColor, side: THREE.DoubleSide}) );
		
		scope.arrows["x"].push(arrowMesh);
		scope.add(scope.arrows["x"][0]);
		
		var geom = new THREE.Geometry();
		geom.vertices.push(new THREE.Vector3(-arrowSize,0.02,-arrowSize/2));
		geom.vertices.push(new THREE.Vector3(-arrowSize,0.02,arrowSize/2));
		geom.vertices.push(new THREE.Vector3(0,0.02,0));
		geom.faces.push( new THREE.Face3(0,1,2) );
		geom.computeFaceNormals();
		var arrowMesh = new THREE.Mesh( geom, new THREE.MeshBasicMaterial({color:scope.distanceColor, side: THREE.DoubleSide}) );
		
		scope.arrows["x"].push(arrowMesh);
		scope.add(scope.arrows["x"][1]);
		
		var geom = new THREE.Geometry();
		geom.vertices.push(new THREE.Vector3(-arrowSize/2,arrowSize,0));
		geom.vertices.push(new THREE.Vector3(arrowSize/2,arrowSize,0));
		geom.vertices.push(new THREE.Vector3(0,0.02,0));
		geom.faces.push( new THREE.Face3(0,1,2) );
		geom.computeFaceNormals();
		var arrowMesh = new THREE.Mesh( geom, new THREE.MeshBasicMaterial({color:scope.distanceColor, side: THREE.DoubleSide}) );
		
		scope.arrows["y"].push(arrowMesh);
		scope.add(scope.arrows["y"][0]);
		
		var geom = new THREE.Geometry();
		geom.vertices.push(new THREE.Vector3(-arrowSize/2,-arrowSize,0));
		geom.vertices.push(new THREE.Vector3(arrowSize/2,-arrowSize,0));
		geom.vertices.push(new THREE.Vector3(0,0.02,0));
		geom.faces.push( new THREE.Face3(0,1,2) );
		geom.computeFaceNormals();
		var arrowMesh = new THREE.Mesh( geom, new THREE.MeshBasicMaterial({color:scope.distanceColor, side: THREE.DoubleSide}) );
		
		scope.arrows["y"].push(arrowMesh);
		scope.add(scope.arrows["y"][1]);
		
		var geom = new THREE.Geometry();
		geom.vertices.push(new THREE.Vector3(-arrowSize/2,0.02,-arrowSize));
		geom.vertices.push(new THREE.Vector3(arrowSize/2,0.02,-arrowSize));
		geom.vertices.push(new THREE.Vector3(0,0.02,0));
		geom.faces.push( new THREE.Face3(0,1,2) );
		geom.computeFaceNormals();
		var arrowMesh = new THREE.Mesh( geom, new THREE.MeshBasicMaterial({color:scope.distanceColor, side: THREE.DoubleSide}) );
		
		scope.arrows["z"].push(arrowMesh);
		scope.add(scope.arrows["z"][0]);
		
		var geom = new THREE.Geometry();
		geom.vertices.push(new THREE.Vector3(-arrowSize/2,0.02,arrowSize));
		geom.vertices.push(new THREE.Vector3(arrowSize/2,0.02,arrowSize));
		geom.vertices.push(new THREE.Vector3(0,0.02,0));
		geom.faces.push( new THREE.Face3(0,1,2) );
		geom.computeFaceNormals();
		var arrowMesh = new THREE.Mesh( geom, new THREE.MeshBasicMaterial({color:scope.distanceColor, side: THREE.DoubleSide}) );
		
		scope.arrows["z"].push(arrowMesh);
		scope.add(scope.arrows["z"][1]);

		// Frecce per quote oggetto-oggetto (aggiuntive alle quote standard)
		var objArrowMat = new THREE.MeshBasicMaterial({color:scope.objectDistanceColor, side: THREE.DoubleSide, transparent:true, opacity:0.9});

		var geomObjX1 = new THREE.Geometry();
		geomObjX1.vertices.push(new THREE.Vector3(arrowSize,0.02,-arrowSize/2));
		geomObjX1.vertices.push(new THREE.Vector3(arrowSize,0.02,arrowSize/2));
		geomObjX1.vertices.push(new THREE.Vector3(0,0.02,0));
		geomObjX1.faces.push( new THREE.Face3(0,1,2) );
		geomObjX1.computeFaceNormals();
		scope.objectArrows["x"].push(new THREE.Mesh( geomObjX1, objArrowMat.clone() ));
		scope.add(scope.objectArrows["x"][0]);

		var geomObjX2 = new THREE.Geometry();
		geomObjX2.vertices.push(new THREE.Vector3(-arrowSize,0.02,-arrowSize/2));
		geomObjX2.vertices.push(new THREE.Vector3(-arrowSize,0.02,arrowSize/2));
		geomObjX2.vertices.push(new THREE.Vector3(0,0.02,0));
		geomObjX2.faces.push( new THREE.Face3(0,1,2) );
		geomObjX2.computeFaceNormals();
		scope.objectArrows["x"].push(new THREE.Mesh( geomObjX2, objArrowMat.clone() ));
		scope.add(scope.objectArrows["x"][1]);

		var geomObjY1 = new THREE.Geometry();
		geomObjY1.vertices.push(new THREE.Vector3(-arrowSize/2,arrowSize,0));
		geomObjY1.vertices.push(new THREE.Vector3(arrowSize/2,arrowSize,0));
		geomObjY1.vertices.push(new THREE.Vector3(0,0.02,0));
		geomObjY1.faces.push( new THREE.Face3(0,1,2) );
		geomObjY1.computeFaceNormals();
		scope.objectArrows["y"].push(new THREE.Mesh( geomObjY1, objArrowMat.clone() ));
		scope.add(scope.objectArrows["y"][0]);

		var geomObjY2 = new THREE.Geometry();
		geomObjY2.vertices.push(new THREE.Vector3(-arrowSize/2,-arrowSize,0));
		geomObjY2.vertices.push(new THREE.Vector3(arrowSize/2,-arrowSize,0));
		geomObjY2.vertices.push(new THREE.Vector3(0,0.02,0));
		geomObjY2.faces.push( new THREE.Face3(0,1,2) );
		geomObjY2.computeFaceNormals();
		scope.objectArrows["y"].push(new THREE.Mesh( geomObjY2, objArrowMat.clone() ));
		scope.add(scope.objectArrows["y"][1]);

		var geomObjZ1 = new THREE.Geometry();
		geomObjZ1.vertices.push(new THREE.Vector3(-arrowSize/2,0.02,-arrowSize));
		geomObjZ1.vertices.push(new THREE.Vector3(arrowSize/2,0.02,-arrowSize));
		geomObjZ1.vertices.push(new THREE.Vector3(0,0.02,0));
		geomObjZ1.faces.push( new THREE.Face3(0,1,2) );
		geomObjZ1.computeFaceNormals();
		scope.objectArrows["z"].push(new THREE.Mesh( geomObjZ1, objArrowMat.clone() ));
		scope.add(scope.objectArrows["z"][0]);

		var geomObjZ2 = new THREE.Geometry();
		geomObjZ2.vertices.push(new THREE.Vector3(-arrowSize/2,0.02,arrowSize));
		geomObjZ2.vertices.push(new THREE.Vector3(arrowSize/2,0.02,arrowSize));
		geomObjZ2.vertices.push(new THREE.Vector3(0,0.02,0));
		geomObjZ2.faces.push( new THREE.Face3(0,1,2) );
		geomObjZ2.computeFaceNormals();
		scope.objectArrows["z"].push(new THREE.Mesh( geomObjZ2, objArrowMat.clone() ));
		scope.add(scope.objectArrows["z"][1]);

		scope.hideAxisArrows(scope.objectArrows, "x");
		scope.hideAxisArrows(scope.objectArrows, "y");
		scope.hideAxisArrows(scope.objectArrows, "z");
		
		scope.computeObjGuides();
	}
	
	/*this.onMouseDown = function( event ) {		
		if(scope.visible){
			var ev = {
				"type"			: "rulerStart",
				"originalEvent"	: event,
				"bubbles"		: true,
				"cancelable"	: true
			};
			scope.dispatchEvent( ev );
		}
	}*/
	
	this.onMouseMove = function( event ) {	
		if(scope.active){	
			var ev = {
				"type"			: "rulerMove",
				"originalEvent"	: event,
				"bubbles"		: true,
				"cancelable"	: true
			};
			//scope.update(scope.control.position,false);
			scope.dispatchEvent( ev );
		}
		
	}
	
	this.onMouseUp = function( event ) {
		if(scope.active){		
			var ev = {
				"type"			: "rulerEnd",
				"originalEvent"	: event,
				"bubbles"		: true,
				"cancelable"	: true
			};
			scope.update(null,true);
			scope.dispatchEvent( ev );
		}
	}
	
	this.setObj = function(obj){
		scope.obj = obj;
		scope.update(null,true);
	}
	
	this.setSnap = function(snap){
		scope.snap = snap;
	}
	
	this.setModelerSettings = function(s){
		scope.settings = s;
		scope.size = {
			w : s.gridSize.w,
			h : s.gridSize.h
		};
	}
	
	this.setTransformer = function(tr){
		transformer = tr;
	}
	
	this.toggle = function(){
		scope.visible = !scope.visible;
		if(scope.visible){
			scope.update(scope.control.position,true);
			
			scope.domElement.addEventListener( 'mousemove', scope.onMouseMove, false );
			scope.domElement.addEventListener( 'touchmove', scope.onMouseMove, false );
			scope.domElement.addEventListener( 'mouseup', scope.onMouseUp, false );
			scope.domElement.addEventListener( 'touchend', scope.onMouseUp, false );			
		}else{
			scope.domElement.removeEventListener( 'mousemove', scope.onMouseMove );
			scope.domElement.removeEventListener( 'touchmove', scope.onMouseMove );
			scope.domElement.removeEventListener( 'mouseup', scope.onMouseUp );
			scope.domElement.removeEventListener( 'touchend', scope.onMouseUp );
		}
	}
	
	this.update = function(point,tacs,forceInputVal){
		var geometry = new THREE.Geometry();
		var material = new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } );
		var color = scope.color;
		geometry.vertices = [];
		
		if(point != null){
			if(point.x <= -(scope.size.w/2)){
				scope.control.position.x = -scope.size.w/2;	
			}else if(point.x >= (scope.size.w/2)){
				scope.control.position.x = scope.size.w/2;	
			}else{
				scope.control.position.x = Math.round( point.x / scope.snap ) * scope.snap;	
			}
			
			scope.control.position.y = Math.round( point.y / scope.snap ) * scope.snap;
			
			if(point.z <= -(scope.size.h/2)){
				scope.control.position.z = -scope.size.h/2;	
			}else if(point.z >= (scope.size.h/2)){
				scope.control.position.z = scope.size.h/2;	
			}else{
				scope.control.position.z = Math.round( point.z / scope.snap ) * scope.snap;	
			}
					
			if((point.z >= -(scope.size.h/2)) && (point.z <= (scope.size.h/2))){
				scope.control.position.z = Math.round( point.z / scope.snap ) * scope.snap;
			}
			
			scope.lines.h.position.z = scope.control.position.z;
			scope.lines.v.position.x = scope.control.position.x;
		}
		
		var controlOffsets = scope.control.position.clone().sub(scope.control.prevPos);
		
		scope.geometry.dispose();
		scope.geometry = geometry;
		
		
		
		//tacche orizzontali
		if(tacs){
			for ( var i = 0; i <= scope.size.h; i += scope.step ) {
				
				var zpos = (scope.size.h/2) - i + controlOffsets.z;
				if(zpos < -scope.size.h/2){
					zpos += scope.size.h;
				}
				
				var stepOffset = (i % (scope.step*10)) === 0 ? scope.tacSize*2 : scope.tacSize;
				
				scope.geometry.vertices.push(
					new THREE.Vector3( (scope.control.position.x) - (stepOffset/2), 0, zpos ),
					new THREE.Vector3( (scope.control.position.x) + (stepOffset/2), 0, zpos )
				);
				
				scope.geometry.colors.push( color, color );
			}
			
			//tacche verticali
			for ( var i = 0; i <= scope.size.w; i += scope.step ) {
				
				var xpos = -(scope.size.w/2) + i + controlOffsets.x;
				if(xpos > scope.size.w/2){
					xpos -= scope.size.w ;
				}
				
				var stepOffset = (i % (scope.step*10)) === 0 ? scope.tacSize*2 : scope.tacSize;
				
				scope.geometry.vertices.push(
					new THREE.Vector3( xpos, 0, (scope.control.position.z) - (stepOffset/2) ),
					new THREE.Vector3( xpos, 0, (scope.control.position.z) + (stepOffset/2) )
				);
				
				scope.geometry.colors.push( color, color );
			}
		}
		
		//scope.removeArrows();
		scope.computeObjGuides(forceInputVal);
		scope.geometry.verticesNeedUpdate = true;
		//render();
	}
	
	this.init();
};



THREE.Ruler.prototype = Object.create( THREE.LineSegments.prototype );
THREE.Ruler.prototype.constructor = THREE.Ruler;
