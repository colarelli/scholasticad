/**   Software di modellazione 3D ScholastiCAD
 *    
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

THREE.TapeMeasure = function ( domElement, scene, camera, orbit, onMeasurementComplete ) { 
	
	var scope = this;
	
	scope.active = false;
	scope.visible = false;
	scope.distanceColor = new THREE.Color( 0x467b8c ); // Stesso colore del Ruler
	scope.domElement = ( domElement !== undefined ) ? domElement : document;
	scope.drawAreaOffsets = $("#draw-area").offset();
	scope.scene = scene;
	scope.camera = camera;
	scope.orbit = orbit;
	scope.onMeasurementComplete = onMeasurementComplete; // Callback quando la misurazione è completata

	this.setCamera = function(newCamera){
		camera = newCamera;
		scope.camera = newCamera;
	};
	
	// Stato della misurazione
	scope.measurements = []; // Array di oggetti {startPoint, endPoint, line, label, marker1, marker2}
	scope.currentStartPoint = null;
	scope.currentEndPoint = null;
	scope.isMeasuring = false; // true quando si sta selezionando il secondo punto
	
	// Gruppo per contenere tutte le misurazioni
	scope.measureGroup = new THREE.Group();
	scope.measureGroup.name = "tape-measure-group";
	scope.measureGroup.renderOrder = 9999; // Molto alto z-index per essere sempre sopra
	scope.scene.add(scope.measureGroup);
	
	// Forza il measureGroup alla fine della lista dei children per essere renderizzato per ultimo
	// Questo assicura che i marker siano sempre sopra gli oggetti non selezionati
	scope.moveMeasureGroupToEnd = function(){
		if(scope.scene.children.indexOf(scope.measureGroup) >= 0){
			scope.scene.remove(scope.measureGroup);
			scope.scene.add(scope.measureGroup);
		}
	};
	
	// Materiale per le linee (puntinata, grigio scuro)
	scope.lineMaterial = new THREE.LineDashedMaterial({ 
		color: new THREE.Color(0x333333), // Grigio scuro
		linewidth: 3,
		dashSize: 1, // Lunghezza del tratto
		gapSize: 1, // Lunghezza del gap
		depthTest: false, // Per mantenere sempre visibile sopra gli oggetti
		depthWrite: false
	});
	
	// Materiale per i marker
	scope.markerMaterial = new THREE.MeshBasicMaterial({ 
		color: scope.distanceColor,
		side: THREE.DoubleSide,
		depthTest: false,
		depthWrite: false
	});
	
	// Materiale per marker in snap (più visibile)
	scope.snapMarkerMaterial = new THREE.MeshBasicMaterial({ 
		color: new THREE.Color(0x333333), // Nero per indicare snap
		side: THREE.DoubleSide,
		depthTest: false,
		depthWrite: false
	});
	
	// Dimensione base delle sfere (in pixel screen-space)
	scope.markerBaseSize = 4; // Aumentata per essere più visibili
	scope.snapThreshold = 5; // Soglia per lo snap (in unità 3D)
	scope.snapSizeMultiplier = 1.6; // Moltiplicatore per aumentare dimensione durante snap
	
	// Marker per mouseover (quando tool è attivo ma non si sta misurando)
	scope.hoverMarker = null;
	
	// Linea temporanea durante la misurazione
	scope.tempLine = null;
	scope.tempMarker = null;
	scope.tempEndMarker = null; // Marker temporaneo per il punto finale durante anteprima
	scope.tempLabel = null; // Label temporaneo durante il tracciamento
	scope.currentStartSnap = false;
	scope.currentEndSnap = false;
	
	// Funzione per convertire posizione 3D a coordinate schermo
	this.getScreenXY = function(position){
		var pos = position.clone();
		var projScreenMat = new THREE.Matrix4();
		projScreenMat.multiplyMatrices( camera.projectionMatrix, camera.matrixWorldInverse );
		pos.applyMatrix4( projScreenMat );
		
		return {
			x: ( pos.x + 1 ) * $("#draw-area").width() / 2,
			y: ( -pos.y + 1 ) * $("#draw-area").height() / 2 
		};
	}
	
	// Formatta numero con decimali
	this.formatNumber = function(number, decimals){
		var decimals = (decimals === undefined) ? 1 : decimals;
		return parseFloat(Math.round(number * 100) / 100).toFixed(decimals);
	}
	
	// Calcola distanza tra due punti
	this.calculateDistance = function(point1, point2){
		return point1.distanceTo(point2);
	}
	
	// Rimuove un marker e tutte le sue parti (geometrie e materiali)
	this.removeMarker = function(marker){
		if(!marker){
			return;
		}
		
		// Se è un gruppo con marker interni ed esterni
		if(marker.userData && marker.userData.innerMarker){
			// Rimuovi marker interno
			if(marker.userData.innerMarker.geometry){
				marker.userData.innerMarker.geometry.dispose();
			}
			if(marker.userData.innerMarker.material){
				marker.userData.innerMarker.material.dispose();
			}
			
			// Rimuovi bordo esterno
			if(marker.userData.outerMarker){
				if(marker.userData.outerMarker.geometry){
					marker.userData.outerMarker.geometry.dispose();
				}
				if(marker.userData.outerMarker.material){
					marker.userData.outerMarker.material.dispose();
				}
			}
		} else {
			// Marker semplice
			if(marker.geometry){
				marker.geometry.dispose();
			}
			if(marker.material){
				marker.material.dispose();
			}
		}
		
		// Rimuovi dalla scena
		scope.measureGroup.remove(marker);
	}
	
	// Crea un marker (sfera con bordo esterno) per indicare un punto
	// Le sfere vengono scalate per mantenere dimensione costante (screen-space)
	this.createMarker = function(position, isSnap){
		// Crea un gruppo per contenere sfera interna e bordo esterno
		var markerGroup = new THREE.Group();
		markerGroup.position.copy(position);
		markerGroup.renderOrder = 9999; // Molto alto z-index per essere sempre sopra
		markerGroup.userData.isScreenSpace = true;
		markerGroup.userData.isSnap = isSnap || false;
		
		// Calcola dimensione: aumenta se c'è snap
		var currentMarkerSize = isSnap ? scope.markerBaseSize * scope.snapSizeMultiplier : scope.markerBaseSize;
		
		// Materiale base
		var material = isSnap ? scope.snapMarkerMaterial : scope.markerMaterial;
		
		// Sfera interna (tondino principale)
		var innerGeometry = new THREE.SphereGeometry( currentMarkerSize, 16, 16 );
		var innerMaterial = material.clone();
		var innerMarker = new THREE.Mesh( innerGeometry, innerMaterial );
		innerMarker.userData.baseSize = currentMarkerSize;
		innerMarker.renderOrder = 9999; // Molto alto z-index per essere sempre sopra
		markerGroup.add(innerMarker);
		
		// Bordo esterno (anello) - proporzionato alla dimensione corrente
		var outerSize = currentMarkerSize * 2;
		// Usa un torus invece di un ring per essere visibile da tutte le angolazioni
		var outerGeometry = new THREE.TorusGeometry( currentMarkerSize * 1.5, currentMarkerSize * 0.1, 8, 32 );
		var outerMaterial = material.clone();
		outerMaterial.transparent = true;
		outerMaterial.opacity = 0.8;
		var outerMarker = new THREE.Mesh( outerGeometry, outerMaterial );
		outerMarker.userData.baseSize = outerSize;
		outerMarker.renderOrder = 9999; // Molto alto z-index per essere sempre sopra
		markerGroup.add(outerMarker);
		
		markerGroup.userData.innerMarker = innerMarker;
		markerGroup.userData.outerMarker = outerMarker;
		return markerGroup;
	}
	
	// Aggiorna la scala del marker per mantenere dimensione costante (screen-space)
	this.updateMarkerScale = function(marker){
		if(!marker.userData || !marker.userData.isScreenSpace){
			return;
		}
		
		var viewportHeight = $("#draw-area").height();
		var worldUnitsPerViewport = 200;
		if(scope.camera instanceof THREE.OrthographicCamera){
			worldUnitsPerViewport = Math.abs(scope.camera.top - scope.camera.bottom) / Math.max(scope.camera.zoom || 1, 0.0001);
		}else{
			var distance = marker.position.distanceTo(scope.camera.position);
			var vFOV = scope.camera.fov * Math.PI / 180;
			worldUnitsPerViewport = distance * Math.tan(vFOV / 2) * 2;
		}
		
		// Scala per il marker interno
		if(marker.userData.innerMarker){
			var innerBaseSize = marker.userData.innerMarker.userData.baseSize;
			var innerWorldSize = (innerBaseSize / viewportHeight) * worldUnitsPerViewport;
			var innerScale = innerWorldSize / innerBaseSize;
			marker.userData.innerMarker.scale.set(innerScale, innerScale, innerScale);
		}
		
		// Scala per il bordo esterno
		if(marker.userData.outerMarker){
			var outerBaseSize = marker.userData.outerMarker.userData.baseSize;
			var outerWorldSize = (outerBaseSize / viewportHeight) * worldUnitsPerViewport;
			var outerScale = outerWorldSize / outerBaseSize;
			marker.userData.outerMarker.scale.set(outerScale, outerScale, outerScale);
		}
		
		// Se non è un gruppo (marker semplice), scala normalmente
		if(!marker.userData.innerMarker && marker.userData.baseSize){
			var worldSize = (marker.userData.baseSize / viewportHeight) * worldUnitsPerViewport;
			var scale = worldSize / marker.userData.baseSize;
			marker.scale.set(scale, scale, scale);
		}
	}
	
	// Crea una linea tra due punti
	this.createLine = function(startPoint, endPoint){
		var lineGeometry = new THREE.Geometry();
		lineGeometry.vertices.push(startPoint.clone(), endPoint.clone());
		var line = new THREE.Line( lineGeometry, scope.lineMaterial );
		line.renderOrder = 999; // Alto z-index
		// Per LineDashedMaterial, bisogna calcolare le distanze per i dash
		line.computeLineDistances();
		return line;
	}
	
	// Crea etichetta HTML per la misura
	this.createLabel = function(startPoint, endPoint, distance, isTemporary){
		var isTemporary = (isTemporary !== undefined) ? isTemporary : false;
		var midPoint = new THREE.Vector3().addVectors(startPoint, endPoint).multiplyScalar(0.5);
		var screenPos = scope.getScreenXY(midPoint);
		
		var labelId = 'tape-measure-label-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
		var labelClasses = 'tape-measure-label';
		if(isTemporary){
			labelClasses += ' temp';
		}
		
		var label = $('<div class="' + labelClasses + '" id="' + labelId + '">' +
			'<span class="tape-measure-number">' + scope.formatNumber(distance, 1) + '</span>' +
			'<span class="tape-measure-unit">mm</span>' +
			'</div>');
		
		// Gli stili base sono nel CSS, qui aggiungiamo solo la posizione
		// Coordinate relative a #draw-area (non più assolute rispetto alla pagina)
		label.css({
			left: screenPos.x + 'px',
			top: screenPos.y + 'px'
		});
		
		// Aggiungi il label dentro #draw-area invece che in body
		$('#draw-area').append(label);
		
		return {
			id: labelId,
			element: label,
			midPoint: midPoint,
			startPoint: startPoint.clone(), // Salva i punti per ricalcolare il midPoint
			endPoint: endPoint.clone()
		};
	}
	
	// Aggiorna posizione etichetta (per mantenere dimensione costante durante zoom)
	this.updateLabelPosition = function(label, midPoint){
		var screenPos = scope.getScreenXY(midPoint);
		// Coordinate relative a #draw-area (non più assolute rispetto alla pagina)
		label.element.css({
			left: screenPos.x + 'px',
			top: screenPos.y + 'px'
		});
	}
	
	// Trova il punto di snap più vicino (vertice, spigolo, punto mediano)
	this.findSnapPoint = function(intersectPoint, object){
		if(!object || !object.geometry){
			return null;
		}
		
		var geometry = object.geometry;
		var worldMatrix = object.matrixWorld;
		var snapPoint = null;
		var minDistance = scope.snapThreshold;
		
		// Cerca vertici
		if(geometry.vertices && geometry.vertices.length > 0){
			for(var i = 0; i < geometry.vertices.length; i++){
				var vertex = geometry.vertices[i].clone();
				vertex.applyMatrix4(worldMatrix);
				var distance = intersectPoint.distanceTo(vertex);
				if(distance < minDistance){
					minDistance = distance;
					snapPoint = {
						point: vertex,
						type: 'vertex',
						index: i
					};
				}
			}
		}
		
		// Cerca punti mediani degli spigoli (se ci sono facce)
		// Usa un Set per evitare di processare lo stesso spigolo più volte
		var processedEdges = {};
		
		if(geometry.faces && geometry.faces.length > 0 && geometry.vertices && geometry.vertices.length > 0){
			var edgeMidpointsChecked = 0;
			var facesSkipped = 0;
			for(var i = 0; i < geometry.faces.length; i++){
				var face = geometry.faces[i];
				
				// Controlla se la faccia ha vertici definiti
				// In Three.js, le facce possono avere vertici in face.a, face.b, face.c (per triangoli)
				// oppure in face.vertices (per facce con più vertici)
				var vertices = null;
				
				if(face.vertices && face.vertices.length > 0){
					vertices = face.vertices;
				} else if(face.a !== undefined && face.b !== undefined && face.c !== undefined){
					// Facce triangolari: usa a, b, c
					vertices = [face.a, face.b, face.c];
				} else {
					facesSkipped++;
					continue;
				}
				
				// Per ogni spigolo della faccia
				for(var j = 0; j < vertices.length; j++){
					var v1Index = vertices[j];
					var v2Index = vertices[(j + 1) % vertices.length];
					
					// Verifica che gli indici siano validi
					if(v1Index >= geometry.vertices.length || v2Index >= geometry.vertices.length){
						continue;
					}
					
					// Crea una chiave univoca per lo spigolo (sempre con l'indice minore per primo)
					// per evitare di processare lo stesso spigolo più volte
					var edgeKey = v1Index < v2Index ? v1Index + '_' + v2Index : v2Index + '_' + v1Index;
					
					// Salta se abbiamo già processato questo spigolo
					if(processedEdges[edgeKey]){
						continue;
					}
					processedEdges[edgeKey] = true;
					edgeMidpointsChecked++;
					
					var v1 = geometry.vertices[v1Index].clone();
					var v2 = geometry.vertices[v2Index].clone();
					v1.applyMatrix4(worldMatrix);
					v2.applyMatrix4(worldMatrix);
					
					// Punto mediano dello spigolo
					var midpoint = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);
					var distance = intersectPoint.distanceTo(midpoint);
					
					if(distance < minDistance){
						minDistance = distance;
						snapPoint = {
							point: midpoint,
							type: 'edge',
							faceIndex: i,
							edgeIndex: j
						};
					}
				}
			}
		}
		
		// Se è BufferGeometry, cerca anche lì i punti mediani degli spigoli
		if(geometry.isBufferGeometry && geometry.index){
			var positions = geometry.attributes.position;
			var indices = geometry.index.array;
			processedEdges = {}; // Reset per BufferGeometry
			var bufferEdgeMidpointsChecked = 0;
			
			if(positions && indices){
				// Processa ogni triangolo
				for(var i = 0; i < indices.length; i += 3){
					var i1 = indices[i];
					var i2 = indices[i + 1];
					var i3 = indices[i + 2];
					
					// Processa i tre spigoli del triangolo
					var edges = [
						[i1, i2],
						[i2, i3],
						[i3, i1]
					];
					
					for(var e = 0; e < edges.length; e++){
						var v1Idx = edges[e][0];
						var v2Idx = edges[e][1];
						
						// Crea chiave univoca
						var edgeKey = v1Idx < v2Idx ? v1Idx + '_' + v2Idx : v2Idx + '_' + v1Idx;
						
						if(processedEdges[edgeKey]){
							continue;
						}
						processedEdges[edgeKey] = true;
						bufferEdgeMidpointsChecked++;
						
						// Ottieni i vertici
						var v1 = new THREE.Vector3(
							positions.getX(v1Idx),
							positions.getY(v1Idx),
							positions.getZ(v1Idx)
						);
						var v2 = new THREE.Vector3(
							positions.getX(v2Idx),
							positions.getY(v2Idx),
							positions.getZ(v2Idx)
						);
						
						v1.applyMatrix4(worldMatrix);
						v2.applyMatrix4(worldMatrix);
						
						// Punto mediano dello spigolo
						var midpoint = new THREE.Vector3().addVectors(v1, v2).multiplyScalar(0.5);
						var distance = intersectPoint.distanceTo(midpoint);
						
						if(distance < minDistance){
							minDistance = distance;
							snapPoint = {
								point: midpoint,
								type: 'edge',
								edgeIndex: e
							};
						}
					}
				}
			}
		}
		
		return snapPoint;
	}
	
	// Trova il punto di intersezione più vicino su un oggetto o sul piano
	this.findIntersectionPoint = function(raycaster, intersectables, workPlane, maxHeightPlane){
		// Crea un array di intersectables esteso che include anche il Mesh del piano verticale
		var extendedIntersectables = intersectables.slice(); // Copia l'array
		
		// Se c'è un maxHeightPlane visibile, aggiungi il suo Mesh interno agli intersectables
		if(maxHeightPlane && maxHeightPlane.visible){
			for(var i = 0; i < maxHeightPlane.children.length; i++){
				var child = maxHeightPlane.children[i];
				if(child.type === 'Mesh' && child.geometry && child.geometry.type === 'PlaneBufferGeometry'){
					extendedIntersectables.push(child);
					break; // Aggiungi solo il primo Mesh trovato
				}
			}
		}
		
		var intersects = raycaster.intersectObjects(extendedIntersectables, true);
		
		if(intersects.length > 0){
			// Se c'è un'intersezione con un oggetto, controlla se c'è uno snap
			var intersect = intersects[0];
			var snapPoint = scope.findSnapPoint(intersect.point, intersect.object);
			
			if(snapPoint){
				return {
					point: snapPoint.point,
					type: 'object',
					object: intersect.object,
					snap: true,
					snapType: snapPoint.type
				};
			} else {
				return {
					point: intersect.point.clone(),
					type: 'object',
					object: intersect.object,
					snap: false
				};
			}
		} else {
			// Prima prova con il piano di lavoro orizzontale
			if(workPlane){
				var planeIntersects = raycaster.intersectObject(workPlane);
				if(planeIntersects.length > 0){
					return {
						point: planeIntersects[0].point.clone(),
						type: 'plane',
						snap: false
					};
				}
			}
			
			// Se non c'è intersezione con il piano orizzontale, prova con il piano verticale
			if(maxHeightPlane && maxHeightPlane.visible){
				// Cerca il Mesh interno del maxHeightPlane (quello con PlaneBufferGeometry)
				// Questo è il piano azzurro con linee bianche
				var verticalPlaneMesh = null;
				for(var i = 0; i < maxHeightPlane.children.length; i++){
					var child = maxHeightPlane.children[i];
					// Cerca il Mesh con PlaneBufferGeometry (è il piano interno azzurro)
					if(child.type === 'Mesh' && child.geometry && child.geometry.type === 'PlaneBufferGeometry'){
						verticalPlaneMesh = child;
						break;
					}
				}
				
				// Se trovato, interseca direttamente con questo Mesh
				if(verticalPlaneMesh){
					// Crea un array temporaneo con solo questo Mesh per intersecare
					var verticalPlaneArray = [verticalPlaneMesh];
					var verticalPlaneIntersects = raycaster.intersectObjects(verticalPlaneArray, false);
					
					if(verticalPlaneIntersects.length > 0){
						return {
							point: verticalPlaneIntersects[0].point.clone(),
							type: 'plane',
							snap: false
						};
					}
				}
				
				// Fallback: prova a intersecare con tutto il maxHeightPlane (includendo children)
				// Questo può catturare il Mesh anche se non è stato trovato esplicitamente
				var maxHeightPlaneArray = [maxHeightPlane];
				var maxHeightIntersects = raycaster.intersectObjects(maxHeightPlaneArray, true);
				
				if(maxHeightIntersects.length > 0){
					// Cerca l'intersezione con un Mesh (non linee o testo)
					for(var j = 0; j < maxHeightIntersects.length; j++){
						var intersect = maxHeightIntersects[j];
						if(intersect.object && intersect.object.type === 'Mesh'){
							// Verifica che sia un Mesh del piano (ha geometria Plane)
							if(intersect.object.geometry && 
							   (intersect.object.geometry.type === 'PlaneBufferGeometry' || 
							    intersect.object.geometry.type === 'PlaneGeometry')){
								return {
									point: intersect.point.clone(),
									type: 'plane',
									snap: false
								};
							}
						}
					}
					// Se non trova un Mesh ma c'è comunque un'intersezione, usa la prima
					return {
						point: maxHeightIntersects[0].point.clone(),
						type: 'plane',
						snap: false
					};
				}
			}
			
			// Non restituire fallback su spazi vuoti
			// Se non c'è intersezione con oggetti o piani, restituisci null
			// Questo previene la creazione di punti in spazi vuoti
		}
		
		return null;
	}
	
	// Gestisce il click per iniziare/completare una misurazione
	this.handleClick = function(raycaster, intersectables, workPlane, maxHeightPlane){
		if(!scope.visible || !scope.active){
			return false;
		}
		
		var intersection = scope.findIntersectionPoint(raycaster, intersectables, workPlane, maxHeightPlane);
		
		if(!intersection){
			return false;
		}
		
		// Rimuovi marker hover quando si inizia una misurazione
		if(scope.hoverMarker){
			scope.removeMarker(scope.hoverMarker);
			scope.hoverMarker = null;
		}
		
		if(!scope.isMeasuring){
			// Inizia una nuova misurazione
			scope.currentStartPoint = intersection.point;
			scope.currentStartSnap = intersection.snap || false;
			scope.isMeasuring = true;
			
			// Crea marker temporaneo
			scope.tempMarker = scope.createMarker(scope.currentStartPoint, scope.currentStartSnap);
			scope.updateMarkerScale(scope.tempMarker);
			scope.measureGroup.add(scope.tempMarker);
			// Forza il marker in cima alla lista per essere renderizzato per ultimo
			scope.measureGroup.children.sort(function(a, b) {
				return (b.renderOrder || 0) - (a.renderOrder || 0);
			});
			
			return true; // Consuma l'evento
		} else {
			// Completa la misurazione
			scope.currentEndPoint = intersection.point;
			scope.currentEndSnap = intersection.snap || false;
			
			// Rimuovi marker temporaneo
			if(scope.tempMarker){
				scope.removeMarker(scope.tempMarker);
				scope.tempMarker = null;
			}
			
			// Rimuovi linea temporanea
			if(scope.tempLine){
				scope.measureGroup.remove(scope.tempLine);
				scope.tempLine.geometry.dispose();
				scope.tempLine = null;
			}
			
			// Rimuovi marker temporaneo fine
			if(scope.tempEndMarker){
				scope.removeMarker(scope.tempEndMarker);
				scope.tempEndMarker = null;
			}
			
			// Rimuovi label temporaneo
			if(scope.tempLabel){
				scope.tempLabel.element.remove();
				scope.tempLabel = null;
			}
			
			// Calcola distanza
			var distance = scope.calculateDistance(scope.currentStartPoint, scope.currentEndPoint);
			
			// Crea misurazione permanente
			var line = scope.createLine(scope.currentStartPoint, scope.currentEndPoint);
			var marker1 = scope.createMarker(scope.currentStartPoint, scope.currentStartSnap);
			var marker2 = scope.createMarker(scope.currentEndPoint, scope.currentEndSnap);
			scope.updateMarkerScale(marker1);
			scope.updateMarkerScale(marker2);
			var label = scope.createLabel(scope.currentStartPoint, scope.currentEndPoint, distance, false);
			
			scope.measureGroup.add(line);
			scope.measureGroup.add(marker1);
			scope.measureGroup.add(marker2);
			
			scope.measurements.push({
				startPoint: scope.currentStartPoint.clone(),
				endPoint: scope.currentEndPoint.clone(),
				distance: distance,
				line: line,
				marker1: marker1,
				marker2: marker2,
				label: label
			});
			
			// Reset per prossima misurazione
			scope.currentStartPoint = null;
			scope.currentEndPoint = null;
			scope.currentStartSnap = false;
			scope.currentEndSnap = false;
			scope.isMeasuring = false;
			
			// Chiama callback per disattivare il tool e tornare a pointer
			if(scope.onMeasurementComplete){
				scope.onMeasurementComplete();
			}
			
			return true; // Consuma l'evento
		}
	}
	
	// Gestisce il movimento del mouse per mostrare anteprima
	this.handleMove = function(raycaster, intersectables, workPlane, maxHeightPlane){
		if(!scope.visible || !scope.active){
			return;
		}
		
		var intersection = scope.findIntersectionPoint(raycaster, intersectables, workPlane, maxHeightPlane);
		
		// Se non c'è intersezione, non mostrare marker
		if(!intersection){
			if(scope.hoverMarker && !scope.isMeasuring){
				scope.removeMarker(scope.hoverMarker);
				scope.hoverMarker = null;
			}
			return;
		}
		
		if(scope.isMeasuring){
			// Durante la misurazione: mostra linea e marker finale
			// Aggiorna o crea linea temporanea
			if(scope.tempLine){
				scope.measureGroup.remove(scope.tempLine);
				scope.tempLine.geometry.dispose();
			}
			
			scope.tempLine = scope.createLine(scope.currentStartPoint, intersection.point);
			scope.measureGroup.add(scope.tempLine);
			
			// Aggiorna o crea marker temporaneo per il punto finale
			if(scope.tempEndMarker){
				scope.removeMarker(scope.tempEndMarker);
			}
			
			scope.tempEndMarker = scope.createMarker(intersection.point, intersection.snap || false);
			scope.updateMarkerScale(scope.tempEndMarker);
			scope.measureGroup.add(scope.tempEndMarker);
			// Forza il marker in cima alla lista per essere renderizzato per ultimo
			scope.measureGroup.children.sort(function(a, b) {
				return (b.renderOrder || 0) - (a.renderOrder || 0);
			});
			
			// Aggiorna o crea label temporaneo con misura in tempo reale
			var currentDistance = scope.calculateDistance(scope.currentStartPoint, intersection.point);
			if(scope.tempLabel){
				// Aggiorna label esistente
				var midPoint = new THREE.Vector3().addVectors(scope.currentStartPoint, intersection.point).multiplyScalar(0.5);
				scope.tempLabel.midPoint = midPoint;
				scope.tempLabel.startPoint = scope.currentStartPoint.clone();
				scope.tempLabel.endPoint = intersection.point.clone();
				scope.tempLabel.element.find('.tape-measure-number').text(scope.formatNumber(currentDistance, 1));
				scope.updateLabelPosition(scope.tempLabel, midPoint);
			} else {
				// Crea nuovo label temporaneo (con background)
				var midPoint = new THREE.Vector3().addVectors(scope.currentStartPoint, intersection.point).multiplyScalar(0.5);
				scope.tempLabel = scope.createLabel(scope.currentStartPoint, intersection.point, currentDistance, true);
				scope.tempLabel.midPoint = midPoint;
			}
		} else {
			// Durante mouseover (tool attivo ma non si sta misurando): mostra solo marker hover
			if(scope.hoverMarker){
				scope.removeMarker(scope.hoverMarker);
			}
			
			scope.hoverMarker = scope.createMarker(intersection.point, intersection.snap || false);
			scope.updateMarkerScale(scope.hoverMarker);
			scope.measureGroup.add(scope.hoverMarker);
			// Forza il marker in cima alla lista per essere renderizzato per ultimo
			scope.measureGroup.children.sort(function(a, b) {
				return (b.renderOrder || 0) - (a.renderOrder || 0);
			});
		}
	}
	
	// Aggiorna posizioni delle etichette e scale dei marker (chiamare durante render per mantenere dimensione costante)
	this.updateLabels = function(){
		// Forza il measureGroup alla fine della lista dei children per essere renderizzato per ultimo
		scope.moveMeasureGroupToEnd();
		
		// Aggiorna sempre drawAreaOffsets (anche se tool non è visibile, le misurazioni devono essere aggiornate)
		scope.drawAreaOffsets = $("#draw-area").offset();
		
		// Aggiorna etichette permanenti
		for(var i = 0; i < scope.measurements.length; i++){
			var measurement = scope.measurements[i];
			// Ricalcola il midPoint dal segmento (per seguire correttamente durante rotazioni)
			if(measurement.label.startPoint && measurement.label.endPoint){
				var midPoint = new THREE.Vector3().addVectors(measurement.label.startPoint, measurement.label.endPoint).multiplyScalar(0.5);
				measurement.label.midPoint = midPoint;
			}
			scope.updateLabelPosition(measurement.label, measurement.label.midPoint);
			// Aggiorna scale dei marker per mantenere dimensione costante
			scope.updateMarkerScale(measurement.marker1);
			scope.updateMarkerScale(measurement.marker2);
		}
		
		// Aggiorna label temporaneo se presente
		if(scope.tempLabel && scope.tempLabel.midPoint){
			scope.updateLabelPosition(scope.tempLabel, scope.tempLabel.midPoint);
		}
		
		// Aggiorna marker temporanei (solo se tool è attivo)
		if(scope.visible){
			if(scope.tempMarker){
				scope.updateMarkerScale(scope.tempMarker);
			}
			if(scope.tempEndMarker){
				scope.updateMarkerScale(scope.tempEndMarker);
			}
			if(scope.hoverMarker){
				scope.updateMarkerScale(scope.hoverMarker);
			}
		}
	}
	
	// Cancella tutte le misurazioni
	this.clearAll = function(){
		// Rimuovi tutte le misurazioni
		for(var i = 0; i < scope.measurements.length; i++){
			var measurement = scope.measurements[i];
			
			// Rimuovi dalla scena
			scope.measureGroup.remove(measurement.line);
			scope.removeMarker(measurement.marker1);
			scope.removeMarker(measurement.marker2);
			
			// Rimuovi etichetta HTML
			measurement.label.element.remove();
			
			// Dispose geometrie linea
			measurement.line.geometry.dispose();
		}
		
		scope.measurements = [];
		
		// Rimuovi misurazione temporanea se presente
		if(scope.tempLine){
			scope.measureGroup.remove(scope.tempLine);
			scope.tempLine.geometry.dispose();
			scope.tempLine = null;
		}
		
		if(scope.tempMarker){
			scope.removeMarker(scope.tempMarker);
			scope.tempMarker = null;
		}
		
		if(scope.tempEndMarker){
			scope.removeMarker(scope.tempEndMarker);
			scope.tempEndMarker = null;
		}
		
		if(scope.tempLabel){
			scope.tempLabel.element.remove();
			scope.tempLabel = null;
		}
		
		if(scope.hoverMarker){
			scope.removeMarker(scope.hoverMarker);
			scope.hoverMarker = null;
		}
		
		scope.currentStartPoint = null;
		scope.currentEndPoint = null;
		scope.currentStartSnap = false;
		scope.currentEndSnap = false;
		scope.isMeasuring = false;
	}
	
	// Attiva/disattiva il tool
	this.toggle = function(){
		if(scope.visible){
			// Se già visibile, resetta tutto e disattiva
			scope.clearAll();
			scope.visible = false;
			scope.active = false;
			scope.measureGroup.visible = false;
		} else {
			// Attiva: cancella misurazioni esistenti e inizia nuovo
			scope.clearAll();
			scope.visible = true;
			scope.active = true;
			scope.measureGroup.visible = true;
			// Il marker hover verrà creato al primo movimento del mouse
			// Oppure possiamo inizializzarlo qui se necessario (ma richiede raycaster)
		}
	}
	
	// Inizializza il marker hover con la posizione corrente del mouse
	// Chiamare dopo l'attivazione del tool per mostrare subito il marker
	this.initializeHoverMarker = function(raycaster, intersectables, workPlane, maxHeightPlane){
		if(!scope.visible || !scope.active || scope.isMeasuring){
			return; // Non inizializzare se tool non è attivo o se si sta già misurando
		}
		
		// Usa handleMove per creare il marker hover nella posizione corrente
		scope.handleMove(raycaster, intersectables, workPlane, maxHeightPlane);
	}
	
	// Attiva il tool
	this.activate = function(){
		scope.visible = true;
		scope.active = true;
		scope.measureGroup.visible = true;
	}
	
	// Disattiva il tool
	this.deactivate = function(){
		scope.visible = false;
		scope.active = false;
		// NON nascondere measureGroup - le misurazioni devono rimanere visibili
		// scope.measureGroup.visible = false;
		
		// Rimuovi marker hover quando si disattiva
		if(scope.hoverMarker){
			scope.removeMarker(scope.hoverMarker);
			scope.hoverMarker = null;
		}
		
		// Non cancellare le misurazioni quando si disattiva, solo quando si riclicca
	}
	
	// Inizializza
	this.init = function(){
		scope.measureGroup.visible = true; // Le misurazioni devono essere visibili anche quando il tool è disattivo
	}
	
	scope.init();
};

THREE.TapeMeasure.prototype = Object.create( THREE.Object3D.prototype );
THREE.TapeMeasure.prototype.constructor = THREE.TapeMeasure;
