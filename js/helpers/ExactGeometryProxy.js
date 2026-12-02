/** ScholastiCAD — AGPL-3.0-or-later. Developer-only derived render adapter.
 * No Boolean, export realization, or authority reconstruction from THREE data.
 */
(function(THREE){
	'use strict';
	function createGeometry(record){
		var A=ScholastiCADGeometryAuthority,authority=A.deserialize(record),projection=A.projectForRender(authority);
		var geometry=new THREE.BooledGeometry('none');
		geometry.vertices=projection.vertices.map(function(p){return new THREE.Vector3(p[0],p[1],p[2]);});
		geometry.faces=projection.faces.map(function(f){return new THREE.Face3(f[0],f[1],f[2]);});
		geometry.computeFlatVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
		A.restoreRecord(geometry,authority);A.markRenderProxy(geometry);
		return geometry;
	}
	function createMesh(record,material){
		var mesh=new THREE.Mesh(createGeometry(record),material || new THREE.MeshLambertMaterial({color:0x8ad2e6,flatShading:true}));
		ScholastiCADGeometryAuthority.bindObject(mesh);return mesh;
	}
	function cloneMesh(mesh){
		var A=ScholastiCADGeometryAuthority;
		if(!A.isActive(mesh) || mesh.children.length){
			var error=new Error('Only active leaf exact objects can be cloned.');error.code='EXACT_OPERATION_UNSUPPORTED';throw error;
		}
		var clone=mesh.clone(false);
		clone.geometry=createGeometry(A.get(mesh));A.copy(mesh.geometry,clone.geometry);
		clone.material=mesh.material.clone();clone.hole=mesh.hole;
		if(mesh.originalHex)clone.originalHex=mesh.originalHex.clone();
		clone.rawTransform={translation:mesh.position.clone(),rotation:mesh.rotation.clone(),scale:mesh.scale.clone()};
		clone.transformations=[];
		A.bindObject(clone);
		return clone;
	}
	function syncLinePose(helper,mesh){
		// Render-only line geometry stays local, just like the exact object's proxy.
		if(mesh.parent)mesh.parent.updateMatrixWorld(true);
		mesh.updateMatrixWorld(true);
		helper.matrixAutoUpdate=false;
		var inverseParent=helper.parent ? new THREE.Matrix4().getInverse(helper.parent.matrixWorld) : new THREE.Matrix4();
		helper.matrix.multiplyMatrices(inverseParent,mesh.matrixWorld);
		helper.matrix.decompose(helper.position,helper.quaternion,helper.scale);
		helper.updateMatrixWorld(true);
	}
	THREE.ScholastiCADExactGeometryProxy=Object.freeze({createGeometry:createGeometry,createMesh:createMesh,cloneMesh:cloneMesh,syncLinePose:syncLinePose});
})(THREE);
