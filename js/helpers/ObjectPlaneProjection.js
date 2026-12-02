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

THREE.ObjectPlaneProjection = function(object,color,lineWidth){
	this.object = object;
	
	var color = (typeof(color) == "undefined")?new THREE.Color( 0x609caf ):color;
	var lineWidth = (typeof(lineWidth) == "undefined")?1:lineWidth;
	
	var geometry = new THREE.Geometry();
	var material = new THREE.LineBasicMaterial({
		color		: color,
		linewidth	: lineWidth
	});
	var scope = this;
	
	//clono l'oggetto e rimuovo i suoi figli
	var mesh = scope.object.clone();
	mesh.children = [];
	
	//calcolo il boundingbox dell'oggetto
	mesh.geometry.computeBoundingBox();
	var bb = mesh.geometry.boundingBox.clone();
    
    var sizes = bb.max.sub(bb.min);
    
    //imposto i vertici
    geometry.vertices.push(
		new THREE.Vector3( -sizes.x/2, 0, -sizes.z/2 ),
		new THREE.Vector3( sizes.x/2 , 0, -sizes.z/2 ),
		new THREE.Vector3( sizes.x/2 , 0, sizes.z/2  ),
		new THREE.Vector3( -sizes.x/2, 0, sizes.z/2  ),
		new THREE.Vector3( -sizes.x/2, 0, -sizes.z/2 )
	);
	
	THREE.Line.call( this, geometry, material );
	
	this.type = "ObjectPlainProjection";
	this.name = scope.object.name+"-plane-projection";
	
	//setto il boundary 
	var objectPos = scope.object.position.clone();
	this.position.copy(new THREE.Vector3(
		objectPos.x,
		0,
		objectPos.z
	));
	
	this.update = function(){
		// Protezione: verifica che l'oggetto e il parent esistano
		if(!scope.object || !scope.object.parent){
			return;
		}

		//copio l'oggetto selezionato per non modificarlo
		var obj = scope.object.clone();
		obj.children = [];
		obj.parent = scope.object.parent;

		//creo il suo boundingbox
		var box = new THREE.Box3().setFromObject( obj );
		//calcolo le dimensioni del box
		var sizesobj = box.max.sub(box.min);
		
		
		//imposto i vertici
	    this.geometry.dispose();
	    
		this.geometry = new THREE.Geometry();
	    this.geometry.vertices.push(
			new THREE.Vector3( -sizesobj.x/2, 0, -sizesobj.z/2 ),
			new THREE.Vector3( sizesobj.x/2 , 0, -sizesobj.z/2 ),
			new THREE.Vector3( sizesobj.x/2 , 0, sizesobj.z/2  ),
			new THREE.Vector3( -sizesobj.x/2, 0, sizesobj.z/2  ),
			new THREE.Vector3( -sizesobj.x/2, 0, -sizesobj.z/2 )
		);
		
	
		/*var posClone = scope.object.position.clone();
		var parentPosClone = scope.object.parent.position.clone();*/
		
		if(scope.object.parent.type == "SelectionGroup"){
			obj.applyMatrix( scope.object.parent.matrixWorld );
		}
		posX = box.min.x + sizesobj.x/2;
		posZ = box.min.z + sizesobj.z/2;
		
		this.position.copy(new THREE.Vector3(posX,0,posZ));
	}
}


THREE.ObjectPlaneProjection.prototype = Object.create( THREE.Line.prototype );
THREE.ObjectPlaneProjection.prototype.constructor = THREE.ObjectPlaneProjection;