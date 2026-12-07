// Export helpers for sugarcad
(function(){
	"use strict";

	window.attachExportCore = function(scope, uibModal, isTouchFlag){
		if(!scope){
			return;
		}
		if(window.ScholastiCADExactExport)window.ScholastiCADExactExport.attach(scope);
		function recordDiagnostic(type, data){
			if(window.ScholastiCADDiagnostics){ window.ScholastiCADDiagnostics.record(type, data || {}); }
		}
		function resetDiagnosticSessionReport(){
			diagnosticSessionReportOrigin = null;
			scope.diagnosticSessionReport = { view: "export", previewOpen: false, status: "", caseStatus: "" };
		}
		var diagnosticSessionReportOrigin = null;
		scope.showDiagnosticSessionReport = function(){
			diagnosticSessionReportOrigin = document.activeElement;
			scope.diagnosticSessionReport.view = "report";
		};
		scope.showExportProjectView = function(){
			var origin = diagnosticSessionReportOrigin;
			scope.diagnosticSessionReport.view = "export";
			setTimeout(function(){ if(origin && document.contains(origin)){ origin.focus(); } }, 0);
		};
		scope.toggleDiagnosticSessionReportPreview = function(){ scope.diagnosticSessionReport.previewOpen = !scope.diagnosticSessionReport.previewOpen; };
		scope.downloadDiagnosticSessionReport = function(){
			var result = window.ScholastiCADDiagnostics && window.ScholastiCADDiagnostics.downloadSessionReport();
			scope.diagnosticSessionReport.status = result && result.success ? ScholastiCADI18n.t("export.diagnostic.downloadSuccess") : ScholastiCADI18n.t("export.diagnostic.downloadFailure");
		};
		scope.hasDiagnosticIsometryCase = function(){ return !!(window.ScholastiCADDiagnostics && window.ScholastiCADDiagnostics.hasIsometryCase && window.ScholastiCADDiagnostics.hasIsometryCase()); };
		scope.downloadDiagnosticIsometryCase = function(){
			var result = window.ScholastiCADDiagnostics && window.ScholastiCADDiagnostics.downloadIsometryCase && window.ScholastiCADDiagnostics.downloadIsometryCase();
			scope.diagnosticSessionReport.caseStatus = result && result.success ? ScholastiCADI18n.t("export.diagnostic.isometryDownloadSuccess") : ScholastiCADI18n.t("export.diagnostic.isometryDownloadFailure");
		};

		// esportazione in formato OBJ
		scope.exportOBJ = function(onlySelected){
			if(window.ScholastiCADGeometryAuthority && ScholastiCADGeometryAuthority.containsExact(onlySelected?scope.selectedObjects:scope.sceneObjects))return scope.requestExactMeshExport('obj',onlySelected);
			if(!scope.isGeometryToolAllowed(onlySelected?scope.selectedObjects:scope.sceneObjects))return;
			var fileName = translations[currentLanguage]["file_name"];

			$(".menu-shortlinks").blur();
			var sceneToSave = new THREE.Scene();
			var pivot = new THREE.Group();

			sceneToSave.add(pivot);

			if(onlySelected){
				_.each(scope.selectedObjects,function(obj){
					if(scope.isDefined(obj.parent)){
						if(obj.parent.type != "Mesh" && !obj.hole){
							var objClone = obj.clone();
							objClone.geometry = obj.geometry.clone();
							pivot.add(objClone);
						}
					}
				});
			}else{
				_.each(scope.sceneObjects,function(obj){
					if(scope.isDefined(obj.parent)){
						if(obj.parent.type != "Mesh" && !obj.hole){
							var objClone = obj.clone();
							objClone.geometry = obj.geometry.clone();
							pivot.add(objClone);
						}
					}
				});
			}

			//ribalto la faccenda
			pivot.quaternion.setFromEuler(new THREE.Euler(
				Math.PI / 2,
				0,
				0,
				"XYZ"
			));
			pivot.updateMatrix();
			pivot.updateMatrixWorld();

		for(var c = pivot.children.length - 1;c >= 0; c--){
			var child = pivot.children[c];
			child.applyMatrix( pivot.matrixWorld );
			
			child.traverse(function(ch){
				for(var c1 = ch.children.length - 1;c1 >= 0; c1--){
					ch.children[c1].geometry.dispose();
					ch.children[c1].material.dispose();
					ch.remove(ch.children[c1]);
				}
				});

				pivot.remove(child);

				var rotationMatrix = new THREE.Matrix4();

				//quaterna di base
				var quaternion = new THREE.Quaternion();

				//traslazione di base
				var translation = new THREE.Vector3(0,0,0);

				//setto la scala a seconda della scala della mesh
				var scale = child.scale.clone();

				//setto la quaterna a seconda della rotazione della mesh
				quaternion.setFromEuler(child.rotation.clone());
				//compongo la matrice ed aggiornaro la mesh
				rotationMatrix.compose(translation,quaternion,scale);
				child.updateMatrix();
				child.geometry.applyMatrix( rotationMatrix );
				child.geometry.computeBoundingBox();

				//resetto rotazione e scala ai valori di default
				child.rotation.set( 0, 0, 0 );
				child.scale.set( 1, 1, 1 );
				child.updateMatrix();
				child.updateMatrixWorld();

				sceneToSave.add(child);
			}

			sceneToSave.remove(pivot);

			var exporter = new THREE.OBJExporter();
			var objString = exporter.parse( sceneToSave );
			if(scope.modelerSettings.projectName.length > 0){
				fileName = scope.modelerSettings.projectName;
			}
			var blob = new Blob([objString], {type: 'text/plain'});

			saveAs(blob, fileName+".obj");
		};

		//esportazione scena in formato PNG
		scope.exportPNG = function(onlySelected){
			var canvas = $("#draw-area canvas")[0];
			var screenshot = new Image;
			var fileName = translations[currentLanguage]["file_name"];

			scope.plane2.material.opacity = 0;

			// Salva lo stato corrente del piano verticale e nascondilo
			var maxHeightPlaneWasVisible = scope.maxHeightPlane.visible;
			scope.maxHeightPlane.visible = false;

			// Salva lo stato corrente dei piani delle immagini di sfondo e nascondili
			var horizontalImagePlaneWasVisible = false;
			var verticalImagePlaneWasVisible = false;
			if(scope.imagePlane){
				horizontalImagePlaneWasVisible = scope.imagePlane.visible;
				scope.imagePlane.visible = false;
			}
			if(scope.verticalImagePlane){
				verticalImagePlaneWasVisible = scope.verticalImagePlane.visible;
				scope.verticalImagePlane.visible = false;
			}

		for(var mesh in scope.projections){
			scope.projections[mesh].visible = false;
		}

			scope.grid.visible = false;
			scope.render({omitLessonReference:true});

			//se si esporto solo le emesh selezionate, altrimenti tutte
			if(onlySelected){
				_.each(scope.sceneObjects,function(object){
					object.material.transparent = true;
					object.material.opacity = 0;
				});

				_.each(scope.selectedObjects,function(object){
					if(object.hole){
						object.material.depthTest = false;
						object.material.transparent = true;
						object.material.opacity = 0.4;
					}else{
						object.material.depthTest = true;
						object.material.transparent = false;
						object.material.opacity = 1;
					}
				});
				scope.selectionGroup.flush();
				scope.selectedObjects = [];
				scope.selectObjects();
				scope.render({omitLessonReference:true});
			}

			if(scope.modelerSettings.projectName.length > 0){
				fileName = scope.modelerSettings.projectName;
			}
			canvas.toBlob(function(blob) {
				// Ripristina lo stato del piano verticale dopo aver catturato l'immagine
				scope.maxHeightPlane.visible = maxHeightPlaneWasVisible;

				// Ripristina lo stato dei piani delle immagini di sfondo
				if(scope.imagePlane){
					scope.imagePlane.visible = horizontalImagePlaneWasVisible;
				}
				if(scope.verticalImagePlane){
					scope.verticalImagePlane.visible = verticalImagePlaneWasVisible;
				}

				saveAs(blob, fileName+".png");
			});

		for(var mesh in scope.projections){
			scope.projections[mesh].visible = false;
		}

			scope.grid.visible = true;

			if(onlySelected){
				_.each(scope.sceneObjects,function(object){
					if(object.hole){
						object.material.depthTest = false;
						object.material.transparent = true;
						object.material.opacity = 0.4;
					}else{
						object.material.depthTest = true;
						object.material.transparent = false;
						object.material.opacity = 1;
					}
				});
			}

			scope.render();
		};

		// Funzione helper per rimuovere valori undefined da un oggetto prima della serializzazione
		var cleanForJSON = function(obj) {
			if (obj === null || obj === undefined) {
				return null;
			}
			if (Array.isArray(obj)) {
				return obj.map(cleanForJSON).filter(function(item) { return item !== undefined; });
			}
			if (typeof obj === 'object') {
				var cleaned = {};
				for (var key in obj) {
					if (obj.hasOwnProperty(key)) {
						var cleanedValue = cleanForJSON(obj[key]);
						if (cleanedValue !== undefined) {
							cleaned[key] = cleanedValue;
						}
					}
				}
				return cleaned;
			}
			return obj;
		};

		// Builder canonico del documento SPJ, riusato anche dagli snapshot del diario.
		scope.buildSPJData = function(onlySelected, options){
			options = options || {};
			var meshesToSave = scope.getMeshesForSave(onlySelected);
			// Pulisci i valori undefined prima della serializzazione
			var cleanedMeshes = (scope.cleanForJSON || cleanForJSON)(meshesToSave);

			// Crea un oggetto progetto che include gli oggetti e gli sfondi
			var projectData = {
				objects: cleanedMeshes,
				backgrounds: null,
				// Salva le dimensioni del piano di lavoro
				gridSize: scope.gridSize ? {
					w: scope.gridSize.w,
					h: scope.gridSize.h
				} : null,
				maxPlaneHeight: scope.maxPlaneHeight || 200
			};

			// Salva gli sfondi se esistono (solo se non stiamo salvando solo gli oggetti selezionati)
			if(!onlySelected && scope.backgroundImages){
				projectData.backgrounds = {
					horizontal: scope.backgroundImages.horizontal || null,
					vertical: scope.backgroundImages.vertical || null,
					imageSettings: scope.imageSettings || null
				};
			}
			if(!onlySelected && options.includeJournal !== false && Array.isArray(scope.projectJournalEntries)){
				projectData.journalEntries = scope.projectJournalEntries;
			}
			return projectData;
		};

		//esportazione in formato SPJ (Progetto)
		scope.exportSPJ = function(onlySelected){
			recordDiagnostic("project_save", { result: "started", operation: "project", sourceArea: "export", format: "spj" });
			var fileName = translations[currentLanguage]["file_name"];
			$(".menu-shortlinks").blur();
			var projectData = scope.buildSPJData(onlySelected, { includeJournal: true });

			var spjString = JSON.stringify(projectData);

			if(scope.modelerSettings.projectName.length > 0){
				fileName = scope.modelerSettings.projectName;
			}
			var blob = new Blob([spjString], {type: 'text/plain'});

			try {
				saveAs(blob, fileName+".spj");
				recordDiagnostic("project_save", { result: "success", operation: "project", sourceArea: "export", format: "spj" });
			} catch(error) {
				recordDiagnostic("project_save", { result: "failure", operation: "project", sourceArea: "export", format: "spj", reasonCode: "download" });
				throw error;
			}
		};

		function isFabricationObject(object){
			return scope.isDefined(object.parent) && object.parent.type !== "Mesh" && !object.hole;
		}

		// Older duplicates could share the source ID. The relief generator creates
		// at most one part per partColor, including the base, in each batch.
		function ambiguousReliefBatches(){
			var members = new Map(), ambiguous = new Set();
			scope.sceneObjects.filter(isFabricationObject).forEach(function(object){
				var relief = object.userData?.vectorRelief;
				if(typeof relief?.batch !== "string" || !relief.batch) return;
				if(!members.has(relief.batch)) members.set(relief.batch, new Set());
				var colors = members.get(relief.batch);
				if(!Number.isInteger(relief.partColor) || colors.has(relief.partColor)) ambiguous.add(relief.batch);
				colors.add(relief.partColor);
			});
			return ambiguous;
		}

		// STL and 3MF consume the same disposable legacy fabrication meshes.
		function prepareLegacyFabrication(objects, onPreparedMesh){
			var isRulerChamferRound = function(geometry){
				if(!geometry || geometry.type !== "SimpleRulerGeometry"){
					return false;
				}
				var p = geometry.parameters || {};
				var hasChamfer = !!p.enableChamfer;
				var roundCorners = parseFloat(p.roundCorners);
				if(!isFinite(roundCorners)){ roundCorners = 0; }
				return hasChamfer && roundCorners > 0;
			};
			var isSetSquareChamfer = function(geometry){
				if(!geometry || geometry.type !== "SimpleSetSquareGeometry"){
					return false;
				}
				var p = geometry.parameters || {};
				return !!p.enableChamfer;
			};
			// A closed admitted Boolean can contain essential sub-epsilon faces.
			// Derive preservation on the export clone, including after SPJ reload.
			var isRegularBooleanBoundary = function(geometry){
				if(!geometry || geometry.type !== "BooledGeometry"){ return false; }
				var utils = THREE.BooleanGeometryUtils;
				return !!(utils && utils.validateBooleanResultGeometry(geometry).ok &&
					utils.inspectBoundaryIncidence(geometry).ok);
			};
			var tagPreserveThinChamferStrip = function(sourceGeometry, clonedGeometry){
				if(!clonedGeometry){
					return;
				}
				if(
					isRegularBooleanBoundary(sourceGeometry) ||
					isRulerChamferRound(sourceGeometry) ||
					isSetSquareChamfer(sourceGeometry) ||
					(sourceGeometry && sourceGeometry.__preserveThinChamferStrip === true)
				){
					clonedGeometry.__preserveThinChamferStrip = true;
				}
			};
			var shouldPreserveThinChamferStrip = function(geometry){
				if(!geometry){
					return false;
				}
				if(geometry.__preserveThinChamferStrip === true){
					return true;
				}
				return isRulerChamferRound(geometry) || isSetSquareChamfer(geometry);
			};
			var removeDegenerateFaces = function(geometry){
				if(!geometry || !geometry.faces || !geometry.vertices){
					return;
				}
				var kept = [];
				for(var i = 0; i < geometry.faces.length; i++){
					var f = geometry.faces[i];
					if(f.a === f.b || f.b === f.c || f.a === f.c){
						continue;
					}
					var va = geometry.vertices[f.a];
					var vb = geometry.vertices[f.b];
					var vc = geometry.vertices[f.c];
					if(!va || !vb || !vc){
						continue;
					}
					var ab = new THREE.Vector3().subVectors(vb, va);
					var ac = new THREE.Vector3().subVectors(vc, va);
					var area2 = new THREE.Vector3().crossVectors(ab, ac).lengthSq();
					if(area2 <= 1e-20){
						continue;
					}
					kept.push(f);
				}
				geometry.faces = kept;
				geometry.elementsNeedUpdate = true;
			};
			var buildEdgeStats = function(geometry){
				var stats = { boundaryEdges: 0, nonManifoldEdges: 0 };
				if(!geometry || !geometry.faces){
					return stats;
				}
				var edgeUsage = {};
				for(var fi = 0; fi < geometry.faces.length; fi++){
					var f = geometry.faces[fi];
					if(!f){ continue; }
					var e1 = f.a < f.b ? f.a + "_" + f.b : f.b + "_" + f.a;
					var e2 = f.b < f.c ? f.b + "_" + f.c : f.c + "_" + f.b;
					var e3 = f.c < f.a ? f.c + "_" + f.a : f.a + "_" + f.c;
					edgeUsage[e1] = (edgeUsage[e1] || 0) + 1;
					edgeUsage[e2] = (edgeUsage[e2] || 0) + 1;
					edgeUsage[e3] = (edgeUsage[e3] || 0) + 1;
				}
				for(var ek in edgeUsage){
					if(!edgeUsage.hasOwnProperty(ek)){ continue; }
					var use = edgeUsage[ek];
					if(use === 1){ stats.boundaryEdges++; }
					else if(use > 2){ stats.nonManifoldEdges++; }
				}
				return stats;
			};
			var buildCoordinateEdgeStats = function(geometry, quantStep){
				var stats = { over2Edges: 0, boundaryEdges: 0 };
				if(!geometry || !geometry.faces || !geometry.vertices){
					return stats;
				}
				var step = quantStep || 1e-7;
				var inv = 1 / step;
				var vKeys = [];
				for(var vi = 0; vi < geometry.vertices.length; vi++){
					var vv = geometry.vertices[vi];
					if(!vv){
						vKeys[vi] = null;
						continue;
					}
					vKeys[vi] =
						Math.round(vv.x * inv) + "|" +
						Math.round(vv.y * inv) + "|" +
						Math.round(vv.z * inv);
				}
				var edgeUsage = {};
				for(var fi = 0; fi < geometry.faces.length; fi++){
					var f = geometry.faces[fi];
					if(!f){ continue; }
					var qa = vKeys[f.a], qb = vKeys[f.b], qc = vKeys[f.c];
					if(!qa || !qb || !qc){ continue; }
					var e1 = qa < qb ? qa + "||" + qb : qb + "||" + qa;
					var e2 = qb < qc ? qb + "||" + qc : qc + "||" + qb;
					var e3 = qc < qa ? qc + "||" + qa : qa + "||" + qc;
					edgeUsage[e1] = (edgeUsage[e1] || 0) + 1;
					edgeUsage[e2] = (edgeUsage[e2] || 0) + 1;
					edgeUsage[e3] = (edgeUsage[e3] || 0) + 1;
				}
				for(var edgeKey in edgeUsage){
					if(!edgeUsage.hasOwnProperty(edgeKey)){ continue; }
					var usage = edgeUsage[edgeKey];
					if(usage === 1){ stats.boundaryEdges++; }
					else if(usage > 2){ stats.over2Edges++; }
				}
				return stats;
			};
			var weldVerticesByTolerance = function(geometry, tolerance){
				if(!geometry || !geometry.vertices || !geometry.faces){
					return;
				}
				var tol = typeof tolerance === "number" && isFinite(tolerance) ? Math.max(tolerance, 1e-12) : 1e-9;
				var inv = 1 / tol;
				var oldVertices = geometry.vertices;
				var newVertices = [];
				var remap = new Array(oldVertices.length);
				var buckets = {};
				for(var i = 0; i < oldVertices.length; i++){
					var v = oldVertices[i];
					if(!v){
						remap[i] = -1;
						continue;
					}
					var qx = Math.round(v.x * inv);
					var qy = Math.round(v.y * inv);
					var qz = Math.round(v.z * inv);
					var key = qx + "|" + qy + "|" + qz;
					var mapped = buckets[key];
					if(typeof mapped === "undefined"){
						mapped = newVertices.length;
						buckets[key] = mapped;
						newVertices.push(v.clone ? v.clone() : new THREE.Vector3(v.x, v.y, v.z));
					}
					remap[i] = mapped;
				}

				var newFaces = [];
				for(var fi = 0; fi < geometry.faces.length; fi++){
					var face = geometry.faces[fi];
					if(!face){
						continue;
					}
					var a = remap[face.a];
					var b = remap[face.b];
					var c = remap[face.c];
					if(a === b || b === c || a === c || a < 0 || b < 0 || c < 0){
						continue;
					}
					var nf = new THREE.Face3(a, b, c);
					if(face.normal){
						nf.normal.copy(face.normal);
					}
					if(face.vertexNormals && face.vertexNormals.length){
						nf.vertexNormals = face.vertexNormals.slice(0);
					}
					nf.materialIndex = face.materialIndex;
					newFaces.push(nf);
				}

				geometry.vertices = newVertices;
				geometry.faces = newFaces;
				geometry.verticesNeedUpdate = true;
				geometry.elementsNeedUpdate = true;
			};
			var tryCoordinateMicroWeld = function(geometry, quantStep){
				if(!geometry || !geometry.vertices || !geometry.faces){
					return { applied: false, geometry: geometry, tolerance: null };
				}
				var step = quantStep || 1e-7;
				var baseTopo = buildEdgeStats(geometry);
				var baseCoord = buildCoordinateEdgeStats(geometry, step);
				// Interveniamo solo sul caso "coord-only": topologia indice gia' valida.
				if(
					baseTopo.boundaryEdges !== 0 ||
					baseTopo.nonManifoldEdges !== 0 ||
					baseCoord.boundaryEdges !== 0 ||
					baseCoord.over2Edges <= 0
				){
					return { applied: false, geometry: geometry, tolerance: null };
				}
				var score = function(indexStats, coordStats){
					return (
						(coordStats.over2Edges * 100000) +
						(indexStats.nonManifoldEdges * 10000) +
						(coordStats.boundaryEdges * 100) +
						(indexStats.boundaryEdges)
					);
				};
				var bestScore = score(baseTopo, baseCoord);
				var bestGeometry = null;
				var bestTolerance = null;
				var tolerances = [1e-8, 2e-8, 5e-8, 1e-7, 2e-7, 5e-7, 1e-6, 2e-6, 5e-6];

				for(var ti = 0; ti < tolerances.length; ti++){
					var tol = tolerances[ti];
					var candidate = geometry.clone();
					weldVerticesByTolerance(candidate, tol);
					removeDegenerateFaces(candidate);
					var candTopo = buildEdgeStats(candidate);
					var candCoord = buildCoordinateEdgeStats(candidate, step);
					// Mai introdurre difetti topologici indicizzati su un caso gia' valido.
					if(candTopo.boundaryEdges > 0 || candTopo.nonManifoldEdges > 0 || candCoord.boundaryEdges > 0){
						continue;
					}
					var candScore = score(candTopo, candCoord);
					if(candScore < bestScore){
						bestScore = candScore;
						bestGeometry = candidate;
						bestTolerance = tol;
						if(candCoord.over2Edges === 0){
							break;
						}
					}
				}

				if(bestGeometry){
					if(geometry.__preserveThinChamferStrip === true){
						bestGeometry.__preserveThinChamferStrip = true;
					}
					return {
						applied: true,
						geometry: bestGeometry,
						tolerance: bestTolerance
					};
				}
				return { applied: false, geometry: geometry, tolerance: null };
			};
			var guardedDegenerateCleanup = function(geometry, quantStep){
				if(!geometry || !geometry.faces){
					return { attempted: false, removedFaces: 0, reverted: false };
				}
				var beforeFaces = geometry.faces.length;
				var beforeTopo = buildEdgeStats(geometry);
				var beforeCoord = buildCoordinateEdgeStats(geometry, quantStep || 1e-7);
				var facesSnapshot = geometry.faces.slice(0);

				removeDegenerateFaces(geometry);

				var afterTopo = buildEdgeStats(geometry);
				var afterCoord = buildCoordinateEdgeStats(geometry, quantStep || 1e-7);
				var removed = Math.max(0, beforeFaces - geometry.faces.length);

				var worsened =
					afterTopo.boundaryEdges > beforeTopo.boundaryEdges ||
					afterTopo.nonManifoldEdges > beforeTopo.nonManifoldEdges ||
					afterCoord.boundaryEdges > beforeCoord.boundaryEdges ||
					afterCoord.over2Edges > beforeCoord.over2Edges;

				if(worsened){
					geometry.faces = facesSnapshot;
					if(typeof geometry.elementsNeedUpdate !== "undefined"){
						geometry.elementsNeedUpdate = true;
					}
					return { attempted: true, removedFaces: 0, reverted: true };
				}

				return { attempted: true, removedFaces: removed, reverted: false };
			};
			var closeBoundaryHolesByCentroid = function(geometry, maxLoopVertices, maxLoops){
				if(!geometry || !geometry.vertices || !geometry.faces){
					return 0;
				}
				var edgeUsage = {};
				var oriented = [];
				for(var i = 0; i < geometry.faces.length; i++){
					var f = geometry.faces[i];
					var tri = [[f.a, f.b], [f.b, f.c], [f.c, f.a]];
					for(var t = 0; t < 3; t++){
						var a = tri[t][0];
						var b = tri[t][1];
						var key = a < b ? (a + "_" + b) : (b + "_" + a);
						edgeUsage[key] = (edgeUsage[key] || 0) + 1;
						oriented.push([a, b, key]);
					}
				}
				var adjacency = {};
				var boundaryEdges = [];
				for(var j = 0; j < oriented.length; j++){
					var oe = oriented[j];
					if(edgeUsage[oe[2]] !== 1){ continue; }
					boundaryEdges.push([oe[0], oe[1]]);
					if(!adjacency[oe[0]]) adjacency[oe[0]] = [];
					if(!adjacency[oe[1]]) adjacency[oe[1]] = [];
					adjacency[oe[0]].push(oe[1]);
					adjacency[oe[1]].push(oe[0]);
				}
				var used = {};
				var loopCount = 0;
				var maxVerts = maxLoopVertices || 32;
				var maxL = maxLoops || 256;
				var normEdge = function(a, b){ return a < b ? (a + "_" + b) : (b + "_" + a); };
				for(var be = 0; be < boundaryEdges.length && loopCount < maxL; be++){
					var sA = boundaryEdges[be][0];
					var sB = boundaryEdges[be][1];
					var sKey = normEdge(sA, sB);
					if(used[sKey]){ continue; }
					var loop = [sA, sB];
					used[sKey] = true;
					var prev = sA;
					var cur = sB;
					for(var guard = 0; guard < 10000; guard++){
						var neigh = adjacency[cur] || [];
						var next = -1;
						for(var ni = 0; ni < neigh.length; ni++){
							var cand = neigh[ni];
							var cKey = normEdge(cur, cand);
							if(cand !== prev && !used[cKey]){
								next = cand;
								break;
							}
						}
						if(next < 0){ break; }
						loop.push(next);
						used[normEdge(cur, next)] = true;
						prev = cur;
						cur = next;
						if(cur === loop[0]){ break; }
					}
					if(loop.length < 3 || loop.length > maxVerts){ continue; }
					var cx = 0, cy = 0, cz = 0;
					for(var lv = 0; lv < loop.length; lv++){
						var vv = geometry.vertices[loop[lv]];
						if(!vv){ continue; }
						cx += vv.x; cy += vv.y; cz += vv.z;
					}
					var cidx = geometry.vertices.length;
					geometry.vertices.push(new THREE.Vector3(cx / loop.length, cy / loop.length, cz / loop.length));
					for(var li = 0; li < loop.length; li++){
						var la = loop[li];
						var lb = loop[(li + 1) % loop.length];
						if(la === lb){ continue; }
						geometry.faces.push(new THREE.Face3(la, lb, cidx));
					}
					loopCount++;
				}
				return loopCount;
			};
			var splitNonManifoldEdgesForExport = function(geometry){
				if(!geometry || !geometry.faces || !geometry.vertices){
					return 0;
				}
				var faces = geometry.faces;
				var vertices = geometry.vertices;
				var edgeFaces = {};
				var vertexFaces = {};
				var ek = function(a, b){ return a < b ? (a + "_" + b) : (b + "_" + a); };
				for(var fi = 0; fi < faces.length; fi++){
					var f = faces[fi];
					if(!vertexFaces[f.a]) vertexFaces[f.a] = [];
					if(!vertexFaces[f.b]) vertexFaces[f.b] = [];
					if(!vertexFaces[f.c]) vertexFaces[f.c] = [];
					vertexFaces[f.a].push(fi);
					vertexFaces[f.b].push(fi);
					vertexFaces[f.c].push(fi);
					(edgeFaces[ek(f.a, f.b)] = edgeFaces[ek(f.a, f.b)] || []).push(fi);
					(edgeFaces[ek(f.b, f.c)] = edgeFaces[ek(f.b, f.c)] || []).push(fi);
					(edgeFaces[ek(f.c, f.a)] = edgeFaces[ek(f.c, f.a)] || []).push(fi);
				}
				var moved = 0;
				var splitOffset = 3e-4;
				for(var key in edgeFaces){
					if(!edgeFaces.hasOwnProperty(key)){ continue; }
					var refs = edgeFaces[key];
					if(!refs || refs.length <= 2){ continue; }
					var parts = key.split("_");
					var vA = parseInt(parts[0], 10);
					var vB = parseInt(parts[1], 10);
					var baseA = vertices[vA];
					var baseB = vertices[vB];
					if(!baseA || !baseB){ continue; }
					var incidentMap = {};
					var incident = [];
					var vaRefs = vertexFaces[vA] || [];
					var vbRefs = vertexFaces[vB] || [];
					for(var ia = 0; ia < vaRefs.length; ia++){
						if(!incidentMap[vaRefs[ia]]){ incidentMap[vaRefs[ia]] = true; incident.push(vaRefs[ia]); }
					}
					for(var ib = 0; ib < vbRefs.length; ib++){
						if(!incidentMap[vbRefs[ib]]){ incidentMap[vbRefs[ib]] = true; incident.push(vbRefs[ib]); }
					}
					var adjacency = {};
					var incidentSet = {};
					for(var si = 0; si < incident.length; si++){
						adjacency[incident[si]] = [];
						incidentSet[incident[si]] = true;
					}
					for(var ii = 0; ii < incident.length; ii++){
						var fidx = incident[ii];
						var ff = faces[fidx];
						var fedges = [[ff.a, ff.b], [ff.b, ff.c], [ff.c, ff.a]];
						for(var fe = 0; fe < fedges.length; fe++){
							var ea = fedges[fe][0], eb = fedges[fe][1];
							if(!(ea === vA || ea === vB || eb === vA || eb === vB)){ continue; }
							if((ea === vA && eb === vB) || (ea === vB && eb === vA)){ continue; }
							var neigh = edgeFaces[ek(ea, eb)] || [];
							for(var nn = 0; nn < neigh.length; nn++){
								if(neigh[nn] !== fidx && incidentSet[neigh[nn]]){
									adjacency[fidx].push(neigh[nn]);
								}
							}
						}
					}
					var components = [];
					var seen = {};
					for(var ci = 0; ci < incident.length; ci++){
						var start = incident[ci];
						if(seen[start]){ continue; }
						var q = [start];
						seen[start] = true;
						var comp = [];
						for(var qi = 0; qi < q.length; qi++){
							var cur = q[qi];
							comp.push(cur);
							var nbs = adjacency[cur] || [];
							for(var ni = 0; ni < nbs.length; ni++){
								var nxt = nbs[ni];
								if(!seen[nxt]){
									seen[nxt] = true;
									q.push(nxt);
								}
							}
						}
						components.push(comp);
					}
					var eDx = baseB.x - baseA.x;
					var eDy = baseB.y - baseA.y;
					var pDx = -eDy;
					var pDy = eDx;
					var pLen = Math.sqrt(pDx * pDx + pDy * pDy);
					if(pLen < 1e-12){ pDx = 1; pDy = 0; pLen = 1; }
					var dx = (pDx / pLen) * splitOffset;
					var dy = (pDy / pLen) * splitOffset;
					if(components.length <= 1){
						for(var r = 2; r < refs.length; r++){
							var fiSplit = refs[r];
							var newA = vertices.length;
							vertices.push(new THREE.Vector3(baseA.x + dx * (r - 1), baseA.y + dy * (r - 1), baseA.z));
							var newB = vertices.length;
							vertices.push(new THREE.Vector3(baseB.x + dx * (r - 1), baseB.y + dy * (r - 1), baseB.z));
							var fSplit = faces[fiSplit];
							if(fSplit.a === vA) fSplit.a = newA; else if(fSplit.a === vB) fSplit.a = newB;
							if(fSplit.b === vA) fSplit.b = newA; else if(fSplit.b === vB) fSplit.b = newB;
							if(fSplit.c === vA) fSplit.c = newA; else if(fSplit.c === vB) fSplit.c = newB;
							moved++;
						}
					}else{
						var keep = 0;
						var first = refs[0];
						for(var kc = 0; kc < components.length; kc++){
							for(var kj = 0; kj < components[kc].length; kj++){
								if(components[kc][kj] === first){ keep = kc; kc = components.length; break; }
							}
						}
						for(var cc = 0; cc < components.length; cc++){
							if(cc === keep){ continue; }
							var compA = vertices.length;
							vertices.push(new THREE.Vector3(baseA.x + dx, baseA.y + dy, baseA.z));
							var compB = vertices.length;
							vertices.push(new THREE.Vector3(baseB.x + dx, baseB.y + dy, baseB.z));
							for(var cf = 0; cf < components[cc].length; cf++){
								var fComp = faces[components[cc][cf]];
								if(fComp.a === vA) fComp.a = compA; else if(fComp.a === vB) fComp.a = compB;
								if(fComp.b === vA) fComp.b = compA; else if(fComp.b === vB) fComp.b = compB;
								if(fComp.c === vA) fComp.c = compA; else if(fComp.c === vB) fComp.c = compB;
							}
							moved++;
						}
					}
				}
				if(moved > 0){
					closeBoundaryHolesByCentroid(geometry, 32, 256);
				}
				return moved;
			};
			var splitCoordinateNonManifoldEdgesForExport = function(geometry, quantStep, options){
				if(!geometry || !geometry.faces || !geometry.vertices){
					return 0;
				}
				var opts = options || {};
				var step = quantStep || 1e-7;
				var inv = 1 / step;
				var splitOffset = typeof opts.splitOffset === "number" ? opts.splitOffset : 3e-4;
				var maxPasses = typeof opts.maxPasses === "number" ? opts.maxPasses : 4;
				var maxSplits = typeof opts.maxSplits === "number" ? opts.maxSplits : 256;
				var maxEdges = typeof opts.maxEdges === "number" ? opts.maxEdges : 128;
				var totalSplits = 0;

				var makeEdgeKey = function(ka, kb){
					return ka < kb ? ka + "||" + kb : kb + "||" + ka;
				};

				for(var pass = 0; pass < maxPasses; pass++){
					if(totalSplits >= maxSplits){
						break;
					}

					var faces = geometry.faces;
					var vertices = geometry.vertices;
					var coordByKey = {};
					var vkeyByIndex = new Array(vertices.length);
					for(var vi = 0; vi < vertices.length; vi++){
						var vv = vertices[vi];
						if(!vv){
							vkeyByIndex[vi] = null;
							continue;
						}
						var vKey =
							Math.round(vv.x * inv) + "|" +
							Math.round(vv.y * inv) + "|" +
							Math.round(vv.z * inv);
						vkeyByIndex[vi] = vKey;
						if(!coordByKey[vKey]){
							coordByKey[vKey] = { x: vv.x, y: vv.y, z: vv.z };
						}
					}

					var edgeFaces = {};
					var vertexFaces = {};
					var faceEdgeKeys = new Array(faces.length);
					var faceVertKeys = new Array(faces.length);
					for(var fi = 0; fi < faces.length; fi++){
						var face = faces[fi];
						if(!face){ continue; }
						var ids = [face.a, face.b, face.c];
						var ks = [vkeyByIndex[ids[0]], vkeyByIndex[ids[1]], vkeyByIndex[ids[2]]];
						faceVertKeys[fi] = ks;
						for(var kvi = 0; kvi < 3; kvi++){
							var kv = ks[kvi];
							if(!kv){ continue; }
							vertexFaces[kv] = vertexFaces[kv] || {};
							vertexFaces[kv][fi] = true;
						}
						var e0 = makeEdgeKey(ks[0], ks[1]);
						var e1 = makeEdgeKey(ks[1], ks[2]);
						var e2 = makeEdgeKey(ks[2], ks[0]);
						faceEdgeKeys[fi] = [e0, e1, e2];
						(edgeFaces[e0] = edgeFaces[e0] || []).push(fi);
						(edgeFaces[e1] = edgeFaces[e1] || []).push(fi);
						(edgeFaces[e2] = edgeFaces[e2] || []).push(fi);
					}

					var passSplits = 0;
					var processedEdges = 0;
					var splitDoneInPass = false;
					for(var edgeKey in edgeFaces){
						if(!edgeFaces.hasOwnProperty(edgeKey)){ continue; }
						var refs = edgeFaces[edgeKey];
						if(!refs || refs.length <= 2){ continue; }
						if(processedEdges >= maxEdges){ break; }

						var parts = edgeKey.split("||");
						if(parts.length !== 2){ continue; }
						var keyA = parts[0];
						var keyB = parts[1];
						var baseA = coordByKey[keyA];
						var baseB = coordByKey[keyB];
						if(!baseA || !baseB){ continue; }

						var incidentMap = {};
						var vaFaces = vertexFaces[keyA] || {};
						var vbFaces = vertexFaces[keyB] || {};
						for(var fka in vaFaces){
							if(vaFaces.hasOwnProperty(fka)){ incidentMap[fka] = true; }
						}
						for(var fkb in vbFaces){
							if(vbFaces.hasOwnProperty(fkb)){ incidentMap[fkb] = true; }
						}
						var incident = [];
						for(var ifi in incidentMap){
							if(incidentMap.hasOwnProperty(ifi)){ incident.push(parseInt(ifi, 10)); }
						}
						if(incident.length <= 1){ continue; }

						var incidentSet = {};
						var adjacency = {};
						for(var ii = 0; ii < incident.length; ii++){
							incidentSet[incident[ii]] = true;
							adjacency[incident[ii]] = {};
						}

						for(var ia = 0; ia < incident.length; ia++){
							var curFi = incident[ia];
							var curEdges = faceEdgeKeys[curFi] || [];
							for(var ce = 0; ce < curEdges.length; ce++){
								var cek = curEdges[ce];
								if(!cek || cek === edgeKey){ continue; }
								var p = cek.split("||");
								if(p.length !== 2){ continue; }
								var touches = (p[0] === keyA || p[0] === keyB || p[1] === keyA || p[1] === keyB);
								if(!touches){ continue; }
								var neigh = edgeFaces[cek] || [];
								for(var ni = 0; ni < neigh.length; ni++){
									var nf = neigh[ni];
									if(nf !== curFi && incidentSet[nf]){
										adjacency[curFi][nf] = true;
									}
								}
							}
						}

						var components = [];
						var seen = {};
						for(var ic = 0; ic < incident.length; ic++){
							var start = incident[ic];
							if(seen[start]){ continue; }
							var queue = [start];
							seen[start] = true;
							var comp = [];
							for(var qi = 0; qi < queue.length; qi++){
								var cur = queue[qi];
								comp.push(cur);
								var nbs = adjacency[cur] || {};
								for(var nb in nbs){
									if(!nbs.hasOwnProperty(nb)){ continue; }
									var nbInt = parseInt(nb, 10);
									if(!seen[nbInt]){
										seen[nbInt] = true;
										queue.push(nbInt);
									}
								}
							}
							components.push(comp);
						}

						// Se non riusciamo a separare componenti locali, evitiamo fallback aggressivo
						// (crea facilmente edge aperti nel caso coord-only).
						if(components.length <= 1){
							continue;
						}

						var keepComp = 0;
						var firstFace = refs[0];
						for(var kc = 0; kc < components.length; kc++){
							for(var kj = 0; kj < components[kc].length; kj++){
								if(components[kc][kj] === firstFace){
									keepComp = kc;
									kc = components.length;
									break;
								}
							}
						}

						for(var cc = 0; cc < components.length; cc++){
							if(cc === keepComp){ continue; }
							if(totalSplits + passSplits >= maxSplits){ break; }
							var compFaces = components[cc];
							if(!compFaces || !compFaces.length){ continue; }

							var dx = 0;
							var dy = 0;
							for(var cfi = 0; cfi < compFaces.length; cfi++){
								var cFace = faces[compFaces[cfi]];
								if(!cFace){ continue; }
								var vids = [cFace.a, cFace.b, cFace.c];
								for(var tv = 0; tv < 3; tv++){
									var curKey = vkeyByIndex[vids[tv]];
									if(curKey !== keyA && curKey !== keyB){
										var third = vertices[vids[tv]];
										dx += (third.x - baseA.x);
										dy += (third.y - baseA.y);
										break;
									}
								}
							}
							var dLen = Math.sqrt(dx * dx + dy * dy);
							if(dLen < 1e-12){
								var angle = (pass + cc + totalSplits + 1) * 2.399963229728653;
								dx = Math.cos(angle);
								dy = Math.sin(angle);
							}else{
								dx /= dLen;
								dy /= dLen;
							}

							var offScale = splitOffset * (1 + (totalSplits + passSplits) * 0.1);
							var offx = dx * offScale;
							var offy = dy * offScale;

							var newA = vertices.length;
							vertices.push(new THREE.Vector3(baseA.x + offx, baseA.y + offy, baseA.z));
							var newB = vertices.length;
							vertices.push(new THREE.Vector3(baseB.x + offx, baseB.y + offy, baseB.z));

							var newKeyA =
								Math.round((baseA.x + offx) * inv) + "|" +
								Math.round((baseA.y + offy) * inv) + "|" +
								Math.round(baseA.z * inv);
							var newKeyB =
								Math.round((baseB.x + offx) * inv) + "|" +
								Math.round((baseB.y + offy) * inv) + "|" +
								Math.round(baseB.z * inv);
							vkeyByIndex.push(newKeyA);
							vkeyByIndex.push(newKeyB);

							for(var rf = 0; rf < compFaces.length; rf++){
								var rFace = faces[compFaces[rf]];
								if(!rFace){ continue; }
								if(vkeyByIndex[rFace.a] === keyA) rFace.a = newA;
								else if(vkeyByIndex[rFace.a] === keyB) rFace.a = newB;
								if(vkeyByIndex[rFace.b] === keyA) rFace.b = newA;
								else if(vkeyByIndex[rFace.b] === keyB) rFace.b = newB;
								if(vkeyByIndex[rFace.c] === keyA) rFace.c = newA;
								else if(vkeyByIndex[rFace.c] === keyB) rFace.c = newB;
							}

							passSplits++;
							splitDoneInPass = true;
						}

						processedEdges++;
						if(splitDoneInPass){
							break;
						}
					}

					totalSplits += passSplits;
					if(!splitDoneInPass){
						break;
					}
				}

				return totalSplits;
			};
			// Quando gli edge non-manifold sono solo per coordinate (index-topology pulita),
			// puo' trattarsi di componenti distinte che condividono lo stesso edge nello spazio.
			// In quel caso uno split per-faccia e' instabile: spostiamo micro-componenti intere.
			var nudgeCoordinateOverlapsAcrossIndexComponents = function(geometry, quantStep, options){
				if(!geometry || !geometry.faces || !geometry.vertices){
					return 0;
				}
				var opts = options || {};
				var step = quantStep || 1e-7;
				var inv = 1 / step;
				var nudgeBase = typeof opts.nudgeOffset === "number" ? opts.nudgeOffset : 2e-4;
				if(nudgeBase <= 0){
					return 0;
				}

				var faces = geometry.faces;
				var vertices = geometry.vertices;
				if(!faces.length || !vertices.length){
					return 0;
				}

				var idxEdgeFaces = {};
				var faceAdj = new Array(faces.length);
				for(var fi = 0; fi < faces.length; fi++){
					faceAdj[fi] = {};
					var ff = faces[fi];
					if(!ff){ continue; }
					var e1 = ff.a < ff.b ? ff.a + "_" + ff.b : ff.b + "_" + ff.a;
					var e2 = ff.b < ff.c ? ff.b + "_" + ff.c : ff.c + "_" + ff.b;
					var e3 = ff.c < ff.a ? ff.c + "_" + ff.a : ff.a + "_" + ff.c;
					(idxEdgeFaces[e1] = idxEdgeFaces[e1] || []).push(fi);
					(idxEdgeFaces[e2] = idxEdgeFaces[e2] || []).push(fi);
					(idxEdgeFaces[e3] = idxEdgeFaces[e3] || []).push(fi);
				}
				for(var idxEdge in idxEdgeFaces){
					if(!idxEdgeFaces.hasOwnProperty(idxEdge)){ continue; }
					var refs = idxEdgeFaces[idxEdge];
					if(!refs || refs.length < 2){ continue; }
					for(var ra = 0; ra < refs.length; ra++){
						for(var rb = ra + 1; rb < refs.length; rb++){
							faceAdj[refs[ra]][refs[rb]] = true;
							faceAdj[refs[rb]][refs[ra]] = true;
						}
					}
				}

				var faceComp = new Array(faces.length);
				for(var i = 0; i < faceComp.length; i++){
					faceComp[i] = -1;
				}
				var compCount = 0;
				for(var s = 0; s < faces.length; s++){
					if(faceComp[s] !== -1){ continue; }
					var queue = [s];
					faceComp[s] = compCount;
					for(var qi = 0; qi < queue.length; qi++){
						var cur = queue[qi];
						var nbs = faceAdj[cur] || {};
						for(var nb in nbs){
							if(!nbs.hasOwnProperty(nb)){ continue; }
							var nbInt = parseInt(nb, 10);
							if(faceComp[nbInt] === -1){
								faceComp[nbInt] = compCount;
								queue.push(nbInt);
							}
						}
					}
					compCount++;
				}
				if(compCount <= 1){
					return 0;
				}

				var vKeys = new Array(vertices.length);
				for(var vi = 0; vi < vertices.length; vi++){
					var vv = vertices[vi];
					if(!vv){
						vKeys[vi] = null;
						continue;
					}
					vKeys[vi] =
						Math.round(vv.x * inv) + "|" +
						Math.round(vv.y * inv) + "|" +
						Math.round(vv.z * inv);
				}

				var coordEdges = {};
				var makeCoordEdge = function(ka, kb){
					return ka < kb ? ka + "||" + kb : kb + "||" + ka;
				};
				for(var fci = 0; fci < faces.length; fci++){
					var f = faces[fci];
					if(!f){ continue; }
					var tri = [f.a, f.b, f.c];
					for(var ei = 0; ei < 3; ei++){
						var a = tri[ei];
						var b = tri[(ei + 1) % 3];
						var ka = vKeys[a];
						var kb = vKeys[b];
						if(!ka || !kb || ka === kb){ continue; }
						var ck = makeCoordEdge(ka, kb);
						(coordEdges[ck] = coordEdges[ck] || []).push({
							face: fci,
							component: faceComp[fci]
						});
					}
				}

				var compsToNudge = {};
				for(var cek in coordEdges){
					if(!coordEdges.hasOwnProperty(cek)){ continue; }
					var carr = coordEdges[cek];
					if(!carr || carr.length <= 2){ continue; }
					var byComp = {};
					for(var ci = 0; ci < carr.length; ci++){
						byComp[carr[ci].component] = true;
					}
					var compIds = [];
					for(var cid in byComp){
						if(byComp.hasOwnProperty(cid)){ compIds.push(parseInt(cid, 10)); }
					}
					if(compIds.length <= 1){ continue; }
					compIds.sort(function(a, b){ return a - b; });
					// Manteniamo il primo componente e spostiamo i rimanenti.
					for(var cix = 1; cix < compIds.length; cix++){
						compsToNudge[compIds[cix]] = true;
					}
				}

				var movedComps = 0;
				for(var compIdKey in compsToNudge){
					if(!compsToNudge.hasOwnProperty(compIdKey)){ continue; }
					movedComps++;
				}
				if(movedComps === 0){
					return 0;
				}

				var vertsToMove = {};
				var vertexOwnerComp = {};
				for(var fvi = 0; fvi < faces.length; fvi++){
					var compId = faceComp[fvi];
					if(!compsToNudge[compId]){ continue; }
					var mf = faces[fvi];
					if(!mf){ continue; }
					vertsToMove[mf.a] = true;
					vertsToMove[mf.b] = true;
					vertsToMove[mf.c] = true;
					if(typeof vertexOwnerComp[mf.a] === "undefined"){ vertexOwnerComp[mf.a] = compId; }
					if(typeof vertexOwnerComp[mf.b] === "undefined"){ vertexOwnerComp[mf.b] = compId; }
					if(typeof vertexOwnerComp[mf.c] === "undefined"){ vertexOwnerComp[mf.c] = compId; }
				}

				var movedVerts = 0;
				for(var vidxKey in vertsToMove){
					if(!vertsToMove.hasOwnProperty(vidxKey)){ continue; }
					var vidx = parseInt(vidxKey, 10);
					var ownerComp = vertexOwnerComp[vidx];
					if(ownerComp < 0 || !compsToNudge[ownerComp]){ continue; }
					var offIndex = ownerComp + 1;
					var angle = offIndex * 2.399963229728653;
					var dx = Math.cos(angle) * nudgeBase;
					var dy = Math.sin(angle) * nudgeBase;
					vertices[vidx].x += dx;
					vertices[vidx].y += dy;
					movedVerts++;
				}

				return movedVerts > 0 ? movedComps : 0;
			};
			var topologyRepairScore = function(indexStats, coordStats){
				if(!indexStats || !coordStats){
					return Number.MAX_SAFE_INTEGER;
				}
				return (
					(coordStats.over2Edges * 100000) +
					(indexStats.nonManifoldEdges * 10000) +
					(coordStats.boundaryEdges * 100) +
					(indexStats.boundaryEdges)
				);
			};

			var sceneToSave = new THREE.Scene();
			var pivot = new THREE.Group();
			var sources = new WeakMap();
			sceneToSave.add(pivot);

			_.each(objects, function(obj){
				if(!isFabricationObject(obj)) return;
				// Children are editing aids or stored Boolean operands.
				var clone = new THREE.Mesh(obj.geometry.clone(), obj.material);
				clone.position.copy(obj.position);
				clone.quaternion.copy(obj.quaternion);
				clone.scale.copy(obj.scale);
				clone.matrix.copy(obj.matrix);
				clone.matrixAutoUpdate = obj.matrixAutoUpdate;
				tagPreserveThinChamferStrip(obj.geometry, clone.geometry);
				sources.set(clone, obj);
				pivot.add(clone);
			});

			//ribalto la faccenda
			pivot.quaternion.setFromEuler(new THREE.Euler(
				Math.PI / 2,
				0,
				0,
				"XYZ"
			));
			pivot.updateMatrix();
			pivot.updateMatrixWorld();

			for(var c = pivot.children.length - 1; c >= 0; c--){
				var child = pivot.children[c];
				var original = sources.get(child);
				var rotationMatrix = new THREE.Matrix4();

				var parentPose = null;
				if(onPreparedMesh){
					var chain = [], world = new THREE.Matrix4();
					for(var parent = original.parent; parent; parent = parent.parent) chain.unshift(parent);
					chain.forEach(function(node){
						var local = node.matrixAutoUpdate ? new THREE.Matrix4().compose(node.position,node.quaternion,node.scale) : node.matrix;
						world.multiply(local);
					});
					var determinant = world.determinant();
					if(!world.elements.every(Number.isFinite) || !Number.isFinite(determinant) || determinant === 0){
						throw new Error("Invalid fabrication parent transform");
					}
					if(!world.equals(new THREE.Matrix4())){
						// Legacy preparation is already in STL axes. Apply the
						// parent pose in that frame without re-triangulating.
						parentPose = new THREE.Matrix4().copy(pivot.matrixWorld).multiply(world)
							.multiply(new THREE.Matrix4().getInverse(pivot.matrixWorld));
					}
				}
				if(onPreparedMesh && !original.matrixAutoUpdate){
					rotationMatrix.copy(pivot.matrixWorld).multiply(original.matrix);
					child.position.setFromMatrixPosition(rotationMatrix);
					rotationMatrix.setPosition(new THREE.Vector3());
				}else{
					child.applyMatrix(pivot.matrixWorld);
					rotationMatrix.compose(new THREE.Vector3(), new THREE.Quaternion().setFromEuler(child.rotation), child.scale);
				}
				if(onPreparedMesh && (!rotationMatrix.elements.every(Number.isFinite) || !rotationMatrix.determinant())){
					throw new Error("Invalid fabrication transform");
				}

				pivot.remove(child);
				child.geometry.applyMatrix(rotationMatrix);
				child.geometry.computeBoundingBox();
				child.rotation.set(0,0,0);
				child.scale.set(1,1,1);
				child.matrixAutoUpdate = true;
				child.updateMatrix();
				child.updateMatrixWorld();
				var coordMicroWeld = tryCoordinateMicroWeld(child.geometry, 1e-7);
				if(coordMicroWeld && coordMicroWeld.applied && coordMicroWeld.geometry){
					child.geometry = coordMicroWeld.geometry;
				}
				var exportTopoBefore = buildEdgeStats(child.geometry);
				var exportCoordBefore = buildCoordinateEdgeStats(child.geometry, 1e-7);
				var exportSplitResidual = 0;
				var exportCoordSplitResidual = 0;
				var exportCoordNudgedComponents = 0;
				var exportPostCloseResidual = 0;
				var exportRepairPasses = 0;
				var exportCoordMicroWeldTolerance = coordMicroWeld && coordMicroWeld.applied ? coordMicroWeld.tolerance : null;
				var exportTopoAfter = buildEdgeStats(child.geometry);
				var exportCoordAfter = buildCoordinateEdgeStats(child.geometry, 1e-7);
				var safeCoordOnlyCase =
					exportTopoBefore.boundaryEdges === 0 &&
					exportTopoBefore.nonManifoldEdges === 0 &&
					exportCoordBefore.boundaryEdges === 0;
				// Nel caso "coord-only" non saltiamo sempre: per pochi edge over2
				// possiamo tentare split locale per componenti senza degradare la mesh.
				var skipAggressiveCoordRepair =
					safeCoordOnlyCase &&
					exportCoordBefore.over2Edges > 8;
				for(var repairPass = 0; repairPass < 6; repairPass++){
					if(
						exportCoordAfter.boundaryEdges === 0 &&
						exportCoordAfter.over2Edges === 0
					){
						break;
					}
					if(skipAggressiveCoordRepair){
						// Se il problema e' solo coordinate-over2 e la topologia indicizzata
						// e' pulita, evitiamo split aggressivi che possono degradare la mesh.
						break;
					}
					var movedInPass = 0;
					var closedInPass = 0;
					var passBackup = child.geometry.clone();
					var passStartTopo = buildEdgeStats(child.geometry);
					var passStartCoord = buildCoordinateEdgeStats(child.geometry, 1e-7);
					var passStartScore = topologyRepairScore(passStartTopo, passStartCoord);

					exportTopoAfter = buildEdgeStats(child.geometry);
					exportCoordAfter = buildCoordinateEdgeStats(child.geometry, 1e-7);

					if(exportCoordAfter.over2Edges > 0){
						var splitByCoord = splitCoordinateNonManifoldEdgesForExport(child.geometry, 1e-7, {
							maxPasses: 2,
							maxSplits: 256
						});
						exportCoordSplitResidual += splitByCoord;
						movedInPass += splitByCoord;
						exportTopoAfter = buildEdgeStats(child.geometry);
						exportCoordAfter = buildCoordinateEdgeStats(child.geometry, 1e-7);

						if(
							exportCoordAfter.over2Edges > 0 &&
							exportTopoAfter.boundaryEdges === 0 &&
							exportTopoAfter.nonManifoldEdges === 0 &&
							exportCoordAfter.boundaryEdges === 0
						){
							var nudgedCoordComponents = nudgeCoordinateOverlapsAcrossIndexComponents(child.geometry, 1e-7, {
								nudgeOffset: 2e-4
							});
							if(nudgedCoordComponents > 0){
								exportCoordNudgedComponents += nudgedCoordComponents;
								movedInPass += nudgedCoordComponents;
								exportTopoAfter = buildEdgeStats(child.geometry);
								exportCoordAfter = buildCoordinateEdgeStats(child.geometry, 1e-7);
							}
						}
					}

					exportTopoAfter = buildEdgeStats(child.geometry);
					exportCoordAfter = buildCoordinateEdgeStats(child.geometry, 1e-7);

					if(exportCoordAfter.boundaryEdges > 0){
						closedInPass = closeBoundaryHolesByCentroid(child.geometry, 32, 256);
						exportPostCloseResidual += closedInPass;
						if(closedInPass > 0){
							exportTopoAfter = buildEdgeStats(child.geometry);
							exportCoordAfter = buildCoordinateEdgeStats(child.geometry, 1e-7);
						}
					}
					var passEndTopo = buildEdgeStats(child.geometry);
					var passEndCoord = buildCoordinateEdgeStats(child.geometry, 1e-7);
					var passEndScore = topologyRepairScore(passEndTopo, passEndCoord);
					var introducedIndexDefects =
						passStartTopo.boundaryEdges === 0 &&
						passStartTopo.nonManifoldEdges === 0 &&
						(passEndTopo.boundaryEdges > 0 || passEndTopo.nonManifoldEdges > 0);
					if(introducedIndexDefects || passEndScore >= passStartScore){
						child.geometry = passBackup;
						exportTopoAfter = passStartTopo;
						exportCoordAfter = passStartCoord;
						break;
					}

					exportRepairPasses++;
					if(movedInPass === 0 && closedInPass === 0){
						break;
					}
				}
				var degenerateCleanup = { attempted: false, removedFaces: 0, reverted: false };
				if(!shouldPreserveThinChamferStrip(child.geometry)){
					degenerateCleanup = guardedDegenerateCleanup(child.geometry, 1e-7);
				}
				exportTopoAfter = buildEdgeStats(child.geometry);
				exportCoordAfter = buildCoordinateEdgeStats(child.geometry, 1e-7);
				console.warn("[STLExport] topology", {
					geometryType: child.geometry ? child.geometry.type : null,
					beforeBoundary: exportTopoBefore.boundaryEdges,
					beforeNonManifold: exportTopoBefore.nonManifoldEdges,
					beforeCoordBoundary: exportCoordBefore.boundaryEdges,
					beforeCoordOver2: exportCoordBefore.over2Edges,
					splitComponents: exportSplitResidual,
					splitCoordComponents: exportCoordSplitResidual,
					postCloseLoops: exportPostCloseResidual,
					repairPasses: exportRepairPasses,
					coordMicroWeldTolerance: exportCoordMicroWeldTolerance,
					skippedAggressiveCoordRepair: skipAggressiveCoordRepair,
					coordNudgedComponents: exportCoordNudgedComponents,
					afterBoundary: exportTopoAfter.boundaryEdges,
					afterNonManifold: exportTopoAfter.nonManifoldEdges,
					afterCoordBoundary: exportCoordAfter.boundaryEdges,
					afterCoordOver2: exportCoordAfter.over2Edges,
					degenerateCleanup: degenerateCleanup
				});
				if(typeof child.geometry.computeFaceNormals === "function"){
					child.geometry.computeFaceNormals();
				}
				if(typeof child.geometry.computeVertexNormals === "function"){
					child.geometry.computeVertexNormals();
				}

				sceneToSave.add(child);
				if(onPreparedMesh) onPreparedMesh(child, sources.get(child), rotationMatrix.determinant() < 0, shouldPreserveThinChamferStrip(child.geometry), parentPose);
			}

			sceneToSave.remove(pivot);

			return sceneToSave;
		}

		scope.exportSTL = function(onlySelected){
			var objects = onlySelected ? scope.selectedObjects : scope.sceneObjects;
			if(window.ScholastiCADGeometryAuthority && ScholastiCADGeometryAuthority.containsExact(objects))return scope.requestExactMeshExport('stl',onlySelected);
			if(!scope.isGeometryToolAllowed(objects))return;
			$(".menu-shortlinks").blur();
			var sceneToSave = prepareLegacyFabrication(objects);
			var fileName = scope.modelerSettings.projectName || translations[currentLanguage]["file_name"];
			var stlString = new THREE.STLExporter().parse(sceneToSave);
			saveAs(new Blob([stlString], {type:'text/plain'}), fileName+".stl");
		};

		if(window.ScholastiCADThreeMF){
			scope.export3MF = async function(onlySelected){
				var objects = onlySelected ? scope.selectedObjects : scope.sceneObjects;
				var operation = onlySelected ? "object" : "project";
				recordDiagnostic("export", {result:"started", operation, sourceArea:"export", format:"3mf"});
				var finish = function(result, key){
					if(key){
						var message = ScholastiCADI18n.t(key);
						if(window.toastr) window.toastr.warning(message);
						else window.alert(message);
					}
					recordDiagnostic("export", {result, operation, sourceArea:"export", format:"3mf"});
					return {ok:result === "success", code:key};
				};
				try {
					if(window.ScholastiCADGeometryAuthority && ScholastiCADGeometryAuthority.containsExact(objects)){
						var exact = await scope.requestExactMeshExport('3mf', onlySelected);
						recordDiagnostic("export", {result:exact.ok ? "success" : "failure", operation, sourceArea:"export", format:"3mf"});
						return exact;
					}
					if(!scope.isGeometryToolAllowed(objects)) return finish("failure");
					$(".menu-shortlinks").blur();
					var fileName = scope.modelerSettings.projectName || translations[currentLanguage]["file_name"];
					var writer = window.ScholastiCADThreeMF;
					var parts = [];
					var ambiguous = ambiguousReliefBatches();
					prepareLegacyFabrication(objects, function(mesh, original, mirrored, keepThinFaces, parentPose){
						var batch = original.userData?.vectorRelief?.batch;
						var part = writer.legacyPart(mesh, {
							name:original.name,
							color:writer.colorOf(original),
							batch:ambiguous.has(batch) ? null : batch
						}, mirrored, keepThinFaces, parentPose);
						if(part.indices.length) parts.push(part);
						else throw new Error("Empty fabrication mesh");
					});
					if(!parts.length) return finish("failure", "export.3mf.empty");
					saveAs(await writer.create(parts, fileName), fileName+".3mf");
					return finish("success");
				} catch(error){
					console.warn("[3MF export]", error);
					return finish("failure", "export.3mf.failed");
				}
			};
		}

		//apre la modale per esportare un progetto
		scope.exportProject = function(){
			resetDiagnosticSessionReport();
			var modalInstance = uibModal.open({
				templateUrl: 'exportModal.html',
				windowClass: "sc-file-modal",
				controller: 'exportModalController',
				scope: scope,
				size: "lg",
				backdrop : "static"
			});

			window.removeEventListener( 'keydown', scope.onKeyDown );
			window.removeEventListener( 'keyup', scope.onKeyUp );
			window.removeEventListener( 'mousedown', scope.onWindowMouseDown );
			window.removeEventListener( 'touchstart', scope.onWindowMouseDown );
			window.removeEventListener( 'mouseup', scope.onWindowMouseUp );
			window.removeEventListener( 'touchend', scope.onWindowMouseUp );

			scope.orbit.removeEventListener("start",scope.onOrbitStart);
			scope.orbit.removeEventListener("end",scope.onOrbitEnd);
			scope.orbit.removeEventListener("change",scope.onOrbitRunning);

			scope.orbitCube.removeEventListener("start",scope.onOrbitCubeStart);
			scope.orbitCube.removeEventListener("end",scope.onOrbitCubeEnd);
			scope.orbitCube.removeEventListener("change",scope.onOrbitCubeRunning);

			modalInstance.result.then(
				function (resp) {
					var options = resp.options;
					if(options.format !== "3mf") recordDiagnostic("export", { result: "started", operation: "project", sourceArea: "export", format: options.format || "unknown" });

					switch(options.format){
						case "stl":
							scope.exportSTL(false);
							break;
						case "3mf":
							if(scope.export3MF) scope.export3MF(false);
							break;
						case "obj":
							scope.exportOBJ(false);
							break;
						case "spj":
							scope.exportSPJ(false);
							break;
						case "png":
							scope.exportPNG(false);
							break;
					}
					if(options.format !== "3mf") recordDiagnostic("export", { result: "success", operation: "project", sourceArea: "export", format: options.format || "unknown" });

					if(isTouchFlag){
						window.addEventListener( 'touchstart', scope.onWindowMouseDown, false );
						window.addEventListener( 'touchend', scope.onWindowMouseUp, false );
					}else{
						window.addEventListener( 'mousedown', scope.onWindowMouseDown, false );
						window.addEventListener( 'mouseup', scope.onWindowMouseUp, false );
					}
					window.addEventListener( 'keydown', scope.onKeyDown, false );
					window.addEventListener( 'keyup', scope.onKeyUp, false );

					scope.orbit.addEventListener("start",scope.onOrbitStart,false);
					scope.orbit.addEventListener("end",scope.onOrbitEnd,false);
					scope.orbit.addEventListener("change",scope.onOrbitRunning,false);

					scope.orbitCube.addEventListener("start",scope.onOrbitCubeStart,false);
					scope.orbitCube.addEventListener("end",scope.onOrbitCubeEnd,false);
					scope.orbitCube.addEventListener("change",scope.onOrbitCubeRunning,false);
				},
				function() {
					if(isTouchFlag){
						window.addEventListener( 'touchstart', scope.onWindowMouseDown, false );
						window.addEventListener( 'touchend', scope.onWindowMouseUp, false );
					}else{
						window.addEventListener( 'mousedown', scope.onWindowMouseDown, false );
						window.addEventListener( 'mouseup', scope.onWindowMouseUp, false );
					}
					window.addEventListener( 'keydown', scope.onKeyDown, false );
					window.addEventListener( 'keyup', scope.onKeyUp, false );

					scope.orbit.addEventListener("start",scope.onOrbitStart,false);
					scope.orbit.addEventListener("end",scope.onOrbitEnd,false);
					scope.orbit.addEventListener("change",scope.onOrbitRunning,false);

					scope.orbitCube.addEventListener("start",scope.onOrbitCubeStart,false);
					scope.orbitCube.addEventListener("end",scope.onOrbitCubeEnd,false);
					scope.orbitCube.addEventListener("change",scope.onOrbitCubeRunning,false);
				}
			);
		};

		//apre la modale per esportare solo le mesh selzionate
		scope.exportSelected = function(){
			var modalInstance = uibModal.open({
				templateUrl: 'exportSelectedModal.html',
				windowClass: "sc-file-modal",
				controller: 'exportSelectedModalController',
				size: "lg",
				scope : scope,
				backdrop : "static"
			});

			window.removeEventListener( 'keydown', scope.onKeyDown );
			window.removeEventListener( 'keyup', scope.onKeyUp );
			window.removeEventListener( 'mousedown', scope.onWindowMouseDown );
			window.removeEventListener( 'touchstart', scope.onWindowMouseDown );
			window.removeEventListener( 'mouseup', scope.onWindowMouseUp );
			window.removeEventListener( 'touchend', scope.onWindowMouseUp );

			modalInstance.result.then(
				function (resp) {
					var options = resp.options;

					switch(options.format){
						case "stl":
							scope.exportSTL(true);
							break;
						case "3mf":
							if(scope.export3MF) scope.export3MF(true);
							break;
						case "obj":
							scope.exportOBJ(true);
							break;
						case "spj":
							scope.exportSPJ(true);
							break;
						case "png":
							scope.exportPNG(true);
							break;
					}

					if(isTouchFlag){
						window.addEventListener( 'touchstart', scope.onWindowMouseDown, false );
						window.addEventListener( 'touchend', scope.onWindowMouseUp, false );
					}else{
						window.addEventListener( 'mousedown', scope.onWindowMouseDown, false );
						window.addEventListener( 'mouseup', scope.onWindowMouseUp, false );
					}
					window.addEventListener( 'keydown', scope.onKeyDown, false );
					window.addEventListener( 'keyup', scope.onKeyUp, false );
				},
				function() {
					if(isTouchFlag){
						window.addEventListener( 'touchstart', scope.onWindowMouseDown, false );
						window.addEventListener( 'touchend', scope.onWindowMouseUp, false );
					}else{
						window.addEventListener( 'mousedown', scope.onWindowMouseDown, false );
						window.addEventListener( 'mouseup', scope.onWindowMouseUp, false );
					}
					window.addEventListener( 'keydown', scope.onKeyDown, false );
					window.addEventListener( 'keyup', scope.onKeyUp, false );
				}
			);
		};
	};
})();


