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

function pyramidRegularBaseProfile( baseSides ) {
	baseSides = Number( baseSides );
	if ( !isFinite( baseSides ) || Math.floor( baseSides ) !== baseSides || baseSides < 3 || baseSides > 12 ) baseSides = 4;
	var thetaOffset = Math.PI / 2 - Math.PI / baseSides;
	var vertices = [];
	var minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
	for ( var sideIndex = 0; sideIndex < baseSides; sideIndex++ ) {
		var theta = thetaOffset + sideIndex * Math.PI * 2 / baseSides;
		var x = Math.cos( theta );
		var z = Math.sin( theta );
		vertices.push( { x: x, z: z } );
		minX = Math.min( minX, x ); maxX = Math.max( maxX, x );
		minZ = Math.min( minZ, z ); maxZ = Math.max( maxZ, z );
	}
	return { baseSides: baseSides, thetaOffset: thetaOffset, vertices: vertices, rawWidth: maxX - minX, rawDepth: maxZ - minZ };
}

THREE.PyramidGeometry = function( width, height, depth, widthSegments, heightSegments, depthSegments, baseSides, regularBase ) {
	THREE.Geometry.call( this );

	this.type = 'PyramidGeometry';
	
	widthSegments = Math.floor( widthSegments ) || 1;
	heightSegments = Math.floor( heightSegments ) || 1;
	depthSegments = Math.floor( depthSegments ) || 1;
	var regularProfile = pyramidRegularBaseProfile( baseSides );
	baseSides = regularProfile.baseSides;
	regularBase = regularBase === true;
	
	this.parameters = {
		width: width,
		height: height,
		depth: depth,
		widthSegments : widthSegments,
		heightSegments: heightSegments,
		depthSegments: depthSegments,
		baseSides: baseSides,
		regularBase: regularBase
	};

	if ( baseSides !== 4 ) {
		var rawVertices = regularProfile.vertices;
		var scaleX = width / regularProfile.rawWidth;
		var scaleZ = depth / regularProfile.rawDepth;
		for ( var vertexIndex = 0; vertexIndex < rawVertices.length; vertexIndex++ ) {
			this.vertices.push( new THREE.Vector3( rawVertices[ vertexIndex ].x * scaleX, -height / 2, rawVertices[ vertexIndex ].z * scaleZ ) );
		}
		var apexIndex = this.vertices.length;
		this.vertices.push( new THREE.Vector3( 0, height / 2, 0 ) );
		for ( var faceIndex = 0; faceIndex < baseSides; faceIndex++ ) {
			this.faces.push( new THREE.Face3( ( faceIndex + 1 ) % baseSides, faceIndex, apexIndex ) );
		}
		for ( var baseIndex = 1; baseIndex < baseSides - 1; baseIndex++ ) {
			this.faces.push( new THREE.Face3( 0, baseIndex, baseIndex + 1 ) );
		}
		this.computeFaceNormals();
		return;
	}
	
	var widthHalf = width / 2;
	var heightHalf = height / 2;
	var depthHalf = depth / 2;
	
	var materialCount = 0;
	var vertexCount = 0;
	
	//calcolo le facce
	//piano xy davanti
	for(var iy = 0; iy < heightSegments; iy++){
		var vWidth = width / heightSegments;
		var vHeight = height / heightSegments;
		var vDepth = depthHalf / heightSegments;
		var wSegments = iy * 2 + 1;
		for(ix = 0; ix < wSegments; ix++){
			var normal = new THREE.Vector3( 0, 0, 1 );
			
			if(ix % 2 == 0){
				//triangolo con punta in su
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix), 
						height / 2 - vHeight * (iy + 1), 
						(vDepth * (iy + 1))
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix + vWidth / 2), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						(vDepth * iy )
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix) + vWidth, 
						height / 2 - vHeight * (iy + 1), 
						(vDepth * (iy + 1))
					) 
				);
				
				var face = new THREE.Face3( vertexCount+2, vertexCount + 1, vertexCount, normal);
				
			}else{
				//triangolo con punta in giù
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						(vDepth * (iy))
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix + vWidth / 2), 
						height / 2 - vHeight * (iy + 1), 
						(vDepth * (iy + 1))
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix) + vWidth, 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						(vDepth * iy)
					) 
				);

				var face = new THREE.Face3( vertexCount, vertexCount + 1, vertexCount + 2, normal);
			}
			
			this.faces.push( face );
			
			vertexCount += 3;
			materialCount++;
		}
	}
	
	//piano xy dietro
	for(var iy = 0; iy < heightSegments; iy++){
		var vWidth = width / heightSegments;
		var vHeight = height / heightSegments;
		var vDepth = depthHalf / heightSegments;
		var wSegments = iy * 2 + 1;
		for(ix = 0; ix < wSegments; ix++){
			var normal = new THREE.Vector3( 0, 0, 1 );
			
			if(ix % 2 == 0){
				//triangolo con punta in su
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix), 
						height / 2 - vHeight * (iy + 1), 
						(-vDepth * (iy + 1))
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix + vWidth / 2), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						(-vDepth * iy )
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix) + vWidth, 
						height / 2 - vHeight * (iy + 1), 
						(-vDepth * (iy + 1))
					) 
				);
				
				var face = new THREE.Face3( vertexCount, vertexCount + 1, vertexCount+2, normal);
				
			}else{
				//triangolo con punta in giù
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						(-vDepth * (iy))
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix + vWidth / 2), 
						height / 2 - vHeight * (iy + 1), 
						(-vDepth * (iy + 1))
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1) + (vWidth / 2 * ix) + vWidth, 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						(-vDepth * iy)
					) 
				);

				var face = new THREE.Face3( vertexCount+2, vertexCount + 1, vertexCount, normal);
			}
			
			this.faces.push( face );
			
			vertexCount += 3;
			materialCount++;
		}
	}
	
	//piano xz sinistra
	for(var iy = 0; iy < heightSegments; iy++){
		var vWidth = width / heightSegments;
		var vHeight = height / heightSegments;
		var vDepth = depthHalf / heightSegments;
		var wSegments = iy * 2 + 1;
		for(ix = 0; ix < wSegments; ix++){
			var normal = new THREE.Vector3( 0, 0, 1 );
			
			if(ix % 2 == 0){
				//triangolo con punta in su
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1), 
						height / 2 - vHeight * (iy + 1), 
						-vDepth * (iy + 1) + (vDepth * ix) 
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						-vDepth * (iy + 1) + (vDepth * ix + vDepth)
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1), 
						height / 2 - vHeight * (iy + 1), 
						-vDepth * (iy + 1) + (vDepth * ix) + vDepth * 2
					) 
				);
				
				var face = new THREE.Face3( vertexCount + 2, vertexCount + 1, vertexCount, normal);
				
			}else{
				//triangolo con punta in giù
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						-vDepth * (iy + 1) + (vDepth * ix) 
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy + 1), 
						height / 2 - vHeight * (iy + 1), 
						-vDepth * (iy + 1) + (vDepth * ix + vDepth)
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						-vWidth / 2 * (iy), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						-vDepth * (iy + 1) + (vDepth * ix) + vDepth * 2
					) 
				);

				var face = new THREE.Face3( vertexCount , vertexCount + 1, vertexCount + 2 , normal);
			}
			
			this.faces.push( face );
			
			vertexCount += 3;
			materialCount++;
		}
	}
	
	//piano xz destra
	for(var iy = 0; iy < heightSegments; iy++){
		var vWidth = width / heightSegments;
		var vHeight = height / heightSegments;
		var vDepth = depthHalf / heightSegments;
		var wSegments = iy * 2 + 1;
		for(ix = 0; ix < wSegments; ix++){
			var normal = new THREE.Vector3( 0, 0, 1 );
			
			if(ix % 2 == 0){
				//triangolo con punta in su
				this.vertices.push( new THREE.Vector3( 
						vWidth / 2 * (iy + 1), 
						height / 2 - vHeight * (iy + 1), 
						-vDepth * (iy + 1) + (vDepth * ix) 
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						vWidth / 2 * (iy), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						-vDepth * (iy + 1) + (vDepth * ix + vDepth)
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						vWidth / 2 * (iy + 1), 
						height / 2 - vHeight * (iy + 1), 
						-vDepth * (iy + 1) + (vDepth * ix) + vDepth * 2
					) 
				);
				
				var face = new THREE.Face3( vertexCount, vertexCount + 1, vertexCount + 2, normal);
				
			}else{
				//triangolo con punta in giù
				this.vertices.push( new THREE.Vector3( 
						vWidth / 2 * (iy), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						-vDepth * (iy + 1) + (vDepth * ix) 
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						vWidth / 2 * (iy + 1), 
						height / 2 - vHeight * (iy + 1), 
						-vDepth * (iy + 1) + (vDepth * ix + vDepth)
					) 
				);
				this.vertices.push( new THREE.Vector3( 
						vWidth / 2 * (iy), 
						height / 2 - vHeight * (iy + 1) + vHeight, 
						-vDepth * (iy + 1) + (vDepth * ix) + vDepth * 2
					) 
				);

				var face = new THREE.Face3( vertexCount + 2 , vertexCount + 1, vertexCount, normal);
			}
			
			this.faces.push( face );
			
			vertexCount += 3;
			materialCount++;
		}
	}
	


		
	//piano yz
	for(var iy = 0; iy < widthSegments; iy++){
		var vWidth = width / widthSegments;
		var vHeight = height / heightSegments;
		var vDepth = depth / depthSegments;
		var wSegments = iy * 2 + 1;

		for(ix = 0; ix < depthSegments; ix++){
			var normal = new THREE.Vector3( 0, -1, 0 );
							
			//triangolo con punta inditero
			this.vertices.push( new THREE.Vector3( 
					-width / 2 + (vWidth * iy), 
					-height / 2, 
					depth / 2 - (vDepth * ix)
				) 
			);
			this.vertices.push( new THREE.Vector3( 
					-width / 2 + (vWidth * iy) + vWidth, 
					-height / 2,  
					depth / 2 - (vDepth * ix) 
				) 
			);
			this.vertices.push( new THREE.Vector3( 
					-width / 2 + (vWidth * iy), 
					-height / 2,
					depth / 2 - (vDepth * ix) - vDepth
				) 
			);
			
			//triangolo con punta in avanti
			this.vertices.push( new THREE.Vector3( 
					-width / 2 + (vWidth * iy) + vWidth, 
					-height / 2, 
					depth / 2 - (vDepth * ix)
				) 
			);
			this.vertices.push( new THREE.Vector3( 
					-width / 2 + (vWidth * iy) + vWidth, 
					-height / 2,  
					depth / 2 - (vDepth * ix) - vDepth
				) 
			);
			this.vertices.push( new THREE.Vector3( 
					-width / 2 + (vWidth * iy), 
					-height / 2,
					depth / 2 - (vDepth * ix) - vDepth
				) 
			);				
			
			var face1 = new THREE.Face3( vertexCount + 2 , vertexCount + 1 , vertexCount ,normal);
			var face2 = new THREE.Face3( vertexCount + 5, vertexCount + 4 , vertexCount + 3 ,normal);
			this.faces.push( face1 );
			this.faces.push( face2 );
			
			vertexCount += 6;
			materialCount++;
		}
		
	}
	

	//this.fromBufferGeometry( new THREE.RoofBufferGeometry( width, height, depth, heightSegments, depthSegments ) );
	this.mergeVertices();
	this.computeFaceNormals();
	//this.computeVertexNormals();

}

THREE.PyramidGeometry.getRegularBaseProfile = function( baseSides ) {
	return pyramidRegularBaseProfile( baseSides );
};

THREE.PyramidGeometry.getRegularBaseRatio = function( baseSides ) {
	var profile = pyramidRegularBaseProfile( baseSides );
	return profile.rawDepth / profile.rawWidth;
};
THREE.PyramidGeometry.constrainRegularScale = function( previousScale, nextScale, axis, globalLock ) {
	var constrained = nextScale.clone();
	if ( globalLock ) return constrained;
	var previousX = Math.abs( previousScale.x );
	var previousZ = Math.abs( previousScale.z );
	var nextX = Math.abs( nextScale.x );
	var nextZ = Math.abs( nextScale.z );
	if ( !isFinite( previousX ) || !isFinite( previousZ ) || !isFinite( nextX ) || !isFinite( nextZ ) || previousX <= 0 || previousZ <= 0 || nextX <= 0 || nextZ <= 0 ) {
		return previousScale.clone();
	}
	var factorX = nextX / previousX;
	var factorZ = nextZ / previousZ;
	var xChanged = Math.abs( factorX - 1 ) > 1e-9;
	var zChanged = Math.abs( factorZ - 1 ) > 1e-9;
	if ( axis === "X" || ( axis !== "Z" && xChanged && !zChanged ) ) {
		constrained.z = previousScale.z * factorX;
	} else if ( axis === "Z" || ( axis !== "X" && zChanged && !xChanged ) ) {
		constrained.x = previousScale.x * factorZ;
	}
	return constrained;
};
THREE.PyramidGeometry.prototype = Object.create( THREE.Geometry.prototype );
THREE.PyramidGeometry.prototype.constructor = THREE.PyramidGeometry;

