// A measurement tool's origin alone cannot attest to its saved dimensions.
THREE.MeasurementCalibration = {
	isToolType: function(type){
		return type === "SimpleRulerGeometry" || type === "SimpleSetSquareGeometry";
	},

	state: function(object){
		if(!object || !object.geometry || !this.isToolType(object.geometry.type)) return "free";
		return !object.geometry.workerPendingInitial && object.userData && object.userData.measurementCalibrated === true ? "calibrated" : "unverified";
	},

	holdsTool: function(object){
		return !!object && (this.state(object) !== "free" || (object.children || []).some(this.holdsTool, this));
	},

	holdsWiring: function(object){
		return !!object && (!!(object.userData && object.userData.wiring) || (object.children || []).some(this.holdsWiring, this));
	},

	// Stretched, a graduation lies and a room no longer fits its board.
	protects: function(object){
		return this.holdsTool(object) || this.holdsWiring(object);
	},

	hasNonUnitScale: function(scale){
		return !!scale && [scale.x, scale.y, scale.z].some(function(value){ return !(Math.abs(value - 1) <= 1e-9); });
	},

	// Only attest a saved mesh that matches the untransformed construction.
	matchesRecipe: function(mesh, recipe){
		return mesh.vertices.length > 0 && mesh.vertices.length === recipe.vertices.length &&
			mesh.faces.length === recipe.faces.length &&
			mesh.vertices.every(function(vertex, i){ return vertex.distanceToSquared(recipe.vertices[i]) <= 1e-16; }) &&
			mesh.faces.every(function(face, i){
				var expected = recipe.faces[i];
				return face.a === expected.a && face.b === expected.b && face.c === expected.c;
			});
	},

	hasSnapshot: function(record){
		return record && record.data && Array.isArray(record.data.vertices) && record.data.vertices.length > 0 &&
			Array.isArray(record.data.faces) && record.data.faces.length > 0;
	}
};
