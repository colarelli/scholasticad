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

THREE.SelectionGroup = function () {
	var geometry = new THREE.BoxGeometry(0.1,0.1,0.1);
	var material = new THREE.MeshPhongMaterial( { color: new THREE.Color("rgb(255,255,255)"), visible:false,transparent:true,opacity:0} );
	
	
	this.toAdd = [];
	this.sizes = new THREE.Vector3();
	this.bb = new THREE.Box3(new THREE.Vector3(),new THREE.Vector3());	
	
	THREE.Mesh.call(this,geometry,material);
	
	this.name = "selection-group";
	this.type = "SelectionGroup";
	this.rawTransform = {
		"scale" : new THREE.Vector3(1,1,1),
		"rotation" : new THREE.Euler(0,0,0,'XYZ'),
		"translation" : new THREE.Vector3(0,0,0)
	};
}

THREE.SelectionGroup.prototype = Object.create( THREE.Mesh.prototype );
THREE.SelectionGroup.prototype.constructor = THREE.SelectionGroup;

THREE.SelectionGroup.prototype.addObjects = function(objects){
	
	for(var o=0;o<objects.length;o++){
		// A replica follows its original, which puts it in place: inside the group with it, it would move twice.
		if(objects[o].replicaOf && objects.some(function(other){ return other.name === objects[o].replicaOf; })) continue;
		//se è un modifier aggiungo la posizione del padre
		if(this.isModifier(objects[o])){
			objects[o].position.add(objects[o].parent.position.clone());
		}
		//console.log(this.boundingSphere);
		//console.log(points);

		this.add(objects[o]);	
	}
	this.computeBB();
	$rootScp.$broadcast("objectsSelected");
}

THREE.SelectionGroup.prototype.addObjectsWithWorldAnchor = function(objects, worldAnchor){
	if(!objects || objects.length === 0 || !worldAnchor){
		this.addObjects(objects || []);
		return;
	}

	var savedWorld = [];
	var aggregate = new THREE.Box3(
		new THREE.Vector3(),
		new THREE.Vector3()
	);
	var initialized = false;

	for(var o = 0; o < objects.length; o++){
		var object = objects[o];
		if(!object){
			continue;
		}
		if(this.isModifier(object)){
			object.position.add(object.parent.position.clone());
		}
		if(object.updateMatrix){
			object.updateMatrix();
		}
		if(object.updateMatrixWorld){
			object.updateMatrixWorld(true);
		}
		var worldMatrix = object.matrixWorld ? object.matrixWorld.clone() : object.matrix.clone();
		var worldBox = null;
		if(object.geometry && typeof object.geometry.computeBoundingBox === "function"){
			object.geometry.computeBoundingBox();
			if(object.geometry.boundingBox){
				worldBox = object.geometry.boundingBox.clone();
				worldBox.applyMatrix4(worldMatrix);
			}
		}
		if(!worldBox){
			worldBox = new THREE.Box3().setFromObject(object);
		}
		if(worldBox && isFinite(worldBox.min.x) && isFinite(worldBox.max.x)){
			if(!initialized){
				aggregate.copy(worldBox);
				initialized = true;
			}else{
				aggregate.union(worldBox);
			}
		}
		savedWorld.push({
			object: object,
			matrix: worldMatrix
		});
		this.add(object);
	}

	if(savedWorld.length === 0 || !initialized){
		this.computeBB();
		$rootScp.$broadcast("objectsSelected");
		return;
	}

	var size = new THREE.Vector3(
		2 * Math.max(Math.abs(worldAnchor.x - aggregate.min.x), Math.abs(worldAnchor.x - aggregate.max.x)),
		2 * Math.max(Math.abs(worldAnchor.y - aggregate.min.y), Math.abs(worldAnchor.y - aggregate.max.y)),
		2 * Math.max(Math.abs(worldAnchor.z - aggregate.min.z), Math.abs(worldAnchor.z - aggregate.max.z))
	);
	size.x = Math.max(size.x, 0.1);
	size.y = Math.max(size.y, 0.1);
	size.z = Math.max(size.z, 0.1);

	this.bb = new THREE.Box3(
		new THREE.Vector3(worldAnchor.x - size.x / 2, worldAnchor.y - size.y / 2, worldAnchor.z - size.z / 2),
		new THREE.Vector3(worldAnchor.x + size.x / 2, worldAnchor.y + size.y / 2, worldAnchor.z + size.z / 2)
	);
	this.sizes = size.clone();

	this.geometry.dispose();
	this.geometry = new THREE.BoxGeometry(2, 2, 2);
	// Bounds belong to the selected solids, not the Float32 helper constructor.
	this.geometry.scale(size.x / 2, size.y / 2, size.z / 2);
	this.geometry.parameters.width = size.x;
	this.geometry.parameters.height = size.y;
	this.geometry.parameters.depth = size.z;
	this.geometry.computeBoundingBox();
	this.geometry.computeBoundingSphere();
	this.position.copy(worldAnchor);
	this.rotation.copy(new THREE.Euler(0,0,0,"XYZ"));
	this.scale.copy(new THREE.Vector3(1,1,1));
	this.updateMatrix();
	this.updateMatrixWorld(true);

	var inverseGroup = new THREE.Matrix4().getInverse(this.matrixWorld);
	for(var s = 0; s < savedWorld.length; s++){
		var child = savedWorld[s].object;
		var localMatrix = new THREE.Matrix4().multiplyMatrices(inverseGroup, savedWorld[s].matrix);
		var localPosition = new THREE.Vector3();
		var localQuaternion = new THREE.Quaternion();
		var localScale = new THREE.Vector3();
		localMatrix.decompose(localPosition, localQuaternion, localScale);
		child.position.copy(localPosition);
		child.quaternion.copy(localQuaternion);
		child.scale.copy(localScale);
		child.rotation.setFromQuaternion(localQuaternion, "XYZ");
		child.updateMatrix();
		child.updateMatrixWorld(true);
	}

	$rootScp.$broadcast("objectsSelected");
}
 
THREE.SelectionGroup.prototype.applyTransformation = function(object){
	// Exact coordinates remain local: flush preserves external Object3D pose.
	if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(object)){
		object.updateMatrix(); return object;
	}
	
	var scopeRotation = this.rotation.clone();
	var scopeScale = this.scale.clone();
	
	//applico la trasformazione
	var rotationMatrix = new THREE.Matrix4();
		
	//quaterna di base
	var quaternion = new THREE.Quaternion();
	
	//traslazione di base
	var translation = new THREE.Vector3(0,0,0);
	
	//setto la scala a seconda della scala della mesh
	var scale = object.scale.clone();
	
	//setto la quaterna a seconda della rotazione della mesh
	//quaternion.setFromEuler(object.rotation.clone());
	quaternion = object.quaternion.clone();

	//compongo la matrice ed aggiornaro la mesh
	rotationMatrix.compose(translation,quaternion,scale);

	object.updateMatrix();
	if(rotationMatrix.equals(new THREE.Matrix4())) return object;
	object.geometry.applyMatrix( rotationMatrix );

	var prevPos = object.position.clone();
	

	object.geometry.computeBoundingBox();

	var diff = new THREE.Vector3();
	object.geometry.boundingBox.getCenter(diff).negate();
	object.geometry.computeBoundingSphere();	

	//object.geometry.center();	
	//object.geometry.translate(diff.x,diff.y,diff.z);
	
	
	// The shape has just changed: every change is recorded, also one equal to the last.
	object.transformations.push(rotationMatrix);
	
	var scope = this;
	
	this.propagateTransformation(object,scopeScale,object.quaternion);

	//resetto rotazione e scala ai valori di default
	object.rotation.set( 0, 0, 0 );
	object.scale.set( 1, 1, 1 );
	object.updateMatrix(); 
	
	if(object.replicaMaster){
		$rootScp.$broadcast("applyToReplicas",{
			master : object,
			name : object.name,
			transform : {
				scale : scopeScale,
				rotation : scopeRotation
			}
		});
	}
	
	return object;
}

THREE.SelectionGroup.prototype.propagateTransformation = function(object,scale,rotation){
	if(THREE.MeasurementCalibration && THREE.MeasurementCalibration.hasNonUnitScale(scale) &&
		THREE.MeasurementCalibration.protects(object)) return;
	// A selection/Settings round trip with no rotation or scale must not bake
	// or reset source operands' existing local transforms and provenance.
	if(scale.x === 1 && scale.y === 1 && scale.z === 1 &&
		rotation.x === 0 && rotation.y === 0 && rotation.z === 0 && rotation.w === 1){
		return;
	}
	var scope = this;
	object.traverse(function(child){
		if(!scope.isModifier(child)){
			if(child.name != object.name){
				// Inizializza rawTransform se non esiste
				if(!child.rawTransform){
					child.rawTransform = {
						rotation: new THREE.Euler(0,0,0,"XYZ"),
						scale: new THREE.Vector3(1,1,1),
						translation: child.position ? child.position.clone() : new THREE.Vector3(0,0,0)
					};
				}

				var objectRotation = {
					x : new THREE.Euler().setFromQuaternion(rotation,"XZY").x,
					y : new THREE.Euler().setFromQuaternion(rotation,"YXZ").y,
					z : new THREE.Euler().setFromQuaternion(rotation,"ZXY").z,
				}

				child.rawTransform.rotation.copy(new THREE.Euler(
					child.rawTransform.rotation.x + objectRotation.x,
					child.rawTransform.rotation.y + objectRotation.y,
					child.rawTransform.rotation.z + objectRotation.z,
					"XYZ"
				));
					
				child.rawTransform.scale.copy(new THREE.Vector3(
					child.rawTransform.scale.x * scale.x,
					child.rawTransform.scale.y * scale.y,
					child.rawTransform.scale.z * scale.z
				));
				//applico la trasformazione
				var rotationMatrix = new THREE.Matrix4();
					
				//quaterna di base
				var quaternion = rotation.clone();
				
				//traslazione di base
				var translation = new THREE.Vector3(0,0,0);
				
				//setto la quaterna a seconda della rotazione della mesh
				//quaternion.setFromEuler(rotation);
				
				
			
				//compongo la matrice ed aggiornaro la mesh
				rotationMatrix.compose(translation,quaternion,scale);
				child.updateMatrix();
				child.geometry.applyMatrix( rotationMatrix );

				// Parametric operands are rebuilt from their recipe and these baked transforms.
				if(!Array.isArray(child.transformations)) child.transformations = [];
				child.transformations.push(rotationMatrix);

				// Transform the child offset in the same order as its vertices.
				child.position.applyMatrix4(rotationMatrix);
				
				child.rawTransform.translation.copy(child.position.clone());
				
				//resetto rotazione e scala ai valori di default
				child.rotation.set( 0, 0, 0 );
				child.scale.set( 1, 1, 1 );
				child.updateMatrix(); 
			}
		}
	});
}

THREE.SelectionGroup.prototype.computeBB = function(){
	var axes = ["x","y","z"];
	var bb = new THREE.Box3(
		new THREE.Vector3(),
		new THREE.Vector3()
	);
	var initialized = {
		min : {
			x : false,
			y : false,
			z : false
		},
		max : {
			x : false,
			y : false,
			z : false
		}
	}
	
	if(this.children.length > 0){
		//calcolo lo spazio che ingombrano le figure selezionate
		for(var c = 0; c<this.children.length ; c++){

			var realMesh = this.children[c].clone();
			for(var rc = 0; rc<realMesh.children.length ; rc++){
				var child = realMesh.children[rc];
				if(typeof(child) != "undefined" && this.isModifier(child)){
					realMesh.remove(child);
				}
			}

			realMesh.geometry.computeBoundingBox();

			var workableBox = realMesh.geometry.boundingBox.clone();

			workableBox.applyMatrix4(realMesh.matrixWorld);

			var diff = new THREE.Vector3();
			realMesh.geometry.boundingBox.getCenter(diff).negate();

			//realMesh.translate(diff.x,diff.y,diff.z);
			realMesh.translateOnAxis(new THREE.Vector3(1,0,0),diff.x);
			realMesh.translateOnAxis(new THREE.Vector3(0,1,0),diff.y);
			realMesh.translateOnAxis(new THREE.Vector3(0,0,1),diff.z);

			

			//se è un modifier non calcolarne l'ingombro
			if(this.isModifier(realMesh)){
				var bbCenter = new THREE.Vector3();
				workableBox.clone().getCenter(bbCenter);
				workableBox.min.copy(bbCenter);
				workableBox.max.copy(bbCenter);
			}

			
			
			for(var a=0;a<axes.length;a++){
				var axis = axes[a];
				
				if(!initialized["min"][axis]){
					bb["min"][axis] = workableBox["min"][axis];
					initialized["min"][axis] = true;
				}else{
					bb["min"][axis] = Math.min(bb["min"][axis],workableBox["min"][axis]);	
				}
				
				if(!initialized["max"][axis]){
					bb["max"][axis] = workableBox["max"][axis];
					initialized["max"][axis] = true;
				}else{
					bb["max"][axis] = Math.max(bb["max"][axis],workableBox["max"][axis]);
				}
			}
		}
		this.bb = bb.clone();

		
		var sizes = bb.max.sub(bb.min);
		var center = new THREE.Vector3(
			bb.min.x + sizes.x/2,
			bb.min.y + sizes.y/2,
			bb.min.z + sizes.z/2
		);
		
		this.sizes = sizes.clone();
		
		//aggiorno le dimensioni del box di selezione
		this.geometry.dispose();
		this.geometry = new THREE.BoxGeometry(2, 2, 2);
	// Bounds belong to the selected solids, not the Float32 helper constructor.
	this.geometry.scale(sizes.x / 2, sizes.y / 2, sizes.z / 2);
	this.geometry.parameters.width = sizes.x;
	this.geometry.parameters.height = sizes.y;
	this.geometry.parameters.depth = sizes.z;
		this.geometry.computeBoundingBox();
		this.geometry.computeBoundingSphere();
		this.position.copy(center);
		this.updateMatrixWorld();
		
		//aggiorno le posizioni degli oggetti selezionati relativamente al box di selezione
		for(var c = 0; c<this.children.length ; c++){
			//calcolo la posizione relativa dell'oggetto
			this.children[c].applyMatrix( new THREE.Matrix4().getInverse( this.matrixWorld ) );
		}
		
		
	}else{
		this.reset();
	}
}

THREE.SelectionGroup.prototype.deselect = function(obj){
	this.rejectProtectedScale();
	for(var c = this.children.length ; c > 0 ; c--){
		
		var object = this.children[c-1];
		if(object.name == obj.name){
			//riporto l'oggetto nella sua posizione originale
			object.applyMatrix( this.matrixWorld );
			this.remove(object);
			
			//reinserisco l'oggetto nella scena
			$rootScp.$broadcast("addObject",{
				object : object,
				transform : this.rawTransform
			});
		}
	}
	
	this.reset();
	$rootScp.$broadcast("objectsSelected");
}

THREE.SelectionGroup.prototype.erase = function(){
	for(var c = this.children.length ; c > 0 ; c--){
		var object = this.children[c-1];
		this.remove(object);
	}
	
	this.reset();
	$rootScp.$broadcast("objectsSelected");
}

THREE.SelectionGroup.prototype.rejectProtectedScale = function(){
	// Reject a late scale request before changing any member of the selection.
	if(THREE.MeasurementCalibration && this.children.some(THREE.MeasurementCalibration.protects, THREE.MeasurementCalibration) &&
		(THREE.MeasurementCalibration.hasNonUnitScale(this.scale) ||
			THREE.MeasurementCalibration.hasNonUnitScale(this.rawTransform.scale))){
		this.scale.set(1,1,1);
		this.rawTransform.scale.set(1,1,1);
		this.updateMatrixWorld(true);
	}

};

THREE.SelectionGroup.prototype.flush = function(){
	this.rejectProtectedScale();

	for(var c = this.children.length ; c > 0 ; c--){
		
		var object = this.children[c-1];
		object.geometry.computeBoundingBox();
		object.geometry.computeBoundingSphere();
		//object.geometry.center();

		//riporto l'oggetto nella sua posizione originale
		object.applyMatrix( this.matrixWorld );
		this.remove(object);
		var preserveGeometryNormals = object.quaternion.equals(new THREE.Quaternion()) &&
			object.scale.equals(new THREE.Vector3(1,1,1));

		//reinserisco l'oggetto nella scena
		if(this.isModifier(object)){
			var rawTransform = {
				rotation : new THREE.Euler(0,0,0,"XYZ"),
				scale : new THREE.Vector3(1,1,1),
				translation : new THREE.Vector3(0,0,0)
			};
		}else{
			object = this.applyTransformation(object);

			var objectRotation = {
				x : new THREE.Euler().setFromQuaternion(this.quaternion.clone(),"XZY").x,
				y : new THREE.Euler().setFromQuaternion(this.quaternion.clone(),"YXZ").y,
				z : new THREE.Euler().setFromQuaternion(this.quaternion.clone(),"ZXY").z,
			}
			
			var rawTransform = {
				rotation : preserveGeometryNormals ? object.rawTransform.rotation.clone() : new THREE.Euler(
					object.rawTransform.rotation.x + objectRotation.x,
					object.rawTransform.rotation.y + objectRotation.y,
					object.rawTransform.rotation.z + objectRotation.z,
					"XYZ"
				),
				scale : object.rawTransform.scale.clone(),
				translation : object.position.clone()
			};
		}
		
		$rootScp.$broadcast("addObject",{
			object : object,
			transform : rawTransform,
			preserveGeometryNormals : preserveGeometryNormals
		});
	}
	
	this.reset();
	$rootScp.$broadcast("objectsSelected");
}

THREE.SelectionGroup.prototype.getModifiers = function(){
	var toReturn = {};
	for(var c = 0; c<this.children.length ; c++){
		var child = this.children[c];
		if(this.isModifier(child)){
			var parentName = child.name.split("-");
			if(!toReturn.hasOwnProperty(parentName[0])){
				toReturn[parentName[0]] = [];
			}
			toReturn[parentName[0]].push(child);
		}
	}
	
	return toReturn;
}

THREE.SelectionGroup.prototype.hasObject = function(name){
	var found = false;
	for(var c = 0; c<this.children.length ; c++){
		var child = this.children[c];
		if(child.name == name){
			found = true;
			break;
		}
	}
	
	return found;
}

THREE.SelectionGroup.prototype.hasHammeredObjects = function(){
	var found = false;
	for(var c = 0; c<this.children.length ; c++){
		if(this.isModifier(this.children[c])){
			found = true;
			break;
		}
	}
	
	return found;
}

THREE.SelectionGroup.prototype.hasReplicaMasters = function(){
	var found = false;
	for(var c = 0; c<this.children.length ; c++){

		if(this.children[c].replicaMaster){
			found = true;
			break;
		}
	}
	
	return found;	
}

THREE.SelectionGroup.prototype.getReplicaMasters = function(){
	var masters = [];
	for(var c = 0; c<this.children.length ; c++){

		if(this.children[c].replicaMaster){
			masters.push(this.children[c].name);
		}
	}
	
	return masters;	
}

THREE.SelectionGroup.prototype.isModifier = function(object){
	return (object && object.geometry && object.geometry.type == "ModifierGeometry");
}

THREE.SelectionGroup.prototype.reset = function(){
	delete this._selectionAnchorWorldCenter;
	this.geometry.dispose();
	this.geometry = new THREE.BoxGeometry(0.1,0.1,0.1);
	this.rotation.copy(new THREE.Euler(0,0,0,"XYZ"));
	this.scale.copy(new THREE.Vector3(1,1,1));
	this.rawTransform.rotation.copy(new THREE.Euler(0,0,0,"XYZ"));
	this.rawTransform.scale.copy(new THREE.Vector3(1,1,1));
	this.rawTransform.translation.copy(new THREE.Vector3(0,0,0));
	this.position.copy(new THREE.Vector3());
}
