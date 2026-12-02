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

THREE.ReplicaHelper = function (model, mesh, force) {
	this.model = model;
	this.startingPosition = new THREE.Vector3();
	mesh.getWorldPosition(this.startingPosition);
	this.color = new THREE.Color( 0x16a085);	

	//calcola dimensioni della mesh
	mesh.geometry.computeBoundingBox();
	var workableBox = mesh.geometry.boundingBox.clone();
	workableBox.applyMatrix4(mesh.matrixWorld);
	this.meshSizes = workableBox.max.sub(workableBox.min);
	this.basePlane = new THREE.Plane(new THREE.Vector3(0,1,0));

	if(force){
		var rotDiff = new THREE.Euler(0,0,0,"XYZ");
		this.update(model,rotDiff);
	}else{
		this.update(model);
	}

	
	this.name = "replica-helper";
};


THREE.ReplicaHelper.prototype = Object.create( THREE.LineSegments.prototype );
THREE.ReplicaHelper.prototype.constructor = THREE.ReplicaHelper;

THREE.ReplicaHelper.prototype.getHotPoints = function(){
	var hotPoints = [];

	switch(this.model.selected){
		case "grid":
			var num = this.model.types[this.model.selected].params.num;
			var step = this.model.types[this.model.selected].params.gap;
			var rotation = this.model.rotation;

			for ( var y = 0; y < num.y; y++ ) {
				if(!hotPoints[y]){
					hotPoints[y] = [];
				}

				for(var p = 0 ; p < num.z*2 ; p+=2){
					var vertexShift = (y) * (this.geometry.vertices.length/num.y);

					var pointA = this.geometry.vertices[p + vertexShift].clone();
					var pointB = this.geometry.vertices[p + vertexShift + 1].clone();

					for(var x = 0 ; x < num.x ; x++){
						if(x+y+p != 0){
							var length = x * step.x;
							var dir = pointB.clone().sub(pointA).normalize().multiplyScalar(length);
	    					hotPoints[y].push(pointA.clone().add(dir));	
    					}
					}
				}
			}
			break;
		case "circle":
			var num = this.model.types[this.model.selected].params.num;
			var arc = this.model.types[this.model.selected].params.arc;
			var angle = arc / num;
			var radius = this.model.types[this.model.selected].params.radius;
			var rotation = this.model.rotation;
			var levels = this.model.types[this.model.selected].params.levels;
			var step = this.model.types[this.model.selected].params.gap;


			for (var y=0; y<levels ; y++){

				var start = 1;
				var end = num - 1;
				if(y>0){
					start = 0;
					end = num;
				}

				if(arc < 360){
					end = num;
				}

				if(!hotPoints[y]){
					hotPoints[y] = [];
				}
		
				for ( var n = start; n <= end; n++ ) {
					var vertexIndex = ((parseInt((2000 / num)) * n)) + (2000 * y);

					if(this.geometry.vertices[vertexIndex]){
						hotPoints[y].push(this.geometry.vertices[vertexIndex].clone());
					}
				}
			}
			break;
	}	
	return hotPoints;
}

THREE.ReplicaHelper.prototype.update = function(model,diff){
	this.model = model;
	this.children = [];
	this.basePlane = new THREE.Plane(new THREE.Vector3(0,1,0));
	
	var geometry = new THREE.Geometry();


	var material = new THREE.LineBasicMaterial( { depthTest: false, depthWrite: false, transparent:true,opacity:1, vertexColors: THREE.VertexColors } );
	var rotation = this.model.rotation;
	
	if(!diff){
		diff = new THREE.Euler(0,0,0,"XYZ");
	}

	//calcolo le differenze di rotazione
	if(!diff || (diff.x == 0 && diff.y == 0 && diff.z == 0)){
		
		switch(model.selected){
			case "grid":
				var num = this.model.types[this.model.selected].params.num;
				var step = this.model.types[this.model.selected].params.gap;
				

				//levels
				for (var y=0; y<num.y ; y++){
					//horizontal lines
					for (var i=0; i<num.z; i++ ) {
						
						geometry.vertices.push(
							new THREE.Vector3( 0 , (y*step.y), (i*step.z) ),
							new THREE.Vector3( ((num.x-1)*step.x), (y*step.y), (i*step.z) )
						);

						geometry.colors.push( this.color, this.color );
						
					}
					
					//vertical lines
					for ( var i=0; i<num.x; i++ ) {
						
						geometry.vertices.push(
							new THREE.Vector3( (i*step.x), (y*step.y), 0),
							new THREE.Vector3( (i*step.x), (y*step.y), ((num.z-1)*step.z) )
						);
						

						geometry.colors.push( this.color, this.color );
						
					}
					
				}	
				break;

			case "circle":
				var num = this.model.types[this.model.selected].params.num;
				var levels = this.model.types[this.model.selected].params.levels;
				var arc = this.model.types[this.model.selected].params.arc;
				var radius = this.model.types[this.model.selected].params.radius;
				
				var step = this.model.types[this.model.selected].params.gap;
				var curve = new THREE.EllipseCurve(
				    0,0,             
				    radius, radius,            
				    0, THREE.Math.degToRad(arc),
				    false             // aClockwise
				);

				var points = curve.getPoints( 1000 );

				var path = new THREE.Path();
				//geometry = path.createGeometry( points );
				for (var y=0; y<levels ; y++){
					for(var p=0;p<points.length-1;p++){
						var currentVertex = points[p];
						var nextVertex = points[p+1];
						
						geometry.vertices.push(
							new THREE.Vector3( currentVertex.x - radius,(y*step.y),currentVertex.y),
							new THREE.Vector3( nextVertex.x - radius,(y*step.y),nextVertex.y )
						);

						geometry.colors.push( this.color,this.color );
					}
				}
				
				geometry.rotateY(THREE.Math.degToRad(180));

				break;



				//this.basePlane.applyMatrix4(model.transformations);
		}
		if(typeof(this.geometry) != "undefined" ){
			this.geometry.dispose();
			this.geometry = geometry;
			this.geometry.computeBoundingBox();
		}else{
			THREE.LineSegments.call( this, geometry, material );	
		}

		var that = this;
		//console.log(this.basePlane)
		_.each(model.transformations,function(matrix){
			that.geometry.applyMatrix(new THREE.Matrix4().fromArray(matrix));	
			that.updateMatrix();	
		})
		this.updateMatrix();
	}else{
		geometry = this.geometry;
	}

	
	if(typeof(this.geometry) != "undefined" ){
		this.geometry.dispose();
		this.geometry = geometry;
		this.geometry.computeBoundingBox();
	}else{
		THREE.LineSegments.call( this, geometry, material );	
	}

	var gridOrigin = this.startingPosition.clone();
	//gridOrigin.y -= this.meshSizes.y/2;

	this.position.copy(gridOrigin);
	this.updateMatrix();
	
	var rotationMatrix = new THREE.Matrix4().compose(
			new THREE.Vector3(0,0,0),
			new THREE.Quaternion().setFromEuler(diff),
			new THREE.Vector3(1,1,1)
		);
	if(!rotationMatrix.equals(new THREE.Matrix4())){
		model.transformations.push(rotationMatrix.toArray());	
	}
	

	//console.log(new THREE.Matrix4().extractRotation(model.transformations));

	this.geometry.applyMatrix(rotationMatrix);

	this.updateMatrix();
	var that = this;
	//console.log(this.basePlane)
	_.each(model.transformations,function(matrix){
		that.basePlane.applyMatrix4(new THREE.Matrix4().fromArray(matrix));	
	})
	

	//console.log(new THREE.Vector3(0,1,0).applyMatrix4(model.transformations));

}