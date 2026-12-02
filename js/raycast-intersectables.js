// Raycast/intersectable helpers for sugarcad
(function(){
	"use strict";

	window.attachRaycastIntersectables = function(scope){
		if(!scope){
			return;
		}

		// trova gli elementi intersecabili dal raycaster
		scope.findIntersectables = function(objects, intersectables){
			if(!scope.isDefined(intersectables)){
				intersectables = [];
			}

			_.each(objects, function(object){
				if((object.children.length > 0) && (object.geometry.type != "BooledGeometry")){
					intersectables = scope.findIntersectables(object.children, intersectables);
					intersectables.push(object);
				}else{
					intersectables.push(object);
				}
			});

			// se il righello è visibile, inserisci anche il controller fra gli elementi selezionabili
			if(scope.ruler && scope.ruler.visible){
				intersectables.push(scope.ruler.control);
			}

			return intersectables;
		};

		// trova gli elementi intersecabili dal raycaster per il placing
		scope.findIntersectablesForPlacing = function(objects){
			var intersectables = [];

			_.each(objects, function(object){
				if(!object.hasOwnProperty("replicaOf") && !scope.isModifier(object)){
					intersectables.push(object);
				}
			});

			return intersectables;
		};

		// mesh selezionabili per la selezione multipla
		scope.getIntersectablesForMarquee = function(objects, intersectables){
			if(!scope.isDefined(intersectables)){
				intersectables = [];
			}

			_.each(objects, function(object){
				if((object.children.length > 0) && object.geometry.type != "BooledGeometry"){
					intersectables = scope.getIntersectablesForMarquee(object.children, intersectables);
					intersectables.push(object);
				}else{
					if(object.parent.type == "Scene"){
						intersectables.push(object);
					}else{
						if(object.parent.geometry.type != "BooledGeometry"){
							intersectables.push(object);
						}
					}
				}
			});

			return intersectables;
		};
	};
})();
