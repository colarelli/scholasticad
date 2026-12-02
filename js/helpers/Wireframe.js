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

THREE.Wireframe = function(object,color,lineWidth){
	this.object = object;
	
	var color = (typeof(color) == "undefined")?new THREE.Color( "rgb(130,96,98)" ):color;
	var lineWidth = (typeof(lineWidth) == "undefined")?1:lineWidth;

	var material = new THREE.LineMaterial( {
		color: color,
		linewidth: 0.002,
		visible: true,
		side:THREE.DoubleSide
	} );
	/*var material = new THREE.LineBasicMaterial({
		color		: color,
		linewidth	: lineWidth
	});*/
	var scope = this;
	
	var wireframe = new THREE.WireframeGeometry( scope.object.geometry );
	var geometry = new THREE.LineSegmentsGeometry().fromWireframeGeometry(wireframe);
	
	
	THREE.Line2.call( this, geometry, material );
	
	this.type = "Wireframe";
	this.name = scope.object.name+"-wireframe";
	this.visible = false;
	
	var objectPos = scope.object.position.clone();
	this.position.copy(scope.object.position.clone());
	// A hidden helper has no rendered geometry consumer. Keep the existing
	// instance and refresh synchronously before its first visible frame.
	var geometryDirty = false;
	var helperVisible = this.visible;
	this.refreshGeometry = function(){
		var next = new THREE.LineSegmentsGeometry().fromWireframeGeometry(
			new THREE.WireframeGeometry(scope.object.geometry)
		);
		scope.geometry.dispose();
		scope.geometry = next;
		scope.position.copy(scope.object.position);
		if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(scope.object)){
			THREE.ScholastiCADExactGeometryProxy.syncLinePose(scope,scope.object);
		}
		geometryDirty = false;
	};
	this.invalidateGeometry = function(object){
		if(object){ scope.object = object; }
		geometryDirty = true;
		if(helperVisible){ scope.refreshGeometry(); }
	};
	Object.defineProperty(this, "visible", {
		configurable: true,
		enumerable: true,
		get: function(){ return helperVisible; },
		set: function(value){
			if(value && geometryDirty){ scope.refreshGeometry(); }
			helperVisible = value;
		}
	});
	
	this.update = function(mode){
		if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(scope.object)){
			THREE.ScholastiCADExactGeometryProxy.syncLinePose(scope,scope.object);return;
		}
		var obj = scope.object.clone();
		
		switch(mode){
			default:
			case "rotate":
			case "scale":
				this.geometry.dispose();
		
				var wire = new THREE.WireframeGeometry( new THREE.Geometry() );
				var wf = new THREE.LineSegmentsGeometry().fromWireframeGeometry(wire);
				//wf.fromGeometry(scope.object.geometry);
				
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
				scope.geometry = wf;
				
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


THREE.Wireframe.prototype = Object.create( THREE.Line2.prototype );
THREE.Wireframe.prototype.constructor = THREE.Wireframe;
