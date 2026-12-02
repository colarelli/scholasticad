/**   Software di modellazione 3D ScholastiCAD
 *    
 *    ScholastiCAD - Copyright (C) 2026 Stefano Colarelli - stefano.colarelli@educational.city
 *    Licenza: GNU Affero General Public License v3
 *    Vedi LIBRERIE_E_LICENZE.md per dettagli completi su licenze e riferimenti
 *
 *    Helper condiviso per gestire il canvas 2D avanzato con:
 *    - Sistema di coordinate mondo (cm) con conversioni
 *    - Viewport (zoom e pan)
 *    - Griglia dinamica (cm e mm)
 *    - Visualizzazione workplane
 *    - Dimensioni sui bordi
**/

(function() {
	'use strict';

	/**
	 * Factory per creare un'istanza di WorkplaneCanvas2D
	 * @param {Object} options - Opzioni di configurazione
	 * @param {string} options.canvasId - ID del canvas element
	 * @param {string} options.canvasSelector - Selettore jQuery per il canvas container
	 * @param {Object} options.gridSize - Dimensioni workplane in mm {w: number, h: number}
	 * @param {Object} options.viewport - Configurazione viewport iniziale
	 * @param {Function} options.onRedraw - Callback chiamato durante redraw (per disegnare contenuto personalizzato)
	 * @param {Object} options.customDraw - Opzioni per disegni personalizzati (es. linea centrale per lathe)
	 * @returns {Object} Istanza di WorkplaneCanvas2D
	 */
	window.WorkplaneCanvas2D = function(options) {
		options = options || {};
		
		var canvasId = options.canvasId || 'workplane-canvas';
		var canvasSelector = options.canvasSelector || '.canvas';
		var gridSize = options.gridSize || {w: 250, h: 190}; // mm
		var onRedraw = options.onRedraw || function() {};
		var customDraw = options.customDraw || {};
		
		// Viewport state
		var viewport = {
			zoom: options.viewport && options.viewport.zoom ? options.viewport.zoom : 4.0,
			offsetX: options.viewport && options.viewport.offsetX ? options.viewport.offsetX : 0,
			offsetY: options.viewport && options.viewport.offsetY ? options.viewport.offsetY : 0,
			minZoom: options.viewport && options.viewport.minZoom ? options.viewport.minZoom : 0.1,
			maxZoom: options.viewport && options.viewport.maxZoom ? options.viewport.maxZoom : 10.0,
			panning: false,
			panStartX: 0,
			panStartY: 0
		};
		
		var canvas = null;
		var context = null;
		var $canvasContainer = null;
		
		/**
		 * Inizializza il canvas
		 */
		function init() {
		$canvasContainer = $(canvasSelector);
		if($canvasContainer.length === 0) {
			console.warn('WorkplaneCanvas2D: Container non trovato:', canvasSelector);
			return false;
		}
		
		$canvasContainer.empty();
			
			var canvasElement = document.createElement('canvas');
			var initialWidth = $canvasContainer.width();
			var initialHeight = $canvasContainer.height();
			canvasElement.setAttribute('width', initialWidth);
			canvasElement.setAttribute('height', initialHeight);
			canvasElement.setAttribute('id', canvasId);
			canvasElement.setAttribute('tabindex', '0');
			// Assicurati che le dimensioni CSS corrispondano alle dimensioni del canvas
			canvasElement.style.width = initialWidth + 'px';
			canvasElement.style.height = initialHeight + 'px';
			canvasElement.style.display = 'block'; // Evita spazi bianchi
			$canvasContainer.append(canvasElement);
			
			canvas = canvasElement;
			context = canvas.getContext('2d');
			
			if(!context) {
				console.error('WorkplaneCanvas2D: Impossibile ottenere contesto 2D');
				return false;
			}
			
			setupViewportHandlers();
			redraw();
			
			return true;
		}
		
		/**
		 * Converti coordinate pixel -> mondo (cm)
		 */
		function screenToWorld(screenX, screenY) {
			if(!canvas) return {x: 0, y: 0};
			
			var worldX = (screenX - canvas.width/2) / (10 * viewport.zoom) - viewport.offsetX;
			var worldY = (screenY - canvas.height/2) / (10 * viewport.zoom) - viewport.offsetY;
			
			return {x: worldX, y: worldY};
		}
		
		/**
		 * Converti coordinate mondo (cm) -> pixel
		 */
		function worldToScreen(worldX, worldY) {
			if(!canvas) return {x: 0, y: 0};
			
			var screenX = (worldX + viewport.offsetX) * 10 * viewport.zoom + canvas.width/2;
			var screenY = (worldY + viewport.offsetY) * 10 * viewport.zoom + canvas.height/2;
			
			return {x: screenX, y: screenY};
		}
		
		/**
		 * Setup event handlers per zoom e pan
		 */
		function setupViewportHandlers() {
			if(!canvas) return;
			
			// Zoom con rotellina mouse
			$(canvas).on('wheel', function(e) {
				e.preventDefault();
				var delta = e.originalEvent.deltaY > 0 ? 0.9 : 1.1;
				
				// Per modalità lathe, mantieni il centro del canvas fisso
				var latheMode = customDraw && customDraw.latheMode === true;
				
				if(latheMode) {
					// Zoom centrato sul centro del canvas (non sul mouse)
					var centerX = canvas.width / 2;
					var centerY = canvas.height / 2;
					var worldBeforeZoom = screenToWorld(centerX, centerY);
					
					viewport.zoom *= delta;
					viewport.zoom = Math.max(viewport.minZoom, Math.min(viewport.maxZoom, viewport.zoom));
					
					var worldAfterZoom = screenToWorld(centerX, centerY);
					
					// Aggiusta offset per mantenere il centro fisso
					viewport.offsetX += (worldBeforeZoom.x - worldAfterZoom.x);
					viewport.offsetY += (worldBeforeZoom.y - worldAfterZoom.y);
				} else {
					// Zoom normale: mantiene il punto del mouse fisso
					var mouseX = e.originalEvent.offsetX || e.originalEvent.layerX;
					var mouseY = e.originalEvent.offsetY || e.originalEvent.layerY;
					
					var worldBeforeZoom = screenToWorld(mouseX, mouseY);
					viewport.zoom *= delta;
					viewport.zoom = Math.max(viewport.minZoom, Math.min(viewport.maxZoom, viewport.zoom));
					var worldAfterZoom = screenToWorld(mouseX, mouseY);
					
					viewport.offsetX += (worldBeforeZoom.x - worldAfterZoom.x);
					viewport.offsetY += (worldBeforeZoom.y - worldAfterZoom.y);
				}
				
				redraw();
			});
			
			// Pan con tasto destro
			$(canvas).on('contextmenu', function(e) {
				e.preventDefault();
				return false;
			});
			
			$(canvas).on('mousedown', function(e) {
				if(e.button === 2) { // Right click
					viewport.panning = true;
					viewport.panStartX = e.originalEvent.offsetX || e.originalEvent.layerX;
					viewport.panStartY = e.originalEvent.offsetY || e.originalEvent.layerY;
				}
			});
			
			$(canvas).on('mousemove', function(e) {
				if(viewport.panning) {
					var currentX = e.originalEvent.offsetX || e.originalEvent.layerX;
					var currentY = e.originalEvent.offsetY || e.originalEvent.layerY;
					
					var deltaX = currentX - viewport.panStartX;
					var deltaY = currentY - viewport.panStartY;
					
					var worldDeltaX = deltaX / (10 * viewport.zoom);
					var worldDeltaY = deltaY / (10 * viewport.zoom);
					
					// Per modalità lathe, disabilita il pan orizzontale per mantenere il centro
					var latheMode = customDraw && customDraw.latheMode === true;
					if(!latheMode) {
						viewport.offsetX += worldDeltaX;
					}
					viewport.offsetY += worldDeltaY;
					
					viewport.panStartX = currentX;
					viewport.panStartY = currentY;
					
					redraw();
				}
			});
			
			$(canvas).on('mouseup mouseleave', function(e) {
				if(e.button === 2 || e.type === 'mouseleave') {
					viewport.panning = false;
				}
			});
		}
		
		/**
		 * Disegna la griglia e il workplane
		 */
		function drawWorkplane() {
			if(!context) return;
			
			// Modalità lathe: divide canvas a metà verticalmente
			var latheMode = customDraw && customDraw.latheMode === true;
			var centerLine = customDraw && customDraw.centerLine === true;
			var centerX = latheMode ? canvas.width / 2 : null;
			
			// Converti da mm a cm
			var gridW_cm = gridSize.w / 10;
			var gridH_cm = gridSize.h / 10;
			
			// Calcola i quattro angoli del piano di lavoro
			var topLeft = worldToScreen(-gridW_cm/2, -gridH_cm/2);
			var topRight = worldToScreen(gridW_cm/2, -gridH_cm/2);
			var bottomRight = worldToScreen(gridW_cm/2, gridH_cm/2);
			var bottomLeft = worldToScreen(-gridW_cm/2, gridH_cm/2);
			
			// Disegna area workplane semi-trasparente (solo all'interno dei bordi della griglia)
			context.beginPath();
			context.fillStyle = "rgba(135, 206, 235, 0.1)";
			context.moveTo(topLeft.x, topLeft.y);
			context.lineTo(topRight.x, topRight.y);
			context.lineTo(bottomRight.x, bottomRight.y);
			context.lineTo(bottomLeft.x, bottomLeft.y);
			context.closePath();
			context.fill();
			
			// Disegna griglia - estesa a tutto il canvas visibile (non solo ai bordi della griglia)
			// Questo permette di vedere più griglia quando il canvas si allarga
			// e di croppare correttamente quando il canvas si restringe
			context.setLineDash([]);
			
			if(canvas) {
				// Calcola l'area visibile del canvas in coordinate mondo
				// Non limitare ai bordi della griglia, ma coprire tutto il canvas visibile
				// Calcola direttamente dalle dimensioni del canvas e dallo zoom
				
				// Il centro del canvas in coordinate mondo
				var centerWorld = screenToWorld(canvas.width / 2, canvas.height / 2);
				
				// Calcola le dimensioni visibili in coordinate mondo basandosi su zoom e dimensioni canvas
				// La formula: visibleSize_cm = (canvasSize_px / (10 * zoom))
				// Il 10 è il fattore di conversione da pixel a cm considerando lo zoom
				var visibleWidth_cm = (canvas.width / (10 * viewport.zoom));
				var visibleHeight_cm = (canvas.height / (10 * viewport.zoom));
				
				// Calcola il range minimo e massimo in coordinate mondo
				// Aggiungi un buffer molto generoso per assicurarsi di coprire completamente il canvas
				// anche quando è molto più grande o ha zoom diversi
				// Il buffer deve essere almeno pari alle dimensioni visibili per coprire tutto lo spazio
				var buffer_cm = Math.max(visibleWidth_cm, visibleHeight_cm, 20); // Almeno 20cm o la dimensione visibile maggiore
				var minX = centerWorld.x - visibleWidth_cm / 2 - buffer_cm;
				var maxX = centerWorld.x + visibleWidth_cm / 2 + buffer_cm;
				var minY = centerWorld.y - visibleHeight_cm / 2 - buffer_cm;
				var maxY = centerWorld.y + visibleHeight_cm / 2 + buffer_cm;
				
				// Linee principali ogni cm
				context.strokeStyle = "rgba(135, 206, 235, 0.5)";
				context.lineWidth = 1.0;
				
				// Ottieni le dimensioni effettive del canvas per il clipping
				var canvasWidth = canvas.width;
				var canvasHeight = canvas.height;
				
				// Usa direttamente minX/maxX con il buffer già calcolato
				var startX1 = Math.floor(minX);
				var endX1 = Math.ceil(maxX);
				
				// Assicurati che il range copra completamente il canvas
				// Estendi il range se necessario per coprire tutto lo spazio visibile
				var currentMinX = worldToScreen(startX1, 0).x;
				var currentMaxX = worldToScreen(endX1, 0).x;
				
				// Se il range non copre tutto il canvas, estendilo
				// Aggiungi un limite massimo di iterazioni per evitare loop infiniti
				var maxIterations = 100;
				var iterations = 0;
				while(currentMinX > -50 && startX1 > minX - 100 && iterations < maxIterations) {
					startX1--;
					currentMinX = worldToScreen(startX1, 0).x;
					iterations++;
				}
				iterations = 0;
				while(currentMaxX < canvasWidth + 50 && endX1 < maxX + 100 && iterations < maxIterations) {
					endX1++;
					currentMaxX = worldToScreen(endX1, 0).x;
					iterations++;
				}
				
				for(var i = startX1; i <= endX1; i += 1) {
					var x = worldToScreen(i, 0).x;
					// Disegna tutte le linee che attraversano il canvas (con margine generoso)
					// Il margine di 50px assicura che le linee vengano disegnate anche se leggermente fuori
					if(x >= -50 && x <= canvasWidth + 50) {
						context.beginPath();
						// Disegna le linee da 0 a canvasHeight per coprire tutto il canvas
						context.moveTo(x, 0);
						context.lineTo(x, canvasHeight);
						context.stroke();
					}
				}
				
				var startY1 = Math.floor(minY);
				var endY1 = Math.ceil(maxY);
				
				// Assicurati che il range copra completamente il canvas
				// Estendi il range se necessario per coprire tutto lo spazio visibile
				var currentMinY = worldToScreen(0, startY1).y;
				var currentMaxY = worldToScreen(0, endY1).y;
				
				// Se il range non copre tutto il canvas, estendilo
				// Aggiungi un limite massimo di iterazioni per evitare loop infiniti
				iterations = 0;
				while(currentMinY > -50 && startY1 > minY - 100 && iterations < maxIterations) {
					startY1--;
					currentMinY = worldToScreen(0, startY1).y;
					iterations++;
				}
				iterations = 0;
				while(currentMaxY < canvasHeight + 50 && endY1 < maxY + 100 && iterations < maxIterations) {
					endY1++;
					currentMaxY = worldToScreen(0, endY1).y;
					iterations++;
				}
				
				for(var i = startY1; i <= endY1; i += 1) {
					var y = worldToScreen(0, i).y;
					// Disegna tutte le linee che attraversano il canvas (con margine generoso)
					// Il margine di 50px assicura che le linee vengano disegnate anche se leggermente fuori
					if(y >= -50 && y <= canvasHeight + 50) {
						context.beginPath();
						// Disegna le linee da 0 a canvasWidth per coprire tutto il canvas
						context.moveTo(0, y);
						context.lineTo(canvasWidth, y);
						context.stroke();
					}
				}
				
				// Linee secondarie ogni mm
				context.strokeStyle = "rgba(135, 206, 235, 0.25)";
				context.lineWidth = 0.5;
				
				var startX_mm = Math.floor(startX1 * 10) / 10;
				var endX_mm = Math.ceil(endX1 * 10) / 10;
				for(var i = startX_mm; i <= endX_mm; i += 0.1) {
					if(Math.abs(i % 1) < 0.01) continue; // Salta le linee principali
					var x = worldToScreen(i, 0).x;
					if(x >= -50 && x <= canvasWidth + 50) {
						context.beginPath();
						context.moveTo(x, 0);
						context.lineTo(x, canvasHeight);
						context.stroke();
					}
				}
				
				var startY_mm = Math.floor(startY1 * 10) / 10;
				var endY_mm = Math.ceil(endY1 * 10) / 10;
				for(var i = startY_mm; i <= endY_mm; i += 0.1) {
					if(Math.abs(i % 1) < 0.01) continue; // Salta le linee principali
					var y = worldToScreen(0, i).y;
					if(y >= -50 && y <= canvasHeight + 50) {
						context.beginPath();
						context.moveTo(0, y);
						context.lineTo(canvasWidth, y);
						context.stroke();
					}
				}
			}
			
			// Disegna bordo workplane
			context.beginPath();
			context.strokeStyle = "#87CEEB";
			context.lineWidth = 2;
			context.setLineDash([]);
			context.moveTo(topLeft.x, topLeft.y);
			context.lineTo(topRight.x, topRight.y);
			context.lineTo(bottomRight.x, bottomRight.y);
			context.lineTo(bottomLeft.x, bottomLeft.y);
			context.closePath();
			context.stroke();
			
			// Disegna dimensioni sui bordi
			var unitText = "mm";
			var unitFontSize = 10;
			var unitColor = "#999";
			var unitOffset = 15;
			
			context.font = unitFontSize + "px Arial";
			context.fillStyle = unitColor;
			context.textAlign = "center";
			context.textBaseline = "middle";
			
			var widthValue = gridSize.w;
			var heightValue = gridSize.h;
			
			// Bordo superiore
			var topCenterX = topLeft.x + (topRight.x - topLeft.x) / 2;
			var topCenterY = topLeft.y - unitOffset;
			context.fillText(widthValue + " " + unitText, topCenterX, topCenterY);
			
			// Bordo inferiore
			var bottomCenterX = bottomLeft.x + (bottomRight.x - bottomLeft.x) / 2;
			var bottomCenterY = bottomLeft.y + unitOffset;
			context.fillText(widthValue + " " + unitText, bottomCenterX, bottomCenterY);
			
			// Bordo sinistro
			context.save();
			var leftCenterX = topLeft.x - unitOffset;
			var leftCenterY = topLeft.y + (bottomLeft.y - topLeft.y) / 2;
			context.translate(leftCenterX, leftCenterY);
			context.rotate(-Math.PI / 2);
			context.fillText(heightValue + " " + unitText, 0, 0);
			context.restore();
			
			// Bordo destro
			context.save();
			var rightCenterX = topRight.x + unitOffset;
			var rightCenterY = topRight.y + (bottomRight.y - topRight.y) / 2;
			context.translate(rightCenterX, rightCenterY);
			context.rotate(Math.PI / 2);
			context.fillText(heightValue + " " + unitText, 0, 0);
			context.restore();
			
			// Disegni personalizzati (es. linea centrale per lathe)
			if(customDraw.centerLine) {
				var centerX = canvas.width / 2;
				context.strokeStyle = "#999";
				context.lineWidth = 1;
				context.setLineDash([5, 5]);
				context.beginPath();
				context.moveTo(centerX, topLeft.y);
				context.lineTo(centerX, bottomLeft.y);
				context.stroke();
				context.setLineDash([]);
			}
		}
		
		/**
		 * Ridisegna tutto il canvas
		 */
		function redraw() {
			if(!context || !canvas) return;
			
			// Pulisci tutto il canvas
			context.clearRect(0, 0, canvas.width, canvas.height);
			
			// Salva il contesto per applicare il clipping ai bordi del canvas
			context.save();
			
			// Applica clipping ai bordi esatti del canvas per evitare che le linee sbordino
			context.beginPath();
			context.rect(0, 0, canvas.width, canvas.height);
			context.clip();
			
			drawWorkplane();
			
			// Ripristina il contesto (rimuove il clipping)
			context.restore();
			
			// Chiama callback per disegno personalizzato
			onRedraw(context, {
				screenToWorld: screenToWorld,
				worldToScreen: worldToScreen,
				viewport: viewport
			});
		}
		
		/**
		 * Zoom programmatico
		 */
		function zoom(direction) {
			var zoomFactor = 1.2;
			var centerX = canvas.width / 2;
			var centerY = canvas.height / 2;
			var worldBeforeZoom = screenToWorld(centerX, centerY);
			
			if(direction === '+') {
				viewport.zoom *= zoomFactor;
			} else if(direction === '-') {
				viewport.zoom /= zoomFactor;
			}
			
			viewport.zoom = Math.max(viewport.minZoom, Math.min(viewport.maxZoom, viewport.zoom));
			
			var worldAfterZoom = screenToWorld(centerX, centerY);
			viewport.offsetX += (worldBeforeZoom.x - worldAfterZoom.x);
			viewport.offsetY += (worldBeforeZoom.y - worldAfterZoom.y);
			
			redraw();
		}
		
		/**
		 * Reset viewport
		 */
		function resetViewport() {
			viewport.zoom = options.viewport && options.viewport.zoom ? options.viewport.zoom : 4.0;
			viewport.offsetX = 0;
			viewport.offsetY = 0;
			viewport.panning = false;
			redraw();
		}
		
		// Variabile per debounce del resize
		var resizeTimeout = null;
		
		/**
		 * Ridimensiona il canvas mantenendo le proporzioni della griglia
		 * Mantiene lo stesso zoom e il centro del canvas visibile rimane lo stesso punto nel mondo
		 * Quando il canvas si allarga, mostra più area mantenendo lo stesso zoom
		 * Quando il canvas si restringe, "croppa" la vista mantenendo lo stesso zoom
		 */
		function resizeCanvas() {
			if(!canvas || !$canvasContainer) return;
			
			// Debounce per evitare troppi resize durante il ridimensionamento della finestra
			if(resizeTimeout) {
				clearTimeout(resizeTimeout);
			}
			
			resizeTimeout = setTimeout(function() {
				// Usa requestAnimationFrame per assicurarsi che il container abbia le dimensioni corrette
				requestAnimationFrame(function() {
					if(!canvas || !$canvasContainer) return;
					
					// Ottieni le nuove dimensioni del container in modo accurato
					// Usa getBoundingClientRect per ottenere le dimensioni effettive considerando padding/border
					var containerRect = $canvasContainer[0].getBoundingClientRect();
					var newWidth = Math.floor(containerRect.width);
					var newHeight = Math.floor(containerRect.height);
					
					// Fallback a width()/height() se getBoundingClientRect non è disponibile o restituisce valori non validi
					if(newWidth <= 0 || newHeight <= 0 || isNaN(newWidth) || isNaN(newHeight)) {
						var jqWidth = $canvasContainer.width();
						var jqHeight = $canvasContainer.height();
						if(jqWidth > 0 && jqHeight > 0) {
							newWidth = Math.floor(jqWidth);
							newHeight = Math.floor(jqHeight);
						}
					}
					
					// Evita dimensioni zero o invalide
					if(newWidth <= 0 || newHeight <= 0 || isNaN(newWidth) || isNaN(newHeight)) {
						return;
					}
					
					// Se le dimensioni non sono cambiate (con tolleranza di 1px per arrotondamenti), non fare nulla
					if(Math.abs(canvas.width - newWidth) <= 1 && Math.abs(canvas.height - newHeight) <= 1) {
						return;
					}
					
					// Aggiorna le dimensioni del canvas
					// IMPORTANTE: quando cambiamo width/height, il context 2D viene resettato
					// (tutto il contenuto viene cancellato), ma l'oggetto context rimane valido
					// Non serve riottenere il context, ma dobbiamo ridisegnare tutto
					canvas.width = newWidth;
					canvas.height = newHeight;
					canvas.setAttribute('width', newWidth);
					canvas.setAttribute('height', newHeight);
					
					// Assicurati che le dimensioni CSS corrispondano esattamente alle dimensioni effettive del canvas
					// Questo previene lo "stretching" del canvas da parte del CSS
					canvas.style.width = newWidth + 'px';
					canvas.style.height = newHeight + 'px';
					canvas.style.maxWidth = 'none';
					canvas.style.maxHeight = 'none';
					canvas.style.minWidth = '0';
					canvas.style.minHeight = '0';
					canvas.style.boxSizing = 'border-box';
					canvas.style.display = 'block';
					
					// Il sistema di coordinate si basa su canvas.width/2 e canvas.height/2
					// Quando cambiano le dimensioni, il centro in pixel cambia, ma in coordinate mondo
					// rimane lo stesso perché le funzioni screenToWorld/worldToScreen usano
					// sempre canvas.width/2 e canvas.height/2 come riferimento
					
					// Non dobbiamo modificare gli offset - il sistema si adatta automaticamente
					// Mantenendo lo stesso zoom, vedremo più area se il canvas è più grande,
					// e meno area se il canvas è più piccolo
					
					// Ridisegna con le nuove dimensioni
					// La griglia manterrà le stesse proporzioni perché lo zoom è lo stesso
					redraw();
				});
			}, 16); // ~60fps, debounce di ~16ms
		}
		
		// API pubblica
		return {
			init: init,
			redraw: redraw,
			screenToWorld: screenToWorld,
			worldToScreen: worldToScreen,
			zoom: zoom,
			resetViewport: resetViewport,
			resizeCanvas: resizeCanvas,
			getViewport: function() { return viewport; },
			getCanvas: function() { return canvas; },
			getContext: function() { return context; },
			setGridSize: function(size) {
				gridSize = size;
				redraw();
			}
		};
	};
})();

