// SVG import helpers for sugarcad
(function(){
	"use strict";

	window.attachSvgImport = function(scope, rootScope){
		if(!scope){
			return;
		}

		// Parser per path SVG complessi usando THREE.ShapePath
		// Gestisce correttamente il fill-rule per path con aree vuote interne
		scope.parseComplexSvgPath = function(pathData){
			var shapePath = new THREE.ShapePath();

			// Tokenizza il path data
			var commands = pathData.match(/[a-zA-Z][^a-zA-Z]*/g) || [];
			var currentX = 0, currentY = 0;
			var startX = 0, startY = 0;

			for(var i = 0; i < commands.length; i++){
				var cmd = commands[i];
				var type = cmd.charAt(0);
				var args = cmd.substring(1).trim().split(/[\s,]+/).filter(function(s){ return s.length > 0; }).map(parseFloat);

				switch(type){
					case 'M': // moveTo absolute
						currentX = args[0];
						currentY = args[1];
						startX = currentX;
						startY = currentY;
						shapePath.moveTo(currentX, currentY);
						// M può avere punti aggiuntivi che sono lineTo impliciti
						for(var j = 2; j < args.length; j += 2){
							currentX = args[j];
							currentY = args[j+1];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'm': // moveTo relative
						currentX += args[0];
						currentY += args[1];
						startX = currentX;
						startY = currentY;
						shapePath.moveTo(currentX, currentY);
						for(var j = 2; j < args.length; j += 2){
							currentX += args[j];
							currentY += args[j+1];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'L': // lineTo absolute
						for(var j = 0; j < args.length; j += 2){
							currentX = args[j];
							currentY = args[j+1];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'l': // lineTo relative
						for(var j = 0; j < args.length; j += 2){
							currentX += args[j];
							currentY += args[j+1];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'H': // horizontal line absolute
						for(var j = 0; j < args.length; j++){
							currentX = args[j];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'h': // horizontal line relative
						for(var j = 0; j < args.length; j++){
							currentX += args[j];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'V': // vertical line absolute
						for(var j = 0; j < args.length; j++){
							currentY = args[j];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'v': // vertical line relative
						for(var j = 0; j < args.length; j++){
							currentY += args[j];
							shapePath.lineTo(currentX, currentY);
						}
						break;
					case 'Z':
					case 'z': // closePath
						currentX = startX;
						currentY = startY;
						// ShapePath chiude automaticamente
						break;
					case 'C': // cubic bezier absolute
						for(var j = 0; j < args.length; j += 6){
							shapePath.bezierCurveTo(args[j], args[j+1], args[j+2], args[j+3], args[j+4], args[j+5]);
							currentX = args[j+4];
							currentY = args[j+5];
						}
						break;
					case 'c': // cubic bezier relative
						for(var j = 0; j < args.length; j += 6){
							shapePath.bezierCurveTo(
								currentX + args[j], currentY + args[j+1],
								currentX + args[j+2], currentY + args[j+3],
								currentX + args[j+4], currentY + args[j+5]
							);
							currentX += args[j+4];
							currentY += args[j+5];
						}
						break;
					case 'S': // smooth cubic bezier absolute
					case 's': // smooth cubic bezier relative
						// Simplified: treat as line for now
						var isRel = (type === 's');
						for(var j = 0; j < args.length; j += 4){
							var endX = isRel ? currentX + args[j+2] : args[j+2];
							var endY = isRel ? currentY + args[j+3] : args[j+3];
							shapePath.lineTo(endX, endY);
							currentX = endX;
							currentY = endY;
						}
						break;
					case 'Q': // quadratic bezier absolute
						for(var j = 0; j < args.length; j += 4){
							shapePath.quadraticCurveTo(args[j], args[j+1], args[j+2], args[j+3]);
							currentX = args[j+2];
							currentY = args[j+3];
						}
						break;
					case 'q': // quadratic bezier relative
						for(var j = 0; j < args.length; j += 4){
							shapePath.quadraticCurveTo(
								currentX + args[j], currentY + args[j+1],
								currentX + args[j+2], currentY + args[j+3]
							);
							currentX += args[j+2];
							currentY += args[j+3];
						}
						break;
					default:
						// Skip unknown commands
						break;
				}
			}

			// toShapes(isCCW) - false = usa winding order standard
			return shapePath.toShapes(false);
		};

		// Filtra triangolazione usando fill-rule even-odd
		// Rimuove triangoli che sono in aree "vuote" secondo il winding del path
		scope.filterTriangulationEvenOdd = function(triangulation, pathData){
			if(!triangulation || !triangulation.cells || !triangulation.positions){
				return triangulation;
			}

			// Parsa il path in segmenti di linea
			var segments = [];
			var commands = pathData.match(/[a-zA-Z][^a-zA-Z]*/g) || [];
			var currentX = 0, currentY = 0;
			var startX = 0, startY = 0;

			for(var i = 0; i < commands.length; i++){
				var cmd = commands[i];
				var type = cmd.charAt(0);
				var args = cmd.substring(1).trim().split(/[\s,]+/).filter(function(s){ return s.length > 0; }).map(parseFloat);

				switch(type){
					case 'M':
						currentX = args[0]; currentY = args[1];
						startX = currentX; startY = currentY;
						for(var j = 2; j < args.length; j += 2){
							segments.push({x1: currentX, y1: currentY, x2: args[j], y2: args[j+1]});
							currentX = args[j]; currentY = args[j+1];
						}
						break;
					case 'm':
						currentX += args[0]; currentY += args[1];
						startX = currentX; startY = currentY;
						for(var j = 2; j < args.length; j += 2){
							var nx = currentX + args[j], ny = currentY + args[j+1];
							segments.push({x1: currentX, y1: currentY, x2: nx, y2: ny});
							currentX = nx; currentY = ny;
						}
						break;
					case 'L':
						for(var j = 0; j < args.length; j += 2){
							segments.push({x1: currentX, y1: currentY, x2: args[j], y2: args[j+1]});
							currentX = args[j]; currentY = args[j+1];
						}
						break;
					case 'l':
						for(var j = 0; j < args.length; j += 2){
							var nx = currentX + args[j], ny = currentY + args[j+1];
							segments.push({x1: currentX, y1: currentY, x2: nx, y2: ny});
							currentX = nx; currentY = ny;
						}
						break;
					case 'H':
						for(var j = 0; j < args.length; j++){
							segments.push({x1: currentX, y1: currentY, x2: args[j], y2: currentY});
							currentX = args[j];
						}
						break;
					case 'h':
						for(var j = 0; j < args.length; j++){
							var nx = currentX + args[j];
							segments.push({x1: currentX, y1: currentY, x2: nx, y2: currentY});
							currentX = nx;
						}
						break;
					case 'V':
						for(var j = 0; j < args.length; j++){
							segments.push({x1: currentX, y1: currentY, x2: currentX, y2: args[j]});
							currentY = args[j];
						}
						break;
					case 'v':
						for(var j = 0; j < args.length; j++){
							var ny = currentY + args[j];
							segments.push({x1: currentX, y1: currentY, x2: currentX, y2: ny});
							currentY = ny;
						}
						break;
					case 'Z':
					case 'z':
						if(currentX !== startX || currentY !== startY){
							segments.push({x1: currentX, y1: currentY, x2: startX, y2: startY});
						}
						currentX = startX; currentY = startY;
						break;
					case 'C': // Cubic bezier - approssima con linee
						for(var j = 0; j < args.length; j += 6){
							// Approssima curva con 4 segmenti
							var x0 = currentX, y0 = currentY;
							var x1 = args[j], y1 = args[j+1];
							var x2 = args[j+2], y2 = args[j+3];
							var x3 = args[j+4], y3 = args[j+5];
							for(var t = 0; t < 4; t++){
								var t1 = t / 4, t2 = (t + 1) / 4;
								var px1 = Math.pow(1-t1,3)*x0 + 3*Math.pow(1-t1,2)*t1*x1 + 3*(1-t1)*t1*t1*x2 + t1*t1*t1*x3;
								var py1 = Math.pow(1-t1,3)*y0 + 3*Math.pow(1-t1,2)*t1*y1 + 3*(1-t1)*t1*t1*y2 + t1*t1*t1*y3;
								var px2 = Math.pow(1-t2,3)*x0 + 3*Math.pow(1-t2,2)*t2*x1 + 3*(1-t2)*t2*t2*x2 + t2*t2*t2*x3;
								var py2 = Math.pow(1-t2,3)*y0 + 3*Math.pow(1-t2,2)*t2*y1 + 3*(1-t2)*t2*t2*y2 + t2*t2*t2*y3;
								segments.push({x1: px1, y1: py1, x2: px2, y2: py2});
							}
							currentX = x3; currentY = y3;
						}
						break;
					case 'c':
						for(var j = 0; j < args.length; j += 6){
							var x0 = currentX, y0 = currentY;
							var x1 = currentX + args[j], y1 = currentY + args[j+1];
							var x2 = currentX + args[j+2], y2 = currentY + args[j+3];
							var x3 = currentX + args[j+4], y3 = currentY + args[j+5];
							for(var t = 0; t < 4; t++){
								var t1 = t / 4, t2 = (t + 1) / 4;
								var px1 = Math.pow(1-t1,3)*x0 + 3*Math.pow(1-t1,2)*t1*x1 + 3*(1-t1)*t1*t1*x2 + t1*t1*t1*x3;
								var py1 = Math.pow(1-t1,3)*y0 + 3*Math.pow(1-t1,2)*t1*y1 + 3*(1-t1)*t1*t1*y2 + t1*t1*t1*y3;
								var px2 = Math.pow(1-t2,3)*x0 + 3*Math.pow(1-t2,2)*t2*x1 + 3*(1-t2)*t2*t2*x2 + t2*t2*t2*x3;
								var py2 = Math.pow(1-t2,3)*y0 + 3*Math.pow(1-t2,2)*t2*y1 + 3*(1-t2)*t2*t2*y2 + t2*t2*t2*y3;
								segments.push({x1: px1, y1: py1, x2: px2, y2: py2});
							}
							currentX = x3; currentY = y3;
						}
						break;
					case 'S':
					case 's':
						var isRel = (type === 's');
						for(var j = 0; j < args.length; j += 4){
							var endX = isRel ? currentX + args[j+2] : args[j+2];
							var endY = isRel ? currentY + args[j+3] : args[j+3];
							segments.push({x1: currentX, y1: currentY, x2: endX, y2: endY});
							currentX = endX; currentY = endY;
						}
						break;
					case 'Q':
						for(var j = 0; j < args.length; j += 4){
							var x0 = currentX, y0 = currentY;
							var x1 = args[j], y1 = args[j+1];
							var x2 = args[j+2], y2 = args[j+3];
							for(var t = 0; t < 4; t++){
								var t1 = t / 4, t2 = (t + 1) / 4;
								var px1 = (1-t1)*(1-t1)*x0 + 2*(1-t1)*t1*x1 + t1*t1*x2;
								var py1 = (1-t1)*(1-t1)*y0 + 2*(1-t1)*t1*y1 + t1*t1*y2;
								var px2 = (1-t2)*(1-t2)*x0 + 2*(1-t2)*t2*x1 + t2*t2*x2;
								var py2 = (1-t2)*(1-t2)*y0 + 2*(1-t2)*t2*y1 + t2*t2*y2;
								segments.push({x1: px1, y1: py1, x2: px2, y2: py2});
							}
							currentX = x2; currentY = y2;
						}
						break;
					case 'q':
						for(var j = 0; j < args.length; j += 4){
							var x0 = currentX, y0 = currentY;
							var x1 = currentX + args[j], y1 = currentY + args[j+1];
							var x2 = currentX + args[j+2], y2 = currentY + args[j+3];
							for(var t = 0; t < 4; t++){
								var t1 = t / 4, t2 = (t + 1) / 4;
								var px1 = (1-t1)*(1-t1)*x0 + 2*(1-t1)*t1*x1 + t1*t1*x2;
								var py1 = (1-t1)*(1-t1)*y0 + 2*(1-t1)*t1*y1 + t1*t1*y2;
								var px2 = (1-t2)*(1-t2)*x0 + 2*(1-t2)*t2*x1 + t2*t2*x2;
								var py2 = (1-t2)*(1-t2)*y0 + 2*(1-t2)*t2*y1 + t2*t2*y2;
								segments.push({x1: px1, y1: py1, x2: px2, y2: py2});
							}
							currentX = x2; currentY = y2;
						}
						break;
				}
			}

			if(segments.length === 0){
				return triangulation;
			}

			// Funzione per contare intersezioni raggio orizzontale -> destra
			var countIntersections = function(px, py){
				var count = 0;
				for(var s = 0; s < segments.length; s++){
					var seg = segments[s];
					var y1 = seg.y1, y2 = seg.y2;
					var x1 = seg.x1, x2 = seg.x2;

					// Il raggio va da (px, py) verso destra (+infinito X)
					// Controlla se il segmento attraversa la linea orizzontale y = py
					if((y1 <= py && y2 > py) || (y2 <= py && y1 > py)){
						// Calcola X dell'intersezione
						var t = (py - y1) / (y2 - y1);
						var xIntersect = x1 + t * (x2 - x1);
						// Se l'intersezione è a destra del punto, conta
						if(xIntersect > px){
							count++;
						}
					}
				}
				return count;
			};

			// Filtra i triangoli: tieni solo quelli con centroide "dentro"
			// NOTA: svgMesh3d inverte Y, quindi dobbiamo invertire il centroide per confrontarlo col path originale
			var filteredCells = [];
			var keptCount = 0, removedCount = 0;
			for(var c = 0; c < triangulation.cells.length; c++){
				var cell = triangulation.cells[c];
				var p0 = triangulation.positions[cell[0]];
				var p1 = triangulation.positions[cell[1]];
				var p2 = triangulation.positions[cell[2]];

				// Centroide del triangolo (svgMesh3d inverte Y, quindi ri-invertiamo)
				var cx = (p0[0] + p1[0] + p2[0]) / 3;
				var cy = -((p0[1] + p1[1] + p2[1]) / 3); // Inverti Y per matchare path originale

				var intersections = countIntersections(cx, cy);
				// Even-odd: dispari = dentro, pari = fuori
				// Ma per path complessi con self-intersection, potrebbe essere il contrario
				// Usiamo: pari = dentro (0 o 2 attraversamenti = dentro la forma principale)
				if(intersections % 2 === 0){
					filteredCells.push(cell);
					keptCount++;
				}else{
					removedCount++;
				}
			}
			console.log("[SVG Debug] Filter stats: kept=" + keptCount + ", removed=" + removedCount);

			return {
				positions: triangulation.positions,
				cells: filteredCells
			};
		};

		// Processa path SVG complessi usando Clipper.js
		// Gestisce self-intersection e fill-rule even-odd correttamente
		scope.processComplexPathWithClipper = function(pathData, scaleFactor){
			if(typeof ClipperLib === 'undefined'){
				console.warn("[SVG] Clipper.js not available, skipping complex path processing");
				return null;
			}
			if(scaleFactor === undefined) scaleFactor = 1;

			// Scala per Clipper (usa interi, quindi moltiplichiamo)
			var CLIPPER_SCALE = 1000;

			// Parsa il path SVG in array di poligoni Clipper
			var polygons = [];
			var currentPoly = [];
			var currentX = 0, currentY = 0;
			var startX = 0, startY = 0;

			var commands = pathData.match(/[a-zA-Z][^a-zA-Z]*/g) || [];

			// Funzione per parsare i numeri SVG correttamente
			// SVG permette numeri come "4.01.01" che significa "4.01" e ".01" (due numeri)
			// e anche "4-5" che significa "4" e "-5"
			var parseNumbers = function(str){
				var numbers = [];
				// Regex che cattura numeri SVG: opzionale segno, cifre, punto decimale opzionale, cifre
				var regex = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
				var match;
				while((match = regex.exec(str)) !== null){
					var num = parseFloat(match[0]);
					if(!isNaN(num)){
						numbers.push(num);
					}
				}
				return numbers;
			};

			for(var i = 0; i < commands.length; i++){
				var cmd = commands[i];
				var type = cmd.charAt(0);
				var args = parseNumbers(cmd.substring(1));

				switch(type){
					case 'M':
						// Salva poligono precedente se esiste
						if(currentPoly.length >= 3){
							polygons.push(currentPoly);
						}
						currentPoly = [];
						currentX = args[0]; currentY = args[1];
						startX = currentX; startY = currentY;
						currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						// Punti aggiuntivi sono lineTo impliciti
						for(var j = 2; j < args.length; j += 2){
							currentX = args[j]; currentY = args[j+1];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'm':
						if(currentPoly.length >= 3){
							polygons.push(currentPoly);
						}
						currentPoly = [];
						currentX += args[0]; currentY += args[1];
						startX = currentX; startY = currentY;
						currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						for(var j = 2; j < args.length; j += 2){
							currentX += args[j]; currentY += args[j+1];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'L':
						for(var j = 0; j < args.length; j += 2){
							currentX = args[j]; currentY = args[j+1];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'l':
						for(var j = 0; j < args.length; j += 2){
							currentX += args[j]; currentY += args[j+1];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'H':
						for(var j = 0; j < args.length; j++){
							currentX = args[j];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'h':
						for(var j = 0; j < args.length; j++){
							currentX += args[j];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'V':
						for(var j = 0; j < args.length; j++){
							currentY = args[j];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'v':
						for(var j = 0; j < args.length; j++){
							currentY += args[j];
							currentPoly.push({X: Math.round(currentX * CLIPPER_SCALE), Y: Math.round(currentY * CLIPPER_SCALE)});
						}
						break;
					case 'Z':
					case 'z':
						// Chiudi il poligono corrente
						if(currentPoly.length >= 3){
							polygons.push(currentPoly);
						}
						currentPoly = [];
						currentX = startX; currentY = startY;
						break;
					case 'C': // Cubic bezier - approssima con linee
						for(var j = 0; j < args.length; j += 6){
							var x0 = currentX, y0 = currentY;
							var x1 = args[j], y1 = args[j+1];
							var x2 = args[j+2], y2 = args[j+3];
							var x3 = args[j+4], y3 = args[j+5];
							// Approssima curva con 8 segmenti
							for(var t = 1; t <= 8; t++){
								var tt = t / 8;
								var px = Math.pow(1-tt,3)*x0 + 3*Math.pow(1-tt,2)*tt*x1 + 3*(1-tt)*tt*tt*x2 + tt*tt*tt*x3;
								var py = Math.pow(1-tt,3)*y0 + 3*Math.pow(1-tt,2)*tt*y1 + 3*(1-tt)*tt*tt*y2 + tt*tt*tt*y3;
								currentPoly.push({X: Math.round(px * CLIPPER_SCALE), Y: Math.round(py * CLIPPER_SCALE)});
							}
							currentX = x3; currentY = y3;
						}
						break;
					case 'c':
						for(var j = 0; j < args.length; j += 6){
							var x0 = currentX, y0 = currentY;
							var x1 = currentX + args[j], y1 = currentY + args[j+1];
							var x2 = currentX + args[j+2], y2 = currentY + args[j+3];
							var x3 = currentX + args[j+4], y3 = currentY + args[j+5];
							for(var t = 1; t <= 8; t++){
								var tt = t / 8;
								var px = Math.pow(1-tt,3)*x0 + 3*Math.pow(1-tt,2)*tt*x1 + 3*(1-tt)*tt*tt*x2 + tt*tt*tt*x3;
								var py = Math.pow(1-tt,3)*y0 + 3*Math.pow(1-tt,2)*tt*y1 + 3*(1-tt)*tt*tt*y2 + tt*tt*tt*y3;
								currentPoly.push({X: Math.round(px * CLIPPER_SCALE), Y: Math.round(py * CLIPPER_SCALE)});
							}
							currentX = x3; currentY = y3;
						}
						break;
					case 'S':
					case 's':
						var isRel = (type === 's');
						for(var j = 0; j < args.length; j += 4){
							var endX = isRel ? currentX + args[j+2] : args[j+2];
							var endY = isRel ? currentY + args[j+3] : args[j+3];
							currentPoly.push({X: Math.round(endX * CLIPPER_SCALE), Y: Math.round(endY * CLIPPER_SCALE)});
							currentX = endX; currentY = endY;
						}
						break;
					case 'Q':
						for(var j = 0; j < args.length; j += 4){
							var x0 = currentX, y0 = currentY;
							var x1 = args[j], y1 = args[j+1];
							var x2 = args[j+2], y2 = args[j+3];
							for(var t = 1; t <= 8; t++){
								var tt = t / 8;
								var px = (1-tt)*(1-tt)*x0 + 2*(1-tt)*tt*x1 + tt*tt*x2;
								var py = (1-tt)*(1-tt)*y0 + 2*(1-tt)*tt*y1 + tt*tt*y2;
								currentPoly.push({X: Math.round(px * CLIPPER_SCALE), Y: Math.round(py * CLIPPER_SCALE)});
							}
							currentX = x2; currentY = y2;
						}
						break;
					case 'q':
						for(var j = 0; j < args.length; j += 4){
							var x0 = currentX, y0 = currentY;
							var x1 = currentX + args[j], y1 = currentY + args[j+1];
							var x2 = currentX + args[j+2], y2 = currentY + args[j+3];
							for(var t = 1; t <= 8; t++){
								var tt = t / 8;
								var px = (1-tt)*(1-tt)*x0 + 2*(1-tt)*tt*x1 + tt*tt*x2;
								var py = (1-tt)*(1-tt)*y0 + 2*(1-tt)*tt*y1 + tt*tt*y2;
								currentPoly.push({X: Math.round(px * CLIPPER_SCALE), Y: Math.round(py * CLIPPER_SCALE)});
							}
							currentX = x2; currentY = y2;
						}
						break;
				}
			}

			// Aggiungi ultimo poligono se presente
			if(currentPoly.length >= 3){
				polygons.push(currentPoly);
			}

			if(polygons.length === 0){
				return null;
			}

			// Debug: mostra info sui poligoni di input
			var totalPoints = 0;
			for(var pi = 0; pi < polygons.length; pi++){
				totalPoints += polygons[pi].length;
			}
			console.log("[SVG Clipper] Input: " + polygons.length + " polygons, " + totalPoints + " total points");

			// Pre-processing: pulisci i poligoni (rimuovi punti duplicati adiacenti e vicini)
			var cleanedPolygons = [];
			for(var pi = 0; pi < polygons.length; pi++){
				// Usa Clean per rimuovere punti troppo vicini (distanza < 1 in coordinate scalate)
				var cleaned = ClipperLib.Clipper.CleanPolygon(polygons[pi], 1.0);
				if(cleaned && cleaned.length >= 3){
					cleanedPolygons.push(cleaned);
				}
			}

			if(cleanedPolygons.length === 0){
				console.log("[SVG Clipper] All polygons were degenerate after cleaning");
				return null;
			}

			// Debug: mostra i primi punti di ogni poligono
			for(var pi = 0; pi < cleanedPolygons.length; pi++){
				var poly = cleanedPolygons[pi];
				var firstPoints = poly.slice(0, 3).map(function(p){ return "(" + p.X + "," + p.Y + ")"; }).join(" ");
				var area = ClipperLib.Clipper.Area(poly);
				console.log("[SVG Clipper] Polygon " + pi + ": " + poly.length + " points, area=" + (area/1000000).toFixed(2) + ", starts: " + firstPoints);
			}

			// Prova prima con EvenOdd, se fallisce prova NonZero
			var clipper = new ClipperLib.Clipper();
			clipper.StrictlySimple = true;

			for(var pi = 0; pi < cleanedPolygons.length; pi++){
				clipper.AddPath(cleanedPolygons[pi], ClipperLib.PolyType.ptSubject, true);
			}

			var solutionTree = new ClipperLib.PolyTree();
			var success = clipper.Execute(
				ClipperLib.ClipType.ctUnion,
				solutionTree,
				ClipperLib.PolyFillType.pftEvenOdd,
				ClipperLib.PolyFillType.pftEvenOdd
			);

			var solution = ClipperLib.Clipper.PolyTreeToPaths(solutionTree);
			console.log("[SVG Clipper] EvenOdd: success=" + success + ", output=" + solution.length);

			// Se EvenOdd fallisce, prova NonZero
			if(!success || solution.length === 0){
				console.log("[SVG Clipper] Trying NonZero fill type...");
				clipper = new ClipperLib.Clipper();
				clipper.StrictlySimple = true;

				for(var pi = 0; pi < cleanedPolygons.length; pi++){
					clipper.AddPath(cleanedPolygons[pi], ClipperLib.PolyType.ptSubject, true);
				}

				solutionTree = new ClipperLib.PolyTree();
				success = clipper.Execute(
					ClipperLib.ClipType.ctUnion,
					solutionTree,
					ClipperLib.PolyFillType.pftNonZero,
					ClipperLib.PolyFillType.pftNonZero
				);

				solution = ClipperLib.Clipper.PolyTreeToPaths(solutionTree);
				console.log("[SVG Clipper] NonZero: success=" + success + ", output=" + solution.length);
			}

			// Se ancora fallisce, prova Positive fill
			if(!success || solution.length === 0){
				console.log("[SVG Clipper] Trying Positive fill type...");
				clipper = new ClipperLib.Clipper();

				for(var pi = 0; pi < cleanedPolygons.length; pi++){
					clipper.AddPath(cleanedPolygons[pi], ClipperLib.PolyType.ptSubject, true);
				}

				solutionTree = new ClipperLib.PolyTree();
				success = clipper.Execute(
					ClipperLib.ClipType.ctUnion,
					solutionTree,
					ClipperLib.PolyFillType.pftPositive,
					ClipperLib.PolyFillType.pftPositive
				);

				solution = ClipperLib.Clipper.PolyTreeToPaths(solutionTree);
				console.log("[SVG Clipper] Positive: success=" + success + ", output=" + solution.length);
			}

			if(solution.length === 0){
				return null;
			}

			// Converti risultato Clipper in THREE.Shape con buchi
			// Clipper usa l'orientamento per distinguere outer (CCW) da holes (CW)
			var shapes = [];
			var outers = [];
			var holes = [];

			for(var p = 0; p < solution.length; p++){
				var poly = solution[p];
				if(poly.length < 3) continue;

				// Calcola area con segno per determinare orientamento
				var area = ClipperLib.Clipper.Area(poly);

				// Converti in array di Vector2 per THREE.js
				var points = [];
				for(var v = 0; v < poly.length; v++){
					points.push(new THREE.Vector2(
						(poly[v].X / CLIPPER_SCALE) * scaleFactor,
						(poly[v].Y / CLIPPER_SCALE) * scaleFactor
					));
				}

				if(area > 0){
					// Positivo = CCW = outer contour
					outers.push({ points: points, area: Math.abs(area) / (CLIPPER_SCALE * CLIPPER_SCALE) });
				}else{
					// Negativo = CW = hole
					holes.push({ points: points, area: Math.abs(area) / (CLIPPER_SCALE * CLIPPER_SCALE) });
				}
			}

			console.log("[SVG Clipper] Outers: " + outers.length + ", Holes: " + holes.length);

			// Funzione point-in-polygon
			var pointInPolygon = function(point, polygon){
				var inside = false;
				for(var i = 0, j = polygon.length - 1; i < polygon.length; j = i++){
					var xi = polygon[i].x, yi = polygon[i].y;
					var xj = polygon[j].x, yj = polygon[j].y;
					var intersect = ((yi > point.y) !== (yj > point.y)) &&
						(point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
					if(intersect) inside = !inside;
				}
				return inside;
			};

			// Associa holes agli outer che li contengono
			for(var o = 0; o < outers.length; o++){
				var shape = new THREE.Shape(outers[o].points);

				// Trova holes contenuti in questo outer
				for(var h = 0; h < holes.length; h++){
					if(holes[h].assigned) continue;
					var holePoint = holes[h].points[0];
					if(pointInPolygon(holePoint, outers[o].points)){
						shape.holes.push(new THREE.Path(holes[h].points));
						holes[h].assigned = true;
					}
				}

				shapes.push(shape);
			}

			// Se non ci sono outer ma ci sono holes, probabilmente il winding è invertito
			// Tratta i "holes" come outer
			if(outers.length === 0 && holes.length > 0){
				console.log("[SVG Clipper] No outers found, using holes as outers");
				for(var h = 0; h < holes.length; h++){
					shapes.push(new THREE.Shape(holes[h].points));
				}
			}

			return shapes.length > 0 ? shapes : null;
		};

		// Parsa l'attributo transform SVG e ritorna una matrice di trasformazione
		// Supporta: translate, scale, rotate, matrix, skewX, skewY
		scope.parseSvgTransform = function(transformStr){
			if(!transformStr || transformStr.trim() === ''){
				return null;
			}

			// Matrice identità [a, b, c, d, e, f] → | a c e |
			//                                      | b d f |
			//                                      | 0 0 1 |
			var matrix = [1, 0, 0, 1, 0, 0];

			// Funzione per moltiplicare due matrici
			var multiplyMatrix = function(m1, m2){
				return [
					m1[0] * m2[0] + m1[2] * m2[1],
					m1[1] * m2[0] + m1[3] * m2[1],
					m1[0] * m2[2] + m1[2] * m2[3],
					m1[1] * m2[2] + m1[3] * m2[3],
					m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
					m1[1] * m2[4] + m1[3] * m2[5] + m1[5]
				];
			};

			// Regex per estrarre trasformazioni: translate(x,y), scale(x,y), rotate(a), etc.
			var regex = /(translate|scale|rotate|matrix|skewX|skewY)\s*\(\s*([^)]+)\)/gi;
			var match;

			while((match = regex.exec(transformStr)) !== null){
				var type = match[1].toLowerCase();
				var args = match[2].split(/[\s,]+/).map(parseFloat).filter(function(n){ return !isNaN(n); });

				var t = [1, 0, 0, 1, 0, 0]; // Matrice per questa trasformazione

				switch(type){
					case 'translate':
						t[4] = args[0] || 0;
						t[5] = args[1] || 0;
						break;
					case 'scale':
						t[0] = args[0] || 1;
						t[3] = (args.length > 1) ? args[1] : args[0] || 1;
						break;
					case 'rotate':
						var angle = (args[0] || 0) * Math.PI / 180;
						var cos = Math.cos(angle);
						var sin = Math.sin(angle);
						if(args.length === 3){
							// rotate(angle, cx, cy)
							var cx = args[1], cy = args[2];
							t = [cos, sin, -sin, cos, cx - cos*cx + sin*cy, cy - sin*cx - cos*cy];
						}else{
							t = [cos, sin, -sin, cos, 0, 0];
						}
						break;
					case 'matrix':
						if(args.length >= 6){
							t = [args[0], args[1], args[2], args[3], args[4], args[5]];
						}
						break;
					case 'skewx':
						t[2] = Math.tan((args[0] || 0) * Math.PI / 180);
						break;
					case 'skewy':
						t[1] = Math.tan((args[0] || 0) * Math.PI / 180);
						break;
				}

				matrix = multiplyMatrix(matrix, t);
			}

			// Ritorna null se è ancora l'identità
			if(matrix[0] === 1 && matrix[1] === 0 && matrix[2] === 0 &&
			   matrix[3] === 1 && matrix[4] === 0 && matrix[5] === 0){
				return null;
			}

			return matrix;
		};

		// Applica una matrice di trasformazione a un punto
		scope.applyTransformToPoint = function(x, y, matrix){
			if(!matrix) return { x: x, y: y };
			return {
				x: matrix[0] * x + matrix[2] * y + matrix[4],
				y: matrix[1] * x + matrix[3] * y + matrix[5]
			};
		};

		// Applica una matrice di trasformazione a una THREE.Shape
		scope.applyTransformToShape = function(shape, matrix){
			if(!matrix || !shape) return shape;

			var transformPoints = function(points){
				for(var i = 0; i < points.length; i++){
					var p = scope.applyTransformToPoint(points[i].x, points[i].y, matrix);
					points[i].x = p.x;
					points[i].y = p.y;
				}
			};

			// Trasforma i punti del contorno
			if(shape.curves && shape.curves.length > 0){
				for(var c = 0; c < shape.curves.length; c++){
					var curve = shape.curves[c];
					if(curve.v1){ var p = scope.applyTransformToPoint(curve.v1.x, curve.v1.y, matrix); curve.v1.x = p.x; curve.v1.y = p.y; }
					if(curve.v2){ var p = scope.applyTransformToPoint(curve.v2.x, curve.v2.y, matrix); curve.v2.x = p.x; curve.v2.y = p.y; }
				}
			}

			// Trasforma anche i holes
			if(shape.holes){
				for(var h = 0; h < shape.holes.length; h++){
					scope.applyTransformToShape(shape.holes[h], matrix);
				}
			}

			return shape;
		};

		// Costruisce shape con fori dalla triangolazione svgMesh3d (metodo ScholafabraLogoGeometry)
		scope.buildShapesFromTriangulation = function(triangulation, scaleFactor){
			if(!triangulation || !triangulation.cells || !triangulation.positions){
				return [];
			}
			if(scaleFactor === undefined){
				scaleFactor = 1;
			}

			var edgeCount = {};
			_.each(triangulation.cells, function(face){
				for(var f = 0; f < face.length; f++){
					var v1 = face[f];
					var v2 = face[(f + 1) % face.length];
					var edgeKey = v1 < v2 ? v1 + "," + v2 : v2 + "," + v1;
					edgeCount[edgeKey] = (edgeCount[edgeKey] || 0) + 1;
				}
			});

			var boundaryEdges = [];
			for(var edgeKey in edgeCount){
				if(edgeCount[edgeKey] === 1){
					var parts = edgeKey.split(",");
					boundaryEdges.push([parseInt(parts[0]), parseInt(parts[1])]);
				}
			}
			if(boundaryEdges.length === 0){
				return [];
			}

			var adjacency = {};
			for(var e = 0; e < boundaryEdges.length; e++){
				var a = boundaryEdges[e][0];
				var b = boundaryEdges[e][1];
				adjacency[a] = adjacency[a] || [];
				adjacency[b] = adjacency[b] || [];
				adjacency[a].push(b);
				adjacency[b].push(a);
			}

			var used = {};
			var loops = [];
			for(var iEdge = 0; iEdge < boundaryEdges.length; iEdge++){
				var edge = boundaryEdges[iEdge];
				var key = edge[0] < edge[1] ? edge[0] + "," + edge[1] : edge[1] + "," + edge[0];
				if(used[key]) continue;

				var loop = [edge[0]];
				var start = edge[0];
				var prev = edge[0];
				var curr = edge[1];
				var safety = boundaryEdges.length * 2;
				while(safety-- > 0){
					loop.push(curr);
					var edgeKey2 = prev < curr ? prev + "," + curr : curr + "," + prev;
					used[edgeKey2] = true;
					if(curr === start) break;

					var neighbors = adjacency[curr] || [];
					var next = null;
					for(var n = 0; n < neighbors.length; n++){
						if(neighbors[n] === prev) continue;
						var candidateKey = curr < neighbors[n] ? curr + "," + neighbors[n] : neighbors[n] + "," + curr;
						if(!used[candidateKey]){
							next = neighbors[n];
							break;
						}
					}
					if(next === null){
						for(var n2 = 0; n2 < neighbors.length; n2++){
							if(neighbors[n2] !== prev){
								next = neighbors[n2];
								break;
							}
						}
					}
					if(next === null) break;
					prev = curr;
					curr = next;
				}

				if(loop.length > 2 && curr === start){
					loops.push(loop);
				}
			}
			if(loops.length === 0){
				return [];
			}

			// Funzione point-in-polygon
			var pointInPolygon = function(point, polygon){
				var inside = false;
				for(var i = 0, j = polygon.length - 1; i < polygon.length; j = i++){
					var xi = polygon[i].x, yi = polygon[i].y;
					var xj = polygon[j].x, yj = polygon[j].y;
					var intersect = ((yi > point.y) !== (yj > point.y)) &&
						(point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
					if(intersect) inside = !inside;
				}
				return inside;
			};

			// Converti tutti i loops in array di punti con area
			var allContours = [];
			for(var l = 0; l < loops.length; l++){
				var loopPoints = [];
				for(var p = 0; p < loops[l].length; p++){
					var pos = triangulation.positions[loops[l][p]];
					loopPoints.push(new THREE.Vector2(
						pos[0] * scaleFactor,
						-pos[1] * scaleFactor
					));
				}
				if(loopPoints.length > 1){
					var first = loopPoints[0];
					var last = loopPoints[loopPoints.length - 1];
					if(first.x === last.x && first.y === last.y){
						loopPoints.pop();
					}
				}
				if(loopPoints.length < 3) continue;

				var area = Math.abs(THREE.ShapeUtils.area(loopPoints));
				if(area < (triangulation._minLoopArea || 0)){
					continue;
				}

				allContours.push({
					points: loopPoints,
					area: area,
					isHole: false
				});
			}

			// Ordina per area decrescente (il più grande è l'outer principale)
			allContours.sort(function(a, b){ return b.area - a.area; });

			// Usa CONTENIMENTO per determinare outer vs holes
			// Un contorno è un hole se è contenuto in un altro contorno più grande
			for(var i = 0; i < allContours.length; i++){
				var contour = allContours[i];
				var testPoint = contour.points[0];

				// Cerca se questo contorno è contenuto in uno più grande
				for(var j = 0; j < i; j++){
					var largerContour = allContours[j];
					if(!largerContour.isHole && pointInPolygon(testPoint, largerContour.points)){
						contour.isHole = true;
						contour.parentIndex = j;
						break;
					}
				}
			}

			// Raggruppa: outer con i loro holes
			var outerShapes = [];
			for(var i = 0; i < allContours.length; i++){
				if(!allContours[i].isHole){
					outerShapes.push({
						points: allContours[i].points,
						holes: [],
						contourIndex: i
					});
				}
			}

			// Associa holes agli outer
			for(var i = 0; i < allContours.length; i++){
				if(allContours[i].isHole){
					var parentIdx = allContours[i].parentIndex;
					// Trova l'outer corrispondente
					for(var o = 0; o < outerShapes.length; o++){
						if(outerShapes[o].contourIndex === parentIdx){
							outerShapes[o].holes.push(allContours[i].points);
							break;
						}
					}
				}
			}

			// Costruisce le shape finali con i fori
			var shapes = [];
			for(var s = 0; s < outerShapes.length; s++){
				var outer = outerShapes[s];
				var shape = new THREE.Shape(outer.points);
				for(var hh = 0; hh < outer.holes.length; hh++){
					shape.holes.push(new THREE.Path(outer.holes[hh]));
				}
				shapes.push(shape);
			}

			return shapes;
		};

		// Raggruppa shape esterne e fori per contenimento
		scope.groupShapesWithHoles = function(shapes){
			var items = shapes.map(function(shape){
				var points = shape.getPoints();
				return {
					shape: shape,
					points: points,
					area: Math.abs(THREE.ShapeUtils.area(points))
				};
			});

			var pointInPolygon = function(point, polygon){
				var inside = false;
				for(var i = 0, j = polygon.length - 1; i < polygon.length; j = i++){
					var xi = polygon[i].x, yi = polygon[i].y;
					var xj = polygon[j].x, yj = polygon[j].y;
					var intersect = ((yi > point.y) !== (yj > point.y)) &&
						(point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
					if(intersect) inside = !inside;
				}
				return inside;
			};

		var outers = [];
		for(var i = 0; i < items.length; i++){
			outers.push({
				item: items[i],
				holes: [],
				skipAsOuter: false
			});
		}

		// Se c'è un contenitore enorme (es. frame), evita di usarlo come outer per i fori
		if(items.length > 2){
			var maxItem = null;
			for(var mi = 0; mi < items.length; mi++){
				if(!maxItem || items[mi].area > maxItem.area){
					maxItem = items[mi];
				}
			}
			if(maxItem){
				var contained = 0;
				var containedArea = 0;
				for(var ci = 0; ci < items.length; ci++){
					if(items[ci] === maxItem) continue;
					if(pointInPolygon(items[ci].points[0], maxItem.points)){
						contained++;
						containedArea += items[ci].area;
					}
				}
				if(contained >= 3 && maxItem.area > (containedArea * 4)){
					for(var oi = 0; oi < outers.length; oi++){
						if(outers[oi].item === maxItem){
							outers[oi].skipAsOuter = true;
							break;
						}
					}
				}
			}
		}

		for(var h = 0; h < items.length; h++){
			var holeCandidate = items[h];
			var holePoint = holeCandidate.points[0];
			var bestOuter = null;
			var bestArea = Infinity;
				for(var o = 0; o < outers.length; o++){
					var outer = outers[o].item;
					if(outers[o].skipAsOuter) continue;
					if(outer === holeCandidate) continue;
					if(pointInPolygon(holePoint, outer.points)){
						if(outer.area < bestArea){
							bestArea = outer.area;
							bestOuter = outers[o];
						}
					}
				}
			if(bestOuter){
				bestOuter.holes.push(holeCandidate);
				holeCandidate.isHole = true;
			}
		}

		var result = [];
		for(var r = 0; r < outers.length; r++){
			var outerItem = outers[r].item;
			if(outerItem.isHole){
				continue;
			}
			var shape = new THREE.Shape(outerItem.points);
				for(var hh = 0; hh < outers[r].holes.length; hh++){
					shape.holes.push(new THREE.Path(outers[r].holes[hh].points));
				}
				result.push(shape);
			}
			return result;
		};

		// Import SVG element -> ImportedGeometry
		scope.importSvgElement = function(svgElement, options){
			if(!svgElement) return;
			options = options || {};
			var scale = options.scale || 8;
			var scaleFactor = options.scaleFactor || 1;
			var scaleX = options.scaleX || scaleFactor;
			var scaleY = options.scaleY || scaleFactor;
			var simplify = options.simplify !== undefined ? options.simplify : 0.01;
			var amount = options.amount || 10;
			var stencil = !!options.stencil;
			var useSvgLoaderShapes = false;

			var paths = svgElement.querySelectorAll('path');
			var allShapes = [];
			var minLoopArea = options.minLoopArea;
			if(minLoopArea === undefined || minLoopArea === null){
				minLoopArea = 0;
			}

			// Conta elementi non-path (rect, polygon, circle, ellipse, line, polyline)
			// Se presenti, preferisci SVGLoader che li gestisce tutti
			var rects = svgElement.querySelectorAll('rect');
			var polygons = svgElement.querySelectorAll('polygon');
			var circles = svgElement.querySelectorAll('circle');
			var ellipses = svgElement.querySelectorAll('ellipse');
			var polylines = svgElement.querySelectorAll('polyline');
			var hasNonPathElements = (rects.length + polygons.length + circles.length + ellipses.length + polylines.length) > 0;

			var shapesFromSvgLoader = [];
			var shapesNoHoleDetection = []; // Per QR code: ogni subPath diventa shape solida

			// Per SVG con rect/polygon, estrai manualmente le shape
			// Usa Y invertito (-y) per coerenza con svgMesh3d, poi applicheremo Y-flip finale
			if(hasNonPathElements){
				// Debug: mostra range coordinate per rect/polygon
				var rectMinX = Infinity, rectMaxX = -Infinity, rectMinY = Infinity, rectMaxY = -Infinity;

				// Estrai shape da <rect> (coordinate SVG originali, con supporto transform)
				for(var r = 0; r < rects.length; r++){
					var rect = rects[r];
					var x = parseFloat(rect.getAttribute('x')) || 0;
					var y = parseFloat(rect.getAttribute('y')) || 0;
					var w = parseFloat(rect.getAttribute('width')) || 0;
					var h = parseFloat(rect.getAttribute('height')) || 0;
					if(w > 0 && h > 0){
						// Parsa transform dell'elemento
						var transformMatrix = scope.parseSvgTransform(rect.getAttribute('transform'));

						// Calcola i 4 angoli del rettangolo
						var corners = [
							{ x: x, y: y },
							{ x: x + w, y: y },
							{ x: x + w, y: y + h },
							{ x: x, y: y + h }
						];

						// Applica transform se presente
						if(transformMatrix){
							for(var ci = 0; ci < corners.length; ci++){
								corners[ci] = scope.applyTransformToPoint(corners[ci].x, corners[ci].y, transformMatrix);
							}
						}

						// Aggiorna bounds
						for(var ci = 0; ci < corners.length; ci++){
							rectMinX = Math.min(rectMinX, corners[ci].x);
							rectMaxX = Math.max(rectMaxX, corners[ci].x);
							rectMinY = Math.min(rectMinY, corners[ci].y);
							rectMaxY = Math.max(rectMaxY, corners[ci].y);
						}

						var shape = new THREE.Shape();
						shape.moveTo(corners[0].x, corners[0].y);
						shape.lineTo(corners[1].x, corners[1].y);
						shape.lineTo(corners[2].x, corners[2].y);
						shape.lineTo(corners[3].x, corners[3].y);
						shape.lineTo(corners[0].x, corners[0].y);
						shapesNoHoleDetection.push(shape);
					}
				}
				console.log("[SVG Debug] Rects bounds: X=[" + rectMinX.toFixed(1) + "," + rectMaxX.toFixed(1) + "] Y=[" + rectMinY.toFixed(1) + "," + rectMaxY.toFixed(1) + "]");
				// Estrai shape da <polygon> (con supporto transform)
				for(var pg = 0; pg < polygons.length; pg++){
					var poly = polygons[pg];
					var pointsAttr = poly.getAttribute('points');
					if(pointsAttr){
						var coords = pointsAttr.trim().split(/[\s,]+/);
						if(coords.length >= 6){
							// Parsa transform dell'elemento
							var transformMatrix = scope.parseSvgTransform(poly.getAttribute('transform'));

							// Parsa i punti e applica transform
							var points = [];
							for(var c = 0; c < coords.length; c += 2){
								var px = parseFloat(coords[c]);
								var py = parseFloat(coords[c+1]);
								if(transformMatrix){
									var tp = scope.applyTransformToPoint(px, py, transformMatrix);
									points.push({ x: tp.x, y: tp.y });
								}else{
									points.push({ x: px, y: py });
								}
							}

							var numPoints = points.length;

							// Polygon con molti punti (>6) potrebbero essere "frame" auto-intersecanti
							// Usa svgMesh3d per gestire correttamente il fill rule
							if(numPoints > 6){
								// Converti polygon in path SVG format (con coordinate trasformate)
								var pathD = "M" + points[0].x + "," + points[0].y;
								for(var pi = 1; pi < points.length; pi++){
									pathD += "L" + points[pi].x + "," + points[pi].y;
								}
								pathD += "Z";

								try{
									var tri = svgMesh3d(pathD.replace(/[Zz]/g, ''), { scale: 1, normalize: false, simplify: simplify });
									if(tri.positions && tri.positions.length > 0){
										var polyShapes = scope.buildShapesFromTriangulation(tri, 1);
										if(polyShapes && polyShapes.length > 0){
											for(var psh = 0; psh < polyShapes.length; psh++){
												shapesNoHoleDetection.push(polyShapes[psh]);
											}
										}
									}
								}catch(e){
									// Fallback a THREE.Shape
									var shape = new THREE.Shape();
									shape.moveTo(points[0].x, points[0].y);
									for(var pi = 1; pi < points.length; pi++){
										shape.lineTo(points[pi].x, points[pi].y);
									}
									shapesNoHoleDetection.push(shape);
								}
							}else{
								// Polygon semplici -> THREE.Shape diretto
								var shape = new THREE.Shape();
								shape.moveTo(points[0].x, points[0].y);
								for(var pi = 1; pi < points.length; pi++){
									shape.lineTo(points[pi].x, points[pi].y);
								}
								shapesNoHoleDetection.push(shape);
							}
						}
					}
				}
				// Estrai shape da <path> usando Clipper.js per path complessi (con supporto transform)
				for(var pp = 0; pp < paths.length; pp++){
					var pathElement = paths[pp];
					var pathData = pathElement.getAttribute('d');
					if(!pathData) continue;

					// Parsa transform dell'elemento
					var pathTransformMatrix = scope.parseSvgTransform(pathElement.getAttribute('transform'));

					// Conta i comandi per determinare complessità
					var commandCount = (pathData.match(/[a-zA-Z]/g) || []).length;
					if(pp < 5 || pp % 20 === 0){
						console.log("[SVG Debug] Path " + pp + " has " + commandCount + " commands" + (pathTransformMatrix ? " + transform" : ""));
					}

					// Funzione helper per applicare transform e aggiungere shapes
					var addShapesWithTransform = function(shapes){
						if(!shapes || shapes.length === 0) return;
						for(var si = 0; si < shapes.length; si++){
							if(pathTransformMatrix){
								// Applica transform ai punti della shape
								var pts = shapes[si].getPoints();
								var transformedPoints = [];
								for(var pi = 0; pi < pts.length; pi++){
									var tp = scope.applyTransformToPoint(pts[pi].x, pts[pi].y, pathTransformMatrix);
									transformedPoints.push(new THREE.Vector2(tp.x, tp.y));
								}
								var newShape = new THREE.Shape(transformedPoints);

								// Trasforma anche i holes se presenti
								if(shapes[si].holes && shapes[si].holes.length > 0){
									for(var hi = 0; hi < shapes[si].holes.length; hi++){
										var holePts = shapes[si].holes[hi].getPoints();
										var transformedHolePts = [];
										for(var hpi = 0; hpi < holePts.length; hpi++){
											var thp = scope.applyTransformToPoint(holePts[hpi].x, holePts[hpi].y, pathTransformMatrix);
											transformedHolePts.push(new THREE.Vector2(thp.x, thp.y));
										}
										newShape.holes.push(new THREE.Path(transformedHolePts));
									}
								}
								shapesNoHoleDetection.push(newShape);
							}else{
								shapesNoHoleDetection.push(shapes[si]);
							}
						}
					};

					// Per path complessi (>30 comandi), prova Clipper.js
					if(commandCount > 30){
						var clipperShapes = scope.processComplexPathWithClipper(pathData, 1);
						if(clipperShapes && clipperShapes.length > 0){
							if(pp < 5) console.log("[SVG Debug] Clipper.js produced " + clipperShapes.length + " shapes for path " + pp);
							addShapesWithTransform(clipperShapes);
							continue; // Skip to next path
						}
						if(pp < 5) console.log("[SVG Debug] Clipper.js failed for path " + pp + ", falling back to svgMesh3d");
					}

					// Splitta per subpath: cerca pattern ZM, Zm, zM, zm (fine path + nuovo path)
					var normalizedPath = pathData.replace(/\s+/g, ' ').trim();
					var subpathRegex = /[Zz]\s*(?=[Mm])/g;
					var subpaths = normalizedPath.split(subpathRegex);

					// Se ci sono più subpath, usa containment detection
					if(subpaths.length > 1){
						if(pp < 5) console.log("[SVG Debug] Path " + pp + " has " + subpaths.length + " subpaths");
						var subpathShapes = [];

						for(var sp = 0; sp < subpaths.length; sp++){
							var subpath = subpaths[sp].trim();
							if(!subpath) continue;
							if(!/^[Mm]/.test(subpath)){
								subpath = "M" + subpath;
							}
							var subpathForMesh = subpath.replace(/[Zz]\s*$/, '');

							try{
								var tri = svgMesh3d(subpathForMesh, { scale: 1, normalize: false, simplify: simplify });
								if(tri.positions && tri.positions.length >= 3){
									var spShapes = scope.buildShapesFromTriangulation(tri, 1);
									if(spShapes && spShapes.length > 0){
										for(var sps = 0; sps < spShapes.length; sps++){
											subpathShapes.push(spShapes[sps]);
										}
									}
								}
							}catch(e){
								// Skip subpath non valido
							}
						}

						if(subpathShapes.length > 1){
							var groupedShapes = scope.groupShapesWithHoles(subpathShapes);
							addShapesWithTransform(groupedShapes);
						}else if(subpathShapes.length === 1){
							addShapesWithTransform(subpathShapes);
						}
					}else{
						// Path singolo senza subpath espliciti
						var pathForMesh = pathData.replace(/[Zz]/g, '');

						try{
							var tri = svgMesh3d(pathForMesh, { scale: 1, normalize: false, simplify: simplify });

							if(tri.positions && tri.positions.length > 0){
								var pathShapes = scope.buildShapesFromTriangulation(tri, 1);
								addShapesWithTransform(pathShapes);
							}
						}catch(e){
							if(pp < 5) console.log("[SVG Debug] Path " + pp + " error:", e);
						}
					}
				}
				console.log("[SVG Debug] Manual extraction: rects=" + rects.length + ", polygons=" + polygons.length + ", paths=" + paths.length + ", total shapes=" + shapesNoHoleDetection.length);
			}

			// Se ci sono elementi non-path (come rect, polygon in QR code), usa le shape
			// estratte manualmente - ogni elemento è solido
			if(hasNonPathElements && shapesNoHoleDetection.length > 0){
				console.log("[SVG Debug] Using manual shapes: " + shapesNoHoleDetection.length);
				allShapes = shapesNoHoleDetection;
				useSvgLoaderShapes = false; // Applica Y-flip finale (coordinate invertite)
			}else{
				// Altrimenti usa svgMesh3d per i path (gestisce meglio i fori complessi)
				// Con supporto per transform
				for(var p = 0; p < paths.length; p++){
					var pathElement = paths[p];
					var pathData = pathElement.getAttribute('d');
					if(!pathData) continue;

					// Parsa transform dell'elemento
					var pathTransformMatrix = scope.parseSvgTransform(pathElement.getAttribute('transform'));

					// Rimuovi i comandi Z per svgMesh3d (come ScholafabraLogoGeometry)
					var pathForMesh = pathData.replace(/[Zz]/g, '');
					try{
						var triangulation = svgMesh3d(pathForMesh, {
							scale: scale,
							normalize: false,
							simplify: simplify
						});
						triangulation._minLoopArea = minLoopArea;

						// Usa buildShapesFromTriangulation con winding order (come ScholafabraLogoGeometry)
						var shapes = scope.buildShapesFromTriangulation(triangulation, 1);
						if(shapes && shapes.length > 0){
							// Applica transform se presente
							if(pathTransformMatrix){
								for(var si = 0; si < shapes.length; si++){
									var pts = shapes[si].getPoints();
									var transformedPoints = [];
									for(var pi = 0; pi < pts.length; pi++){
										var tp = scope.applyTransformToPoint(pts[pi].x, pts[pi].y, pathTransformMatrix);
										transformedPoints.push(new THREE.Vector2(tp.x, tp.y));
									}
									var newShape = new THREE.Shape(transformedPoints);
									// Trasforma anche i holes
									if(shapes[si].holes && shapes[si].holes.length > 0){
										for(var hi = 0; hi < shapes[si].holes.length; hi++){
											var holePts = shapes[si].holes[hi].getPoints();
											var transformedHolePts = [];
											for(var hpi = 0; hpi < holePts.length; hpi++){
												var thp = scope.applyTransformToPoint(holePts[hpi].x, holePts[hpi].y, pathTransformMatrix);
												transformedHolePts.push(new THREE.Vector2(thp.x, thp.y));
											}
											newShape.holes.push(new THREE.Path(transformedHolePts));
										}
									}
									allShapes.push(newShape);
								}
							}else{
								allShapes = allShapes.concat(shapes);
							}
						}
					}catch(e){
						// Fallback silenzioso
					}
				}

				if(paths.length > 0){
					console.log("[SVG Debug] Path-only SVG: " + paths.length + " paths processed, " + allShapes.length + " shapes created");
				}

				// Fallback a SVGLoader se svgMesh3d non ha prodotto shapes
				if(allShapes.length === 0 && shapesFromSvgLoader.length > 0){
					allShapes = shapesFromSvgLoader;
					useSvgLoaderShapes = true;
				}
			}

			// Se stencil è attivo, usa Clipper per fare UNION di tutte le shape
			// Questo rimuove i fori interni E elimina le sovrapposizioni
			if(stencil && allShapes.length > 0 && typeof ClipperLib !== 'undefined'){
				var CLIPPER_SCALE = 1000;
				var allPolygons = [];

				// Converti tutte le shape in poligoni Clipper (solo outer, ignora holes)
				for(var si = 0; si < allShapes.length; si++){
					var pts = allShapes[si].getPoints();
					if(pts.length >= 3){
						var poly = [];
						for(var pi = 0; pi < pts.length; pi++){
							poly.push({
								X: Math.round(pts[pi].x * CLIPPER_SCALE),
								Y: Math.round(pts[pi].y * CLIPPER_SCALE)
							});
						}
						allPolygons.push(poly);
					}
				}

				if(allPolygons.length > 0){
					// Usa Clipper per fare UNION di tutti i poligoni
					var clipper = new ClipperLib.Clipper();
					for(var pi = 0; pi < allPolygons.length; pi++){
						clipper.AddPath(allPolygons[pi], ClipperLib.PolyType.ptSubject, true);
					}

					var solution = new ClipperLib.Paths();
					var success = clipper.Execute(
						ClipperLib.ClipType.ctUnion,
						solution,
						ClipperLib.PolyFillType.pftNonZero,  // NonZero per unire tutto
						ClipperLib.PolyFillType.pftNonZero
					);

					if(success && solution.length > 0){
						// Converti risultato in THREE.Shape
						var unionShapes = [];
						for(var si = 0; si < solution.length; si++){
							var poly = solution[si];
							if(poly.length >= 3){
								var area = ClipperLib.Clipper.Area(poly);
								// Solo outer (area positiva), ignora holes (area negativa)
								if(area > 0){
									var points = [];
									for(var vi = 0; vi < poly.length; vi++){
										points.push(new THREE.Vector2(
											poly[vi].X / CLIPPER_SCALE,
											poly[vi].Y / CLIPPER_SCALE
										));
									}
									unionShapes.push(new THREE.Shape(points));
								}
							}
						}

						if(unionShapes.length > 0){
							console.log("[SVG Debug] Stencil mode: merged " + allShapes.length + " shapes into " + unionShapes.length + " (removed overlaps)");
							allShapes = unionShapes;
						}
					}
				}
			}else if(stencil && allShapes.length > 0){
				// Fallback senza Clipper: rimuovi solo i holes
				var holesRemoved = 0;
				for(var si = 0; si < allShapes.length; si++){
					if(allShapes[si].holes && allShapes[si].holes.length > 0){
						holesRemoved += allShapes[si].holes.length;
						allShapes[si].holes = [];
					}
				}
				if(holesRemoved > 0){
					console.log("[SVG Debug] Stencil mode (fallback): removed " + holesRemoved + " internal holes");
				}
			}

			var extrudeSettings = { depth: amount, bevelEnabled: false, steps: 1 };
			var geometry = new THREE.ExtrudeGeometry(allShapes, extrudeSettings);
			geometry.scale(scaleX, scaleY, 1);

			// Crea una nuova Geometry e copia i dati (come fa ScholafabraLogoGeometry)
			var finalGeometry = new THREE.Geometry();
			finalGeometry.merge(geometry);

			// Cleanup come ScholafabraLogoGeometry
			finalGeometry.mergeVertices();

			// Rimuovi facce degeneri
			var eps = 1e-10;
			var cleanedFaces = [];
			for (var i = 0; i < finalGeometry.faces.length; i++) {
				var face = finalGeometry.faces[i];
				if (face.a === face.b || face.b === face.c || face.c === face.a) continue;
				var va = finalGeometry.vertices[face.a];
				var vb = finalGeometry.vertices[face.b];
				var vc = finalGeometry.vertices[face.c];
				if (!va || !vb || !vc) continue;
				var ab = new THREE.Vector3().subVectors(vb, va);
				var ac = new THREE.Vector3().subVectors(vc, va);
				var cross = new THREE.Vector3().crossVectors(ab, ac);
				if (cross.lengthSq() < eps) continue;
				cleanedFaces.push(face);
			}
			finalGeometry.faces = cleanedFaces;
			finalGeometry.faceVertexUvs = [[]];

			finalGeometry.computeFaceNormals();
			finalGeometry.computeVertexNormals();

			// Correggi lo specchio solo per svgMesh3d (che usa -pos[1] per Y)
			// SVGLoader usa già le coordinate corrette
			if(!useSvgLoaderShapes){
				finalGeometry.scale(1, -1, 1);
				// Dopo la scala negativa, inverti il winding order delle facce
				for (var i = 0; i < finalGeometry.faces.length; i++) {
					var face = finalGeometry.faces[i];
					var tmp = face.b;
					face.b = face.c;
					face.c = tmp;
				}
				finalGeometry.computeFaceNormals();
				finalGeometry.computeVertexNormals();
			}

			// Converti a ImportedGeometry per compatibilità con il resto del sistema
			var importedGeometry = new THREE.ImportedGeometry();
			importedGeometry.vertices = finalGeometry.vertices;
			importedGeometry.faces = finalGeometry.faces;
			importedGeometry.faceVertexUvs = finalGeometry.faceVertexUvs;

			scope.doImportSVG(importedGeometry);
		};

		// Cleanup per rimuovere facce degeneri (come ScholafabraLogoGeometry)
		var cleanupDegenerateFaces = function(geometry) {
			var eps = 1e-10;
			var cleanedFaces = [];
			var cleanedUvs = geometry.faceVertexUvs && geometry.faceVertexUvs[0] ? [] : null;
			for (var i = 0; i < geometry.faces.length; i++) {
				var face = geometry.faces[i];
				// Salta facce con indici duplicati
				if (face.a === face.b || face.b === face.c || face.c === face.a) continue;
				var va = geometry.vertices[face.a];
				var vb = geometry.vertices[face.b];
				var vc = geometry.vertices[face.c];
				if (!va || !vb || !vc) continue;
				// Salta vertici non validi
				if (!isFinite(va.x) || !isFinite(va.y) || !isFinite(va.z) ||
					!isFinite(vb.x) || !isFinite(vb.y) || !isFinite(vb.z) ||
					!isFinite(vc.x) || !isFinite(vc.y) || !isFinite(vc.z)) {
					continue;
				}
				// Salta facce con area zero
				var ab = new THREE.Vector3().subVectors(vb, va);
				var ac = new THREE.Vector3().subVectors(vc, va);
				var cross = new THREE.Vector3().crossVectors(ab, ac);
				if (cross.lengthSq() < eps) continue;
				cleanedFaces.push(face);
				if (cleanedUvs) cleanedUvs.push(geometry.faceVertexUvs[0][i] || []);
			}
			geometry.faces = cleanedFaces;
			if (cleanedUvs) geometry.faceVertexUvs[0] = cleanedUvs;
		};

		// Importazione finale in scena
		scope.doImportSVG = function(geometry){
			geometry.mergeVertices();
			geometry.computeBoundingBox();
			geometry.center();
			geometry.computeFaceNormals();
			geometry.computeVertexNormals();
			var mat = new THREE.MeshLambertMaterial({color: new THREE.Color("rgb(4, 141, 239)"),side: THREE.FrontSide,flatShading:true});
			var object = new THREE.Mesh(geometry, mat);

			object.originalHex = new THREE.Color("rgb(4, 141, 239)");

			object.castShadow = true;
			object.receiveShadow = false;

			var pivot = new THREE.Group();

			pivot.add(object);

			//ribalto la faccenda
			pivot.quaternion.setFromEuler(new THREE.Euler(
				-Math.PI / 2,
				0,
				0,
				"XYZ"
			));
			pivot.updateMatrix();
			pivot.updateMatrixWorld();

			for(var c = pivot.children.length - 1; c >= 0; c--){
				var child = pivot.children[c];
				child.applyMatrix( pivot.matrixWorld );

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
			}

			var sizes = scope.computeMeshSizes(object);
			object.position.copy(new THREE.Vector3(0,sizes.y/2,0));
			scope.addImportedObjects([object]);
			if(rootScope){
				rootScope.$broadcast("objectLoaded",{object:object});
			}
			scope.render();
		};
	};
})();
