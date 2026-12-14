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

THREE.OverlapBadges = function(options){
	options = options || {};

	this.drawAreaSelector = "#draw-area";
	this.badgesContainerId = "overlap-badges";
	this.badgeIdPrefix = "overlap-badge-";
	this.positionSnap = 0.1;
	this.rotationSnapDeg = 1;
	this.scaleSnap = 0.05;
	this.updateIntervalMs = 90;
	this.enabled = true;
	this.renderer = options.renderer || null;
	this.camera = options.camera || null;
	this.isModifierFn = (typeof options.isModifierFn === "function") ? options.isModifierFn : function(){ return false; };

	this._nextUpdateTs = 0;
	this.setOptions(options);
};

THREE.OverlapBadges.prototype.setRenderer = function(renderer){
	this.renderer = renderer || null;
};

THREE.OverlapBadges.prototype.setCamera = function(camera){
	this.camera = camera || null;
};

THREE.OverlapBadges.prototype.setEnabled = function(enabled){
	this.enabled = !!enabled;
	if(!this.enabled){
		this.clear();
	}
};

THREE.OverlapBadges.prototype.setOptions = function(options){
	options = options || {};

	var previousContainerId = this.badgesContainerId;

	if(typeof options.drawAreaSelector === "string"){
		this.drawAreaSelector = options.drawAreaSelector;
	}
	if(typeof options.badgesContainerId === "string"){
		this.badgesContainerId = options.badgesContainerId;
	}
	if(typeof options.badgeIdPrefix === "string"){
		this.badgeIdPrefix = options.badgeIdPrefix;
	}
	if(typeof options.positionSnap === "number"){
		this.positionSnap = options.positionSnap;
	}
	if(typeof options.rotationSnapDeg === "number"){
		this.rotationSnapDeg = options.rotationSnapDeg;
	}
	if(typeof options.scaleSnap === "number"){
		this.scaleSnap = options.scaleSnap;
	}
	if(typeof options.updateIntervalMs === "number"){
		this.updateIntervalMs = options.updateIntervalMs;
	}

	if(previousContainerId !== this.badgesContainerId && previousContainerId){
		$("#" + previousContainerId).remove();
	}

	if(typeof options.enabled === "boolean"){
		this.setEnabled(options.enabled);
	}
};

THREE.OverlapBadges.prototype._ensureContainer = function(){
	var drawArea = $(this.drawAreaSelector);
	if(drawArea.length <= 0){
		return null;
	}

	var container = $("#" + this.badgesContainerId);
	if(container.length <= 0){
		container = $("<div id='" + this.badgesContainerId + "'></div>");
		drawArea.append(container);
	}
	return container[0];
};

THREE.OverlapBadges.prototype.clear = function(){
	var container = $("#" + this.badgesContainerId);
	if(container.length > 0){
		container.empty();
	}
};

THREE.OverlapBadges.prototype.dispose = function(){
	var container = $("#" + this.badgesContainerId);
	if(container.length > 0){
		container.remove();
	}
	this.renderer = null;
	this.camera = null;
};

THREE.OverlapBadges.prototype._snapKey = function(value, snap){
	if(!snap || snap <= 0){
		return Math.round(value * 1000);
	}
	return Math.round(value / snap);
};

THREE.OverlapBadges.prototype._geometrySignature = function(object){
	if(!object || !object.geometry){
		return "generic:0";
	}

	var geometry = object.geometry;
	var vertexCount = 0;
	if(geometry.vertices){
		vertexCount = geometry.vertices.length;
	}else if(geometry.attributes && geometry.attributes.position){
		vertexCount = geometry.attributes.position.count;
	}
	return (geometry.type || "Geometry") + ":" + vertexCount;
};

THREE.OverlapBadges.prototype._worldBounds = function(object, worldScale, worldPosition){
	var size = new THREE.Vector3();
	var center = worldPosition.clone();

	if(object.geometry){
		if(!object.geometry.boundingBox && typeof object.geometry.computeBoundingBox === "function"){
			object.geometry.computeBoundingBox();
		}
		if(object.geometry.boundingBox){
			object.geometry.boundingBox.getSize(size);
			object.geometry.boundingBox.getCenter(center).applyMatrix4(object.matrixWorld);
			size.multiply(new THREE.Vector3(
				Math.abs(worldScale.x),
				Math.abs(worldScale.y),
				Math.abs(worldScale.z)
			));
			return {size: size, center: center};
		}
	}

	var objectBounds = new THREE.Box3().setFromObject(object);
	if(!objectBounds.isEmpty()){
		objectBounds.getSize(size);
		objectBounds.getCenter(center);
	}
	return {size: size, center: center};
};

THREE.OverlapBadges.prototype._groupKey = function(object){
	if(!object || !object.visible || this.isModifierFn(object)){
		return null;
	}

	var worldPosition = new THREE.Vector3();
	var worldQuaternion = new THREE.Quaternion();
	var worldScale = new THREE.Vector3();
	var worldEuler = new THREE.Euler();

	object.updateMatrixWorld(true);
	object.matrixWorld.decompose(worldPosition, worldQuaternion, worldScale);
	worldEuler.setFromQuaternion(worldQuaternion, "XYZ");

	var bounds = this._worldBounds(object, worldScale, worldPosition);
	var rotationSnapRad = THREE.Math.degToRad(this.rotationSnapDeg || 1);

	return [
		this._geometrySignature(object),
		this._snapKey(worldPosition.x, this.positionSnap),
		this._snapKey(worldPosition.y, this.positionSnap),
		this._snapKey(worldPosition.z, this.positionSnap),
		this._snapKey(worldEuler.x, rotationSnapRad),
		this._snapKey(worldEuler.y, rotationSnapRad),
		this._snapKey(worldEuler.z, rotationSnapRad),
		this._snapKey(bounds.size.x, this.scaleSnap),
		this._snapKey(bounds.size.y, this.scaleSnap),
		this._snapKey(bounds.size.z, this.scaleSnap),
		// Distinct meshes can be authored around a common origin, as with arch sectors.
		this._snapKey(bounds.center.x, this.positionSnap),
		this._snapKey(bounds.center.y, this.positionSnap),
		this._snapKey(bounds.center.z, this.positionSnap)
	].join("|");
};

THREE.OverlapBadges.prototype._screenPosition = function(objects){
	if(!this.camera || !this.renderer || !objects || objects.length <= 0){
		return null;
	}

	var bounds = new THREE.Box3();
	bounds.makeEmpty();
	_.each(objects, function(object){
		if(object && object.visible){
			bounds.expandByObject(object);
		}
	});
	if(bounds.isEmpty()){
		return null;
	}

	var anchor = new THREE.Vector3(
		(bounds.min.x + bounds.max.x) / 2,
		bounds.max.y,
		(bounds.min.z + bounds.max.z) / 2
	);
	var projected = anchor.clone().project(this.camera);
	if(projected.z < -1 || projected.z > 1){
		return null;
	}

	var drawAreaNode = $(this.drawAreaSelector).get(0);
	var canvas = this.renderer.domElement;
	if(!drawAreaNode || !canvas){
		return null;
	}

	var drawAreaRect = drawAreaNode.getBoundingClientRect();
	var canvasRect = canvas.getBoundingClientRect();
	var x = ((projected.x + 1) * 0.5) * canvasRect.width + (canvasRect.left - drawAreaRect.left);
	var y = ((-projected.y + 1) * 0.5) * canvasRect.height + (canvasRect.top - drawAreaRect.top);

	if(!isFinite(x) || !isFinite(y)){
		return null;
	}

	return { x: x, y: y };
};

THREE.OverlapBadges.prototype.update = function(sceneObjects, force){
	if(!this.enabled || !sceneObjects || sceneObjects.length <= 1){
		this.clear();
		return;
	}
	if(!this.camera || !this.renderer){
		return;
	}

	var now = Date.now();
	if(!force && now < this._nextUpdateTs){
		return;
	}
	this._nextUpdateTs = now + (this.updateIntervalMs || 90);

	var container = this._ensureContainer();
	if(!container){
		return;
	}

	var groups = {};
	var self = this;
	_.each(sceneObjects, function(object){
		var key = self._groupKey(object);
		if(!key){
			return;
		}
		if(!groups[key]){
			groups[key] = [];
		}
		groups[key].push(object);
	});

	var stale = {};
	for(var i = 0; i < container.children.length; i++){
		var child = container.children[i];
		var childKey = child.getAttribute("data-overlap-key");
		if(childKey){
			stale[childKey] = child;
		}
	}

	var badgesCount = 0;
	_.each(groups, function(objects, key){
		if(!objects || objects.length < 2){
			return;
		}

		var screenPosition = self._screenPosition(objects);
		if(!screenPosition){
			return;
		}

		badgesCount++;
		var badgeId = self.badgeIdPrefix + key;
		var badge = document.getElementById(badgeId);
		if(!badge){
			badge = document.createElement("div");
			badge.id = badgeId;
			badge.className = "overlap-count-badge";
			badge.setAttribute("data-overlap-key", key);
			container.appendChild(badge);
		}
		badge.textContent = objects.length;
		badge.style.left = screenPosition.x.toFixed(1) + "px";
		badge.style.top = screenPosition.y.toFixed(1) + "px";
		delete stale[key];
	});

	_.each(stale, function(node){
		if(node && node.parentNode){
			node.parentNode.removeChild(node);
		}
	});

	if(badgesCount <= 0){
		this.clear();
	}
};
