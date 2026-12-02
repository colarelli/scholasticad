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

THREE.EdgesWireframe = function(object,color,lineWidth){
	this.object = object;
	
	var color = (typeof(color) == "undefined")?new THREE.Color( 0x414142 ):color;
	var lineWidth = (typeof(lineWidth) == "undefined")?1:lineWidth;
	var baseLineWidth = 2.00;
	var edgeThresholdAngle = 28;
	var weldTolerance = 1e-3;

	function toGeometry(sourceGeometry){
		if(!sourceGeometry){
			return null;
		}
		if(sourceGeometry.isGeometry){
			// Only positions and triangle incidence participate in outline extraction.
			// Inputs are read-only: weldGeometry replaces both arrays with independent
			// vertices/faces before computing normals on the temporary geometry.
			var derived = new THREE.Geometry();
			derived.vertices = sourceGeometry.vertices.slice();
			derived.faces = sourceGeometry.faces;
			return derived;
		}
		if(sourceGeometry.isBufferGeometry){
			return new THREE.Geometry().fromBufferGeometry(sourceGeometry);
		}
		return null;
	}

	function weldGeometry(geometry, tolerance){
		if(!geometry || !geometry.vertices || !geometry.faces){
			return geometry;
		}

		var invTol = 1 / Math.max(tolerance || weldTolerance, 1e-9);
		var verticesMap = {};
		var unique = [];
		var changes = new Array(geometry.vertices.length);

		for(var i = 0; i < geometry.vertices.length; i++){
			var v = geometry.vertices[i];
			var key = Math.round(v.x * invTol) + "_" + Math.round(v.y * invTol) + "_" + Math.round(v.z * invTol);
			if(verticesMap[key] === undefined){
				verticesMap[key] = unique.length;
				unique.push(v.clone());
			}
			changes[i] = verticesMap[key];
		}

		var faces = [];
		for(var f = 0; f < geometry.faces.length; f++){
			var face = geometry.faces[f];
			var a = changes[face.a];
			var b = changes[face.b];
			var c = changes[face.c];
			if(a === b || b === c || c === a){
				continue;
			}
			faces.push(new THREE.Face3(a, b, c));
		}

		geometry.vertices = unique;
		geometry.faces = faces;
		geometry.computeFaceNormals();
		// Edge classification consumes face normals only. This temporary geometry
		// is disposed after emitting line positions; vertex normals have no consumer.
		return geometry;
	}

	function buildCleanLineSegmentsGeometry(sourceGeometry){
		var cleanGeometry = toGeometry(sourceGeometry);
		var lineGeometry = new THREE.LineSegmentsGeometry();
		if(!cleanGeometry){
			return lineGeometry.setPositions([]);
		}

		cleanGeometry = weldGeometry(cleanGeometry, weldTolerance);
		var thresholdDot = Math.cos(THREE.Math.degToRad(edgeThresholdAngle));
		var edgeMap = new Map();
		var vertexCount = cleanGeometry.vertices.length;
		// Exact integer pair identity; retain string keys if packing would exceed
		// JavaScript's safe integer range. Map preserves first-incidence order.
		var numericEdgeKeys = Number.isSafeInteger(vertexCount * vertexCount);

		function addEdge(a, b, normal){
			var min = Math.min(a, b);
			var max = Math.max(a, b);
			var key = numericEdgeKeys ? min * vertexCount + max : min + "_" + max;
			var edge = edgeMap.get(key);
			if(!edge){
				edge = {
					a: min,
					b: max,
					normals: []
				};
				edgeMap.set(key, edge);
			}
			// Welded face normals are independent and immutable during extraction.
			edge.normals.push(normal);
		}

		for(var i = 0; i < cleanGeometry.faces.length; i++){
			var face = cleanGeometry.faces[i];
			var n = face.normal;
			addEdge(face.a, face.b, n);
			addEdge(face.b, face.c, n);
			addEdge(face.c, face.a, n);
		}

		var positions = [];
		for(var edge of edgeMap.values()){
			var normals = edge.normals;
			// Filtra segmenti "interni" da triangolazioni planari: servono almeno 2 facce.
			if(!normals || normals.length < 2){
				continue;
			}

			var isSharp = false;
			if(normals.length === 2){
				isSharp = normals[0].dot(normals[1]) <= thresholdDot;
			}else{
				for(var n0 = 0; n0 < normals.length && !isSharp; n0++){
					for(var n1 = n0 + 1; n1 < normals.length; n1++){
						if(normals[n0].dot(normals[n1]) <= thresholdDot){
							isSharp = true;
							break;
						}
					}
				}
			}

			if(!isSharp){
				continue;
			}

			var va = cleanGeometry.vertices[edge.a];
			var vb = cleanGeometry.vertices[edge.b];
			positions.push(va.x, va.y, va.z, vb.x, vb.y, vb.z);
		}

		if(typeof cleanGeometry.dispose === "function"){
			cleanGeometry.dispose();
		}
		return lineGeometry.setPositions(positions);
	}

	var material = new THREE.LineMaterial( {
		color: color,
		// Line2 in screen space: aumentando linewidth il bordo si allarga
		// visivamente sia verso l'esterno che verso l'interno del solido.
		linewidth: baseLineWidth * lineWidth,
		visible: true,
		side:THREE.DoubleSide,
		transparent: true,
		opacity: 0.1,
		depthTest: true,
		depthWrite: false
	} );
	if(material.resolution && typeof material.resolution.set === "function"){
		material.resolution.set(window.innerWidth, window.innerHeight);
	}
	var scope = this;

	var geometry = buildCleanLineSegmentsGeometry(scope.object.geometry);
	
	THREE.Line2.call( this, geometry, material );
	
	this.type = "EdgesWireframe";
	this.name = scope.object.name+"-edgesWireframe";
	var requestedVisible = true;
	Object.defineProperty(this, "visible", {
		configurable: true,
		enumerable: true,
		get: function(){
			if(!requestedVisible){
				return false;
			}
			// The outline is a scene sibling, so renderer visibility inheritance
			// must also follow the source mesh and its current ancestors.
			for(var owner = scope.object; owner; owner = owner.parent){
				if(owner.visible === false){
					return false;
				}
				if(owner.type === "Scene"){
					return true;
				}
			}
			return false;
		},
		set: function(value){
			requestedVisible = value;
		}
	});
	this.computeLineDistances();
	var disposed = false;

	function replaceGeometry(geometry){
		var previousGeometry = scope.geometry;
		scope.geometry = geometry;
		previousGeometry.dispose();
	}

	this.dispose = function(){
		if(disposed) return;
		disposed = true;
		this.geometry.dispose();
		this.material.dispose();
	};

	// Property edits rebuild from the mesh's local geometry, without applying
	// the selection group's temporary rotation or scale.
	this.rebuildGeometry = function(){
		if(disposed) return;
		replaceGeometry(buildCleanLineSegmentsGeometry(scope.object.geometry));
		this.computeLineDistances();
		this.position.copy(scope.object.position);
	};
	
	var objectPos = scope.object.position.clone();
	this.position.copy(scope.object.position.clone());
	
	this.update = function(mode){
		if(disposed) return;
		if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(scope.object)){
			THREE.ScholastiCADExactGeometryProxy.syncLinePose(scope,scope.object);return;
		}
		var obj = scope.object.clone();
		
		switch(mode){
			default:
			case "rotate":
			case "scale":
				var wf = buildCleanLineSegmentsGeometry(scope.object.geometry);

				/*var wf = new THREE.WireframeGeometry( new THREE.Geometry() );
				wf.fromGeometry(scope.object.geometry);*/
				
				//applico la trasformazione del gruppo al wireframe
				var rotationMatrix = new THREE.Matrix4();
				var quaternion = new THREE.Quaternion(); 		//quaterna di base
				var translation = new THREE.Vector3(0,0,0);     //traslazione di base
				var scale = scope.object.parent.scale.clone();  //setto la scala a seconda della scala della mesh
				
				//setto la quaterna a seconda della rotazione della mesh
				quaternion.setFromEuler(scope.object.parent.rotation.clone());
				
				//compongo la matrice ed aggiornaro il wireframe
				rotationMatrix.compose(translation,quaternion,scale);
				wf.applyMatrix( rotationMatrix );
				
				//sostituisco la geometria
				replaceGeometry(wf);
				
			case "translate":
				//aggiorno la posizione del wireframe
				var posClone = scope.object.position.clone();
				var parentPosClone = scope.object.parent.position.clone();
				
				if(scope.object.parent.type == "SelectionGroup"){
					obj.applyMatrix( scope.object.parent.matrixWorld );
				}
				scope.position.copy(obj.position.clone());
				break;
		}
	}
}


THREE.EdgesWireframe.prototype = Object.create( THREE.Line2.prototype );
THREE.EdgesWireframe.prototype.constructor = THREE.EdgesWireframe;
