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

/**
 * Spline Lathe Mode - Modalità rivoluzione per Spline
 * 
 * Questo file contiene il codice per la modalità 'lathe' (rivoluzione) dello strumento Spline.
 * Attualmente non è utilizzato, ma è stato separato per essere riutilizzato in futuro.
 * 
 * Per utilizzare questa modalità:
 * 1. Aggiungi 'mode : "lathe"' ai parametri dello spline controller
 * 2. Includi questo file nell'index.html
 * 3. Modifica createGeometryFromPath() per chiamare createLatheGeometryFromSpline() quando mode === 'lathe'
 */

/**
 * Crea una geometria LatheGeometry da un tracciato spline
 * 
 * @param {Array} vertices - Array di vertici del tracciato spline
 * @param {Number} segments - Numero di segmenti per la rotazione (default: 32)
 * @param {Boolean} closedPath - Se true, il tracciato è chiuso
 * @returns {THREE.Geometry} Geometria LatheGeometry o null se non valida
 */
function createLatheGeometryFromSpline(vertices, segments, closedPath) {
	if(!vertices || vertices.length < 2){
		return null;
	}
	
	// Converte i vertici in punti per LatheGeometry
	// Per spline, i vertici possono essere lineari o bezier
	// Per lathe, abbiamo bisogno di punti discreti lungo il tracciato
	var points = [];
	
	// Funzione helper per ottenere punti lungo il tracciato
	var getPointsAlongPath = function(vertices, closedPath, numPoints) {
		var points = [];
		var totalLength = 0;
		var segmentLengths = [];
		
		// Calcola la lunghezza totale del tracciato
		for(var i = 0; i < vertices.length; i++){
			var v1 = vertices[i];
			var v2 = vertices[(i + 1) % vertices.length];
			
			if(i === vertices.length - 1 && !closedPath){
				break;
			}
			
			var length = Math.sqrt(Math.pow(v2.x - v1.x, 2) + Math.pow(v2.y - v1.y, 2));
			segmentLengths.push(length);
			totalLength += length;
		}
		
		// Genera punti equidistanti lungo il tracciato
		var step = totalLength / numPoints;
		var currentLength = 0;
		var segmentIndex = 0;
		var segmentProgress = 0;
		
		for(var p = 0; p < numPoints; p++){
			var targetLength = p * step;
			
			// Trova il segmento corrispondente
			while(segmentIndex < segmentLengths.length && currentLength + segmentLengths[segmentIndex] < targetLength){
				currentLength += segmentLengths[segmentIndex];
				segmentIndex++;
				segmentProgress = 0;
			}
			
			if(segmentIndex >= vertices.length){
				break;
			}
			
			var v1 = vertices[segmentIndex];
			var v2 = vertices[(segmentIndex + 1) % vertices.length];
			
			if(segmentIndex === vertices.length - 1 && !closedPath){
				points.push({x: v2.x, y: v2.y});
				break;
			}
			
			// Calcola il punto lungo il segmento
			segmentProgress = (targetLength - currentLength) / segmentLengths[segmentIndex];
			
			// Interpola linearmente (per semplicità - in futuro si potrebbe supportare bezier)
			var x = v1.x + (v2.x - v1.x) * segmentProgress;
			var y = v1.y + (v2.y - v1.y) * segmentProgress;
			
			points.push({x: x, y: y});
		}
		
		return points;
	};
	
	// Genera punti lungo il tracciato (usa almeno 50 punti per una buona approssimazione)
	var numPoints = Math.max(50, vertices.length * 2);
	var pathPoints = getPointsAlongPath(vertices, closedPath, numPoints);
	
	if(pathPoints.length < 2){
		return null;
	}
	
	// I punti sono già in coordinate mondo (cm), convertili in mm per LatheGeometry
	var lathePoints = [];
	for(var i = 0; i < pathPoints.length; i++){
		// Converti da cm a mm (moltiplica per 10) e inverti Y (come nel sistema originale)
		var x_mm = pathPoints[i].x * 10;
		var y_mm = -pathPoints[i].y * 10; // Inverti Y per lathe
		
		// Per LatheGeometry: X è la distanza dall'asse Y (raggio), Y è l'altezza
		// Usiamo il valore assoluto di X per evitare profili che attraversano l'asse
		lathePoints.push(new THREE.Vector2(Math.abs(x_mm), y_mm));
	}
	
	// Crea LatheGeometry
	var geometry = new THREE.LatheGeometry(lathePoints, segments || 32);
	return geometry;
}

