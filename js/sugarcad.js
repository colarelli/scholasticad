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

var $rootScp;
var isTouch = 'ontouchstart' in document.documentElement;
var p2s = /,?([achlmqrstvxz]),?/gi;

//variabili di appoggio per i fonts di blockly
window.loadedFonts = window.loadedFonts || {};
window.fontFolder = root+"fonts/modeler/";

/**
 * Aggiunge il parametro di versione a un URL per cache-busting
 * Usa versionHash definito in index.php, fallback a Date.now() se non disponibile
 * @param {string} url - URL da versionare
 * @returns {string} URL con parametro ?v=hash (o &v=hash se ha già query string)
 */
function versionedUrl(url) {
    if (!url) return url;
    var hash = (typeof versionHash !== 'undefined') ? versionHash : Date.now();
    var separator = (url.indexOf('?') !== -1) ? '&' : '?';
    return url + separator + 'v=' + hash;
}

// Wrap THREE.FontLoader per aggiungere versioning automatico ai font
(function() {
    if (typeof THREE !== 'undefined' && THREE.FontLoader) {
        var originalLoad = THREE.FontLoader.prototype.load;
        THREE.FontLoader.prototype.load = function(url, onLoad, onProgress, onError) {
            return originalLoad.call(this, versionedUrl(url), onLoad, onProgress, onError);
        };
    }
})();


currentLanguage = currentLanguage || navigator.language || navigator.userLanguage;
var sugarcadApp = angular.module("sugarcadApp",["LocalStorageModule","color.picker","ui.bootstrap","ngTouch","angular-loading-bar","angularFileUpload","angular.bind.notifier"])
.config(function($interpolateProvider){
    $interpolateProvider.startSymbol('[[').endSymbol(']]');
})
.config(['cfpLoadingBarProvider', function(cfpLoadingBarProvider) {
    cfpLoadingBarProvider.includeSpinner = false;
    cfpLoadingBarProvider.parentSelector = '.sugar-bar-container #sugar-bar-container';
    cfpLoadingBarProvider.latencyThreshold = 1;
}])
.config(function (localStorageServiceProvider) {
	localStorageServiceProvider.setPrefix('sugarcad');
	//localStorageServiceProvider.setStorageType('sessionStorage');
});

sugarcadApp.run(["$rootScope", 'localStorageService',function($rootScope, localStorageService) {
	$rootScope.typeOf = function(value) {
    	return typeof value;
  	};
}]);

sugarcadApp.directive('stringToNumber', function() {
	return {
    	require: 'ngModel',
    	link: function(scope, element, attrs, ngModel) {
	      	ngModel.$parsers.push(function(value) {
	        	return '' + value;
	      	});
	      	ngModel.$formatters.push(function(value) {
	        	return parseFloat(value);
	      	});
	    }
  	};
});

sugarcadApp.directive("ngAddgeometryOnClick", [function () {
    return function (scope, elem, attrs) {
        elem.bind("touchstart mousedown", function (e) {
            e.preventDefault();
            e.stopPropagation();
           
            scope.$apply(function(){
            	scope.addGeometry(attrs["ngAddgeometryOnClick"],e);
            });
        });
    }
}])
var codeEditor = null;


function superClone(obj){
	return JSON.parse(JSON.stringify(obj));
}

SVGElement.prototype.getTransformToElement = SVGElement.prototype.getTransformToElement || function(toElement) {
    return toElement.getScreenCTM().inverse().multiply(this.getScreenCTM());
};

angular.element(document).ready(function(){
	
	var injector = angular.bootstrap(document,["sugarcadApp"]); 	//parte il motore di angular
	$rootScp = injector.get("$rootScope"); 						//reiferimento al rootScope per usarlo al di fuori di angular
	
	// Esponi funzioni utili per debug dalla console
	var scope = angular.element(document.body).scope();
	if(scope){
		window.addLathe = function(){
			scope.$apply(function(){
				scope.addLathe();
			});
		};
		window.addFreehand = function(){
			scope.$apply(function(){
				scope.addFreehand();
			});
		};
	}
	
	$rootScp.$broadcast("init");
	
	
	var connection = window.navigator.connection || window.navigator.mozConnection || window.navigator.webkitConnection;
	if(connection){
		connection.addEventListener('change', function(){
			$rootScp.$broadcast("networkChange");
		});
	}
	
	
	//$rootScp.$broadcast("loadFonts");	
	if(sniff.mobile == null){
	$("body").tooltip({
		selector: '[data-toggle=tooltip]:not(#collaboration-header-command)',
		container: 'body'
	});
	$("#collaboration-header-command").tooltip({ container: "body", trigger: "hover" });
    }
    
    // A position takes any number within its limits: the step only sets the pace of the arrows. Browsers count it
    // from min, so with a decimal limit even a whole number falls off it.
    function hasUsableValue(field){
	    var validity = field.validity;
	    return field.value.length > 0 && (validity.valid || (validity.stepMismatch &&
			!validity.rangeUnderflow && !validity.rangeOverflow && $(field).is("[position-value]")));
    }

    // The last good value of a field is the one it shows on entering, then every one confirmed in it.
    $("body").on("focus",".meshproperty-value",function(){
	    if(this.value.length > 0){
		    $(this).data("original-value",this.value);
	    }
    });
    
    $("body").on("change",".meshproperty-value",function(){
	    if(hasUsableValue(this)){
		    $(this).data("original-value",this.value);
	    }
    });

    $("body").on("blur",".meshproperty-value",function(){
	    var lastValue = parseFloat($(this).data("original-value"));
	    if(!hasUsableValue(this) && !isNaN(lastValue)){
		    $(this).val(lastValue);
		    $(this).trigger("input");
	    }
    });
    
    $("body").on("input",".mesh-properties input.range-slider__range",function(){
	    $(this).closest(".form-group").find(".meshproperty-value").data("original-value",parseFloat($(this).val()));
    });
    
    if(window.ace && ace.config && !window.__aceConfigured) {
    	var aceBasePath = (typeof root !== "undefined" ? root : "./") + "lib/ace";
    	ace.config.set("basePath", aceBasePath);
    	ace.config.set("workerPath", aceBasePath);
    	ace.config.setModuleUrl("ace/mode/javascript_worker", aceBasePath + "/worker-javascript.js");
    	window.__aceConfigured = true;
    }
    
    codeEditor = ace.edit("shape-code");
	codeEditor.setTheme("ace/theme/chrome");
	codeEditor.getSession().setMode("ace/mode/javascript");
	codeEditor.getSession().setUseWorker(false);
	codeEditor.getSession().setUseWrapMode(true);
	codeEditor.setShowPrintMargin(false);
	codeEditor.setReadOnly(true);
	codeEditor.$blockScrolling = Infinity;
	codeEditor.setValue("");
});

var paceDebugEnabled = false;
try {
	paceDebugEnabled = window.localStorage && localStorage.getItem("sugarcad.paceDebug") === "1";
} catch(e) {}

if(window.Pace && paceDebugEnabled) {
	(function(){
		var lastProgress = null;
		var debugInterval = setInterval(function() {
			if(!window.Pace || !Pace.bar) return;
			var progress = Pace.bar.progress;
			if(progress !== lastProgress) {
				console.log("Pace progress:", progress, "running:", Pace.running, "readyState:", document.readyState);
				lastProgress = progress;
			}
		}, 1000);

		setTimeout(function() {
			if($(".total").hasClass("hided")) {
				console.warn("Pace still running after 15000ms", {
					running: Pace.running,
					progress: Pace.bar ? Pace.bar.progress : null,
					readyState: document.readyState,
					sources: Pace.sources || []
				});
			}
		}, 15000);

		Pace.on("done", function() {
			clearInterval(debugInterval);
		});
	})();
}

var finishSplash = function(){
		
	if($("#interface-switch").length > 0 && localStorage.getItem("sugarcad.kidInterface") == null){
		setTimeout(function(){
			$("#interface-switch").removeClass("ghost");
			$("#interface-switch .freehand-interface").addClass("animated-kids-freehand bounceInLeft");
			$("#interface-switch .classic-interface").addClass("animated-kids-classic bounceInRight");

			$('#interface-switch .freehand-interface').on("animationend oAnimationEnd mozAnimationEnd webkitAnimationEnd", function(){
				$('#interface-switch .freehand-interface').removeClass("animated-kids-freehand bounceInLeft")
				$('#interface-switch .freehand-interface .kids-label').addClass("animated bounceIn");
			});

			$('#interface-switch .classic-interface').on("animationend oAnimationEnd mozAnimationEnd webkitAnimationEnd", function(){
				$('#interface-switch .classic-interface').removeClass("animated-kids-classic bounceInRight")
				$('#interface-switch .classic-interface .kids-label').addClass("animated bounceIn");
			});

			$(".logo-container").addClass("shadow");
		},300);

	}else{
		$(".total").removeClass("hided");
	}
};

Pace.on("done", function(){
	finishSplash();
});

setTimeout(function() {
	if(window.Pace && Pace.running && Pace.bar && Pace.bar.progress > 99.5 && document.readyState === "complete") {
		console.warn("Pace still running after timeout, forcing splash finish");
		Pace.stop();
		finishSplash();
	}
}, 15000);

toastr.options.preventDuplicates = true;
toastr.options.timeOut = 1000;
toastr.options.extendedTimeOut = 0;
toastr.options.closeButton = true;

String.prototype.capitalize = function() {
    return this.charAt(0).toUpperCase() + this.slice(1);
}

String.prototype.replaceAll = function (find, replace) {
    var str = this;
    return str.replace(new RegExp(find.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'), 'g'), replace);
};

var translations = {
	"it" : {
		"anonymous_user_name" :  "Utente",
		"anonymous_user_surname" : "Anonimo",
		"png_sent" : "Immagine esportata con successo.",
		"stl_sent" : "STL esportato con successo.",
		"obj_sent" : "OBJ esportato con successo.",
		"spj_sent" : "SPJ esportato con successo.",
		"schematic_sent" : "SCHEMATIC esportato con successo.",
		"stel_send_error_1" : "ATTENZIONE: non è stato possibile inviare il tuo progetto. Il sistema ha riportato il seguente errore: ",
		"stel_send_error_2" : ". Ti invitiamo a riprovare in un secondo momento o a contattare l'assistenza. Ci scusiamo per il disagio.",
		"save_ok" : "Salvataggio effettuato",
		"no_rotation" : "ATTENZIONE: non è possibile ruotare gli oggetti fino a che almeno uno di essi sia è maniglia per la modalità 'Modifica a mano'.",
		"no_scale" : "ATTENZIONE: non è possibile ridimensionare gli oggetti fino a che su almeno uno di essi è una maniglia 'Modifica a mano'.",
		"too_complex" : "ATTENZIONE: l'oggetto selezionato è troppo complesso per essere modificato a mano. Se possibile semplificare l'oggetto per poterne eseguire la modifica manuale.",
		"file_not_supported" : "ATTENZIONE: tipo di file non supportato. Puoi caricare solo file di tipo .stl, .srelief, .obj, .svg o Progetti .spj.",
		"no_union" : "ATTENZIONE: il primo solido selezionato è troppo complesso, non è possibile unire i due solidi.",
		"no_intersect" : "ATTENZIONE: il primo solido selezionato è troppo complesso, non è possibile intersecare i due solidi.",
		"boolean_too_complex_union" : "ATTENZIONE: il secondo solido selezionato è troppo complesso, non è possibile unire i due solidi.",
		"boolean_too_complex_intersect" : "ATTENZIONE: il secondo solido selezionato è troppo complesso, non è possibile intersecare i due solidi.",
		"uniting" : "Unione in corso...",
		"intersecting" : "Intersezione in corso...",
		"enveloping" : "Inviluppo in corso...",
		"boolean_intersection_impossible" : "ATTENZIONE: per poter realizzare un'intersezione è necessario selezionare due oggetti non vuoti.",
		"boolean_no_solids" : "ATTENZIONE: non è possibile effettuare l'operazione perchè deve essere presente almeno un oggetto non vuoto.",
		"boolean_too_complex_union_2" : "ATTENZIONE: il solido generato dall'unione è troppo complesso, non è possibile unire i solidi.",
		"boolean_too_complex_intersect_2" : "ATTENZIONE: il generato dall'intersezione è troppo complesso, non è possibile intersecare i solidi.",
		"boolean_no_intersections" : "ATTENZIONE: i due solidi selezionati non hanno parti in comune, non è possibile effettuarne l'intersezione.",
		"boolean_error" : "ATTENZIONE: non è possibile effettuare l'operazione: l'errore riportato è: ",
		"font_normal" : "Normale",
		"font_bold" : "Grassetto",
		"font_thin" : "Fine",
		"font_medium" : "Medio",
		"font_halfbold" : "Semi Grassetto",
		"font_italic" : "Corsivo",
		"font_extrathin" : "Extra Fine",
		"font_condensed" : "Condensato",
		"font_extrabold" : "Extra Grassetto",
		"font_superbold" : "Super Grassetto",
		"font_ultrathin" : "Finissimo",
		"font_condensedlight" : "Condensato Fine",
		"font_condensednormal" : "Condensato Normale",
		"font_condensedbold" : "Condensato Grassetto",
		"file_name" : "senza-nome",
		"stl_too_large" : "ATTENZIONE: l'STL generato è troppo grande (più di 20 MB). Prova a scaricarlo.",
		"obj_too_large" : "ATTENZIONE: l'OBJ generato è troppo grande (più di 20 MB). Prova a scaricarlo.",
		"spj_too_large" : "ATTENZIONE: l'SPJ generato è troppo grande (più di 20 MB). Prova a scaricarlo.",
		"new_project_1" : "ATTENZIONE: creando un nuovo progetto perderai le modifiche non salvate. Vuoi creare veramente un nuovo progetto?",
		"new_project_2" : "Vuoi abbandonare il progetto attuale e crearne uno nuovo?",
		"delete_confirm_1" : "Vuoi veramente eliminare l'oggetto selezionato? Se l'oggetto ha repliche collegate, verranno eliminate anche le sue repliche. Conferrmi l'eliminazione?",
		"delete_confirm_2" : "Vuoi veramente eliminare gli oggetti selezionati? Se tra gli oggetti ne esistono alcuni che hanno repliche collegate, verranno eliminate anche le loro repliche. Conferrmi l'eliminazione?",
		"edit_not_saved" : "ATTENZIONE: eventuali modifiche non salvate andranno perse. Procedere?",
		"irreversible_operation" : "ATTENZIONE: questa operazione è irreversibile, se elimini definitivamente il progetto non potrai più recuperarlo. Vuoi veramente eliminare il progetto?",
		"general_error1" : "ATTENZIONE: Non è stato possibile completare l'operazione. Il sistema ha riportato il seguente errore:\n\n",
		"general_error2" : "\n\nCi scusiamo per l'inconveniente.",
		"save_ok" : "Progetto salvato correttamente",
		"save_ko" : "Oooops, qualcosa è andato storto. Per favore riprovare."
	},
	"en" : {
		"anonymous_user_name" :  "Anonymous",
		"anonymous_user_surname" : "User",
		"png_sent" : "Image exported successfully.",
		"stl_sent" : "STL exported successfully.",
		"obj_sent" : "OBJ exported successfully.",
		"spj_sent" : "SPJ exported successfully.",
		"schematic_sent" : "SCHEMATIC exported successfully.",
		"stel_send_error_1" : "WARNING: project not succesfully sent. Reported error is: ",
		"stel_send_error_2" : ". Please try again in a while or contact help. We apologize for the issue.",
		"save_ok" : "Saved",
		"no_rotation" : "WARNING: you can't rotate shapes if at least one of them is in 'Manual Editing' mode.",
		"no_scale" : "WARNING: you can't scale shapes if at least one of them is in 'Manual Editing' mode.",
		"too_complex" : "WARNING: selected shape is too complex to be manual edited. Please simplify it if you can.",
		"file_not_supported" : "WARNING: file type not allowed. You can upload only .stl, .srelief, .obj, .svg or Project .spj files.",
		"no_union" : "WARNING: first selected shape is too complex, union cannot be performed.",
		"no_intersect" : "WARNING: first selected shape is too complex, intersection cannot be performed.",
		"boolean_too_complex_union" : "WARNING: second selected shape is too complex, union cannot be performed.",
		"boolean_too_complex_intersect" : "WARNING: second selected shape is too complex, intersection cannot be performed.",
		"uniting" : "Performing union...",
		"intersecting" : "Performing intersection...",
		"enveloping" : "Performing envelope...",
		"boolean_intersection_impossible" : "WARNING: you need to select two solid shapes to perform an intersection.",
		"boolean_no_solids" : "WARNING: operation cannot be performed, you need to have at least one solid shape.",
		"boolean_too_complex_union_2" : "WARNING: generated shape is too complex, union cannot be performed.",
		"boolean_too_complex_intersect_2" : "WARNING: generated shape is too complex, intersection cannot be performed.",
		"boolean_no_intersections" : "WARNING: selected shapes have no common vertices, intersection cannot be performed.",
		"boolean_error" : "WARNING: action cannot be performed, error is: ",
		"font_normal" : "Regular",
		"font_bold" : "Bold",
		"font_thin" : "Thin",
		"font_medium" : "Medium",
		"font_halfbold" : "Demi Bold",
		"font_italic" : "Italic",
		"font_extrathin" : "Extra Thin",
		"font_condensed" : "Condensed",
		"font_extrabold" : "Extra Bold",
		"font_superbold" : "Super Bold",
		"font_ultrathin" : "Ultra Thin",
		"font_condensedlight" : "Condensed Thin",
		"font_condensednormal" : "Condensed Regular",
		"font_condensedbold" : "Condensed Bold",
		"file_name" : "unnamed",
		"stl_too_large" : "WARNING: generated STL is too large (more than 20 MB). Try to download it.",
		"obj_too_large" : "WARNING: generated OBJ is too large (more than 20 MB). Try to download it.",
		"spj_too_large" : "WARNING: generated SPJ is too large (more than 20 MB). Try to download it.",
		"new_project_1" : "WARNING: doing this you'll lose pending changes. Do you reaaly want to proceed?",
		"new_project_2" : "Do you really want to abandon this project and create a new one?",
		"delete_confirm_1" : "Do you really want to delete selected object? If this object has some linked replicas, all the replicas will be deleted as well. Confirm delete?",
		"delete_confirm_2" : "Do you really want to delete selected objects? If there are objects with some linked replicas, all the replicas will be deleted as well. Confirm delete?",
		"edit_not_saved" : "WARNING: pending changes will be lost. Proceed?",
		"irreversible_operation" : "WARNING: this action cannot be undone, if you definitively delete this project then you will not be able to recover it. Do you really want to definitively delete this project?",
		"general_error1" : "Warning: Operation not succesfully completed. System reported the following error:\n\n",
		"general_error2" : "\n\nWe apologize for the drawback.",
		"cannot_send_anonymous_email" : "WARNING: sending is disabled.",
		"save_ok" : "Project succesfully saved",
		"save_ko" : "Oooops, something went wrong. Please try again."
	}
};

// Keep dead legacy data available, but route the remaining cross-file active keys
// through the shared catalog and make unknown future locales non-throwing.
function bootstrapTranslation(key){
	var locale = ScholastiCADI18n.getLocale();
	var resources = window.ScholastiCADBootstrapLocales || {};
	var selected = resources[locale] || resources.it;
	return selected && selected.translation && selected.translation[key] !== undefined
		? selected.translation[key]
		: key;
}

translations = new Proxy(translations, {
	get: function(target, locale){
		var values = target[locale] || {};
		return new Proxy(values, {
			get: function(localized, key){
				if(key === "file_name"){ return ScholastiCADI18n.t("file.unnamed"); }
				if(key === "save_ok"){ return ScholastiCADI18n.t("project.saveSuccess"); }
				return localized[key];
			}
		});
	}
});


sugarcadApp.controller('mainController',function($scope, $rootScope,localStorageService,$http,$interval,$uibModal,$timeout,$sce) {
	// Inspector presentation routing only; inherited by the existing child scopes.
	$scope.isInspectorV2Type = function(type){
		if(type === "ScholafabraLogoGeometry" || type === "TextGeometry" || type === "SimpleRulerGeometry" || type === "SimpleSetSquareGeometry") return true;
		return type === "PyramidGeometry" || type === "BoxGeometry" ||
			type === "CylinderGeometry" || type === "ConeGeometry" ||
			type === "PrismapoligonaleGeometry" || type === "SphereGeometry" || type === "HalfsphereGeometry" || type === "TorusGeometry" || type === "TubesegmentGeometry" || type === "RoofGeometry" || type === "RoundedroofGeometry" || type === "HeartGeometry" || type === "StarGeometry";
	};
	var attachingDrawingSelection = false;
	var loadingObject = false;
	$scope.getDrawingSettingsFamily = function(geometry){
		if(!geometry) return null;
		if(geometry.splineVertices) return "spline";
		if(geometry.type === "FreehandGeometry" || geometry.curvePoints) return "freehand";
		if(geometry.type === "LatheGeometry" || geometry.latheRecipe || geometry._handDrawnLathe) return "lathe";
		if(geometry.type === "ArchGeometry") return "arch";
		if(geometry.type === "LineSolidGeometry") return "line";
		return null;
	};
	// Final-mesh Inspector routing is based on editable construction capability,
	// not on a primitive-name fallback. Geometry with saved construction inputs
	// remains on its dedicated legacy editor; mesh snapshots without such inputs
	// receive only the generic controls they can safely support.
	$scope.getDerivedMeshInspectorCapabilities = function(objectOrGeometry){
		var object = objectOrGeometry && objectOrGeometry.geometry ? objectOrGeometry : null;
		var geometry = object ? object.geometry : objectOrGeometry;
		if(!geometry || !Array.isArray(geometry.vertices) || !Array.isArray(geometry.faces)){
			return {finalMesh:false,color:false,position:false,modifiers:false,opacity:false,edgeOverlay:false};
		}
		var constructionFields = ["parameters","textParams","slicesSources","shapeSources","directionSources",
			"curvePoints","splineVertices","splineClosedPath","renderFunction","parametersMap"];
		var hasEditableConstruction = constructionFields.some(function(field){
			return geometry[field] !== undefined && geometry[field] !== null;
		});
		var finalMesh = !hasEditableConstruction;
		var modifierEditing = !(object && THREE.MeasurementCalibration.protects(object)) && finalMesh && ["BooledGeometry","HammeredGeometry","ImportedGeometry"].indexOf(geometry.type) !== -1;
		var opacityEditing = finalMesh && !!(object && !object.hole && object.material && !Array.isArray(object.material) &&
			typeof object.material.opacity === "number" && isFinite(object.material.opacity));
		return {
			finalMesh: finalMesh,
			color: !!(object && object.material && object.material.color),
			position: !!(object && object.position),
			modifiers: modifierEditing,
			// Final meshes serialize material opacity; edge visibility is a transient helper.
			opacity: opacityEditing,
			edgeOverlay: false
		};
	};
	$scope.isInspectorV2Object = function(object){
		return !!(object && object.geometry && (
			$scope.isInspectorV2Type(object.geometry.type) ||
			$scope.getDrawingSettingsFamily(object.geometry) ||
			$scope.getDerivedMeshInspectorCapabilities(object).finalMesh
		));
	};
	function recordDiagnostic(type, data){
		if(window.ScholastiCADDiagnostics){ window.ScholastiCADDiagnostics.record(type, data || {}); }
	}
	if(window.ScholastiCADDiagnostics){
		window.ScholastiCADDiagnostics.setContextProvider(function(){
			return { objectCount: Array.isArray($scope.sceneObjects) ? $scope.sceneObjects.length : 0 };
		});
	}
	//estensione delle funzioni toJSON di salvataggio per varie geometrie
	
	THREE.TextGeometry.prototype.toJSON = function(){
		var data = THREE.Geometry.prototype.toJSON.call( this );
		data.textParams = this.textParams;
		return data;
	}
	
	THREE.LatheGeometry.prototype.toJSON = function(){
		var data = THREE.Geometry.prototype.toJSON.call( this );
		data.slicesSources = this.slicesSources;
		return data;
	}
	
	THREE.ExtrudeGeometry.prototype.toJSON = function(){
		var data = THREE.Geometry.prototype.toJSON.call( this );
		data.slicesSources = this.slicesSources;
		data.directionSources = this.directionSources;
		data.extrudeSettings = this.extrudeSettings;
		data.shapeSources = this.shapeSources;
		data.drawAreaSizes = this.drawAreaSizes;
		data.curveType = this.curveType;
		return data;
	}
	
	//variabili cad
	$scope.presets = presets;								//presets delle stampanti per le dimensioni del piano
	$scope.activeTool = "pointer";							//strumento attivo
	$scope.activeContextualTool = "";						//strumento attivo nel menu in basso
	$scope.ambientLight;									//luce ambientale
	$scope.ambientLightCube;								//luce ambientale cubo helper
	$scope.antialias = true;								//antialias si/no
	$scope.arrowTransforming = false;
	$scope.blockling = false;								//flag sapere se sto salvando forme a blocchi
	$scope.generating = false;								//flag sapere se sto generando forme a blocchi
	$scope.booling = false;									//flag per sapere se sto fondendo/intersecando le geometrie
	$scope.boolingCancelled = false;						//flag per sapere se l'operazione booleana è stata annullata
	$scope.boolingTimeout = null;							//timeout di sicurezza per chiudere automaticamente il modale
	$scope.boolMessage = "";								//messaggio per la fusione

	var booleanNotice = null;
	$scope.clearBooleanNotice = function(){
		if(booleanNotice){ toastr.clear(booleanNotice, {force: true}); booleanNotice = null; }
	};
	$scope.notifyBoolean = function(key){
		$scope.clearBooleanNotice();
		var titles = {
			"boolean.error.invalidResult": "invalid",
			"boolean.error.contactOnlyUnion": "contact",
			"boolean.error.verificationIncomplete": "incomplete",
			"boolean.error.verificationBudget": "budget",
			"boolean.error.noIntersections": "empty",
			"boolean.notice.cancelledBody": "cancelled"
		};
		booleanNotice = toastr.info(ScholastiCADI18n.t(key), ScholastiCADI18n.t("boolean.notice." + (titles[key] || "failed")), {
			timeOut: 0, extendedTimeOut: 0, closeButton: true, tapToDismiss: false,
			escapeHtml: true, positionClass: "toast-bottom-right", toastClass: "toast sc-boolean-notice",
			closeHtml: '<button type="button">&times;</button>'
		});
		if(booleanNotice){
			booleanNotice.attr({role: "status", "aria-live": "polite"});
			booleanNotice.find(".toast-close-button").attr("aria-label", ScholastiCADI18n.t("boolean.notice.close")).on("keydown", function(event){
				if(event.key === "Enter" || event.key === " "){
					event.preventDefault(); event.stopPropagation(); $(this).trigger("click");
				}
			});
		}
	};
	$scope.sidebarVisible = true;							//stato della sidebar (aperta/chiusa)
	
	//funzione per aggiornare la classe sulla barra contestuale
	$scope.updateContextualBarPosition = function(){
		var contextualArea = document.getElementById('contextual-tools-area');
		if(contextualArea){
			if($scope.sidebarVisible){
				contextualArea.classList.remove('sidebar-closed');
				contextualArea.classList.add('sidebar-open');
			} else {
				contextualArea.classList.remove('sidebar-open');
				contextualArea.classList.add('sidebar-closed');
			}
		}
	};
	
	//funzione per aprire/chiudere la sidebar
	$scope.toggleSidebar = function(){
		$scope.sidebarVisible = !$scope.sidebarVisible;
		// Aggiorna la classe sulla barra contestuale per centrarla correttamente
		$scope.updateContextualBarPosition();
		// Ricalcola lo spazio di lavoro dopo che la transizione è completata (300ms come nel CSS)
		$timeout(function(){
			if($scope.onWindowResize){
				$scope.onWindowResize();
			}
		}, 300);
	};
	
	// Inizializza la posizione della barra contestuale all'avvio (sidebar parte aperta)
	$timeout(function(){
		$scope.updateContextualBarPosition();
	}, 100);
	
	//funzione per annullare l'operazione booleana in corso
	$scope.cancelBooling = function(){
		if(exactBooleanPilot && exactBooleanPilot.busy){exactBooleanPilot.cancel();return;}
		$scope.boolingCancelled = true;
		if(typeof $scope.activeBooleanDiagnostic === "function"){
			$scope.activeBooleanDiagnostic("cancelled", "cancelled");
		}
		if($scope.booleanEngine && typeof $scope.booleanEngine.abort === "function"){
			try{
				$scope.booleanEngine.abort();
			}catch(booleanAbortError){
				// noop
			}
		}
		$scope.safeApply(function(){
			$scope.booling = false;
			$rootScope.$broadcast("$$rebind::overlaysBurp");
		});
		$scope.notifyBoolean("boolean.notice.cancelledBody");
		if($scope.boolingTimeout){
			$timeout.cancel($scope.boolingTimeout);
			$scope.boolingTimeout = null;
		}
	};
	$scope.boundsForInsert = {								//limiti del piano per l'inserimento
		min : THREE.Vector3(),
		max : THREE.Vector3()
	};							
	$scope.camera;											//camera principale	
	$scope.cameraCube;										//camera per il cubo helper 
	$scope.cameraProjection = "perspective";					//tipo vista: perspective / orthographic
	$scope.cameraProjectionNotice = {
		visible: false,
		text: "",
		key: null
	};
	$scope.cameraProjectionNoticeTimeout = null;
	$scope.cameraPosStart;									//posizione iniziale della camera (prima della rotazione del piano)		
	$scope.cameraCubePosStart;								//posizione iniziale della camera del cubo helper (prima della rotazione del piano)		
	$scope.cameraZoom = 1;									//zoom della camera
	$scope.ctrlPressed = false;								//flag per sapere se è stato premuto il tasto CTRL
	$scope.cubeHelper;										//cubo helper per il movimento
	$scope.drawAreaRatio;									//serve per il resize
	$scope.disableRender = false;							//flag per disabilitare temporaneamente il render
	$scope.fonts = {										//fonts
		"cadbengali" : {
			name : "CAD Bengali Serif",
			object : null,
			weights : {"regular": "legacy.font.normal", "bold": "legacy.font.bold"},
			styles : {}
		},
		"cadscript" : {
			name : "CAD Script",
			object : null,
			weights : {
				"regular" : "legacy.font.normal"
			},
			styles : {}
		},
		"gentilis" : {
			name : "Gentilis",
			object : null,
			weights : {
				"regular" 	: "legacy.font.normal",
				"bold" 		: "legacy.font.bold"
			},
			styles : {}
		},
		"helvetiker" : {
			name : "Helvetiker",
			object : null,
			weights : {
				"regular" 	: "legacy.font.normal",
				"bold" 		: "legacy.font.bold"
			},
			styles : {}
		},
		"lato" : {
			name : "CAD Interface Sans",
			object : null,
			weights : {
				"thin" 				: "legacy.font.extraThin",
				"light" 			: "legacy.font.thin",
				"regular" 			: "legacy.font.normal",
				"medium" 			: "legacy.font.medium",
				"bold" 				: "legacy.font.bold",
				"extrabold" 		: "legacy.font.extraBold"
			},
			styles : {
				""	: "legacy.font.normal",
				"italic" : "legacy.font.italic"
			}
		},
		"optimer" : {
			name : "Optimer",
			object : null,
			weights : {
				"regular" 	: "legacy.font.normal",
				"bold" 		: "legacy.font.bold"
			},
			styles : {}
		},
		"orbitron" : {
			name : "CAD Geometric",
			object : null,
			weights : {
				"regular" 	: "legacy.font.normal",
				"bold" 		: "legacy.font.bold",
				"extrabold" : "legacy.font.extraBold"
			},
			styles : {}
		},
		"roboto" : {
			name : "CAD Humanist",
			object : null,
			weights : {
				"thin" 				: "legacy.font.extraThin",
				"light" 			: "legacy.font.thin",
				"condensed_light" 	: "legacy.font.condensedLight",
				"regular" 			: "legacy.font.normal",
				"condensed"			: "legacy.font.condensedNormal",
				"medium" 			: "legacy.font.medium",
				"bold" 				: "legacy.font.bold",
				"condensed_bold"	: "legacy.font.condensedBold",
				"extrabold" 		: "legacy.font.extraBold"
			},
			styles : {
				""	: "legacy.font.normal",
				"italic" : "legacy.font.italic"
			}
		},
		"notosansbengali" : {
			name : "CAD Bengali Sans",
			object : null,
			weights : {
				"thin" 			: "legacy.font.ultraThin",
				"light" 		: "legacy.font.thin",
				"regular" 		: "legacy.font.normal",
				"semibold" 		: "legacy.font.semibold",
				"bold" 			: "legacy.font.bold",
				"extrabold" 	: "legacy.font.extraBold"
			},
			styles : {}
		},
		"notoserifbengali" : {
			name : "CAD Bengali Serif",
			object : null,
			weights : {
				"thin" 			: "legacy.font.ultraThin",
				"light" 		: "legacy.font.thin",
				"regular" 		: "legacy.font.normal",
				"semibold" 		: "legacy.font.semibold",
				"bold" 			: "legacy.font.bold",
				"extrabold" 	: "legacy.font.extraBold"
			},
			styles : {}
		},
		"notosansarabic" : {
			name : "CAD Arabic",
			object : null,
			weights : {
				"thin" 			: "legacy.font.ultraThin",
				"light" 		: "legacy.font.thin",
				"regular" 		: "legacy.font.normal",
				"semibold" 		: "legacy.font.semibold",
				"bold" 			: "legacy.font.bold",
				"extrabold" 	: "legacy.font.extraBold",
				"black" 		: ""
			},
			styles : {}
		},
		"notosanssimpchinese" : {
			name : "CAD Han",
			object : null,
			weights : {
				"regular" 		: "legacy.font.normal",
				"bold" 			: "legacy.font.bold",
				"black" 		: ""
			},
			styles : {}
		}
	};


	$scope.fontFolder = root+"fonts/modeler/";					//cartella dei font
	$scope.fullscreen = false;									//flag per sapere se sono in modalità fullscreen
	$scope.grid;												//griglia del piano di lavoro
	$scope.gridSize = {											//dimensioni della griglia (in mm)
		w:250,
		h:190
	};
	$scope.workplaneGuides;										//indicatori visivi degli assi e bordo piano
	$scope.gridStep = 1;										//passo della griglia (in mm)
	$scope.hammeredObjects = {}									//modificatori per le forme hammered
	$scope.hammering = false;									//flag sapere se sto attivando la modifica a mano
	$scope.history = {											//storia (per gestire annulla / ripeti)
		actualState : 0,
		states 		: []	
	};
	$scope.importing = false;									//flag per l'importazione dell'stl
	$scope.importingSVG = false;								//flag per l'importazione dell'svg
	$scope.importingOBJ = false;								//flag per l'importazione dell'obj
	$scope.insertMode = false;									//flag per sapere se sto inserendo una mesh
	$scope.intersectables = [];									//mesh intercettabili dal mouse
	$scope.in3DireAvailable = false;
	$scope.lastShiftHammer = new THREE.Vector3();
	$scope.lastTransform = {
		scale : new THREE.Vector3(1,1,1),
		rotation : {x:0,y:0,z:0}
	};
	$scope.lightPositions = [									//luci della scena		
		[0, 10000, 0], 											//sole
		[0, -10000, 0]											//inferi
	];
	$scope.lastClick = 0;										//ultimo click
	$scope.lights = [];											//tutte le luci
	$scope.loadedFonts = {};									//font caricati
	$scope.loading = false;										//flag per caricamento
	$scope.lockedPlane = false;									//flag per bloccare la rotazione del piano
	$scope.maxPlaneHeight = 200;								//y massima degli oggetti (in mm)
	$scope.marqueeHelper;										//helper per la selezione multipla
	$scope.meshesIndex = 0;										//indice delle mesh
	$scope.mineColors = {
	    "#e9958c": "TNT",
	    "#e91d2e": "Block of Redstone",
	    "#951a20": "Redstone Ore",
	    "#fbc59a": "Glowstone",
	    "#f5831f": "Pumpkins",
	    "#e35c22": "Lava",
	    "#f8e6b7": "Sandstone",
	    "#ffdd1a": "Sponge",
	    "#e1ad34": "Block of Gold",
	    "#c8e4bd": "Slime Block",
	    "#46b74a": "Block of Emerald",
	    "#126936": "Leaves",
	    "#b0e8ef": "Prismarine",
	    "#75cddb": "Emerald Ore",
	    "#1c505a": "Diamond Ore",
	    "#85cee6": "Block of Diamond",
	    "#009ed7": "Ice",
	    "#0076a9": "Lapis Lazuli Block",
	    "#aebeed": "Packed Ice",
	    "#3b55a3": "Water",
	    "#192e62": "Lapis Lazuli Ore",
	    "#d3bfe5": "Hardened Clay",
	    "#7d3f98": "Wood Acacia / Dark Oak",
	    "#492e72": "Netherrack",
	    "#efb1d4": "Beacon",
	    "#d70b8c": "Stained Clay",
	    "#901c52": "Bricks",
	    "#e2c195": "Wood",
	    "#a97b50": "Dirt",
	    "#603913": "Soul Sand",
	    "#fafafa": "Snow",
	    "#dde2e4": "Block of Quartz",
	    "#bfc7cc": "Block of Iron",
	    "#a7adb1": "Stone",
	    "#61676a": "Bedrock",
	    "#2b2e31": "Obsidian"
	};

	$scope.mineColorIndexes = [];
	$scope.mineColorIndexes[46] = 15308172;
	$scope.mineColorIndexes[152] = 15277358;
	$scope.mineColorIndexes[73] = 9771552;
	$scope.mineColorIndexes[89] = 16500122;
	$scope.mineColorIndexes[86] = 16089887;
	$scope.mineColorIndexes[10] = 14900258;
	$scope.mineColorIndexes[24] = 16311991;
	$scope.mineColorIndexes[19] = 16768282;
	$scope.mineColorIndexes[41] = 14789940;
	$scope.mineColorIndexes[165] = 13165757; 
	$scope.mineColorIndexes[133] = 4634442; 
	$scope.mineColorIndexes[18] = 1206582; 
	$scope.mineColorIndexes[168] = 11593967; 
	$scope.mineColorIndexes[129] = 7720411; 
	$scope.mineColorIndexes[56] = 1855578; 
	$scope.mineColorIndexes[57] = 8769254; 
	$scope.mineColorIndexes[79] = 40663; 
	$scope.mineColorIndexes[22] = 30377; 
	$scope.mineColorIndexes[174] = 11452141; 
	$scope.mineColorIndexes[9] = 3888547; 
	$scope.mineColorIndexes[21] = 1650274; 
	$scope.mineColorIndexes[172] = 13877221; 
	$scope.mineColorIndexes[162] = 8208280; 
	$scope.mineColorIndexes[87] = 4796018; 
	$scope.mineColorIndexes[138] = 15708628; 
	$scope.mineColorIndexes[159] = 14093196; 
	$scope.mineColorIndexes[45] = 9444434; 
	$scope.mineColorIndexes[17] = 14860693; 
	$scope.mineColorIndexes[3] = 11107152; 
	$scope.mineColorIndexes[88] = 6306067; 
	$scope.mineColorIndexes[80] = 16448250; 
	$scope.mineColorIndexes[155] = 14541540; 
	$scope.mineColorIndexes[42] = 12568524; 
	$scope.mineColorIndexes[1] = 10988977; 
	$scope.mineColorIndexes[7] = 6383466;
	$scope.mineColorIndexes[49] = 2829873;
	

	$scope.modelerSettings = {									//settaggi di default
		projectName		: "",
		decimals		: true,
		selected_preset : $scope.presets[0],
		snap			: true,
		rotationSnap 	: 5,
		scaleSnap 		: 1,
		translationSnap : 1,
		lockProportions : false,
		autosave 		: true,  // Abilitato di default
		autoSaveInterval : 30,   // 30 secondi di default
		gridSize 		: $scope.gridSize,
		maxPlaneHeight	: $scope.maxPlaneHeight,
		maxPlaneVisible	: true,
		planeBounds		: true,
		antialias		: true,
		maxIsometryCopies : 50,  // Massimo copie per strumenti isometrie
		booleanEngine	: "manifold",
		booleanEngineFallback : true
	};
	$scope.shareAccess = {										//sblocco share URL per sessione corrente
		enabled: false,
		unlocked: false,
		sessionPassword: ""
	};
	$scope.mouse = new THREE.Vector2();							//posizione del mouse
	$scope.booleanEngine = null;									//facade booleane (legacy/manifold)
	$scope.booleanEngineReady = false;
	$scope.mouseCube = new THREE.Vector2();						//posizione del mouse per il cube helper
	$scope.newMesh = null;										//nuova mesh che viene inserita
	$scope.notSaved = false;									//flag per vedere quando va salvato
	$scope.orbit;												//sistema di orbit
	$scope.orbitCube;											//sistema di orbit per il cubo helper
	$scope.originalForReplicas = {};
	$scope.outlines = {};										//outlines delle mesh
	$scope.placing = false;										//flag per la funzione di appoggia sul piano
	$scope.plane;												//piano verticale
	$scope.plane2;												//piano orizzontale appoggiato sulla griglia
	$scope.prevCameraPos = new THREE.Vector3();					//posizione precedente della camera (serve per i settings)
	$scope.preventDeselct = false;								//flag per prevenire la deselezione
	$scope.prevSelectedObjects = [];							//array di appoggio per lo spostamento manuale
	$scope.projections = {};									//proiezioni delle mesh sul piano
	$scope.raycaster = new THREE.Raycaster();					//raycaster
	$scope.raycasterCube = new THREE.Raycaster();				//raycaster cubo helper
	$scope.renderer; 											//renderizzatore oggetti
	$scope.composer;											//pipeline post-processing scena principale
	$scope.renderPass;										//pass base per render della scena
	$scope.outlinePass;										//pass outline per oggetti selezionati
	$scope.selectionEdgeHelpers = {};							//outline selezione a silhouette (solo contorno esterno)
	$scope.selectionOutlineEnabled = true;
	$scope.selectionOutlineThicknessPx = 3.0;					//spessore outline in pixel (costante a zoom)
	$scope.selectionOutlineOpacity = 0.8;
	$scope.selectionOutlineColorHex = "#f8448f"; //  ff00ff
	$scope.surfaceGlowEnabled = true;								//glow materiale base/selezione (senza riflessi)
	$scope.surfaceGlowSelectedColorHex = "#f8448f";
	$scope.surfaceGlowNormalStrength = 0.08;
	$scope.surfaceGlowSelectedStrength = 0.26;
	$scope.surfaceGlowSelectedBlend = 0.45;
	$scope._selectionOutlineLastCount = null;					//riduce spam log outline
	$scope.overlapBadgesConfig = {								//config centralizzata badge overlap
		enabled: true,
		drawAreaSelector: "#draw-area",
		badgesContainerId: "overlap-badges",
		badgeIdPrefix: "overlap-badge-",
		positionSnap: 0.1,										//snap posizione in mm
		rotationSnapDeg: 1,										//snap rotazione in gradi
		scaleSnap: 0.05,											//snap dimensione in mm
		updateIntervalMs: 90										//throttle update overlay
	};
	$scope._overlapBadgesConfigKey = "";							//cache config per evitare setOptions ad ogni frame
	$scope.overlapBadges = null;								//manager overlay conteggio solidi sovrapposti
	$scope.rendererCube;										//renderizzatore oggetti cubo helper
	$scope.replicas = {};										//repliche delle mesh
	$scope.replicaSource;										//forma sorgente per la replica
	$scope.replicaBoundsOffsets = {								//offset massimo e minimo delle repliche rispetto al master
		max : new THREE.Vector3(),								//serve per il translate mode
		min : new THREE.Vector3()
	};
	$scope.roundableGeometries = [								//geometrie che possono essere stondate
		"CylinderGeometry",
		"ConeGeometry",
		"BoxGeometry",
		"RoofGeometry",
		"RoundedroofGeometry",
		"PyramidGeometry",
		"TetrahedronGeometry",
		"OctahedronGeometry",
		"IcosahedronGeometry",
		"DodecahedronGeometry"
	];
	$scope.ruler;												//righello
	$scope.tapeMeasure;										//strumento misura a nastro
	$scope.saving = false;										//flag per impedire salvataggi doppi
	$scope.scene; 												//scena di threejs
	$scope.sceneCube;											//scena di threejs cubo helper
	$scope.sceneObjects = [];									//le mesh della scena
	$scope.settingsObject = null;								//mesh che sto modificando col pannello dei settings
	$scope.settingsEdits = 0;									//modifiche alle impostazioni che i solidi non mostrano
	$scope.selectedObjects = [];								//mesh selezionate
	$scope.selectionColor = new THREE.Color("rgb(236,196,90)");	//colore per la selezione
	$scope.selectionGroup = new THREE.SelectionGroup();			//gruppo per la selezione
	$scope.shiftPressed = false;								//shift permuto (per selezione multipla)
	$scope.showAlignPanelFlag = false;
	$scope.showBlocklyPanelFlag = false;
	$scope.showFreehandPanelFlag = false;
	$scope.showRotationPanelFlag = false;
	$scope.showLathePanelFlag = false;
	$scope.showArchPanelFlag = false;
	$scope.showLinePanelFlag = false;
	$scope.showSplinePanelFlag = false;
	$scope.showUserdefinedPanelFlag = false;
	$scope.showIsometriePanelFlag = false;
	$scope.showProjectJournalFlag = false;
	$scope.projectJournalEntries = [];
	$scope.showSplitPanelFlag = false;
	$scope.translationOffset = new THREE.Vector3();				//posizione di partenza per l'oggetto che viene draggato
	$scope.dragClickPoint = null;									//punto di click originale sull'oggetto quando inizia il drag
	$scope.dragObjectPosition = null;								//posizione originale dell'oggetto quando inizia il drag
	$scope.steadyLight;											//luce mobile
	$scope.steadyLightCube;										//luce mobile cubo helper
	$scope.taperDimensions = {
		width : [1,0,0],
		depth : [0,0,1],
		widthDepth : [1,0,1]
	}
	$scope.taperNormals = {
		X : [1,0,0],
		Y : [0,0,1],
		Z : [0,1,0]
	};
	$scope.totalShiftHammer = new THREE.Vector3();				//shift totale della trasfromazione manuale
	$scope.touchDown = false;									//flag per sapere se ho iniziato un tocco
	$scope.transformer;											//helper per le trasformazioni
	//$scope.transformerLabels;									//helper per le misure delle trasformazioni
	$scope.transforming = false;								//flag per sapere se sto transformando qualche mesh
	$scope.translateMode = false;								//flag per sapere se sto trascinando una mesh
	$scope.updateEnded = false;
	$scope.updatesAvailable = false;							//flag per segnalare aggiornamenti disponibili
	$scope.updateOpened = false;
	$scope.updateOldVersion = version;
	$scope.updateNewVersion = "";
	$scope.updating = false;
	$scope.widePlane;											//piano enorme che si estende oltre la griglia
	$scope.wireframes = {};										//wireframe delle mesh
	
	//funzioni generali
	
	//aggiungi solido a blocchi
	$scope.addBlockly = function(){
		$rootScope.$broadcast("$$rebind::mainBurp");
		$scope.flushSelectionGroup();
		$scope.disableRender = true;
		$scope.stopAnimation();
		
		$scope.showBlocklyPanelFlag = true;
		$("#blockly-geometry-panel").addClass("on animated2 fadeInDown");
		
		$scope.orbit.disable();
		$scope.activeTool = "pointer";
		
		$timeout(function(){
			$rootScp.$broadcast("initDrawerBlockly");
		},10);
	}

	//aggiungi cubo
	$scope.addCube = function(){
		var geometry = new THREE.BoxGeometry( 20, 20, 20, 1, 1, 1);
		//geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {
			color:new THREE.Color("rgb(231, 76, 60)"),
			side: THREE.FrontSide
		} ));
		
		object.originalHex = new THREE.Color("rgb(231, 76, 60)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.height/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		return $scope.addObject( object );
	}
	
	//aggiungi cilindro
	$scope.addCylinder = function(){
		var geometry = new THREE.CylinderGeometry( 10, 10, 20, 48, 1, false, 0, Math.PI * 2 );
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(230, 126, 34)"),flatShading:true,side: THREE.FrontSide} ));
		
		object.originalHex = new THREE.Color("rgb(230, 126, 34)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.height/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi prisma poligonale
	$scope.addPrismapoligonale = function(){
		// Prisma poligonale: simile al cilindro ma con 6 lati di default
		// Parametri: radiusTop, radiusBottom, height, radialSegments (numero lati), heightSegments, openEnded, thetaStart, thetaLength
		var geometry = new THREE.CylinderGeometry( 10, 10, 20, 6, 1, false, 0, Math.PI * 2 );
		geometry.computeFlatVertexNormals();
		// Usa un tipo personalizzato per distinguerlo dal cilindro normale
		geometry.type = "PrismapoligonaleGeometry";
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("#68e3e1"),flatShading:true,side: THREE.FrontSide} ));
		
		object.originalHex = new THREE.Color("#68e3e1");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.height/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi cono
	$scope.addCone = function(){
		var geometry = new THREE.ConeGeometry( 10, 20, 48 , 1, false, 0, Math.PI * 2);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(155, 89, 182)"),flatShading:true,side: THREE.FrontSide} ));
		
		object.originalHex = new THREE.Color("rgb(155, 89, 182)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.height/2;
		object.position.z = $scope.orbit.center.z;
	
		object.castShadow = true;
		object.receiveShadow = false;
			
		return $scope.addObject( object );
	}
	
	//aggiungi dodecaedro
	$scope.addDodecahedron = function(){
		var geometry = new THREE.DodecahedronGeometry( 10, 0 );
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(219, 10, 91)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(219, 10, 91)");		
		
		geometry.computeBoundingBox();
		
		object.position.x = $scope.orbit.center.x;
		object.position.y = 0.5 * ( geometry.boundingBox.max.y - geometry.boundingBox.min.y );
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi solido di estrusione
	//aggiungi solido freehand
	$scope.addFreehand = function(){
		// Chiudi e reset altri pannelli
		$("#spline-geometry-panel").removeClass("on animated2 fadeInDown");
		$("#lathe-geometry-panel").removeClass("on animated2 fadeInDown");
		
		$scope.showSplinePanelFlag = false;
		$scope.showLathePanelFlag = false;
		
		// Reset toInsertMesh di tutti gli altri controller (prima di aprire il nuovo pannello)
		$rootScope.$broadcast("resetToInsertMesh");
		
		$scope.flushSelectionGroup();
		$scope.disableRender = true;
		$scope.stopAnimation();
		$scope.showFreehandPanelFlag = true;
		$rootScope.$broadcast("$$rebind::mainBurp");
		$("#freehand-geometry-panel").addClass("on animated2 fadeInDown");
		
		$scope.orbit.disable();
		$scope.activeTool = "pointer";
		
		$timeout(function(){
			$rootScp.$broadcast("initDrawerFreehand");
		},10);
		
	}
	
	//aggiungi tracciato a punti (spline)
	$scope.addSpline = function(){
		// Chiudi e reset altri pannelli
		$("#freehand-geometry-panel").removeClass("on animated2 fadeInDown");
		$("#lathe-geometry-panel").removeClass("on animated2 fadeInDown");
		
		$scope.showFreehandPanelFlag = false;
		$scope.showLathePanelFlag = false;
		
		// Reset toInsertMesh di tutti gli altri controller (prima di aprire il nuovo pannello)
		$rootScope.$broadcast("resetToInsertMesh");
		
		$rootScope.$broadcast("$$rebind::mainBurp");
		$scope.flushSelectionGroup();
		$scope.disableRender = true;
		$scope.stopAnimation();

		$scope.showSplinePanelFlag = true;
		
		$("#spline-geometry-panel").addClass("on animated2 fadeInDown");
		
		if($scope.orbit){
			$scope.orbit.disable();
		}
		$scope.activeTool = "pointer";
		$timeout(function(){
			console.log("SUGARCAD DEBUG: invio broadcast initDrawerSpline");
			$rootScp.$broadcast("initDrawerSpline");
		},10);
	}
	
	//aggiungi una mesh
	var insertRequest = 0;
	$scope.addGeometry = function(type,event){
		event.preventDefault();
		event.stopPropagation();
		
		$scope.lastClick = moment();
		$scope.preventDeselct = false;

		if(event.which != 3){
            var request = ++insertRequest;
			if(type.toLowerCase() != "lathe" 
				&& type.toLowerCase() != "extrude" 
				&& type.toLowerCase() != "freehand"
				&& type.toLowerCase() != "spline"
				&& type.toLowerCase() != "userdefined"
				&& type.toLowerCase() != "blockly"
				&& type.toLowerCase() != "textchinese"){ // Il cinese non attiva insertMode

				$scope.selectedObjects = [];
				$scope.selectObjects();
				$scope.insertMode = true;
				$scope.$broadcast("$$rebind::insertBurp");
				$scope.stopAnimation();
				$scope.startAnimation();
			}
			
			$scope.$parent.activeTool = "pointer";
			
			
			if(type.toLowerCase() === "setsquare" && window.ScholastiCADSetSquareWorker?.csgEnabled){
                $scope.newMesh = null;
                $scope.addSetSquare(undefined, function(geometry){
                    if(request !== insertRequest || !$scope.insertMode){
                        if(geometry) geometry.dispose();
                        return;
                    }
                    if(geometry){
                        if(!$scope.history.states.length){
                            $scope.initHistory(true, undefined, {commitImmediately:true});
                        }
                        $scope.newMesh = insertSetSquare(geometry);
                    }
                    else {
                        $scope.insertMode = false;
                        $scope.$broadcast("$rebind::insertBurp");
                    }
                });
                return;
            }
            $scope.newMesh = $scope["add"+type.capitalize()].call();
			
		}
	}
	
	//aggiungi semisfera
	$scope.addHalfsphere = function(){
		var geometry = new THREE.HalfsphereGeometry(10,24,24);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {
			color:new THREE.Color("rgb(155, 89, 182)"),
			flatShading:true,
			side: THREE.FrontSide
		} ));
		
		object.originalHex = new THREE.Color("rgb(155, 89, 182)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.radius/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi cuore
	$scope.addHeart = function(){
		var geometry = new THREE.HeartGeometry( 4, 10, 10, false, 0, 0, 0, 1 );
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(219, 10, 91)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(219, 10, 91)");		
		
		geometry.computeBoundingBox();
		
		object.position.x = $scope.orbit.center.x;
		object.position.y = 0.5 * ( geometry.boundingBox.max.y - geometry.boundingBox.min.y );
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi icosaedro
	$scope.addIcosahedron = function(){
		var geometry = new THREE.IcosahedronGeometry( 10, 0 );
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(26, 188, 156)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(26, 188, 156)");	
		geometry.computeBoundingBox();	
		
		object.position.x = $scope.orbit.center.x;
		object.position.y = 0.5 * ( geometry.boundingBox.max.y - geometry.boundingBox.min.y );
		object.position.z = $scope.orbit.center.z;
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	$scope.canEditArch = function(mesh){
		return !!(mesh && mesh.geometry?.type === "ArchGeometry" && $scope.sceneObjects.includes(mesh) &&
			!$scope.isChildOfBooled(mesh) && !mesh.children.length && !mesh.replicaMaster && !mesh.replicaCoords &&
			!mesh.geometry.twist && !mesh.geometry.bend && !mesh.geometry.taper);
	};

	$scope.addArch = function(mesh, event){
		event?.preventDefault();
		if($scope.showArchPanelFlag || $scope.disableRender || $scope.insertMode || (mesh && !$scope.canEditArch(mesh))) return;
		$scope.$broadcast("openArch", mesh, event?.currentTarget || document.activeElement);
	};

	$scope.canEditLine = function(mesh){
		return !!(mesh && mesh.geometry?.type === "LineSolidGeometry" && $scope.sceneObjects.includes(mesh) &&
			!$scope.isChildOfBooled(mesh) && !mesh.children.length && !mesh.replicaMaster && !mesh.replicaCoords &&
			!mesh.geometry.twist && !mesh.geometry.bend && !mesh.geometry.taper);
	};

	$scope.addLine = function(mesh, event){
		event?.preventDefault();
		if($scope.showLinePanelFlag || $scope.disableRender || $scope.insertMode || (mesh && !$scope.canEditLine(mesh))) return;
		$scope.$broadcast("openLine", mesh, event?.currentTarget || document.activeElement);
	};

	//aggiungi solido di rotazione
	$scope.addLathe = function(){
		// Chiudi e reset altri pannelli
		$("#freehand-geometry-panel").removeClass("on animated2 fadeInDown");
		$("#spline-geometry-panel").removeClass("on animated2 fadeInDown");
		
		$scope.showFreehandPanelFlag = false;
		$scope.showSplinePanelFlag = false;
		
		// Reset toInsertMesh di tutti gli altri controller
		$rootScope.$broadcast("resetToInsertMesh");
		
		$rootScope.$broadcast("$$rebind::mainBurp");
		$scope.flushSelectionGroup();
		$scope.disableRender = true;
		$scope.stopAnimation();

		$scope.showLathePanelFlag = true;
		
		$("#lathe-geometry-panel").addClass("on animated2 fadeInDown");
		
		if($scope.orbit){
			$scope.orbit.disable();
		}
		$scope.activeTool = "pointer";
		$timeout(function(){
			$rootScp.$broadcast("initDrawerLathe");
			// Forza aggiornamento binding dopo un breve delay
			$timeout(function(){
				$rootScope.$broadcast("$$rebind::latheBurp");
			}, 50);
		},10);
	}
	
	
	// Names are labels. Reserve imported descendants before assigning root labels.
	var reservedMeshNames = new Set();
	$scope.reserveObjectNames = function(objects){
		function reserve(object){
			if(object.name) reservedMeshNames.add(object.name);
			(object.children || []).forEach(reserve);
		}
		objects.forEach(function(entry){ reserve(entry.object || entry); });
	};
	$scope.nextMeshName = function(){
		if(!Number.isFinite($scope.meshesIndex)) $scope.meshesIndex = 0;
		var name;
		do { name = "mesh" + (++$scope.meshesIndex); } while(reservedMeshNames.has(name));
		reservedMeshNames.add(name);
		return name;
	};

	// THREE.clone preserves child order while assigning new UUIDs.
	function sourceObjectsForClone(source, clone){
		var originals = new Map();
		function pair(original, copied){
			originals.set(copied.uuid, original);
			for(var i = 0; i < original.children.length; i++) pair(original.children[i], copied.children[i]);
		}
		pair(source, clone);
		return originals;
	}

	//aggiungi un oggetto
	$scope.addObject = function(object,transform,preserveGeometryNormals){
		object.material.vertexColors = THREE.FaceColors;


		// A label collision never authorizes deleting another node.
		var existing = $scope.sceneObjects.find(function(entry){ return entry.uuid === object.uuid; });
		if(existing && existing !== object) $scope.deleteObject(existing);
		if(existing !== object) $scope.reserveObjectNames([object]);
		var sameName = !existing && object.name ? $scope.scene.getObjectByName(object.name, true) : null;
		if(object.name === "" || (sameName && sameName !== object)){
			object.name = $scope.nextMeshName();
		}
		
		if(!$scope.isDefined(transform)){
			object.rawTransform = {
				"scale" : new THREE.Vector3(1,1,1),
				"rotation" : new THREE.Euler(0,0,0,'XYZ'),
				"translation" : new THREE.Vector3(0,0,0)
			}	
		}else{
			object.rawTransform = transform;
			
			if($scope.modelerSettings.scaleSnap !== null){
				object.rawTransform.scale.copy(
					new THREE.Vector3(
						$scope.round(object.rawTransform.scale.x,1),
						$scope.round(object.rawTransform.scale.y,1),
						$scope.round(object.rawTransform.scale.z,1)
					)
				);
			}
		}
		if(!object.originalHex && object.material && object.material.color){
			object.originalHex = object.material.color.clone();
		}
		
		if(!object.hasOwnProperty("transformations")){
			object.transformations = [];
		}
		if(object.geometry && typeof object.geometry.computeBoundingBox === "function"){
			object.geometry.computeBoundingBox();
		}
		if(object.geometry && typeof object.geometry.computeBoundingSphere === "function"){
			object.geometry.computeBoundingSphere();
		}
		
		//se non è un modifier aggiungo la proiezione a terra ed il wireframe
		if(!$scope.isModifier(object)){
			//aggiungo la proiezione alla scena
			//se c'è già una proiezione con quel nome ignorala
			if(!$scope.projections.hasOwnProperty(object.name)){
				var planeProjection = new THREE.ObjectPlaneProjection(object);
				$scope.projections[object.name] = planeProjection;
				$scope.scene.add($scope.projections[object.name]);	
			}
			
			//aggiungo il wireframe alla scena
			//se c'è già un wireframe con quel nome ignoralo
			if(!$scope.wireframes.hasOwnProperty(object.name)){
				var wireframe = new THREE.Wireframe(object);
				$scope.wireframes[object.name] = wireframe;
				$scope.scene.add($scope.wireframes[object.name]);	
			}

			$scope.syncObjectOutline(object);

			// In insertMode non mostrare bordo/preview al centro scena: sarà visibile solo dopo il rilascio.
			if($scope.insertMode){
				if($scope.wireframes[object.name]){
					$scope.wireframes[object.name].visible = false;
				}
				if($scope.outlines[object.name]){
					$scope.outlines[object.name].visible = false;
				}
			}
		}


		
		if(!$scope.isModifier(object)){
			//aggiungo l'oggetto alla scena
			$scope.scene.add(object);
			$scope.sceneObjects = _.filter($scope.sceneObjects,function(obj){
				return obj !== object;
			});
		
			$scope.sceneObjects.push(object);
		}else{
			//aggiungo il modifier all'oggetto padre
			var parent = $scope.getMeshFromModifier(object);
			object.position.sub(parent.position.clone());
			parent.add(object);
		}
		if(object.updateMatrixWorld){
			object.updateMatrixWorld(true);
		}
		
		//flag per identificare la mesh come spazio vuoto o meno
		if(!object.hasOwnProperty("hole")){
			object.hole = false;
		}
		if(!object.geometry.hasOwnProperty("hole")){
			object.geometry.hole = false;
		}
		
		//flag per indicare se la mesh è il risultato di operazioni booleane (unione, sottrazione o intersezione)
		if(!object.hasOwnProperty("booled")){
			object.booled = false;
		}
		if(!object.geometry.hasOwnProperty("booled")){
			object.geometry.booled = false;
		}
		
		if(object.hole && $scope.outlines[object.name]){
			$scope.outlines[object.name].visible = true;
			var targetPos = new THREE.Vector3();
			object.getWorldPosition(targetPos);
			$scope.outlines[object.name].position.copy(targetPos);
		}else if($scope.outlines[object.name]){
			// Bordi spigoli sempre visibili (niente outline selezione post-process).
			$scope.outlines[object.name].visible = !$scope.insertMode;
		}

		if(!preserveGeometryNormals) object.geometry.computeFlatVertexNormals();
		if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(object)){
			$scope.projections[object.name].update();
			$scope.wireframes[object.name].update();
			$scope.outlines[object.name]?.update();
		}

		return object;
	}
	
	//aggiungi ottaedro
	$scope.addOctahedron = function(){
		var geometry = new THREE.OctahedronGeometry( 10, 0);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(230, 126, 34)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(230, 126, 34)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.radius;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		return $scope.addObject( object );
	}
	
	//aggiungi piramide
	$scope.addPyramid = function(){
		var geometry = new THREE.PyramidGeometry( 20, 20, 20, 1, 1, 1, 4, true);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(236,178,13)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(236,178,13)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.height/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		return $scope.addObject( object );
	}
	
	//aggiungi tetto
	$scope.addRoof = function(){
		var geometry = new THREE.RoofGeometry( 20, 10, 20, 1, 1, 1);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(26, 188, 156)"),side: THREE.FrontSide,flatShading:true} ));
		
		object.originalHex = new THREE.Color("rgb(26, 188, 156)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.height/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		return $scope.addObject( object );
	}
	
	//aggiungi tetto arrotondato
	$scope.addRoundedroof = function(){
		var geometry = new THREE.RoundedroofGeometry( 20, 20, 1, 16, 1);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(231, 76, 60)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(231, 76, 60)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.width/4;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		return $scope.addObject( object );
	}
	
	//aggiungi sfera
	$scope.addSphere = function(){
		var geometry = new THREE.SphereGeometry(10,24,24);
		geometry.computeFlatVertexNormals();

		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {
			color:new THREE.Color("rgb(0, 162, 219)"),
			flatShading:true,
			side: THREE.FrontSide
		} ));
		
		object.originalHex = new THREE.Color("rgb(0, 162, 219)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.radius;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi stella
	$scope.addStar = function(){
		var geometry = new THREE.StarGeometry(5, 3, 6, false, 0, 0, 0, 1 );
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(0, 162, 219)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(0, 162, 219)");		
		
		geometry.computeBoundingBox();
		
		object.position.x = $scope.orbit.center.x;
		object.position.y = 0.5 * ( geometry.boundingBox.max.y - geometry.boundingBox.min.y );
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi logo Scholafabra
	$scope.addScholafabraLogo = function(){
		var geometry = new THREE.ScholafabraLogoGeometry(40, 10, 10, false, 0, 0, 0, 1, true, false,
			THREE.ScholafabraLogoGeometry.CAD_GENERATOR);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(130, 96, 98)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(130, 96, 98)");		
		
		geometry.computeBoundingBox();
		
		object.position.x = $scope.orbit.center.x;
		object.position.y = 0.5 * ( geometry.boundingBox.max.y - geometry.boundingBox.min.y );
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}

	//aggiungi righello parametrico
	$scope.addRuler = function(){
		var geometry = new THREE.SimpleRulerGeometry(100, 25, 2.5, 'centimeters', false, true);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(189, 195, 199)"),side: THREE.FrontSide,flatShading:true} ));

		object.originalHex = new THREE.Color("rgb(189, 195, 199)");

		geometry.computeBoundingBox();

		object.position.x = $scope.orbit.center.x;
		object.position.y = -geometry.boundingBox.min.y;
		object.position.z = $scope.orbit.center.z;

		object.castShadow = true;
		object.receiveShadow = false;

		object.userData.measurementCalibrated = true;
		return $scope.addObject( object );
	}

	//aggiungi squadra parametrica
	$scope.addSetSquare = function(recipe, publish){
        var client = window.ScholastiCADSetSquareWorker;
        if(client && client.csgEnabled){
            return client.createCSG(recipe).then(function(geometry){
                if(publish || geometry) return $scope.$apply(function(){ return publish ? publish(geometry) : insertSetSquare(geometry); });
            }).catch(function(error){
                $scope.$evalAsync(function(){
                    if(publish) publish(null);
                    $scope.setSquareBetaError = error.message;
                    toastr.error(error.message, undefined, {escapeHtml: true});
                });
            });
        }
        return insertSetSquare(new THREE.SimpleSetSquareGeometry(100, 100, 3, 'isosceles', true, false, true));
    };
    function insertSetSquare(geometry){
		geometry.computeFlatVertexNormals();
		var setSquareColor = new THREE.Color("#f6b751");
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:setSquareColor,side: THREE.FrontSide,flatShading:true} ));

		object.originalHex = setSquareColor.clone();

		geometry.computeBoundingBox();

		object.position.x = $scope.orbit.center.x;
		var flatBoundary = geometry.parameters.setSquareGenerator === "csg-v1" || typeof SetSquareConformingNegativeGeometry !== 'undefined' &&
			SetSquareConformingNegativeGeometry.canUseNoChamferNegative(geometry.parameters);
		object.position.y = flatBoundary ? -geometry.boundingBox.min.y :
			0.5 * ( geometry.boundingBox.max.y - geometry.boundingBox.min.y );
		object.position.z = $scope.orbit.center.z;

		object.castShadow = true;
		object.receiveShadow = false;

		object.userData.measurementCalibrated = true;
		return $scope.addObject( object );
	}

	//aggiungi tetraedro
	$scope.addTetrahedron = function(){
		var geometry = new THREE.TetrahedronGeometry( 10, 0 );
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(42, 61, 117)"),side: THREE.FrontSide,flatShading:true} ));
	
		object.originalHex = new THREE.Color("rgb(42, 61, 117)");		
		geometry.computeBoundingBox();	
		object.position.x = $scope.orbit.center.x;
		object.position.y = 0.5 * ( geometry.boundingBox.max.y - geometry.boundingBox.min.y );
		object.position.z = $scope.orbit.center.z;
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi testo
	$scope.addText = function(){
		var fontDir = "lato";
		var fontName = fontDir+"-regular";
		var stringText = ScholastiCADI18n.t("textPrimitive.defaultText");
		var loader = new THREE.FontLoader();
		
		var textDefaults = {
			font: $scope.loadedFonts[fontName],
			size: 10,
			height: 3,
			curveSegments:3,
			bevelEnabled:false,
			bevelThickness:0,
			bevelSize:1
		};
		var geometry = new THREE.TextGeometry( stringText, textDefaults );
		geometry.computeFlatVertexNormals();
		geometry.computeBoundingBox();
		
		var rotationMatrix = new THREE.Matrix4();
			
		//quaterna di base
		var quaternion = new THREE.Quaternion();
		
		//traslazione di base
		var translation = new THREE.Vector3(0,0,0);
		
		//setto la scala a seconda della scala della mesh
		var scale = new THREE.Vector3(1,1,1);
		
		//setto la quaterna a seconda della rotazione della mesh
		quaternion.setFromEuler(new THREE.Euler(
			Math.PI * 1.5,
			0,
			0,
			"XYZ"	
		));
		//compongo la matrice ed aggiornaro la mesh
		rotationMatrix.compose(translation,quaternion,scale);
		geometry.applyMatrix( rotationMatrix );
		geometry.center();
				
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(243, 156, 18)"),flatShading:true,side: THREE.FrontSide} ));
		object.originalHex = new THREE.Color("rgb(243, 156, 18)");

		var geometrySizes = {
			width 	: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
			height 	: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
			depth 	: geometry.boundingBox.max.z - geometry.boundingBox.min.z,
		}
		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometrySizes.height/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		object.geometry.textParams = {
			font 			: fontName,
			text 			: stringText,
			height 			: textDefaults.height,
			size			: textDefaults.size,
			curveSegments 	: textDefaults.curveSegments,
			bevelEnabled 	: textDefaults.bevelEnabled,
			bevelThickness 	: textDefaults.bevelThickness,
			bevelSize 		: textDefaults.bevelSize
		};
		ScholastiCADTextReconstruction.stamp(object.geometry,$scope.loadedFonts[fontName],fontName);
		
		return $scope.addObject( object );
	}
	
	//aggiungi testo arabo Noto Sans Arabic
	$scope.addTextArabic = function(){
		var fontDir = "notosansarabic";
		var fontName = fontDir+"-regular";
		var stringText = "نص";
		var loader = new THREE.FontLoader();
		
		// Mappatura nome file
		var fontFileName = "NotoSansArabic_Regular";
		
		var textDefaults = {
			font: $scope.loadedFonts[fontName],
			size: 10,
			height: 3,
			curveSegments:3,
			bevelEnabled:false,
			bevelThickness:0,
			bevelSize:1
		};
		
		if(typeof($scope.loadedFonts[fontName]) != "undefined"){
			var geometry = new THREE.TextGeometry( stringText, textDefaults );
			geometry.computeFlatVertexNormals();
			geometry.computeBoundingBox();
			
			var rotationMatrix = new THREE.Matrix4();
			var quaternion = new THREE.Quaternion();
			var translation = new THREE.Vector3(0,0,0);
			var scale = new THREE.Vector3(1,1,1);
			
			quaternion.setFromEuler(new THREE.Euler(
				Math.PI * 1.5,
				0,
				0,
				"XYZ"	
			));
			rotationMatrix.compose(translation,quaternion,scale);
			geometry.applyMatrix( rotationMatrix );
			geometry.center();
					
			var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(243, 156, 18)"),flatShading:true,side: THREE.FrontSide} ));
			object.originalHex = new THREE.Color("rgb(243, 156, 18)");

			var geometrySizes = {
				width 	: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
				height 	: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
				depth 	: geometry.boundingBox.max.z - geometry.boundingBox.min.z,
			}
			
			object.position.x = $scope.orbit.center.x;
			object.position.y = geometrySizes.height/2;
			object.position.z = $scope.orbit.center.z;
			
			object.castShadow = true;
			object.receiveShadow = false;
			object.geometry.textParams = {
				font 			: fontName,
				text 			: stringText,
				height 			: textDefaults.height,
				size			: textDefaults.size,
				curveSegments 	: textDefaults.curveSegments,
				bevelEnabled 	: textDefaults.bevelEnabled,
				bevelThickness 	: textDefaults.bevelThickness,
				bevelSize 		: textDefaults.bevelSize
			};
			
			return $scope.addObject( object );
		}else{
			// Il nome del file viene passato direttamente, THREE.FontLoader gestisce automaticamente la codifica
			var fontPath = $scope.fontFolder+fontDir+"/"+fontFileName+'.json';
			console.log("Caricamento font da: "+fontPath);
			loader.load( fontPath, function ( fontLoaded ) {
				if(!fontLoaded){
					console.error("Errore nel caricamento del font: "+fontPath);
					return;
				}
				$scope.loadedFonts[fontName] = fontLoaded;
				window.loadedFonts[fontName] = fontLoaded;
				textDefaults.font = fontLoaded;
				
				var geometry = new THREE.TextGeometry( stringText, textDefaults );
				geometry.computeFlatVertexNormals();
				geometry.computeBoundingBox();
				
				var rotationMatrix = new THREE.Matrix4();
				var quaternion = new THREE.Quaternion();
				var translation = new THREE.Vector3(0,0,0);
				var scale = new THREE.Vector3(1,1,1);
				
				quaternion.setFromEuler(new THREE.Euler(
					Math.PI * 1.5,
					0,
					0,
					"XYZ"	
				));
				rotationMatrix.compose(translation,quaternion,scale);
				geometry.applyMatrix( rotationMatrix );
				geometry.center();
						
				var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(243, 156, 18)"),flatShading:true,side: THREE.FrontSide} ));
				object.originalHex = new THREE.Color("rgb(243, 156, 18)");

				var geometrySizes = {
					width 	: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
					height 	: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
					depth 	: geometry.boundingBox.max.z - geometry.boundingBox.min.z,
				}
				
				object.position.x = $scope.orbit.center.x;
				object.position.y = geometrySizes.height/2;
				object.position.z = $scope.orbit.center.z;
				
				object.castShadow = true;
				object.receiveShadow = false;
				object.geometry.textParams = {
					font 			: fontName,
					text 			: stringText,
					height 			: textDefaults.height,
					size			: textDefaults.size,
					curveSegments 	: textDefaults.curveSegments,
					bevelEnabled 	: textDefaults.bevelEnabled,
					bevelThickness 	: textDefaults.bevelThickness,
					bevelSize 		: textDefaults.bevelSize
				};
				
				$scope.addObject( object );
				// Imposta newMesh per insertMode - questo permetterà a onWindowMouseUp di gestire correttamente la selezione
				$scope.newMesh = object;
				// Reimposta activeTool per evitare che rimanga in modalità drag
				$scope.$parent.activeTool = "pointer";
				$scope.activeTool = "pointer";
				$scope.$apply();
				if(typeof($scope.render) === 'function'){
					$scope.render();
				}
				if(typeof($scope.startAnimation) === 'function'){
					$scope.startAnimation();
				}
			}, undefined, function(error){
				console.error("Errore nel caricamento del font: "+fontPath, error);
			});
		}
	}
	
	//aggiungi testo bengali Noto Serif Bengali
	$scope.addTextBengaliNoto = function(){
		var fontDir = "notoserifbengali";
		var fontName = fontDir+"-regular";
		var stringText = "টেক্সট";
		var loader = new THREE.FontLoader();
		
		// Mappatura nome file
		var fontFileName = "NotoSerifBengali_Regular";
		
		var textDefaults = {
			font: $scope.loadedFonts[fontName],
			size: 10,
			height: 3,
			curveSegments:3,
			bevelEnabled:false,
			bevelThickness:0,
			bevelSize:1
		};
		
		if(typeof($scope.loadedFonts[fontName]) != "undefined"){
			var geometry = new THREE.TextGeometry( stringText, textDefaults );
			geometry.computeFlatVertexNormals();
			geometry.computeBoundingBox();
			
			var rotationMatrix = new THREE.Matrix4();
			var quaternion = new THREE.Quaternion();
			var translation = new THREE.Vector3(0,0,0);
			var scale = new THREE.Vector3(1,1,1);
			
			quaternion.setFromEuler(new THREE.Euler(
				Math.PI * 1.5,
				0,
				0,
				"XYZ"	
			));
			rotationMatrix.compose(translation,quaternion,scale);
			geometry.applyMatrix( rotationMatrix );
			geometry.center();
					
			var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(243, 156, 18)"),flatShading:true,side: THREE.FrontSide} ));
			object.originalHex = new THREE.Color("rgb(243, 156, 18)");

			var geometrySizes = {
				width 	: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
				height 	: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
				depth 	: geometry.boundingBox.max.z - geometry.boundingBox.min.z,
			}
			
			object.position.x = $scope.orbit.center.x;
			object.position.y = geometrySizes.height/2;
			object.position.z = $scope.orbit.center.z;
			
			object.castShadow = true;
			object.receiveShadow = false;
			object.geometry.textParams = {
				font 			: fontName,
				text 			: stringText,
				height 			: textDefaults.height,
				size			: textDefaults.size,
				curveSegments 	: textDefaults.curveSegments,
				bevelEnabled 	: textDefaults.bevelEnabled,
				bevelThickness 	: textDefaults.bevelThickness,
				bevelSize 		: textDefaults.bevelSize
			};
			
			return $scope.addObject( object );
		}else{
			// Il nome del file viene passato direttamente, THREE.FontLoader gestisce automaticamente la codifica
			var fontPath = $scope.fontFolder+fontDir+"/"+fontFileName+'.json';
			console.log("Caricamento font da: "+fontPath);
			loader.load( fontPath, function ( fontLoaded ) {
				if(!fontLoaded){
					console.error("Errore nel caricamento del font: "+fontPath);
					return;
				}
				$scope.loadedFonts[fontName] = fontLoaded;
				window.loadedFonts[fontName] = fontLoaded;
				textDefaults.font = fontLoaded;
				
				var geometry = new THREE.TextGeometry( stringText, textDefaults );
				geometry.computeFlatVertexNormals();
				geometry.computeBoundingBox();
				
				var rotationMatrix = new THREE.Matrix4();
				var quaternion = new THREE.Quaternion();
				var translation = new THREE.Vector3(0,0,0);
				var scale = new THREE.Vector3(1,1,1);
				
				quaternion.setFromEuler(new THREE.Euler(
					Math.PI * 1.5,
					0,
					0,
					"XYZ"	
				));
				rotationMatrix.compose(translation,quaternion,scale);
				geometry.applyMatrix( rotationMatrix );
				geometry.center();
						
				var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(243, 156, 18)"),flatShading:true,side: THREE.FrontSide} ));
				object.originalHex = new THREE.Color("rgb(243, 156, 18)");

				var geometrySizes = {
					width 	: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
					height 	: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
					depth 	: geometry.boundingBox.max.z - geometry.boundingBox.min.z,
				}
				
				object.position.x = $scope.orbit.center.x;
				object.position.y = geometrySizes.height/2;
				object.position.z = $scope.orbit.center.z;
				
				object.castShadow = true;
				object.receiveShadow = false;
				object.geometry.textParams = {
					font 			: fontName,
					text 			: stringText,
					height 			: textDefaults.height,
					size			: textDefaults.size,
					curveSegments 	: textDefaults.curveSegments,
					bevelEnabled 	: textDefaults.bevelEnabled,
					bevelThickness 	: textDefaults.bevelThickness,
					bevelSize 		: textDefaults.bevelSize
				};
				
				$scope.addObject( object );
				// Imposta newMesh per insertMode - questo permetterà a onWindowMouseUp di gestire correttamente la selezione
				$scope.newMesh = object;
				// Reimposta activeTool per evitare che rimanga in modalità drag
				$scope.$parent.activeTool = "pointer";
				$scope.activeTool = "pointer";
				$scope.$apply();
				if(typeof($scope.render) === 'function'){
					$scope.render();
				}
				if(typeof($scope.startAnimation) === 'function'){
					$scope.startAnimation();
				}
			}, undefined, function(error){
				console.error("Errore nel caricamento del font: "+fontPath, error);
			});
		}
	}
	
	//aggiungi testo cinese semplificato Noto Sans SC
	$scope.addTextChinese = function(){
		var fontDir = "notosanssimpchinese";
		var fontName = fontDir+"-regular";
		var stringText = "文本";
		var loader = new THREE.FontLoader();
		
		// Mappatura nome file
		var fontFileName = "NotoSansSC_Regular";
		
		var textDefaults = {
			font: $scope.loadedFonts[fontName],
			size: 10,
			height: 3,
			curveSegments:3,
			bevelEnabled:false,
			bevelThickness:0,
			bevelSize:1
		};
		
		if(typeof($scope.loadedFonts[fontName]) != "undefined"){
			var geometry = new THREE.TextGeometry( stringText, textDefaults );
			geometry.computeFlatVertexNormals();
			geometry.computeBoundingBox();
			
			var rotationMatrix = new THREE.Matrix4();
			var quaternion = new THREE.Quaternion();
			var translation = new THREE.Vector3(0,0,0);
			var scale = new THREE.Vector3(1,1,1);
			
			quaternion.setFromEuler(new THREE.Euler(
				Math.PI * 1.5,
				0,
				0,
				"XYZ"	
			));
			rotationMatrix.compose(translation,quaternion,scale);
			geometry.applyMatrix( rotationMatrix );
			geometry.center();
					
			var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(243, 156, 18)"),flatShading:true,side: THREE.FrontSide} ));
			object.originalHex = new THREE.Color("rgb(243, 156, 18)");

			var geometrySizes = {
				width 	: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
				height 	: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
				depth 	: geometry.boundingBox.max.z - geometry.boundingBox.min.z,
			}
			
			object.position.x = $scope.orbit.center.x;
			object.position.y = geometrySizes.height/2;
			object.position.z = $scope.orbit.center.z;
			
			object.castShadow = true;
			object.receiveShadow = false;
			object.geometry.textParams = {
				font 			: fontName,
				text 			: stringText,
				height 			: textDefaults.height,
				size			: textDefaults.size,
				curveSegments 	: textDefaults.curveSegments,
				bevelEnabled 	: textDefaults.bevelEnabled,
				bevelThickness 	: textDefaults.bevelThickness,
				bevelSize 		: textDefaults.bevelSize
			};
			
			return $scope.addObject( object );
		}else{
			// Il nome del file viene passato direttamente, THREE.FontLoader gestisce automaticamente la codifica
			var fontPath = $scope.fontFolder+fontDir+"/"+fontFileName+'.json';
			console.log("Caricamento font da: "+fontPath);
			loader.load( fontPath, function ( fontLoaded ) {
				if(!fontLoaded){
					console.error("Errore nel caricamento del font: "+fontPath);
					return;
				}
				$scope.loadedFonts[fontName] = fontLoaded;
				window.loadedFonts[fontName] = fontLoaded;
				textDefaults.font = fontLoaded;
				
				var geometry = new THREE.TextGeometry( stringText, textDefaults );
				geometry.computeFlatVertexNormals();
				geometry.computeBoundingBox();
				
				var rotationMatrix = new THREE.Matrix4();
				var quaternion = new THREE.Quaternion();
				var translation = new THREE.Vector3(0,0,0);
				var scale = new THREE.Vector3(1,1,1);
				
				quaternion.setFromEuler(new THREE.Euler(
					Math.PI * 1.5,
					0,
					0,
					"XYZ"	
				));
				rotationMatrix.compose(translation,quaternion,scale);
				geometry.applyMatrix( rotationMatrix );
				geometry.center();
						
				var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(243, 156, 18)"),flatShading:true,side: THREE.FrontSide} ));
				object.originalHex = new THREE.Color("rgb(243, 156, 18)");

				var geometrySizes = {
					width 	: geometry.boundingBox.max.x - geometry.boundingBox.min.x,
					height 	: geometry.boundingBox.max.y - geometry.boundingBox.min.y,
					depth 	: geometry.boundingBox.max.z - geometry.boundingBox.min.z,
				}
				
				object.position.x = $scope.orbit.center.x;
				object.position.y = geometrySizes.height/2;
				object.position.z = $scope.orbit.center.z;
				
				object.castShadow = true;
				object.receiveShadow = false;
				object.geometry.textParams = {
					font 			: fontName,
					text 			: stringText,
					height 			: textDefaults.height,
					size			: textDefaults.size,
					curveSegments 	: textDefaults.curveSegments,
					bevelEnabled 	: textDefaults.bevelEnabled,
					bevelThickness 	: textDefaults.bevelThickness,
					bevelSize 		: textDefaults.bevelSize
				};
				
				$scope.addObject( object );
				// Il cinese non attiva insertMode, quindi l'oggetto viene solo aggiunto senza selezione
			}, undefined, function(error){
				console.error("Errore nel caricamento del font: "+fontPath, error);
			});
		}
	}
	
	//aggiungi toro
	$scope.addTorus = function(){
		var geometry = new THREE.TorusGeometry( 7.5, 2.5, 24, 24, Math.PI * 2 );
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {color:new THREE.Color("rgb(26, 188, 156)"),flatShading:true,side: THREE.FrontSide} ));
		
		
		var rotationMatrix = new THREE.Matrix4();
			
		//quaterna di base
		var quaternion = new THREE.Quaternion();
		
		//traslazione di base
		var translation = new THREE.Vector3(0,0,0);
		
		//setto la scala a seconda della scala della mesh
		var scale = new THREE.Vector3(1,1,1);
		
		//setto la quaterna a seconda della rotazione della mesh
		quaternion.setFromEuler(new THREE.Euler(
			Math.PI * 1.5,
			0,
			0,
			"XYZ"	
		));
		//compongo la matrice ed aggiornaro la mesh
		rotationMatrix.compose(translation,quaternion,scale);
		geometry.applyMatrix( rotationMatrix );
		geometry.center();
		
		
		object.originalHex = new THREE.Color("rgb(26, 188, 156)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.tube;
		object.position.z = $scope.orbit.center.z;
	
		object.castShadow = true;
		object.receiveShadow = false;
		return $scope.addObject( object );
	}
	
	//aggiungi segmento di tubo
	$scope.addTubesegment = function(){
		var geometry = new THREE.TubesegmentGeometry(8, 10, 20, 48, false, 0, 0, 0, 1);
		geometry.computeFlatVertexNormals();
		var object = new THREE.Mesh( geometry, new THREE.MeshLambertMaterial( {
			color:new THREE.Color("rgb(219, 10, 91)"),
			flatShading:true,
			side: THREE.FrontSide
		} ));
		
		object.originalHex = new THREE.Color("rgb(219, 10, 91)");		
		object.position.x = $scope.orbit.center.x;
		object.position.y = geometry.parameters.height/2;
		object.position.z = $scope.orbit.center.z;
		
		object.castShadow = true;
		object.receiveShadow = false;
		
		return $scope.addObject( object );
	}
	
	//aggiungi solido definito dall'utente
	$scope.addUserdefined = function(){
		$rootScope.$broadcast("$$rebind::mainBurp");
		$scope.flushSelectionGroup();
		$scope.disableRender = true;
		$scope.stopAnimation();
		
		$scope.showUserdefinedPanelFlag = true;
		$("#userdefined-geometry-panel").addClass("on animated2 fadeInDown");
		
		$scope.orbit.disable();
		$scope.activeTool = "pointer";
		
		$timeout(function(){
			$rootScp.$broadcast("initDrawerUserdefined");
		},10);
	}
	
	//applica la trasformazione all'oggetto
	$scope.applyTransformation = function(mesh){
		if(THREE.MeasurementCalibration.hasNonUnitScale(mesh.scale) && THREE.MeasurementCalibration.protects(mesh)) return;
		if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(mesh)){
			mesh.updateMatrix(); return;
		}
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyOperation([mesh], 'Geometry bake');
		}
		//matrice di rotazione di base
		var rotationMatrix = new THREE.Matrix4();
		
		//quaterna di base
		var quaternion = new THREE.Quaternion();
		
		//traslazione di base
		var translation = new THREE.Vector3(0,0,0);
		
		//setto la scala a seconda della scala della mesh
		var scale = mesh.scale.clone();
		
		
		//setto la quaterna a seconda della rotazione della mesh
		quaternion.setFromEuler(mesh.rotation.clone());
		//compongo la matrice ed aggiornaro la mesh
		rotationMatrix.compose(translation,quaternion,scale);
		
		
		mesh.traverse(function(child){
			
			if(child.children.length <= 0){
				//se è una delle mesh selezionate aggiorna la posizione relativa al gruppo di selezione
				if(child.geometry.type == "ModifierGeometry"){
					child.applyMatrix( child.parent.parent.matrixWorld );
					child.position.sub(child.parent.parent.position.clone());
					var scale = new THREE.Vector3(1,1,1);
					rotationMatrix.compose(translation,quaternion,scale);
				}else{
					child.applyMatrix( child.parent.matrixWorld );
					child.position.sub(child.parent.position.clone());
				}
				
			}
			child.updateMatrix();
			
			child.geometry.applyMatrix( rotationMatrix );
			child.geometry.computeBoundingBox();	
			
			//resetto rotazione e scala ai valori di default
			child.rotation.set( 0, 0, 0 );
			child.scale.set( 1, 1, 1 );
			child.updateMatrix(); 
			$scope.render();	
		});
	}
	

	// Inizializza la facade booleane (step 1 migrazione kernel booleane).
	$scope.initBooleanEngine = function(){
		if(!THREE.BooleanEngine || !THREE.BooleanBackends){
			console.warn("[BooleanEngine] moduli non disponibili, uso flusso legacy diretto.");
			$scope.booleanEngine = null;
			$scope.booleanEngineReady = false;
			return null;
		}

		var preferredBackend = ($scope.modelerSettings && $scope.modelerSettings.booleanEngine) || "manifold";
		var allowFallback = !($scope.modelerSettings && $scope.modelerSettings.booleanEngineFallback === false);

		var engine = new THREE.BooleanEngine({
			backend: preferredBackend,
			fallbackBackend: "legacyThreeCSG",
			onWarning: function(info){
				var fallbackMessage = (info && info.error && info.error.message) ? info.error.message : null;
				console.warn("[BooleanEngine] fallback", info, fallbackMessage);
				if(info && info.details){
					console.warn("[BooleanEngine] fallback details", info.details);
				}
				if(typeof toastr !== "undefined"){
					if(info && info.type === "boolean-input-nonmanifold"){
						toastr.warning(ScholastiCADI18n.t("boolean.warning.nonManifoldFallback"));
					}else{
						toastr.warning(ScholastiCADI18n.t("boolean.warning.legacyFallback"));
					}
				}
			}
		});

		if(THREE.BooleanBackends.legacyThreeCSG){
			engine.registerBackend("legacyThreeCSG", THREE.BooleanBackends.legacyThreeCSG());
		}
		if(THREE.BooleanBackends.manifold){
			engine.registerBackend("manifold", THREE.BooleanBackends.manifold({
				workerUrl: "js/workers/manifold-boolean-worker.js",
				manifoldScriptUrl: "../../lib/manifold/manifold.js",
				manifoldWasmUrl: "../../lib/manifold/manifold.wasm",
				requestTimeoutMs: 30000
			}));
		}

		if(!engine.setBackend(preferredBackend)){
			engine.setBackend("legacyThreeCSG");
		}

		$scope.booleanEngine = engine;
		$scope.booleanEngineReady = true;

		console.log("[BooleanEngine] inizializzato", {
			active: engine.getBackendName(),
			registered: engine.getRegisteredBackends(),
			fallback: allowFallback
		});

		return engine;
	};

	$scope.getBooleanEngine = function(){
		if(!$scope.booleanEngine){
			return $scope.initBooleanEngine();
		}
		return $scope.booleanEngine;
	};

	if(typeof window !== "undefined"){
		window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG = window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG || [];
		window.clearScholastiCADBooleanDebugLog = function(){
			window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG = [];
			return window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG;
		};
		window.downloadScholastiCADBooleanDebugLog = function(){
			var now = new Date();
			var padDebugDate = function(value){
				return value < 10 ? "0" + value : String(value);
			};
			var timestamp =
				now.getFullYear() +
				padDebugDate(now.getMonth() + 1) +
				padDebugDate(now.getDate()) + "-" +
				padDebugDate(now.getHours()) +
				padDebugDate(now.getMinutes()) +
				padDebugDate(now.getSeconds());
			var exported = {
				metadata: {
					exportedAt: now.toISOString(),
					location: window.location ? window.location.href : null,
					userAgent: window.navigator ? window.navigator.userAgent : null,
					booleanDebugEnabled: window.SCHOLASTICAD_BOOLEAN_DEBUG === true,
					boundaryEdgeDumpEnabled: window.SCHOLASTICAD_BOOLEAN_DEBUG_BOUNDARY_EDGES === true,
					eventCount: (window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG || []).length
				},
				events: window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG || []
			};
			var blob = new Blob([JSON.stringify(exported, null, 2)], { type: "application/json" });
			var url = URL.createObjectURL(blob);
			var link = document.createElement("a");
			link.href = url;
			link.download = "scholasticad-boolean-debug-" + timestamp + ".json";
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			setTimeout(function(){ URL.revokeObjectURL(url); }, 0);
			return exported;
		};
	}

	// API booleana unificata: backend selezionabile (legacy/manifold) + fallback.
	$scope.runBooleanPair = function(operation, meshA, meshB, options){
        // BETA-057 controlled Logo never enters the generic Boolean.
        if(window.ScholastiCADSetSquareBeta && window.ScholastiCADSetSquareBeta.canLocalLogo(operation,meshA,meshB)){ return window.ScholastiCADSetSquareBeta.localLogoCut(meshA,meshB,options); }
		var engine = $scope.getBooleanEngine();
		if(!engine){
			return Promise.reject(new Error("BOOLEAN_ENGINE_NOT_READY"));
		}

		var opts = _.extend({}, options || {});
		if(!opts.backend && $scope.modelerSettings && $scope.modelerSettings.booleanEngine){
			opts.backend = $scope.modelerSettings.booleanEngine;
		}
		if($scope.modelerSettings && $scope.modelerSettings.booleanEngineFallback === false){
			opts.allowFallback = false;
		}
		if(typeof opts.autoRepair === "undefined"){
			opts.autoRepair = true;
		}
		return engine.run(operation, meshA, meshB, opts);
	};

	// Lazy developer/pilot facade. Flag-OFF commands retain the legacy body below.
	var exactBooleanPublicationExperiment = null;
	var exactBooleanPilot = null;
	$scope.getExactBooleanPilot = function(){
		if(!exactBooleanPilot)exactBooleanPilot=new ScholastiCADExactBooleanPilot.Controller($scope);
		return exactBooleanPilot;
	};
	$scope.isGeometryToolAllowed = function(values){
		if(!(values || $scope.selectedObjects).every(function(o){return ScholastiCADGeometryAuthority.capabilities(o).canMutateGeometry;})){
			ScholastiCADExactBooleanPilot.notify('EXACT_OPERATION_UNSUPPORTED');return false;
		}
		return true;
	};
	$scope.$on('$destroy',function(){
		if(exactBooleanPilot && exactBooleanPilot.busy)exactBooleanPilot.cancel();
		if(exactBooleanPublicationExperiment)exactBooleanPublicationExperiment.dispose();
	});
	$scope.getExactBooleanPublicationExperiment = function(){
		if(!ScholastiCADGeometryAuthority.enabled()){
			var error=new Error('Exact publication experiment is disabled.');error.code='EXACT_AUTHORITY_DISABLED';throw error;
		}
		if(!window.ScholastiCADExactBooleanPublication){
			var pending=new Error('Await ScholastiCADExactBooleanPilot.ensureLoaded() before synchronous controller access.');pending.code='EXACT_INTEGRATION_NOT_LOADED';throw pending;
		}
		if(!exactBooleanPublicationExperiment)exactBooleanPublicationExperiment=new ScholastiCADExactBooleanPublication.Controller($scope);
		return exactBooleanPublicationExperiment;
	};
	$scope.publishExactBooleanExperiment = function(operation,objects){
		return ScholastiCADExactBooleanPilot.ensureLoaded().then(function(){return $scope.getExactBooleanPublicationExperiment().publish(operation,objects);});
	};
	// Product UI boundary also handles exact leaves left in scene after opt-out.
	$scope.requestBoolean = function(mode){
		$scope.clearBooleanNotice();
		try{return $scope.boolObjects(mode);}catch(error){
			if(error.code==='EXACT_BOOLEAN_UNAVAILABLE'){ScholastiCADExactBooleanPilot.notify('EXACT_PUBLICATION_UNSUPPORTED');return;}
			throw error;
		}
	};

	//realizzo un'operazione booleana sulle mesh selezionate: unione, sottrazione o intersezione	
	$scope.boolObjects = function(mode, options){
		if(ScholastiCADExactBooleanPilot.enabled())return $scope.getExactBooleanPilot().run(mode,$scope.selectedObjects.slice(),options);
		if(exactBooleanPilot)exactBooleanPilot.record({pilotEnabled:false,route:'legacy',operation:mode});
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyBoolean($scope.selectedObjects);
		}
		try{
			options = options || {};
			var boolObjectsOptions = options;
			var recordHistory = options.recordHistory !== false;
			var captureBooleanHistory = function(){
				return { states: $scope.history.states.slice(), actualState: $scope.history.actualState, notSaved: $scope.notSaved };
			};
			var commitBooleanHistory = function(checkpoint){
				if(!recordHistory){ return true; } // Aggregate callers own their final checkpoint.
				try{
					$scope.initHistory(undefined, undefined, { commitImmediately: true });
					var committedIndex = Math.min(checkpoint.actualState + 1, checkpoint.states.length);
					if($scope.history.states.length !== committedIndex + 1 || $scope.history.actualState !== committedIndex ||
						$scope.history.states[committedIndex] === checkpoint.states[committedIndex]){
						throw new Error("Boolean History snapshot was not committed");
					}
					for(var i = 0; i < committedIndex; i++){
						if($scope.history.states[i] !== checkpoint.states[i]){
							throw new Error("Boolean History prefix was modified");
						}
					}
					return true;
				}catch(historyError){
					// Never expose an unreplayable successful result. Restore the last committed scene.
					$scope.history.states = checkpoint.states;
					$scope.history.actualState = checkpoint.actualState;
					try{
						$scope.transformer.detach();
						$scope.selectionGroup.flush();
						$scope.selectedObjects = [];
						restoreHistorySceneSnapshot(checkpoint.states[checkpoint.actualState], true);
						$scope.deselectAll();
					}catch(rollbackError){ console.error("Boolean History rollback failed:", rollbackError); }
					$scope.notSaved = checkpoint.notSaved;
					console.error("BOOLEAN_HISTORY_COMMIT_FAILED", historyError);
					finishBooleanDiagnostic("failure", "history");
					$scope.safeApply(function(){ $scope.booling = false; $rootScope.$broadcast("$$rebind::overlaysBurp"); $scope.$broadcast("$$rebind::historyBurp"); });
					$scope.render();
					$scope.notifyBoolean("boolean.error.operationFailed");
					return false;
				}
			};
			var onBooleanStep = typeof options.onBooleanStep === "function" ? options.onBooleanStep : null;
			var booleanStepSequence = 0;
			var notifyBooleanStep = function(step){
				if(!onBooleanStep){ return; }
				try { onBooleanStep(step); } catch(ignoreBooleanStepObserver) {}
			};
			var booleanStepReason = function(error){
				var code = String(error && error.code || "").toUpperCase();
				var message = String(error && error.message || error || "").toUpperCase();
				if(code.indexOf("GEOMETRY") >= 0 || code.indexOf("MANIFOLD") >= 0 || message.indexOf("GEOMETRY") >= 0 || message.indexOf("MANIFOLD") >= 0 || message.indexOf("TOPOLOGY") >= 0){ return "geometry"; }
				if(code.indexOf("BUILD") >= 0 || code.indexOf("EMPTY") >= 0 || code.indexOf("TIMEOUT") >= 0 || message.indexOf("BUILD") >= 0 || message.indexOf("EMPTY") >= 0 || message.indexOf("TIMEOUT") >= 0){ return "build"; }
				return error instanceof Error ? "exception" : "unknown";
			};
			var booleanDiagnosticStartedAt = Date.now();
			var booleanDiagnosticDone = false;
			var booleanDiagnosticInputCount = ($scope.selectedObjects || []).length;
			var booleanDiagnosticKind = mode === "intersect" ? "boolean_intersection" : (($scope.selectedObjects || []).some(function(item){ return item && item.hole === true; }) ? "boolean_subtract" : "boolean_union");
			var booleanCountRange = function(count){ count = Math.max(0, Math.round(Number(count) || 0)); if(count === 0){ return "0"; } if(count === 1){ return "1"; } if(count === 2){ return "2"; } if(count <= 5){ return "3-5"; } if(count <= 10){ return "6-10"; } if(count <= 50){ return "11-50"; } return "51+"; };
			var finishBooleanDiagnostic = function(result, reasonCode, outputCount){
				if(booleanDiagnosticDone || !recordHistory || mode === "envelope"){ return; }
				booleanDiagnosticDone = true;
				if($scope.activeBooleanDiagnostic === finishBooleanDiagnostic){ $scope.activeBooleanDiagnostic = null; }
				if(window.ScholastiCADDiagnostics && typeof window.ScholastiCADDiagnostics.recordDomainOperation === "function"){
					window.ScholastiCADDiagnostics.recordDomainOperation(booleanDiagnosticKind, { result: result, durationMs: Date.now() - booleanDiagnosticStartedAt, inputCountRange: booleanCountRange(booleanDiagnosticInputCount), outputObjectCountRange: typeof outputCount === "number" ? booleanCountRange(outputCount) : undefined, reasonCode: reasonCode });
				}
			};
			if(recordHistory && mode !== "envelope"){ $scope.activeBooleanDiagnostic = finishBooleanDiagnostic; }
			//mesh da cui partire nelle operazioni booleane: inizialmente è nulla
			var envVertices = [];
			var envGeom = new THREE.Geometry();
	
			//controllo se ci sono replica masters
			var masters = $scope.selectionGroup.getReplicaMasters();
	
			//solidi da unire fra loro
			var solids = [];
	
			//vuoti da sottrarre ai solidi
			var holes = [];
	
			var selectedBooleanOperands = [];
			//per ogni mesh selezionata la inserisco nella lista dei solidi o dei vuoti
			_.each($scope.selectedObjects,function(selected){
				var booleanOperand = selected;
				var shouldMergeBeforeBoolean = true;
				if(
					selected &&
					selected.geometry &&
					(selected.geometry.type === "SimpleRulerGeometry" || selected.geometry.type === "SimpleSetSquareGeometry")
				){
					// Per righello/squadra custom evitiamo mergeVertices prima della booleana:
					// puo' collassare dettagli fini (numeri/scanalature) e rendere l'input non manifold.
					shouldMergeBeforeBoolean = false;
				}
				if(shouldMergeBeforeBoolean && selected.geometry && typeof selected.geometry.mergeVertices === "function") {
					// Boolean preparation owns its mutable geometry; scene operands stay unchanged on failure.
					booleanOperand = selected.clone(false);
					booleanOperand.parent = selected.parent;
					booleanOperand.geometry = $scope.cloneGeometry(selected.geometry);
					booleanOperand.hole = selected.hole;
					booleanOperand.originalHex = selected.originalHex;
					booleanOperand.geometry.mergeVertices();
				}
				selectedBooleanOperands.push(booleanOperand);
				//se è un solido aggiungilo ai solidi
				if(!selected.hole){
					solids.push(booleanOperand);
					if(selected.replicaMaster){
						//se è un replica master aggiungi anche le sue repliche ai solidi
						_.each($scope.replicas[selected.name].replicas,function(replica){
							replica.position.sub($scope.selectionGroup.position.clone());
							solids.push(replica);
						});		
					}
				}else{
					//se è un vuoto aggiungilo ai vuoti
					holes.push(booleanOperand);
					if(selected.replicaMaster){
						//se è un replica master aggiungi anche le sue repliche ai vuoti
						_.each($scope.replicas[selected.name].replicas,function(replica){
							replica.position.sub($scope.selectionGroup.position.clone());
							holes.push(replica);
						});		
					}
				}
	
				//se è una mesh hammered elimino i punti di controllo dei vertici prima di effettuare l'operazione booleana
				if($scope.hammeredObjects.hasOwnProperty(selected.name)){
				
					_.each($scope.hammeredObjects[selected.name],function(child){
						$scope.deleteObject(child);
					});
					
					selected.children = [];
					
					delete($scope.hammeredObjects[selected.name]);
				}
	
			});
	
			//se non c'è neanche un solido non posso effettuare l'operazione, qualsiasi essa sia
			if(solids.length <=0 ){
				finishBooleanDiagnostic("failure", "invalid-selection");
				$scope.notifyBoolean("boolean.error.noSolids");
				return;
			}
			var referenceMesh = solids[0];

			var hole = false;
			//preparo un oggetto per calcolare il bounding box del gruppo
			var gr = {
				geometry : new THREE.Geometry(),
				children : []
			}
			
			_.each(selectedBooleanOperands,function(obj){
				if(!obj.hole){
					gr.children.push(obj.clone());
				}
			});
			
			//calcolo il bounding box del gruppo
			var complexBox = $scope.getComplexBoundingBox(gr);
			
			//reset del flag di annullamento
			$scope.boolingCancelled = false;
			
			//cancella eventuale timeout precedente
			if($scope.boolingTimeout){
				$timeout.cancel($scope.boolingTimeout);
				$scope.boolingTimeout = null;
			}
			
			//apro una modale per mostrare il messaggio di operazione booleana
			$scope.safeApply(function(){
				$scope.booling = true;	
				if(mode == "union"){
					$scope.boolMessage = ScholastiCADI18n.t("boolean.progress.union");
				}else if(mode == "envelope"){
					$scope.boolMessage = ScholastiCADI18n.t("boolean.progress.envelope");
				}else{
					$scope.boolMessage = ScholastiCADI18n.t("boolean.progress.intersection");
				}

				$rootScope.$broadcast("$$rebind::overlaysBurp");
			});
			
			//timeout di sicurezza: chiude automaticamente il modale dopo 120 secondi
			$scope.boolingTimeout = $timeout(function(){
				if($scope.booling){
					$scope.cancelBooling();
					$scope.notifyBoolean("boolean.error.operationTimeoutClose");
				}
			}, 120000); // 120 secondi
	
			//se sto cercando di realizzare un'intersezione ed ho meno di due solidi selezionati ritorna errore
			if(mode == "intersect" && solids.length < 2){
				finishBooleanDiagnostic("failure", "precondition");
				if($scope.boolingTimeout){
					$timeout.cancel($scope.boolingTimeout);
					$scope.boolingTimeout = null;
				}
				$scope.notifyBoolean("boolean.error.intersectionRequiresSolids");
				$scope.safeApply(function(){
					$scope.booling = false;	
					$rootScope.$broadcast("$$rebind::overlaysBurp");
				});
				return;
			}
			
			//istante in cui inizio a realizzare l'operazione booleana
			var now = moment();
			
			
			$timeout(function(){
				//controlla se l'operazione è stata annullata
				if($scope.boolingCancelled){
					return;
				}

				// Percorso principale: BooleanEngine (backend legacy/manifold selezionabile).
				var selectedBooleanBackend = ($scope.modelerSettings && $scope.modelerSettings.booleanEngine) || "manifold";
				if(mode !== "envelope" && typeof $scope.runBooleanPair === "function") {
					var fallbackUsed = false;
					var lastResultMeta = null;
					var hasFineBooleanDetails = function(mesh){
						if(!mesh || !mesh.geometry){
							return false;
						}
						if(mesh.geometry.type === "ScholafabraLogoGeometry"){
							// Il logo ha dettagli sottili e triangoli piccoli:
							// cleanup/merge aggressivi nel post-bool possono aprire seam.
							return true;
						}
						if(mesh.geometry.type === "SimpleRulerGeometry"){
							var rp = mesh.geometry.parameters || {};
							var rRoundCorners = parseFloat(rp.roundCorners);
							if(!isFinite(rRoundCorners)){ rRoundCorners = 0; }
							return !!(rp.showNumbers || rp.negativeMarks || rp.enableChamfer || rRoundCorners > 0);
						}
					if(mesh.geometry.type === "SimpleSetSquareGeometry"){
						var sp = mesh.geometry.parameters || {};
						var sRoundCorners = parseFloat(sp.roundCorners);
						if(!isFinite(sRoundCorners)){ sRoundCorners = 0; }
						return !!(sp.showNumbers || sp.negativeMarks || sp.enableChamfer || sRoundCorners > 0);
					}
					if(mesh.geometry.type === "BooledGeometry"){
						// Risultati booleani derivati da geometrie fini (logo/tacche/scanalature):
						// trattali come "fine details" anche nei passi successivi per evitare
						// cleanup aggressivi che riaprono seam/boundary.
						return mesh.geometry.__preserveThinChamferStrip === true;
					}
					return false;
				};
					var preserveBooleanTopology = false;
					_.each(solids, function(s){ if(hasFineBooleanDetails(s)){ preserveBooleanTopology = true; } });
					_.each(holes, function(h){ if(hasFineBooleanDetails(h)){ preserveBooleanTopology = true; } });
					var forceLegacyChain = false;
					var booleanDebugSequence = 0;
					var lastBooleanDebugStep = null;
					var isBooleanDebugEnabled = function(){
						return typeof window !== "undefined" && window.SCHOLASTICAD_BOOLEAN_DEBUG === true;
					};
					var describeBooleanDebugObject = function(mesh){
						if(!mesh){
							return null;
						}
						return {
							id: mesh.id !== undefined ? mesh.id : null,
							uuid: mesh.uuid || null,
							name: mesh.name || null,
							geometryType: mesh.geometry && mesh.geometry.type ? mesh.geometry.type : null
						};
					};
					var booleanDebugLog = function(eventName, details){
						if(!isBooleanDebugEnabled() || typeof console === "undefined" || !console.log){
							return;
						}
						var payload = _.extend({
							sequence: ++booleanDebugSequence,
							event: eventName
						}, details || {});
						window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG = window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG || [];
						window.SCHOLASTICAD_BOOLEAN_DEBUG_LOG.push(payload);
						console.log("[ScholastiCAD Boolean Debug]", payload);
					};
					var getBooleanDebugGeometry = function(input){
						var source = input && input.geometry ? input.geometry : input;
						if(!source){
							return null;
						}
						var cloned = typeof source.clone === "function" ? source.clone() : source;
						if(THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.ensureGeometry === "function"){
							return THREE.BooleanGeometryUtils.ensureGeometry(cloned) || cloned;
						}
						return cloned;
					};
					var computeBooleanDebugSignedVolume = function(geometry){
						if(!geometry || !geometry.vertices || !geometry.faces){
							return null;
						}
						var volume = 0;
						for(var vi = 0; vi < geometry.faces.length; vi++){
							var face = geometry.faces[vi];
							var a = geometry.vertices[face.a];
							var b = geometry.vertices[face.b];
							var c = geometry.vertices[face.c];
							if(!a || !b || !c){
								return null;
							}
							volume += (
								a.x * (b.y * c.z - b.z * c.y) -
								a.y * (b.x * c.z - b.z * c.x) +
								a.z * (b.x * c.y - b.y * c.x)
							) / 6;
						}
						return isFinite(volume) ? volume : null;
					};
					var countBooleanDebugConnectedComponents = function(geometry){
						if(!geometry || !geometry.faces || geometry.faces.length === 0){
							return 0;
						}
						var vertexFaces = {};
						var fi;
						for(fi = 0; fi < geometry.faces.length; fi++){
							var face = geometry.faces[fi];
							var faceVertices = [face.a, face.b, face.c];
							for(var fvi = 0; fvi < faceVertices.length; fvi++){
								var vertexIndex = faceVertices[fvi];
								vertexFaces[vertexIndex] = vertexFaces[vertexIndex] || [];
								vertexFaces[vertexIndex].push(fi);
							}
						}
						var visited = {};
						var components = 0;
						for(fi = 0; fi < geometry.faces.length; fi++){
							if(visited[fi]){
								continue;
							}
							components++;
							var queue = [fi];
							visited[fi] = true;
							while(queue.length){
								var currentFaceIndex = queue.pop();
								var currentFace = geometry.faces[currentFaceIndex];
								var currentVertices = [currentFace.a, currentFace.b, currentFace.c];
								for(var cvi = 0; cvi < currentVertices.length; cvi++){
									var adjacentFaces = vertexFaces[currentVertices[cvi]] || [];
									for(var afi = 0; afi < adjacentFaces.length; afi++){
										var adjacentFaceIndex = adjacentFaces[afi];
										if(!visited[adjacentFaceIndex]){
											visited[adjacentFaceIndex] = true;
											queue.push(adjacentFaceIndex);
										}
									}
								}
							}
						}
						return components;
					};
					var countBooleanDebugDuplicateCoordVertices = function(geometry, tolerance){
						if(!geometry || !geometry.vertices){
							return 0;
						}
						var tol = tolerance || 1e-7;
						var seen = {};
						var duplicates = 0;
						for(var dvi = 0; dvi < geometry.vertices.length; dvi++){
							var vertex = geometry.vertices[dvi];
							var key =
								Math.round(vertex.x / tol) + "|" +
								Math.round(vertex.y / tol) + "|" +
								Math.round(vertex.z / tol);
							if(seen[key]){
								duplicates++;
							}else{
								seen[key] = true;
							}
						}
						return duplicates;
					};
					var collectBooleanDebugBoundaryEdges = function(geometry){
						if(
							!isBooleanDebugEnabled() ||
							window.SCHOLASTICAD_BOOLEAN_DEBUG_BOUNDARY_EDGES !== true ||
							!geometry ||
							!geometry.vertices ||
							!geometry.faces
						){
							return null;
						}
						var edgeUsage = {};
						var addEdge = function(aIndex, bIndex, faceIndex){
							var minIndex = Math.min(aIndex, bIndex);
							var maxIndex = Math.max(aIndex, bIndex);
							var key = minIndex + "_" + maxIndex;
							if(!edgeUsage[key]){
								edgeUsage[key] = {
									count: 0,
									aIndex: minIndex,
									bIndex: maxIndex,
									faceIndex: faceIndex
								};
							}
							edgeUsage[key].count++;
						};
						for(var bei = 0; bei < geometry.faces.length; bei++){
							var boundaryFace = geometry.faces[bei];
							addEdge(boundaryFace.a, boundaryFace.b, bei);
							addEdge(boundaryFace.b, boundaryFace.c, bei);
							addEdge(boundaryFace.c, boundaryFace.a, bei);
						}
						var edges = [];
						_.each(edgeUsage, function(edge){
							if(edge.count !== 1){
								return;
							}
							var edgeA = geometry.vertices[edge.aIndex];
							var edgeB = geometry.vertices[edge.bIndex];
							if(edgeA && edgeB){
								edges.push({
									a: [edgeA.x, edgeA.y, edgeA.z],
									b: [edgeB.x, edgeB.y, edgeB.z],
									faceIndex: edge.faceIndex
								});
							}
						});
						return edges;
					};
					var snapshotBooleanDebugBoundingBox = function(input){
						var geometry = getBooleanDebugGeometry(input);
						if(!geometry){
							return null;
						}
						geometry.computeBoundingBox();
						return geometry.boundingBox ? {
							min: geometry.boundingBox.min.toArray(),
							max: geometry.boundingBox.max.toArray()
						} : null;
					};
					var transformBooleanDebugBoundingBox = function(input, matrix){
						var geometry = getBooleanDebugGeometry(input);
						if(!geometry || !matrix){
							return null;
						}
						geometry.computeBoundingBox();
						if(!geometry.boundingBox){
							return null;
						}
						var transformed = geometry.boundingBox.clone();
						transformed.applyMatrix4(matrix);
						return {
							min: transformed.min.toArray(),
							max: transformed.max.toArray()
						};
					};
					var buildBooleanDebugMeshTransformReport = function(mesh){
						if(!isBooleanDebugEnabled() || !mesh){
							return null;
						}
						var rawGeometry = mesh.geometry || null;
						var booleanBody = rawGeometry && rawGeometry.booleanBody ? rawGeometry.booleanBody : null;
						return {
							object: describeBooleanDebugObject(mesh),
							position: mesh.position ? mesh.position.toArray() : null,
							rotation: mesh.rotation ? [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z, mesh.rotation.order] : null,
							scale: mesh.scale ? mesh.scale.toArray() : null,
							matrix: mesh.matrix ? mesh.matrix.toArray() : null,
							matrixWorld: mesh.matrixWorld ? mesh.matrixWorld.toArray() : null,
							parentMatrixWorld: mesh.parent && mesh.parent.matrixWorld ? mesh.parent.matrixWorld.toArray() : null,
							rawGeometryBoundingBoxLocal: snapshotBooleanDebugBoundingBox(rawGeometry),
							booleanBodyBoundingBoxLocal: snapshotBooleanDebugBoundingBox(booleanBody),
							rawGeometryBoundingBoxWithMatrix: transformBooleanDebugBoundingBox(rawGeometry, mesh.matrix),
							rawGeometryBoundingBoxWithMatrixWorld: transformBooleanDebugBoundingBox(rawGeometry, mesh.matrixWorld),
							booleanBodyBoundingBoxWithMatrix: transformBooleanDebugBoundingBox(booleanBody, mesh.matrix),
							booleanBodyBoundingBoxWithMatrixWorld: transformBooleanDebugBoundingBox(booleanBody, mesh.matrixWorld)
						};
					};
					var buildBooleanDebugBoxLogoIntersectionReport = function(debugStep, preparedA, preparedB){
						if(!isBooleanDebugEnabled() || !debugStep){
							return null;
						}
						var meshAType = debugStep.meshA ? debugStep.meshA.geometryType : null;
						var meshBType = debugStep.meshB ? debugStep.meshB.geometryType : null;
						var boxGeometry = meshAType === "BoxGeometry"
							? (preparedA && preparedA.geometry)
							: (meshBType === "BoxGeometry" ? (preparedB && preparedB.geometry) : null);
						var logoGeometry = meshAType === "ScholafabraLogoGeometry"
							? (preparedA && preparedA.geometry)
							: (meshBType === "ScholafabraLogoGeometry" ? (preparedB && preparedB.geometry) : null);
						var boxBounds = snapshotBooleanDebugBoundingBox(boxGeometry);
						var logoBounds = snapshotBooleanDebugBoundingBox(logoGeometry);
						if(!boxBounds || !logoBounds){
							return null;
						}
						return {
							boxBoundingBox: boxBounds,
							logoBoundingBox: logoBounds,
							boxTopY: boxBounds.max[1],
							boxBottomY: boxBounds.min[1],
							logoMaxY: logoBounds.max[1],
							logoMinY: logoBounds.min[1],
							topPenetration: logoBounds.max[1] - boxBounds.max[1],
							bottomPenetration: boxBounds.min[1] - logoBounds.min[1]
						};
					};
					var buildBooleanDebugBoxSurfaceReport = function(input, intersectionReport){
						if(!isBooleanDebugEnabled() || !intersectionReport){
							return null;
						}
						var geometry = getBooleanDebugGeometry(input);
						if(!geometry || !geometry.vertices || !geometry.faces){
							return null;
						}
						var tolerance = 1e-6;
						var triangleArea = function(a, b, c){
							var ab = new THREE.Vector3().subVectors(b, a);
							var ac = new THREE.Vector3().subVectors(c, a);
							return new THREE.Vector3().crossVectors(ab, ac).length() / 2;
						};
						var topFaceCount = 0;
						var bottomFaceCount = 0;
						var topArea = 0;
						var bottomArea = 0;
						for(var bsfi = 0; bsfi < geometry.faces.length; bsfi++){
							var face = geometry.faces[bsfi];
							var a = geometry.vertices[face.a];
							var b = geometry.vertices[face.b];
							var c = geometry.vertices[face.c];
							if(
								Math.abs(a.y - intersectionReport.boxTopY) <= tolerance &&
								Math.abs(b.y - intersectionReport.boxTopY) <= tolerance &&
								Math.abs(c.y - intersectionReport.boxTopY) <= tolerance
							){
								topFaceCount++;
								topArea += triangleArea(a, b, c);
							}
							if(
								Math.abs(a.y - intersectionReport.boxBottomY) <= tolerance &&
								Math.abs(b.y - intersectionReport.boxBottomY) <= tolerance &&
								Math.abs(c.y - intersectionReport.boxBottomY) <= tolerance
							){
								bottomFaceCount++;
								bottomArea += triangleArea(a, b, c);
							}
						}
						var metrics = buildBooleanDebugMetrics(geometry, false, null);
						return {
							coplanarTolerance: tolerance,
							boxTopY: intersectionReport.boxTopY,
							boxBottomY: intersectionReport.boxBottomY,
							topCoplanarFaceCount: topFaceCount,
							topCoplanarArea: topArea,
							bottomCoplanarFaceCount: bottomFaceCount,
							bottomCoplanarArea: bottomArea,
							signedVolume: metrics ? metrics.signedVolume : null,
							faceCount: metrics ? metrics.faceCount : null,
							boundaryEdges: metrics ? metrics.boundaryEdges : null,
							coordOver2Edges: metrics ? metrics.coordOver2Edges : null
						};
					};
					var collectBooleanDebugCoordOver2Edges = function(geometry, spatialContext){
						if(!isBooleanDebugEnabled() || !geometry || !geometry.vertices || !geometry.faces){
							return null;
						}
						var tolerance = 1e-7;
						var coordEdges = {};
						var coordKey = function(vertex){
							return (
								Math.round(vertex.x / tolerance) + "|" +
								Math.round(vertex.y / tolerance) + "|" +
								Math.round(vertex.z / tolerance)
							);
						};
						var addCoordEdge = function(aIndex, bIndex, faceIndex){
							var a = geometry.vertices[aIndex];
							var b = geometry.vertices[bIndex];
							if(!a || !b){
								return;
							}
							var aKey = coordKey(a);
							var bKey = coordKey(b);
							var key = aKey < bKey ? aKey + "__" + bKey : bKey + "__" + aKey;
							if(!coordEdges[key]){
								coordEdges[key] = {
									a: [a.x, a.y, a.z],
									b: [b.x, b.y, b.z],
									faceIndices: []
								};
							}
							if(coordEdges[key].faceIndices.indexOf(faceIndex) === -1){
								coordEdges[key].faceIndices.push(faceIndex);
							}
						};
						for(var cei = 0; cei < geometry.faces.length; cei++){
							var coordFace = geometry.faces[cei];
							addCoordEdge(coordFace.a, coordFace.b, cei);
							addCoordEdge(coordFace.b, coordFace.c, cei);
							addCoordEdge(coordFace.c, coordFace.a, cei);
						}
						var distanceToBox = function(point, box){
							if(!box || !box.min || !box.max){
								return null;
							}
							var dx = Math.max(box.min[0] - point[0], 0, point[0] - box.max[0]);
							var dy = Math.max(box.min[1] - point[1], 0, point[1] - box.max[1]);
							var dz = Math.max(box.min[2] - point[2], 0, point[2] - box.max[2]);
							return Math.sqrt(dx * dx + dy * dy + dz * dz);
						};
						var distanceToBoxBoundary = function(point, box){
							if(!box || !box.min || !box.max){
								return null;
							}
							return Math.min(
								Math.abs(point[0] - box.min[0]),
								Math.abs(point[0] - box.max[0]),
								Math.abs(point[1] - box.min[1]),
								Math.abs(point[1] - box.max[1]),
								Math.abs(point[2] - box.min[2]),
								Math.abs(point[2] - box.max[2])
							);
						};
						var boxScale = function(box){
							if(!box || !box.min || !box.max){
								return 1;
							}
							var sx = box.max[0] - box.min[0];
							var sy = box.max[1] - box.min[1];
							var sz = box.max[2] - box.min[2];
							return Math.sqrt(sx * sx + sy * sy + sz * sz);
						};
						var result = [];
						_.each(coordEdges, function(edge){
							if(edge.faceIndices.length <= 2){
								return;
							}
							var faceBox = new THREE.Box3();
							faceBox.makeEmpty();
							for(var efi = 0; efi < edge.faceIndices.length; efi++){
								var usedFace = geometry.faces[edge.faceIndices[efi]];
								faceBox.expandByPoint(geometry.vertices[usedFace.a]);
								faceBox.expandByPoint(geometry.vertices[usedFace.b]);
								faceBox.expandByPoint(geometry.vertices[usedFace.c]);
							}
							var midpoint = [
								(edge.a[0] + edge.b[0]) / 2,
								(edge.a[1] + edge.b[1]) / 2,
								(edge.a[2] + edge.b[2]) / 2
							];
							var logoBox = spatialContext ? spatialContext.logoBoundingBox : null;
							var rulerBox = spatialContext ? spatialContext.rulerBoundingBox : null;
							var logoDistance = distanceToBox(midpoint, logoBox);
							var outerBorderDistance = distanceToBoxBoundary(midpoint, rulerBox);
							var logoThreshold = Math.max(1e-3, boxScale(logoBox) * 1e-5);
							var borderThreshold = Math.max(1e-3, boxScale(rulerBox) * 1e-5);
							var nearLogo = logoDistance !== null ? logoDistance <= logoThreshold : null;
							var nearOuterBorder = outerBorderDistance !== null
								? outerBorderDistance <= borderThreshold
								: null;
							result.push({
								a: edge.a,
								b: edge.b,
								usageCount: edge.faceIndices.length,
								faceIndices: edge.faceIndices,
								facesBoundingBox: {
									min: faceBox.min.toArray(),
									max: faceBox.max.toArray()
								},
								spatialClassification: {
									nearLogo: nearLogo,
									distanceToLogoBoundingBox: logoDistance,
									logoThreshold: logoThreshold,
									nearRulerOuterBorder: nearOuterBorder,
									distanceToRulerOuterBoundingBoxBoundary: outerBorderDistance,
									rulerOuterBorderThreshold: borderThreshold,
									nearRulerNumbers: null,
									nearRulerNumbersReason: "number submeshes are not identifiable after geometry merge",
									classification: nearLogo === true
										? "near-logo"
										: (nearOuterBorder === true
											? "near-ruler-outer-border"
											: "ruler-interior-or-unclassified")
								}
							});
						});
						return result;
					};
					var buildBooleanDebugMetrics = function(input, includeBoundaryEdgeDump, spatialContext){
						if(!isBooleanDebugEnabled()){
							return null;
						}
						var geometry = getBooleanDebugGeometry(input);
						if(!geometry || !geometry.vertices || !geometry.faces){
							return null;
						}
						var report = THREE.BooleanGeometryUtils.buildTopologyReport(geometry);
						geometry.computeBoundingBox();
						return {
							vertexCount: report.vertexCount,
							faceCount: report.faceCount,
							invalidVertices: report.invalidVertices,
							degenerateFaces: report.degenerateFaces,
							boundaryEdges: report.boundaryEdges,
							coordBoundaryEdges: report.coordBoundaryEdges,
							coordOver2Edges: report.coordOver2Edges,
							nonManifoldEdges: report.nonManifoldEdges,
							validForManifold: report.validForManifold,
							signedVolume: computeBooleanDebugSignedVolume(geometry),
							boundingBox: geometry.boundingBox ? {
								min: geometry.boundingBox.min.toArray(),
								max: geometry.boundingBox.max.toArray()
							} : null,
							connectedComponents: countBooleanDebugConnectedComponents(geometry),
							duplicateCoordVertices: countBooleanDebugDuplicateCoordVertices(geometry, 1e-7),
							duplicateCoordTolerance: 1e-7,
							boundaryEdgeDump: includeBoundaryEdgeDump
								? collectBooleanDebugBoundaryEdges(geometry)
								: null,
							coordOver2EdgeDump: collectBooleanDebugCoordOver2Edges(geometry, spatialContext)
						};
					};
					var booleanDebugCheckpoint = function(checkpoint, input, details){
						if(!isBooleanDebugEnabled()){
							return;
						}
						var includeBoundaryEdgeDump =
							checkpoint === "inputA-prepared" ||
							checkpoint === "inputB-prepared" ||
							checkpoint === "manifold-result-before-sanitize" ||
							checkpoint === "result-after-sanitize";
						booleanDebugLog("topology-checkpoint", _.extend({
							checkpoint: checkpoint,
							metrics: buildBooleanDebugMetrics(
								input,
								includeBoundaryEdgeDump,
								details && details.spatialContext ? details.spatialContext : null
							)
						}, details || {}));
					};
					var negativePenetrationCorrectionRestores = [];
					var restoreMicroscopicNegativePenetrationCorrections = function(){
						if(!negativePenetrationCorrectionRestores.length){
							return false;
						}
						_.each(negativePenetrationCorrectionRestores, function(restore){
							if(!restore || !restore.mesh){
								return;
							}
							restore.mesh.position.copy(restore.position);
							restore.mesh.scale.copy(restore.scale);
							if(restore.mesh.rawTransform){
								if(restore.mesh.rawTransform.scale){
									restore.mesh.rawTransform.scale.copy(restore.scale);
								}
								if(restore.mesh.rawTransform.translation){
									restore.mesh.rawTransform.translation.copy(restore.position);
								}
							}
							if(restore.mesh.updateMatrix){
								restore.mesh.updateMatrix();
							}
							if(restore.mesh.updateMatrixWorld){
								restore.mesh.updateMatrixWorld(true);
							}
							if($scope.updateProjections){
								$scope.updateProjections(restore.mesh);
							}
							if($scope.updateWireframes){
								$scope.updateWireframes(restore.mesh);
							}
						});
						booleanDebugLog("negative-penetration-correction-rollback", {
							reason: "corrected-boolean-failed",
							count: negativePenetrationCorrectionRestores.length
						});
						negativePenetrationCorrectionRestores = [];
						return true;
					};
					var applyMicroscopicNegativePenetrationCorrection = function(operation, meshA, meshB, options, debugStep){
                        // BETA-057 no Logo offset in the qualified local cut.
                        if(window.ScholastiCADSetSquareBeta && window.ScholastiCADSetSquareBeta.canLocalLogo(operation,meshA,meshB)){ return null; }
						var uxThreshold = 0.05;
						var desiredPenetration = 0.5;
						var nearSurfaceTolerance = 0.01;
						var axisTolerance = 0.000001;
						var diagnostic = {
							operation: operation,
							target: describeBooleanDebugObject(meshA),
							hole: describeBooleanDebugObject(meshB),
							conditions: {
								modeUnion: mode === "union",
								subtractOperation: operation === "subtract",
								holeFlag: !!(meshB && meshB.hole === true),
								hasPrepareWorkerPayload: !!(THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean === "function")
							},
							applied: false,
							reason: null
						};
						var failGate = function(reason){
							diagnostic.reason = reason;
							booleanDebugLog("negative-penetration-correction-gate", diagnostic);
							return null;
						};
						if(
							mode !== "union" ||
							operation !== "subtract" ||
							!meshA ||
							!meshB ||
							meshB.hole !== true ||
							!THREE.BooleanGeometryUtils ||
							typeof THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean !== "function"
						){
							return failGate("not-applicable");
						}
						if(THREE.ScholafabraLogoGeometry?.isCAD?.(meshB.geometry)){
							return failGate("cad-logo-visible-material");
						}
						var isYAxisPlacement = function(mesh){
							if(!mesh || !mesh.rotation || !mesh.scale){
								return false;
							}
							return Math.abs(mesh.rotation.x) <= axisTolerance &&
								Math.abs(mesh.rotation.z) <= axisTolerance &&
								Math.abs(mesh.scale.y) > axisTolerance;
						};
						var boxesOverlapOnXZ = function(a, b){
							return a.min.x <= b.max.x && a.max.x >= b.min.x &&
								a.min.z <= b.max.z && a.max.z >= b.min.z;
						};
						var boxFromSnapshot = function(snapshot){
							return snapshot ? new THREE.Box3(
								new THREE.Vector3(snapshot.min[0], snapshot.min[1], snapshot.min[2]),
								new THREE.Vector3(snapshot.max[0], snapshot.max[1], snapshot.max[2])
							) : null;
						};
						diagnostic.conditions.targetYAxisPlacement = isYAxisPlacement(meshA);
						diagnostic.conditions.holeYAxisPlacement = isYAxisPlacement(meshB);
						if(!diagnostic.conditions.targetYAxisPlacement || !diagnostic.conditions.holeYAxisPlacement){
							return failGate("axis-placement");
						}
						var preparedA = null;
						var preparedB = null;
						try{
							preparedA = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(meshA, options);
							preparedB = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(meshB, options);
						}catch(prepareError){
							diagnostic.errorMessage = prepareError && prepareError.message ? prepareError.message : String(prepareError);
							return failGate("prepare-failed");
						}
						var targetBoundsSnapshot = snapshotBooleanDebugBoundingBox(preparedA && preparedA.geometry);
						var holeBoundsSnapshot = snapshotBooleanDebugBoundingBox(preparedB && preparedB.geometry);
						var targetBounds = boxFromSnapshot(targetBoundsSnapshot);
						var holeBounds = boxFromSnapshot(holeBoundsSnapshot);
						var targetHeight = targetBounds ? targetBounds.max.y - targetBounds.min.y : null;
						var holeHeight = holeBounds ? holeBounds.max.y - holeBounds.min.y : null;
						var heightDelta = targetHeight !== null && holeHeight !== null ? Math.abs(holeHeight - targetHeight) : null;
						var heightComparable = heightDelta !== null && targetHeight !== null
							? heightDelta <= Math.max(0.1, targetHeight * 0.02)
							: false;
						var xzOverlap = !!(targetBounds && holeBounds && boxesOverlapOnXZ(holeBounds, targetBounds));
						var topPenetration = targetBounds && holeBounds ? holeBounds.max.y - targetBounds.max.y : null;
						var bottomPenetration = targetBounds && holeBounds ? targetBounds.min.y - holeBounds.min.y : null;
						var minPenetration = topPenetration !== null && bottomPenetration !== null
							? Math.min(topPenetration, bottomPenetration)
							: null;
						var minAbsPenetration = topPenetration !== null && bottomPenetration !== null
							? Math.min(Math.abs(topPenetration), Math.abs(bottomPenetration))
							: null;
						var crossesOrNearTop = topPenetration !== null && topPenetration >= -nearSurfaceTolerance;
						var crossesOrNearBottom = bottomPenetration !== null && bottomPenetration >= -nearSurfaceTolerance;
						var hasPositiveSide = (topPenetration !== null && topPenetration > 0) ||
							(bottomPenetration !== null && bottomPenetration > 0);
						diagnostic.prepared = {
							targetBounds: targetBoundsSnapshot,
							holeBounds: holeBoundsSnapshot,
							targetHeight: targetHeight,
							holeHeight: holeHeight,
							heightDelta: heightDelta,
							topPenetration: topPenetration,
							bottomPenetration: bottomPenetration,
							minPenetration: minPenetration,
							minAbsPenetration: minAbsPenetration,
							nearSurfaceTolerance: nearSurfaceTolerance
						};
						diagnostic.conditions.hasPreparedTargetBounds = !!targetBounds;
						diagnostic.conditions.hasPreparedHoleBounds = !!holeBounds;
						diagnostic.conditions.xzOverlap = xzOverlap;
						diagnostic.conditions.heightComparable = heightComparable;
						diagnostic.conditions.crossesTop = topPenetration !== null && topPenetration > 0;
						diagnostic.conditions.crossesBottom = bottomPenetration !== null && bottomPenetration > 0;
						diagnostic.conditions.crossesOrNearTop = crossesOrNearTop;
						diagnostic.conditions.crossesOrNearBottom = crossesOrNearBottom;
						diagnostic.conditions.hasPositiveSide = hasPositiveSide;
						diagnostic.conditions.microscopic = minAbsPenetration !== null && minAbsPenetration < uxThreshold;
						if(
							!targetBounds ||
							!holeBounds ||
							!xzOverlap ||
							!heightComparable ||
							!crossesOrNearTop ||
							!crossesOrNearBottom ||
							!hasPositiveSide ||
							!(minAbsPenetration < uxThreshold)
						){
							return failGate("condition-failed");
						}
						var desiredMinY = Math.min(holeBounds.min.y, targetBounds.min.y - desiredPenetration);
						var desiredMaxY = Math.max(holeBounds.max.y, targetBounds.max.y + desiredPenetration);
						var desiredHeight = desiredMaxY - desiredMinY;
						var desiredCenterY = (desiredMaxY + desiredMinY) / 2;
						var oldPositionY = meshB.position.y;
						var oldScaleY = meshB.scale.y;
						if(!(Math.abs(oldScaleY) > axisTolerance) || !(holeHeight > axisTolerance)){
							return failGate("invalid-prepared-height");
						}
						var preparedCenterY = (holeBounds.max.y + holeBounds.min.y) / 2;
						var preparedLocalCenterY = (preparedCenterY - oldPositionY) / oldScaleY;
						var nextScaleY = oldScaleY * (desiredHeight / holeHeight);
						negativePenetrationCorrectionRestores.push({
							mesh: meshB,
							position: meshB.position.clone(),
							scale: meshB.scale.clone()
						});
						meshB.scale.y = nextScaleY;
						meshB.position.y = desiredCenterY - preparedLocalCenterY * meshB.scale.y;
						if(meshB.rawTransform){
							if(meshB.rawTransform.scale){
								meshB.rawTransform.scale.copy(meshB.scale);
							}
							if(meshB.rawTransform.translation){
								meshB.rawTransform.translation.copy(meshB.position);
							}
						}
						if(meshB.updateMatrix){
							meshB.updateMatrix();
						}
						if(meshB.updateMatrixWorld){
							meshB.updateMatrixWorld(true);
						}
						if($scope.updateProjections){
							$scope.updateProjections(meshB);
						}
						if($scope.updateWireframes){
							$scope.updateWireframes(meshB);
						}
						var afterPreparedB = null;
						try{
							afterPreparedB = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(meshB, options);
						}catch(afterPrepareError){
							afterPreparedB = null;
						}
						var afterBoundsSnapshot = snapshotBooleanDebugBoundingBox(afterPreparedB && afterPreparedB.geometry);
						var afterTopPenetration = afterBoundsSnapshot ? afterBoundsSnapshot.max[1] - targetBounds.max.y : null;
						var afterBottomPenetration = afterBoundsSnapshot ? targetBounds.min.y - afterBoundsSnapshot.min[1] : null;
						var correction = {
							hole: describeBooleanDebugObject(meshB),
							target: describeBooleanDebugObject(meshA),
							reason: "microscopic-through-hole-penetration",
							uxThreshold: uxThreshold,
							desiredPenetration: desiredPenetration,
							nearSurfaceTolerance: nearSurfaceTolerance,
							before: {
								holeBounds: holeBoundsSnapshot,
								targetBounds: targetBoundsSnapshot,
								topPenetration: topPenetration,
								bottomPenetration: bottomPenetration,
								positionY: oldPositionY,
								scaleY: oldScaleY
							},
							after: {
								holeBounds: afterBoundsSnapshot,
								topPenetration: afterTopPenetration,
								bottomPenetration: afterBottomPenetration,
								positionY: meshB.position.y,
								scaleY: meshB.scale.y
							}
						};
						diagnostic.applied = true;
						diagnostic.reason = "applied";
						diagnostic.correction = correction;
						if(debugStep){
							debugStep.negativePenetrationCorrection = correction;
						}
						negativePenetrationCorrections.push(correction);
						booleanDebugLog("negative-penetration-correction-gate", diagnostic);
						booleanDebugLog("negative-penetration-correction", correction);
						return correction;
					};
					var negativePenetrationCorrections = [];
					booleanDebugLog("pipeline-start", {
						mode: mode,
						selectedBackend: selectedBooleanBackend,
						fallbackEnabled: !($scope.modelerSettings && $scope.modelerSettings.booleanEngineFallback === false),
						preserveBooleanTopology: preserveBooleanTopology,
						forceLegacyChain: forceLegacyChain,
						negativePenetrationCorrections: negativePenetrationCorrections,
						solids: _.map(solids, describeBooleanDebugObject),
						holes: _.map(holes, describeBooleanDebugObject)
					});
					var createTempBooleanMesh = function(geometry){
						var g = geometry;
						if(THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.ensureGeometry === "function"){
							g = THREE.BooleanGeometryUtils.ensureGeometry(geometry) || geometry;
						}else if(geometry && geometry.isBufferGeometry && THREE.Geometry){
							var converted = new THREE.Geometry();
							converted.fromBufferGeometry(geometry);
							g = converted;
						}
						var m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff }));
						m.position.set(0, 0, 0);
						m.rotation.set(0, 0, 0);
						m.scale.set(1, 1, 1);
						m.updateMatrix();
						return m;
					};
					var validateBooleanResult = function(geometry, phase){
						if($scope.boolingCancelled){ throw new Error("BOOLEAN_CANCELLED"); }
						var resultValidation;
						try {
							resultValidation = THREE.BooleanGeometryUtils.validateBooleanResultGeometry(geometry);
							if(resultValidation.ok && phase === "pre-publication" && lastResultMeta && (lastResultMeta.tangentRecovery || lastResultMeta.preservedRawTopology)){
								resultValidation = THREE.BooleanGeometryUtils.inspectBoundaryIncidence(geometry);
							}
						}catch(validationFailure){
							var validationError = new Error("BOOLEAN_RESULT_VALIDATION_FAILED");
							validationError.code = "BOOLEAN_RESULT_VALIDATION_FAILED";
							validationError.details = { operation: booleanDiagnosticKind, operationId: booleanDiagnosticStartedAt + ":" + $scope.$id, category: "validator-exception", phase: phase, backend: lastResultMeta && lastResultMeta.backend };
							throw validationError;
						}
						if(!resultValidation.ok){
							var invalidResultError = new Error("BOOLEAN_RESULT_INVALID");
							invalidResultError.code = "BOOLEAN_RESULT_INVALID";
							invalidResultError.details = { operation: booleanDiagnosticKind, operationId: booleanDiagnosticStartedAt + ":" + $scope.$id, category: resultValidation.reason, invalidTriangles: resultValidation.invalidTriangles, invalidVertices: resultValidation.invalidVertices, invalidIndices: resultValidation.invalidIndices, zeroAreaTriangles: resultValidation.zeroAreaTriangles, phase: phase, backend: lastResultMeta && lastResultMeta.backend };
							throw invalidResultError;
						}
					};
					var sanitizeStepGeometry = function(geometry){
						if(lastResultMeta && lastResultMeta.preservedRawTopology){
							validateBooleanResult(geometry, "backend-result");
							return geometry;
						}
						// The opt-in semantic cut is already a complete conforming boundary.
						if(lastResultMeta && lastResultMeta.localSemanticCut === true){ return geometry; }
						var forceLegacyBeforeSanitize = forceLegacyChain;
						var g = geometry;
						if(!g){
							booleanDebugLog("sanitize-empty", {
								step: lastBooleanDebugStep,
								forceLegacyChainBefore: forceLegacyBeforeSanitize,
								forceLegacyChainAfter: forceLegacyChain
							});
							return g;
						}
						if(THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.ensureGeometry === "function"){
							g = THREE.BooleanGeometryUtils.ensureGeometry(g) || g;
						}
						validateBooleanResult(g, "backend-result");
						if(THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.cleanupGeometry === "function"){
							if(preserveBooleanTopology){
								// Con dettagli fini (logo/numeri/scanalature) il cleanup aggressivo
								// puo' creare seam e frammentare il risultato.
								g = THREE.BooleanGeometryUtils.cleanupGeometry(g, {
									skipWeld: true,
									skipDegenerateRemoval: true,
									degenerateEpsilon: 0
								});
							}else{
								g = THREE.BooleanGeometryUtils.cleanupGeometry(g, {
									weldTolerance: 1e-6,
									degenerateEpsilon: 1e-12
								});
							}
						}
						if(!preserveBooleanTopology && THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.splitNonManifoldEdgesByComponent === "function"){
							var splitResidual = THREE.BooleanGeometryUtils.splitNonManifoldEdgesByComponent(g, {
								splitOffset: 3e-4,
								maxEdges: 256,
								forceSingleComponentSplit: true,
								closeGeneratedBoundaries: true
							});
							if(splitResidual > 0 && THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.cleanupGeometry === "function"){
								g = THREE.BooleanGeometryUtils.cleanupGeometry(g, {
									skipWeld: true,
									skipDegenerateRemoval: true,
									degenerateEpsilon: 0
								});
							}
						}
						if(THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean === "function"){
							var probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff }));
							probe.position.set(0, 0, 0);
							probe.rotation.set(0, 0, 0);
							probe.scale.set(1, 1, 1);
							probe.updateMatrix();
							var scoreReport = function(report){
								if(!report){
									return Number.MAX_SAFE_INTEGER;
								}
								return (
									(report.invalidVertices || 0) * 1000000 +
									(report.degenerateFaces || 0) * 100000 +
									(report.nonManifoldEdges || 0) * 1000 +
									(report.boundaryEdges || 0) * 10
								);
							};
							var prepared = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(probe, { autoRepair: !preserveBooleanTopology });
							// In preserve mode (logo/numeri/scanalature), un piccolo numero di edge
							// non-manifold puo' essere corretto con split locale senza degradare i dettagli.
							if(
								preserveBooleanTopology &&
								prepared &&
								prepared.report &&
								prepared.report.nonManifoldEdges > 0 &&
								prepared.report.nonManifoldEdges <= 8 &&
								THREE.BooleanGeometryUtils &&
								typeof THREE.BooleanGeometryUtils.splitNonManifoldEdgesByComponent === "function"
							){
								var splitResidualPreserve = THREE.BooleanGeometryUtils.splitNonManifoldEdgesByComponent(g, {
									splitOffset: 3e-4,
									maxEdges: 16,
									forceSingleComponentSplit: true,
									closeGeneratedBoundaries: false
								});
								if(splitResidualPreserve > 0 && THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.cleanupGeometry === "function"){
									g = THREE.BooleanGeometryUtils.cleanupGeometry(g, {
										skipWeld: true,
										skipDegenerateRemoval: true,
										degenerateEpsilon: 0
									});
									probe = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff }));
									probe.position.set(0, 0, 0);
									probe.rotation.set(0, 0, 0);
									probe.scale.set(1, 1, 1);
									probe.updateMatrix();
									prepared = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(probe, { autoRepair: false });
								}
							}
							if(preserveBooleanTopology){
								var preparedRepaired = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(probe, { autoRepair: true });
								var baseScore = prepared && prepared.report ? scoreReport(prepared.report) : Number.MAX_SAFE_INTEGER;
								var repairedScore = preparedRepaired && preparedRepaired.report ? scoreReport(preparedRepaired.report) : Number.MAX_SAFE_INTEGER;
								if(preparedRepaired && preparedRepaired.geometry && repairedScore < baseScore){
									prepared = preparedRepaired;
								}
							}
							var preparedCandidateAccepted = !!(prepared && prepared.ok && prepared.geometry);
							if(preparedCandidateAccepted){
								g = prepared.geometry;
							}
							if(prepared && prepared.report && !prepared.report.validForManifold){
								var hasHardTopologyIssue =
									(prepared.report.nonManifoldEdges || 0) > 0 ||
									(prepared.report.degenerateFaces || 0) > 0 ||
									(prepared.report.invalidVertices || 0) > 0;
								// Non forzare legacy per boundary-only in preserve mode:
								// manifold backend puo' spesso recuperare questi casi.
								// In preserve mode evitiamo forzatura legacy: su mesh complesse puo'
								// bloccare il browser. In caso di errore lasciamo fallire manifold
								// in modo controllato.
								if(!preserveBooleanTopology && hasHardTopologyIssue){
									forceLegacyChain = true;
								}
								console.warn("[BooleanPrep] chain-step non-manifold after sanitize", {
									boundaryEdges: prepared.report.boundaryEdges,
									nonManifoldEdges: prepared.report.nonManifoldEdges,
									degenerateFaces: prepared.report.degenerateFaces
								});
							}
							booleanDebugLog("sanitize-result", {
								step: lastBooleanDebugStep,
								preparedCandidateReport: prepared && prepared.report ? prepared.report : null,
								preparedCandidateAccepted: preparedCandidateAccepted,
								returnedGeometryReport: buildBooleanDebugMetrics(
									g,
									false,
									lastBooleanDebugStep ? lastBooleanDebugStep.spatialContext : null
								),
								forceLegacyChainBefore: forceLegacyBeforeSanitize,
								forceLegacyChainAfter: forceLegacyChain,
								legacyReason: !forceLegacyBeforeSanitize && forceLegacyChain
									? "sanitize-hard-topology-issue"
									: null
							});
						}
						booleanDebugCheckpoint("result-after-sanitize", g, {
							step: lastBooleanDebugStep,
							operation: lastBooleanDebugStep ? lastBooleanDebugStep.operation : null,
							object: null,
							spatialContext: lastBooleanDebugStep ? lastBooleanDebugStep.spatialContext : null,
							boxLogoIntersectionReport: lastBooleanDebugStep
								? lastBooleanDebugStep.boxLogoIntersectionReport || null
								: null,
							boxLogoSurfaceReport: lastBooleanDebugStep
								? buildBooleanDebugBoxSurfaceReport(g, lastBooleanDebugStep.boxLogoIntersectionReport)
								: null
						});
						return g;
					};

					var runStep = function(operation, meshA, meshB){
						var observedStepIndex = ++booleanStepSequence;
						var observedStepStartedAt = Date.now();
						var forceLegacyBeforeStep = forceLegacyChain;
						var allowEngineFallback = !($scope.modelerSettings && $scope.modelerSettings.booleanEngineFallback === false);
						// Protezione anti-freeze: con dettagli fini in manifold mode, fallback
						// automatico a legacy puo' bloccare la UI.
						if(preserveBooleanTopology && selectedBooleanBackend === "manifold" && !forceLegacyChain){
							allowEngineFallback = false;
						}
						var options = {
							backend: forceLegacyChain ? "legacyThreeCSG" : selectedBooleanBackend,
							allowFallback: allowEngineFallback,
							// Selected meshes may be parented to the transient selectionGroup.
							useWorldMatrix: true
						};
						if(typeof boolObjectsOptions.coplanarTraceObserver === "function"){
							options.coplanarTraceObserver = boolObjectsOptions.coplanarTraceObserver;
						}
						var debugStep = {
							operation: operation,
							meshA: describeBooleanDebugObject(meshA),
							meshB: describeBooleanDebugObject(meshB)
						};
						booleanDebugLog("step-start", {
							operation: operation,
							backendChosen: options.backend,
							fallbackAllowed: options.allowFallback,
							forceLegacyChainBefore: forceLegacyBeforeStep,
							legacyReason: options.backend === "legacyThreeCSG"
								? (forceLegacyBeforeStep ? "forceLegacyChain" : "selected-backend-setting")
								: null,
							meshA: debugStep.meshA,
							meshB: debugStep.meshB
						});
						booleanDebugCheckpoint("inputA-raw", meshA, {
							operation: operation,
							object: debugStep.meshA,
							coordinateSpace: "geometry-local"
						});
						booleanDebugCheckpoint("inputB-raw", meshB, {
							operation: operation,
							object: debugStep.meshB,
							coordinateSpace: "geometry-local"
						});
						booleanDebugLog("mesh-transform-report", {
							operation: operation,
							operand: "A",
							report: buildBooleanDebugMeshTransformReport(meshA)
						});
						booleanDebugLog("mesh-transform-report", {
							operation: operation,
							operand: "B",
							report: buildBooleanDebugMeshTransformReport(meshB)
						});
						if(preserveBooleanTopology){
							options.skipWeld = true;
							options.skipDegenerateRemoval = true;
							options.degenerateEpsilon = 0;
						}
						applyMicroscopicNegativePenetrationCorrection(operation, meshA, meshB, options, debugStep);
						if(
							isBooleanDebugEnabled() &&
							options.backend === "manifold" &&
							THREE.BooleanGeometryUtils &&
							typeof THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean === "function"
						){
							try{
								var debugPreparedA = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(meshA, options);
								var debugPreparedB = THREE.BooleanGeometryUtils.prepareWorkerPayloadForBoolean(meshB, options);
								debugStep.preparedAReport = debugPreparedA ? debugPreparedA.report : null;
								debugStep.preparedBReport = debugPreparedB ? debugPreparedB.report : null;
								var meshAType = debugStep.meshA ? debugStep.meshA.geometryType : null;
								var meshBType = debugStep.meshB ? debugStep.meshB.geometryType : null;
								debugStep.spatialContext = {
									logoBoundingBox: meshAType === "ScholafabraLogoGeometry"
										? snapshotBooleanDebugBoundingBox(debugPreparedA && debugPreparedA.geometry)
										: (meshBType === "ScholafabraLogoGeometry"
											? snapshotBooleanDebugBoundingBox(debugPreparedB && debugPreparedB.geometry)
											: null),
									rulerBoundingBox: meshAType === "SimpleRulerGeometry"
										? snapshotBooleanDebugBoundingBox(debugPreparedA && debugPreparedA.geometry)
										: (meshBType === "SimpleRulerGeometry"
											? snapshotBooleanDebugBoundingBox(debugPreparedB && debugPreparedB.geometry)
											: null)
								};
								debugStep.boxLogoIntersectionReport = buildBooleanDebugBoxLogoIntersectionReport(
									debugStep,
									debugPreparedA,
									debugPreparedB
								);
								if(debugStep.boxLogoIntersectionReport){
									booleanDebugLog("box-logo-intersection-report", {
										operation: operation,
										meshA: debugStep.meshA,
										meshB: debugStep.meshB,
										report: debugStep.boxLogoIntersectionReport
									});
								}
								booleanDebugCheckpoint("inputA-prepared", debugPreparedA && debugPreparedA.geometry, {
									operation: operation,
									object: debugStep.meshA,
									coordinateSpace: "boolean-prepared",
									preparedOk: debugPreparedA ? debugPreparedA.ok : null,
									repaired: debugPreparedA ? debugPreparedA.repaired : null
								});
								booleanDebugCheckpoint("inputB-prepared", debugPreparedB && debugPreparedB.geometry, {
									operation: operation,
									object: debugStep.meshB,
									coordinateSpace: "boolean-prepared",
									preparedOk: debugPreparedB ? debugPreparedB.ok : null,
									repaired: debugPreparedB ? debugPreparedB.repaired : null
								});
							}catch(booleanDebugPrepareError){
								booleanDebugLog("observability-error", {
									stage: "prepare-manifold-input-checkpoints",
									operation: operation,
									errorMessage: booleanDebugPrepareError && booleanDebugPrepareError.message
										? booleanDebugPrepareError.message
										: String(booleanDebugPrepareError)
								});
							}
						}
						var isManifoldNotManifoldError = function(error){
							var msg = error && error.message ? String(error.message).toLowerCase() : "";
							return (
								msg.indexOf("not manifold") !== -1 ||
								(error && error.code === "MANIFOLD_WORKER_ERROR")
							);
						};
						var isLegacyInvalidError = function(error){
							var msg = error && error.message ? String(error.message) : "";
							return msg.indexOf("LEGACY_RESULT_INVALID") !== -1 ||
								(error && error.code === "LEGACY_RESULT_INVALID");
						};
						var getMeshFaceCount = function(mesh){
							if(!mesh || !mesh.geometry){
								return 0;
							}
							var g = mesh.geometry;
							if(g.faces && g.faces.length){
								return g.faces.length;
							}
							if(g.index && isFinite(g.index.count)){
								return Math.floor(g.index.count / 3);
							}
							if(g.attributes && g.attributes.position && isFinite(g.attributes.position.count)){
								return Math.floor(g.attributes.position.count / 3);
							}
							return 0;
						};
						var canTryLegacyRescue = function(){
							if(
								!preserveBooleanTopology ||
								forceLegacyChain ||
								selectedBooleanBackend !== "manifold"
							){
								return false;
							}
							var meshAType = meshA && meshA.geometry ? meshA.geometry.type : null;
							var meshBType = meshB && meshB.geometry ? meshB.geometry.type : null;
							// Caso noto di freeze: set-square complessa + logo.
							if(
								(meshAType === "SimpleSetSquareGeometry" && meshBType === "ScholafabraLogoGeometry") ||
								(meshAType === "ScholafabraLogoGeometry" && meshBType === "SimpleSetSquareGeometry")
							){
								return false;
							}
							// Guardrail anti-freeze: evita legacy su casi enormi.
							var totalFaces = getMeshFaceCount(meshA) + getMeshFaceCount(meshB);
							return totalFaces > 0 && totalFaces <= 16000;
						};
						var runLegacyRescue = function(){
							var legacyOptions = _.extend({}, options, {
								backend: "legacyThreeCSG",
								allowFallback: false,
								skipWeld: true,
								skipDegenerateRemoval: true,
								degenerateEpsilon: 0,
								_legacyRescueRetry: true
							});
							booleanDebugLog("legacy-rescue", {
								operation: operation,
								backendChosen: "legacyThreeCSG",
								forceLegacyChainBefore: forceLegacyChain,
								legacyReason: "manifold-not-manifold-legacy-rescue",
								meshA: debugStep.meshA,
								meshB: debugStep.meshB
							});
							console.warn("[BooleanEngine] legacy rescue retry", {
								operation: operation,
								meshAType: meshA && meshA.geometry ? meshA.geometry.type : null,
								meshBType: meshB && meshB.geometry ? meshB.geometry.type : null,
								meshAFaces: getMeshFaceCount(meshA),
								meshBFaces: getMeshFaceCount(meshB)
							});
							return $scope.runBooleanPair(operation, meshA, meshB, legacyOptions).then(function(legacyResult){
								legacyResult = legacyResult || {};
								legacyResult.meta = legacyResult.meta || {};
								legacyResult.meta.fallbackFrom = "manifold";
								legacyResult.meta.fallbackReason = "MANIFOLD_NOT_MANIFOLD_LEGACY_RESCUE";
								return legacyResult;
							});
						};
						return $scope.runBooleanPair(operation, meshA, meshB, options).catch(function(error){
							if(
								negativePenetrationCorrectionRestores.length > 0 &&
								!options._negativePenetrationCorrectionRetry &&
								selectedBooleanBackend === "manifold" &&
								(isManifoldNotManifoldError(error) || isLegacyInvalidError(error))
							){
								var restored = restoreMicroscopicNegativePenetrationCorrections();
								if(restored){
									var restoredOptions = _.extend({}, options, {
										_negativePenetrationCorrectionRetry: true,
										allowFallback: false
									});
									console.warn("[BooleanEngine] retry without microscopic negative penetration correction", {
										operation: operation,
										meshAType: meshA && meshA.geometry ? meshA.geometry.type : null,
										meshBType: meshB && meshB.geometry ? meshB.geometry.type : null,
										originalError: error && error.message ? error.message : String(error)
									});
									booleanDebugLog("negative-penetration-correction-retry", {
										operation: operation,
										backendChosen: restoredOptions.backend,
										fallbackAllowed: restoredOptions.allowFallback,
										errorCode: error && error.code ? error.code : null,
										errorMessage: error && error.message ? error.message : String(error),
										meshA: debugStep.meshA,
										meshB: debugStep.meshB
									});
									return $scope.runBooleanPair(operation, meshA, meshB, restoredOptions);
								}
							}
							// Retry mirato: stesso backend manifold, ma con sanitize meno rigido.
							// Serve per casi logo+squadra complessa dove la pass strict fallisce.
							if(
								preserveBooleanTopology &&
								!forceLegacyChain &&
								selectedBooleanBackend === "manifold" &&
								!options._softSanitizeRetry &&
								isManifoldNotManifoldError(error)
							){
								var retryOptions = _.extend({}, options, {
									_softSanitizeRetry: true,
									allowFallback: false,
									skipWeld: false,
									skipDegenerateRemoval: false,
									weldTolerance: 2e-6,
									degenerateEpsilon: 1e-11
								});
								console.warn("[BooleanEngine] manifold soft-sanitize retry", {
									operation: operation,
									meshAType: meshA && meshA.geometry ? meshA.geometry.type : null,
									meshBType: meshB && meshB.geometry ? meshB.geometry.type : null,
									weldTolerance: retryOptions.weldTolerance,
									degenerateEpsilon: retryOptions.degenerateEpsilon
								});
								return $scope.runBooleanPair(operation, meshA, meshB, retryOptions).catch(function(retryError){
									if(isManifoldNotManifoldError(retryError) && canTryLegacyRescue()){
										return runLegacyRescue();
									}
									throw retryError;
								});
							}
							if(
								!options._legacyRescueRetry &&
								isManifoldNotManifoldError(error) &&
								canTryLegacyRescue()
							){
								return runLegacyRescue();
							}
							throw error;
						}).then(function(result){
							var resultMeta = result && result.meta ? result.meta : null;
							var fallbackFrom = resultMeta ? resultMeta.fallbackFrom || null : null;
							if(result && result.meta && result.meta.fallbackFrom){
								fallbackUsed = true;
								forceLegacyChain = true;
							}
							lastResultMeta = resultMeta;
							lastBooleanDebugStep = debugStep;
							if(resultMeta && resultMeta.backend === "manifold"){
								var boxLogoSurfaceReport = buildBooleanDebugBoxSurfaceReport(
									result.geometry,
									debugStep.boxLogoIntersectionReport
								);
								booleanDebugCheckpoint("manifold-result-before-sanitize", result.geometry, {
									operation: operation,
									meshA: debugStep.meshA,
									meshB: debugStep.meshB,
									actualPreparedInputAReport: resultMeta.inputA || null,
									actualPreparedInputBReport: resultMeta.inputB || null,
									debugPreparedInputAReport: debugStep.preparedAReport || null,
									debugPreparedInputBReport: debugStep.preparedBReport || null,
									spatialContext: debugStep.spatialContext || null,
									boxLogoIntersectionReport: debugStep.boxLogoIntersectionReport || null,
									boxLogoSurfaceReport: boxLogoSurfaceReport
								});
								if(boxLogoSurfaceReport){
									booleanDebugLog("box-logo-result-surface-report", {
										operation: operation,
										report: boxLogoSurfaceReport
									});
								}
							}
							booleanDebugLog("step-result", {
								operation: operation,
								backendChosen: options.backend,
								resultBackend: resultMeta && resultMeta.backend ? resultMeta.backend : null,
								fallbackUsed: !!fallbackFrom,
								fallbackFrom: fallbackFrom,
								fallbackReason: resultMeta && resultMeta.fallbackReason ? resultMeta.fallbackReason : null,
								forceLegacyChainBefore: forceLegacyBeforeStep,
								forceLegacyChainAfter: forceLegacyChain,
								legacyReason: fallbackFrom
									? (resultMeta && resultMeta.fallbackReason ? resultMeta.fallbackReason : "backend-fallback")
									: null,
								meshA: debugStep.meshA,
								meshB: debugStep.meshB
							});
							notifyBooleanStep({ stepIndex: observedStepIndex, result: "success", durationMs: Math.max(0, Math.round(Date.now() - observedStepStartedAt)), reasonCode: "unknown" });
							return result;
						}).catch(function(error){
							booleanDebugLog("step-error", {
								operation: operation,
								backendChosen: options.backend,
								fallbackAllowed: options.allowFallback,
								fallbackUsed: false,
								fallbackFrom: null,
								forceLegacyChainBefore: forceLegacyBeforeStep,
								forceLegacyChainAfter: forceLegacyChain,
								errorCode: error && error.code ? error.code : null,
								errorMessage: error && error.message ? error.message : String(error),
								meshA: debugStep.meshA,
								meshB: debugStep.meshB
							});
							notifyBooleanStep({ stepIndex: observedStepIndex, result: "failure", durationMs: Math.max(0, Math.round(Date.now() - observedStepStartedAt)), reasonCode: booleanStepReason(error) });
							throw error;
						});
					};

					var chainMesh = solids[0];
					var enginePromise = Promise.resolve();

					if(mode === "union"){
						for(var si = 1; si < solids.length; si++){
							(function(nextSolid){
								enginePromise = enginePromise.then(function(){
									if($scope.boolingCancelled){ throw new Error("BOOLEAN_CANCELLED"); }
									return runStep("union", chainMesh, nextSolid).then(function(result){
										var sanitizedUnion = sanitizeStepGeometry(result.geometry);
										chainMesh = createTempBooleanMesh(sanitizedUnion);
										var thisMoment = moment();
										if(thisMoment.diff(now,"seconds") < 60){ now = moment(); }
										else { throw new Error("BOOLEAN_TIMEOUT_STEP"); }
									});
								});
							})(solids[si]);
						}
						if(holes.length === 1){
							(function(nextHole){
								enginePromise = enginePromise.then(function(){
									if($scope.boolingCancelled){ throw new Error("BOOLEAN_CANCELLED"); }
									return runStep("subtract", chainMesh, nextHole).then(function(result){
										var sanitized = sanitizeStepGeometry(result.geometry);
										chainMesh = createTempBooleanMesh(sanitized);
										var thisMoment = moment();
										if((result.meta && result.meta.localSemanticCut === true) || thisMoment.diff(now,"seconds") < 60){ now = moment(); }
										else { throw new Error("BOOLEAN_TIMEOUT_STEP"); }
									});
								});
							})(holes[0]);
						}else if(holes.length > 1){
							var holeChainMesh = holes[0];
							for(var hiu = 1; hiu < holes.length; hiu++){
								(function(nextHole){
									enginePromise = enginePromise.then(function(){
										if($scope.boolingCancelled){ throw new Error("BOOLEAN_CANCELLED"); }
										return runStep("union", holeChainMesh, nextHole).then(function(result){
											var sanitizedHole = sanitizeStepGeometry(result.geometry);
											holeChainMesh = createTempBooleanMesh(sanitizedHole);
											var thisMoment = moment();
											if(thisMoment.diff(now,"seconds") < 60){ now = moment(); }
											else { throw new Error("BOOLEAN_TIMEOUT_STEP"); }
										});
									});
								})(holes[hiu]);
							}
							enginePromise = enginePromise.then(function(){
								if($scope.boolingCancelled){ throw new Error("BOOLEAN_CANCELLED"); }
								return runStep("subtract", chainMesh, holeChainMesh).then(function(result){
									var sanitizedResult = sanitizeStepGeometry(result.geometry);
									chainMesh = createTempBooleanMesh(sanitizedResult);
									var thisMoment = moment();
									if(thisMoment.diff(now,"seconds") < 60){ now = moment(); }
									else { throw new Error("BOOLEAN_TIMEOUT_STEP"); }
								});
							});
						}
					}else if(mode === "intersect"){
						for(var ii = 1; ii < solids.length; ii++){
							(function(nextSolid){
								enginePromise = enginePromise.then(function(){
									if($scope.boolingCancelled){ throw new Error("BOOLEAN_CANCELLED"); }
									return runStep("intersect", chainMesh, nextSolid).then(function(result){
										var sanitizedIntersect = sanitizeStepGeometry(result.geometry);
										chainMesh = createTempBooleanMesh(sanitizedIntersect);
									});
								});
							})(solids[ii]);
						}
					}

					enginePromise.then(function(){
						if($scope.boolingCancelled){ return; }
						var resultGeometry = chainMesh && chainMesh.geometry ? chainMesh.geometry : null;
						if(!resultGeometry){ throw new Error("BOOLEAN_EMPTY_RESULT"); }
						if(!(lastResultMeta && (lastResultMeta.localSemanticCut === true || lastResultMeta.preservedRawTopology)) && THREE.BooleanGeometryUtils && typeof THREE.BooleanGeometryUtils.cleanupGeometry === "function"){
							var cleanupOptions = { weldTolerance: 1e-5, degenerateEpsilon: 1e-8 };
							if(preserveBooleanTopology){
								// Con righelli dettagliati (numeri/tacche/scanalature) il cleanup aggressivo
								// puo' rimuovere micro-triangoli validi e aprire buchi topologici in export STL.
								cleanupOptions.skipWeld = true;
								cleanupOptions.skipDegenerateRemoval = true;
								cleanupOptions.degenerateEpsilon = 0;
							}
							resultGeometry = THREE.BooleanGeometryUtils.cleanupGeometry(resultGeometry, cleanupOptions);
							if(typeof THREE.BooleanGeometryUtils.splitNonManifoldEdgesByComponent === "function"){
								var splitResidualNonManifold = THREE.BooleanGeometryUtils.splitNonManifoldEdgesByComponent(resultGeometry, {
									splitOffset: 3e-4,
									maxEdges: 64,
									forceSingleComponentSplit: true,
									closeGeneratedBoundaries: true
								});
								if(splitResidualNonManifold > 0){
									resultGeometry = THREE.BooleanGeometryUtils.cleanupGeometry(resultGeometry, {
										skipWeld: true,
										skipDegenerateRemoval: true,
										degenerateEpsilon: 0
									});
									console.warn("[BooleanPrep] post-bool non-manifold split", {
										meshAType: chainMesh && chainMesh.geometry ? chainMesh.geometry.type : null,
										splitComponents: splitResidualNonManifold
									});
								}
							}
							if(
								THREE.BooleanGeometryUtils &&
								typeof THREE.BooleanGeometryUtils.buildTopologyReport === "function"
							){
								var postBoolReport = THREE.BooleanGeometryUtils.buildTopologyReport(resultGeometry);
								if(
									postBoolReport &&
									postBoolReport.nonManifoldEdges === 0 &&
									postBoolReport.boundaryEdges > 0 &&
									postBoolReport.boundaryEdges <= 2048
								){
									var planarClosedPostBool = 0;
									var centroidClosedPostBool = 0;
									if(typeof THREE.BooleanGeometryUtils.closePlanarBoundaryHoles === "function"){
										planarClosedPostBool = THREE.BooleanGeometryUtils.closePlanarBoundaryHoles(resultGeometry, {
											maxPlaneRange: 1e-2,
											maxLoopVertices: 4096
										});
										if(planarClosedPostBool > 0){
											resultGeometry = THREE.BooleanGeometryUtils.cleanupGeometry(resultGeometry, {
												skipWeld: true,
												skipDegenerateRemoval: true,
												degenerateEpsilon: 0
											});
										}
									}
									postBoolReport = THREE.BooleanGeometryUtils.buildTopologyReport(resultGeometry);
									if(
										postBoolReport &&
										postBoolReport.nonManifoldEdges === 0 &&
										postBoolReport.boundaryEdges > 0 &&
										postBoolReport.boundaryEdges <= 4096 &&
										typeof THREE.BooleanGeometryUtils.closeBoundaryHolesByCentroid === "function"
									){
										centroidClosedPostBool = THREE.BooleanGeometryUtils.closeBoundaryHolesByCentroid(resultGeometry, {
											maxLoopVertices: 512,
											maxLoops: 512
										});
										if(centroidClosedPostBool > 0){
											resultGeometry = THREE.BooleanGeometryUtils.cleanupGeometry(resultGeometry, {
												skipWeld: true,
												skipDegenerateRemoval: true,
												degenerateEpsilon: 0
											});
										}
										postBoolReport = THREE.BooleanGeometryUtils.buildTopologyReport(resultGeometry);
									}
									if(planarClosedPostBool > 0 || centroidClosedPostBool > 0){
										console.warn("[BooleanPrep] post-bool boundary close", {
											planarClosed: planarClosedPostBool,
											centroidClosed: centroidClosedPostBool,
											afterBoundary: postBoolReport ? postBoolReport.boundaryEdges : null,
											afterNonManifold: postBoolReport ? postBoolReport.nonManifoldEdges : null
										});
									}
								}
							}
						}
						var resultFaceCount = resultGeometry.faces ? resultGeometry.faces.length : 0;
						if(resultFaceCount > 80000){
							finishBooleanDiagnostic("failure", "geometry");
							if($scope.boolingTimeout){ $timeout.cancel($scope.boolingTimeout); $scope.boolingTimeout = null; }
							if(mode == "union"){ $scope.notifyBoolean("boolean.error.resultTooComplexUnion"); }
							else { $scope.notifyBoolean("boolean.error.resultTooComplexIntersection"); }
							$scope.safeApply(function(){ $scope.booling = false; });
							return;
						}
						if(mode == "intersect" && resultFaceCount <= 0){
							finishBooleanDiagnostic("failure", "geometry");
							if($scope.boolingTimeout){ $timeout.cancel($scope.boolingTimeout); $scope.boolingTimeout = null; }
							$scope.notifyBoolean("boolean.error.noIntersections");
							$scope.safeApply(function(){ $scope.booling = false; $rootScope.$broadcast("$$rebind::overlaysBurp"); });
							return;
						}
						if($scope.boolingTimeout){ $timeout.cancel($scope.boolingTimeout); $scope.boolingTimeout = null; }
						var mainColor = solids[0].originalHex.clone();
						if(referenceMesh != null){ mainColor = referenceMesh.originalHex.clone(); }
						var booledGeometry = new THREE.BooledGeometry(mode);
						booledGeometry.copy(resultGeometry);
						var skipPostMergeForFineDetails = !!preserveBooleanTopology || !!(lastResultMeta && lastResultMeta.preservedRawTopology);
						if(!skipPostMergeForFineDetails && typeof booledGeometry.mergeVertices === "function"){
							booledGeometry.mergeVertices();
						}
						if(preserveBooleanTopology){
							// Evita che STLExporter scarti micro-facce utili sui risultati booleani dettagliati.
							booledGeometry.__preserveThinChamferStrip = true;
						}
						// Admission of the private final mesh is still before scene/History publication.
						validateBooleanResult(booledGeometry, "pre-publication");
						var booleanHistoryCheckpoint = recordHistory ? captureBooleanHistory() : null;
						var newMesh = new THREE.Mesh(booledGeometry,new THREE.MeshLambertMaterial({ color:mainColor, flatShading:true, side: THREE.DoubleSide }));
						if(fallbackUsed){ console.warn("[BooleanEngine] fallback a legacy durante boolObjects"); }
						newMesh.originalHex = mainColor.clone();
						var hole = false;
						newMesh.hole = hole;
						newMesh.name = "";

						// Public union mode also subtracts hole operands; the final engine mesh is still in world space.
						var preserveResultWorldFrame = mode === "intersect" || mode === "union";
						var boxSizes = { x : complexBox.x.max - complexBox.x.min, y : complexBox.y.max - complexBox.y.min, z : complexBox.z.max - complexBox.z.min };
						var boxCenter = new THREE.Vector3(complexBox.x.min + (boxSizes.x/2), complexBox.y.min + (boxSizes.y/2), complexBox.z.min + (boxSizes.z/2));
						if(preserveResultWorldFrame){
							// The result is in world space; centering must preserve its own locus.
							newMesh.geometry.computeBoundingBox();
							boxCenter.addVectors(newMesh.geometry.boundingBox.min, newMesh.geometry.boundingBox.max).multiplyScalar(0.5);
						}
						var preservedWorldCenter = boxCenter.clone();
						newMesh.geometry.computeFaceNormals();

						if(referenceMesh != null){
							var workableBox = referenceMesh.geometry.boundingBox.clone();
							workableBox.applyMatrix4(referenceMesh.matrixWorld);
							newMesh.geometry.computeBoundingBox();
							var newMeshBB = newMesh.geometry.boundingBox;
							var newMeshSizes = newMeshBB.max.sub(newMeshBB.min);
							newMeshSizes.setX(newMeshSizes.x * referenceMesh.scale.x);
							newMeshSizes.setY(newMeshSizes.y * referenceMesh.scale.y);
							newMeshSizes.setZ(newMeshSizes.z * referenceMesh.scale.z);
							var newMeshPos = new THREE.Vector3();
							if(complexBox.x.max == workableBox.max.x){ newMeshPos.setX(complexBox.x.max - newMeshSizes.x/2); }
							else if(complexBox.x.min == workableBox.min.x){ newMeshPos.setX(complexBox.x.min + newMeshSizes.x/2); }
							else { newMeshPos.setX(workableBox.min.x + newMeshSizes.x/2); }
							if(complexBox.y.max == workableBox.max.y){ newMeshPos.setY(complexBox.y.max - newMeshSizes.y/2); }
							else if(complexBox.y.min == workableBox.min.y){ newMeshPos.setY(complexBox.y.min + newMeshSizes.y/2); }
							else { newMeshPos.setY(workableBox.min.y + newMeshSizes.y/2); }
							if(complexBox.z.max == workableBox.max.z){ newMeshPos.setZ(complexBox.z.max - newMeshSizes.z/2); }
							else if(complexBox.z.min == workableBox.min.z){ newMeshPos.setZ(complexBox.z.min + newMeshSizes.z/2); }
							else { newMeshPos.setZ(workableBox.min.z + newMeshSizes.z/2); }
							if(
								preservedWorldCenter &&
								isFinite(preservedWorldCenter.x) &&
								isFinite(preservedWorldCenter.y) &&
								isFinite(preservedWorldCenter.z)
							){
								newMesh.position.copy(preservedWorldCenter);
							}else{
								newMesh.position.copy(newMeshPos);
							}
							newMesh.rotation.copy(referenceMesh.rotation);
							newMesh.scale.copy(referenceMesh.scale);
						}else{
							boxCenter.sub(newMesh.position);
							newMesh.position.add(boxCenter);
						}

						var rt = { "rotation" : $scope.selectionGroup.rawTransform.rotation.clone(), "scale" : $scope.selectionGroup.rawTransform.scale.clone(), "translation" : new THREE.Vector3(0,0,0) };
						newMesh.rawTransform = { "rotation" : rt.rotation.clone(), "scale" : rt.scale.clone(), "translation" : new THREE.Vector3(0,0,0) };
						newMesh.geometry.booled = true;
						newMesh.geometry.computeBoundingBox();
						newMesh.geometry.computeFaceNormals();
						newMesh.castShadow = true;
						newMesh.receiveShadow = false;

						_.each($scope.selectedObjects, function(selected){ selected.updateMatrixWorld(true); selected._preBoolWorldMatrix = selected.matrixWorld.clone(); console.log("group: salvata _preBoolWorldMatrix per", selected.name, selected._preBoolWorldMatrix.elements.slice()); });
						newMesh.geometry.center();
						_.each($scope.selectedObjects,function(selected){ newMesh.add(selected); selected.applyMatrix( newMesh.matrixWorld ); selected.rotation.set( 0, 0, 0 ); selected.scale.set( 1, 1, 1 ); selected.visible = false; console.log("group: dopo add, _preBoolWorldMatrix presente?", selected.name, !!selected._preBoolWorldMatrix); });
						_.each(masters,function(master){ _.each($scope.replicas[master].replicas,function(replica){ newMesh.add(replica); replica.visible = false; }); });
						$scope.selectionGroup.flush();
						$scope.addObject(newMesh);

						var rotationMatrix = new THREE.Matrix4();
						var quaternion = new THREE.Quaternion();
						var translation = new THREE.Vector3(0,0,0);
						var scale = newMesh.rawTransform.scale.clone();
						quaternion.setFromEuler(rt.rotation);
						rotationMatrix.compose(translation,quaternion,scale);
						newMesh.updateMatrix();
						newMesh.geometry.applyMatrix( rotationMatrix );
						newMesh.geometry.computeBoundingBox();
						newMesh.rotation.copy(new THREE.Euler(0,0,0,"XYZ"));
						newMesh.scale.copy(new THREE.Vector3(1,1,1));
						newMesh.updateMatrix();
						newMesh.updateMatrixWorld(true);
						if(preserveResultWorldFrame){
							// Hidden operands must keep their world pose in the result-local frame.
							var resultWorldInverse = new THREE.Matrix4().getInverse(newMesh.matrixWorld);
							_.each(newMesh.children, function(child){
								if(child._preBoolWorldMatrix){
									var childLocalMatrix = new THREE.Matrix4().multiplyMatrices(resultWorldInverse, child._preBoolWorldMatrix);
									childLocalMatrix.decompose(child.position, child.quaternion, child.scale);
									child.updateMatrix();
									child.updateMatrixWorld(true);
								}
							});
						}
						newMesh._originalWorldPosition = newMesh.position.clone();
						console.log("group: salvata _originalWorldPosition del booledObject", newMesh._originalWorldPosition.toArray());
						if(newMesh.hole){ newMesh.material.depthTest = false; newMesh.material.transparent = true; newMesh.material.opacity = 0.4; }
						else { newMesh.material.depthTest = true; newMesh.material.transparent = false; newMesh.material.opacity = 1; }
						$scope.transformer.detach();
						$scope.selectedObjects = [];
						$scope.selectedObjects.push(newMesh);
						$scope.selectObjects();
						$scope.updateProjections();
						$scope.updateWireframes();
						$scope.render();
						if(!commitBooleanHistory(booleanHistoryCheckpoint)){ return; }
						$scope.safeApply(function(){ $scope.booling = false; $rootScope.$broadcast("$$rebind::overlaysBurp"); });
						finishBooleanDiagnostic("success", null, 1);
					}).catch(function(error){
						var errorMsg = error && error.message ? error.message : String(error);
						var suppressBooleanErrorAlert = !!$scope.suppressNextBooleanErrorAlert;
						$scope.suppressNextBooleanErrorAlert = false;
						if(
							(error && error.message === "BOOLEAN_CANCELLED") ||
							(error && error.code === "MANIFOLD_ABORTED") ||
							(errorMsg && errorMsg.indexOf("MANIFOLD_ABORTED") !== -1)
						){
							finishBooleanDiagnostic("cancelled", "cancelled");
							return;
						}
						var invalidBooleanResult = error && error.code === "BOOLEAN_RESULT_INVALID";
						var resultValidationFailed = error && error.code === "BOOLEAN_RESULT_VALIDATION_FAILED";
						if(invalidBooleanResult || resultValidationFailed){ console.error("[BooleanResultValidation]", error.details); }
						else { console.error("Errore durante operazione booleana (engine):", error); }
						finishBooleanDiagnostic("failure", invalidBooleanResult || errorMsg.indexOf("PREPARE") >= 0 ? "geometry" : resultValidationFailed ? "exception" : "build");
						if($scope.boolingTimeout){ $timeout.cancel($scope.boolingTimeout); $scope.boolingTimeout = null; }
						$scope.safeApply(function(){ $scope.booling = false; $rootScope.$broadcast("$$rebind::overlaysBurp"); });
						if(!suppressBooleanErrorAlert){
							if(invalidBooleanResult){
								$scope.notifyBoolean(error.details && error.details.category === "contact-only-union" ? "boolean.error.contactOnlyUnion" : "boolean.error.invalidResult");
							}else if(resultValidationFailed && error.details && error.details.reason === "RESOURCE_BUDGET"){
								$scope.notifyBoolean("boolean.error.verificationBudget");
							}else if(resultValidationFailed){
								$scope.notifyBoolean("boolean.error.verificationIncomplete");
							}else if(errorMsg.indexOf("BOOLEAN_TIMEOUT_STEP") !== -1 || errorMsg.indexOf("MANIFOLD_WORKER_TIMEOUT") !== -1){
								$scope.notifyBoolean("boolean.error.engineTimeout");
							}else{
								$scope.notifyBoolean("boolean.error.operationFailed");
							}
						}
					});
					return;
				}
				try{
					if(mode !== "envelope"){
						throw new Error("BOOLEAN_ENGINE_UNAVAILABLE");
					}

					_.each(solids,function(solid){
						envGeom.mergeMesh(solid);
					});
					envGeom.mergeVertices();

					if($scope.boolingCancelled){
						return;
					}

					if($scope.boolingTimeout){
						$timeout.cancel($scope.boolingTimeout);
						$scope.boolingTimeout = null;
					}

				}catch(error){
					//gestione errori: chiude sempre il modale anche in caso di errore
					console.error("Errore durante operazione booleana:", error);
					if($scope.boolingTimeout){
						$timeout.cancel($scope.boolingTimeout);
						$scope.boolingTimeout = null;
					}
					$scope.safeApply(function(){
						$scope.booling = false;
						$rootScope.$broadcast("$$rebind::overlaysBurp");
					});
					$scope.notifyBoolean("boolean.error.operationFailedModalClosed");
					return;
				}

				//inizializzazione del colore della mesh risultante a quello del primo solido		
				var booleanHistoryCheckpoint = recordHistory ? captureBooleanHistory() : null;
				var mainColor = solids[0].originalHex.clone();
				if(referenceMesh != null){
					//aggiorno il colore a quello della mesh da cui parte l'operazione
					var mainColor = referenceMesh.originalHex.clone();	
				}
	
				//creo la nuova mesh risultante (solo envelope nel ramo legacy locale)
				envVertices = envGeom.vertices;
				_.each(envVertices,function(vertex){
					vertex.add($scope.selectionGroup.position.clone());
				});

				var envGeometry = new THREE.ConvexGeometry( envVertices );

				envGeometry.computeBoundingBox();
				envGeometry.computeFaceNormals();
				envGeometry.center();

				var booledGeometry = new THREE.BooledGeometry(mode);
				booledGeometry.importFromGeometry(envGeometry);

				var material = new THREE.MeshLambertMaterial({
					color:mainColor,
					flatShading:true,
					side: THREE.FrontSide
				});

				var newMesh = new THREE.Mesh( booledGeometry, material );
				
				
				
				//setto l'originalHex
				newMesh.originalHex = mainColor.clone();
				
				//se è un vuoto setto il parametro per il vuoto
				newMesh.hole = hole;
	
				//azzero il nome così che venga inserito un oggetto totalmente nuovo nella scena
				newMesh.name = "";
				
				newMesh.geometry.computeFaceNormals();
				
				//aggiorno la posizione della mesh risultante
				newMesh.position.copy($scope.selectionGroup.position.clone());
	
				//zazzamaglia varia
				var rt = {
					"rotation" 		: $scope.selectionGroup.rawTransform.rotation.clone(),
					"scale"			: $scope.selectionGroup.rawTransform.scale.clone(),
					"translation" 	: new THREE.Vector3(0,0,0)
				};
				
				newMesh.rawTransform = {
					"rotation" 		: rt.rotation.clone(),
					"scale"			: rt.scale.clone(),
					"translation" 	: new THREE.Vector3(0,0,0)
				};
				
				
				newMesh.geometry.booled = true;
				newMesh.geometry.computeBoundingBox();
				newMesh.geometry.computeFaceNormals();
				newMesh.castShadow = true;
				newMesh.receiveShadow = false;

				// IMPORTANTE: Salva le posizioni world PRIMA di center() e di qualsiasi trasformazione
				// Questo risolve il problema dello spostamento durante lo sgroup
				_.each($scope.selectedObjects, function(selected){
					selected.updateMatrixWorld(true);
					selected._preBoolWorldMatrix = selected.matrixWorld.clone();
					console.log("group: salvata _preBoolWorldMatrix per", selected.name, selected._preBoolWorldMatrix.elements.slice());
				});

				newMesh.geometry.center();

				//aggiungo le mesh originali come figli della risultante, così poi da poter annullare le operazioni booleane
				_.each($scope.selectedObjects,function(selected){
					newMesh.add(selected);
					selected.applyMatrix( newMesh.matrixWorld );
					selected.rotation.set( 0, 0, 0 );
					selected.scale.set( 1, 1, 1 );
					selected.visible = false;
					// Verifica che _preBoolWorldMatrix sia ancora presente dopo add
					console.log("group: dopo add, _preBoolWorldMatrix presente?", selected.name, !!selected._preBoolWorldMatrix);
				});
	
				//se ci sono dei replica master fra gli oggetti di partenza aggiungo anche le repliche come figli
				_.each(masters,function(master){
					_.each($scope.replicas[master].replicas,function(replica){
						//replica.position.add($scope.selectionGroup.position.clone());
						newMesh.add(replica);
						replica.visible = false;
					});	
				});
	
				//aggiungo l'oggetto nella scena
				$scope.selectionGroup.flush();
				$scope.addObject(newMesh);

				
				//applico la trasformazione
				var rotationMatrix = new THREE.Matrix4();
					
				//quaterna di base
				var quaternion = new THREE.Quaternion();
				
				//traslazione di base
				var translation = new THREE.Vector3(0,0,0);
				
				//setto la scala a seconda della scala della mesh
				var scale = newMesh.rawTransform.scale.clone();
				
				//setto la quaterna a seconda della rotazione della mesh
				quaternion.setFromEuler(rt.rotation);
				
				//compongo la matrice ed aggiornaro la mesh
				rotationMatrix.compose(translation,quaternion,scale);
				newMesh.updateMatrix();
				newMesh.geometry.applyMatrix( rotationMatrix );
				newMesh.geometry.computeBoundingBox();	
				
				newMesh.rotation.copy(new THREE.Euler(0,0,0,"XYZ"));
				newMesh.scale.copy(new THREE.Vector3(1,1,1));
				newMesh.updateMatrix();

				// Salva la posizione originale del booledObject per calcolare il delta durante separa
				// Questo è necessario perché se l'utente sposta il gruppo, i figli devono seguire
				newMesh.updateMatrixWorld(true);
				newMesh._originalWorldPosition = newMesh.position.clone();
				console.log("group: salvata _originalWorldPosition del booledObject", newMesh._originalWorldPosition.toArray());
				
				//se la nuova mesh è un vuoto setto adeguatamente la trasparenza
				if(newMesh.hole){
					newMesh.material.depthTest = false;
					newMesh.material.transparent = true;
					newMesh.material.opacity = 0.4;
				}else{
					newMesh.material.depthTest = true;
					newMesh.material.transparent = false;
					newMesh.material.opacity = 1;
				}
	
				
				
				$scope.transformer.detach();
				$scope.selectedObjects = [];
				$scope.selectedObjects.push(newMesh);
				$scope.selectObjects();	
				$scope.updateProjections();
				$scope.updateWireframes();
				$scope.render();
				if(!commitBooleanHistory(booleanHistoryCheckpoint)){ return; }
				$scope.safeApply(function(){ $scope.booling = false; $rootScope.$broadcast("$$rebind::overlaysBurp"); });
				
			},1);
		}catch(err) {
			if(typeof finishBooleanDiagnostic === "function"){ finishBooleanDiagnostic("failure", "exception"); }
			//cancella il timeout di sicurezza in caso di errore
			if($scope.boolingTimeout){
				$timeout.cancel($scope.boolingTimeout);
				$scope.boolingTimeout = null;
			}
			$scope.notifyBoolean("boolean.error.operationFailed");
			$scope.safeApply(function(){
				$scope.booling = false;	
				$rootScope.$broadcast("$$rebind::overlaysBurp");
			});
			
		}
	}
	
	//funzione per attivare / deattivare il pulsante di allineamento
	$scope.checkAlignable = function(){
		var toReturn = true;
		
		if($scope.selectedObjects.length >= 2 ){
			if($scope.selectionGroup.hasHammeredObjects()){
				toReturn = false;
			}
		}else{
			toReturn = false;
		}
		
		return toReturn;
	}
	
	//controllo l'antialias
	$scope.checkAntialias = function(){ 
		var antialias_alias = true;
		if(localStorageService.get("antialias") != null && $scope.isDefined(localStorageService.get("antialias"))){
			antialias_alias = localStorageService.get("antialias") == "true";
		}else{
			localStorageService.set("antialias",true);
		}
		
		return antialias_alias;
	}

	//controlla se è possibile attivare il pulsante di unione
	$scope.checkBooleanable = function(){
		var toReturn = false;
		if(($scope.selectedObjects.length >= 2)){
			_.each($scope.selectedObjects,function(selected){
				if(!selected.hole){
					toReturn = true;
				}
			});
		}
		return toReturn;
	}

	//controlla se è possibile attivare il pulsante di unione
	$scope.checkEnvelopable = function(){
		var toReturn = false;
		if(($scope.selectedObjects.length >= 2)){
			toReturn = true;
			_.each($scope.selectedObjects,function(selected){
				if(selected.hole){
					toReturn = false;
				}
			});
		}
		return toReturn;
	}
	
	//controlla se ho dei modifiers selezionati
	$scope.checkHammeredInSelected = function(){
		return $scope.selectionGroup.hasHammeredObjects() && $scope.selectionGroup.children.length <= 1;
	}
	
	//controlla se un oggetto è vuoto o pieno
	$scope.checkHoledObject = function(){
		var toReturn = false;
		if($scope.selectedObjects.length == 1 && $scope.selectedObjects[0] && $scope.selectedObjects[0].name){
			var obj = $scope.selectedObjects[0];
			if(obj && obj.hasOwnProperty('hole')){
				toReturn = obj.hole;
			}
		}
		return toReturn;
	}

	$scope.checkSplittableObject = function(){
		if($scope.selectedObjects.length !== 1 || !$scope.selectedObjects[0] || !$scope.selectedObjects[0].name){
			return false;
		}
		var obj = $scope.selectedObjects[0];
		if(!obj || !obj.geometry || !obj.hasOwnProperty('hole')){
			return false;
		}
		if(obj.hole){
			return false;
		}
		if(obj.geometry.type == "ModifierGeometry" || obj.replicaMaster || obj.replicaOf){
			return false;
		}
		if($scope.selectionGroup && typeof $scope.selectionGroup.hasHammeredObjects === "function" && $scope.selectionGroup.hasHammeredObjects()){
			return false;
		}
		return true;
	}

	//controlla se è possibile centrare l'oggetto selezionato sul piano di lavoro (assi orizzontali)
	$scope.checkCenterableObject = function(){
		if($scope.selectedObjects.length !== 1 || !$scope.selectedObjects[0] || !$scope.selectedObjects[0].name){
			return false;
		}
		var obj = $scope.selectedObjects[0];
		return !!(obj && obj.geometry && obj.hasOwnProperty('hole'));
	}

	$scope.checkHoledObjects = function(){
		var toReturn = false;
		for(var s=0;s<$scope.selectedObjects.length;s++){
			if($scope.selectedObjects[s].hole){
				toReturn = true;	
			}
		}
		return ($scope.selectedObjects.length > 1) && toReturn;
	}
	
	//controlla se una mesh è selezionata
	$scope.checkIfSelected = function(name){
		var filtered = _.filter($scope.selectedObjects,function(object){
			return object.name == name;
		});
		return filtered.length > 0;
	}

	//controlla se è possibile attivare il pulsante di intersezione
	$scope.checkIntersectable = function(){
		var toReturn = false;
		if(($scope.selectedObjects.length == 2)){
			if(!$scope.selectedObjects[0].hole && !$scope.selectedObjects[1].hole){
				toReturn = true;
			}
		}
		return toReturn;
	}

	//controlla se è possibile attivare il pulsante di replica
	$scope.checkReplicable = function(){
		var toReturn = false;
		
		if(
			($scope.selectedObjects.length == 1 && !$scope.selectionGroup.hasHammeredObjects()) ||
			$scope.activeContextualTool == "replica"
		){
			toReturn = true;
		}
		
		return toReturn;
	}

	//controlla se la geometria è stondabile
	$scope.checkRoundable = function(type){
		return ($scope.roundableGeometries.indexOf(type) >= 0);
	}

	//clona una geometria
	$scope.cloneGeometry = function(geometry, cloneMemo){
		// Auxiliary geometries can refer back to their owner. Keep every geometry
		// independent without duplicating cycles during this one clone operation.
		cloneMemo = cloneMemo || new WeakMap();
		if(cloneMemo.has(geometry)) return cloneMemo.get(geometry);
		var newGeometry = geometry.clone();
		cloneMemo.set(geometry, newGeometry);
		newGeometry.type = geometry.type;
		// THREE.Geometry.copy only copies core mesh data. Keep application-owned
		// semantic metadata on every clone, not just a Boolean operation label.
		var coreGeometryKeys = Object.keys(new THREE.Geometry());
		Object.keys(geometry).forEach(function(key){
			// Three.js recreates these renderer conversion caches from authoritative
			// vertices/faces. Neither copying nor sharing them is semantic cloning.
			if(key === "__directGeometry" || key === "_bufferGeometry") return;
			if(coreGeometryKeys.indexOf(key) === -1 && key !== "parameters"){
				if(key === "booleanBody" && geometry[key] && geometry[key].isGeometry){
					// Logo Boolean bodies are cheap, lazy derivatives of the exact
					// final mesh. Clones start unmaterialized instead of copying cache state.
					if(geometry.type === "ScholafabraLogoGeometry") return;
					// Matrix synchronization mutates this body: use an independent
					// Geometry clone, including its application-owned metadata.
					newGeometry[key] = $scope.cloneGeometry(geometry[key], cloneMemo);
				}else{
					newGeometry[key] = angular.copy(geometry[key]);
				}
			}
		});

		if(geometry.type == "TextGeometry"){
			newGeometry.textParams = geometry.textParams;
		}
		if(geometry.type === "ScholafabraLogoGeometry" && THREE.ScholafabraLogoGeometry.invalidateBooleanBody){
			THREE.ScholafabraLogoGeometry.invalidateBooleanBody(newGeometry);
		}

		if(geometry.type == "ExtrudeGeometry"){
			// Controlla se la geometria ha le proprietà necessarie per la clonazione
			// (potrebbero mancare per geometrie create con lo strumento spline)
			if(geometry.shapeSources && geometry.directionSources){
				var params = [];
				
				var shapeSources = JSON.parse(geometry.shapeSources);
				var directionSources = JSON.parse(geometry.directionSources);
				var drawAreaSizes = geometry.drawAreaSizes;
				var curveType = geometry.curveType;
				var geometryParams = $scope.computeExtrudeParams(shapeSources,directionSources,drawAreaSizes,curveType);
				
				params.push(geometryParams.shape);
				params.push(geometryParams.extrudeSettings);

				
				
				newGeometry.slicesSources = geometry.slicesSources;
				newGeometry.shapeSources = geometry.shapeSources;
				newGeometry.directionSources = geometry.directionSources;
				newGeometry.drawAreaSizes = drawAreaSizes;
				newGeometry.curveType = curveType;
			}
			// Se mancano shapeSources/directionSources, la geometria viene clonata normalmente
			// (caso per geometrie spline che non hanno queste proprietà)
			
			// Preserve spline-specific properties if present (deep clone to avoid reference issues)
			if(geometry.splineVertices){
				newGeometry.splineVertices = JSON.parse(JSON.stringify(geometry.splineVertices));
				newGeometry.splineClosedPath = geometry.splineClosedPath !== undefined ? geometry.splineClosedPath : false;
			}
		}else if(geometry.type == "FreehandGeometry"){
			newGeometry.curvePoints = geometry.curvePoints;
		}else if(geometry.type == "LatheGeometry"){
			newGeometry.slicesSources = geometry.slicesSources;
		}

		if(geometry.parameters){
			newGeometry.parameters = superClone(geometry.parameters);
		}

		if(geometry.roundSize){
			newGeometry.roundSize = geometry.roundSize;
		}

		if(geometry.roundPrecision){
			newGeometry.roundPrecision = geometry.roundPrecision;
		}

		if(geometry.twist){
			newGeometry.twist = superClone(geometry.twist);
		}

		if(geometry.bend){
			newGeometry.bend = superClone(geometry.bend);
		}

		if(geometry.taper){
			newGeometry.taper = superClone(geometry.taper);
		}

		// Provenance follows an exact application clone, never serialized metadata.
		if(typeof RulerDirect !== 'undefined' && RulerDirect.isDirect(geometry)){
			RulerDirect.register(newGeometry);
		}
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.copy(geometry, newGeometry);
			if(ScholastiCADGeometryAuthority.get(newGeometry).kind === 'hypermesh-exact'){
				// r98 Geometry.clone loses subclass serialization, not mesh data.
				newGeometry.toJSON = THREE.BooledGeometry.prototype.toJSON;
			}
		}
		return newGeometry;
	}

	//clona una mesh
	$scope.cloneMesh = function(mesh){
		if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(mesh)){
			return THREE.ScholastiCADExactGeometryProxy.cloneMesh(mesh);
		}
		var meshClone = mesh.clone();
		meshClone.geometry.dispose();
		meshClone.geometry = $scope.cloneGeometry(mesh.geometry);
		meshClone.material = mesh.material.clone();
		meshClone.hole = mesh.hole;
		meshClone.originalHex = mesh.originalHex.clone();
		meshClone.material.color = mesh.originalHex.clone();

		if(mesh.hasOwnProperty("replicaOf")){
			meshClone.replicaOf = mesh.replicaOf;
		}

		if(mesh.hasOwnProperty("replicaCoords")){
			meshClone.replicaCoords = superClone(mesh.replicaCoords);	
		}

		return meshClone;
	}
	
	//calcola i parametri di estrusione
	$scope.computeExtrudeParams = function(shapeSources,directionSources,drawAreaSizes,curveType){
		var pathPoints = [];
		var meshPoints = [];
		var path = new THREE.Path();
		var curve = new THREE.CurvePath();
		
		// Controlla che shapeSources non sia null o undefined
		if(!shapeSources || !Array.isArray(shapeSources)){
			shapeSources = [];
		}
		
		// Controlla che drawAreaSizes non sia null o undefined
		if(!drawAreaSizes || typeof drawAreaSizes !== 'object'){
			drawAreaSizes = {w: 0, h: 0};
		}
		
		for(var s=0;s<shapeSources.length;s++){
			var segment = shapeSources[s];
			
			// Controlla che segment esista e abbia le proprietà necessarie
			if(!segment || !segment.role || !segment.attrs || !segment.attrs.path || !Array.isArray(segment.attrs.path) || segment.attrs.path.length < 2){
				continue;
			}
			
			// Controlla che path[0] e path[1] esistano e siano array
			if(!segment.attrs.path[0] || !Array.isArray(segment.attrs.path[0]) || segment.attrs.path[0].length < 3 ||
			   !segment.attrs.path[1] || !Array.isArray(segment.attrs.path[1]) || segment.attrs.path[1].length < 3){
				continue;
			}
			
			switch(segment.role){
				case "line":						
					var start = {
						x : (segment.attrs.path[0][1] - parseInt(drawAreaSizes.w/2))/10,
						y : (segment.attrs.path[0][2] - parseInt(drawAreaSizes.h/2))/10
					};
						
					var end = {
						x : (segment.attrs.path[1][1] - parseInt(drawAreaSizes.w/2))/10,
						y : (segment.attrs.path[1][2] - parseInt(drawAreaSizes.h/2))/10
					};
					
					
					if(s == 0){
						pathPoints.push(new THREE.Vector2 (-start.y,-start.x));
					}
				
					pathPoints.push(new THREE.Vector2 (-end.y,-end.x));						
					
					break;
					
				case "curve":
					// Controlla che path[0] e path[1] esistano e siano array con abbastanza elementi per le curve
					if(!segment.attrs.path[0] || !Array.isArray(segment.attrs.path[0]) || segment.attrs.path[0].length < 3 ||
					   !segment.attrs.path[1] || !Array.isArray(segment.attrs.path[1]) || segment.attrs.path[1].length < 7){
						continue;
					}
	
					var m = segment.attrs.path[0];
					var c = segment.attrs.path[1];
					
					var start = {
						x : (m[1] - parseInt(drawAreaSizes.w/2))/10,
						y : (m[2] - parseInt(drawAreaSizes.h/2))/10
					};
					
					var cp1 = {
						x : (c[1] - parseInt(drawAreaSizes.w/2))/10,
						y : (c[2] - parseInt(drawAreaSizes.h/2))/10
					};
					
					var cp2 = {
						x : (c[3] - parseInt(drawAreaSizes.w/2))/10,
						y : (c[4] - parseInt(drawAreaSizes.h/2))/10
					};
					
					var end = {
						x : (c[5] - parseInt(drawAreaSizes.w/2))/10,
						y : (c[6] - parseInt(drawAreaSizes.h/2))/10
					};
					
					var bCurve = new THREE.CubicBezierCurve(
						new THREE.Vector3( -start.y, -start.x, 0 ),
						new THREE.Vector3( -cp1.y, -cp1.x, 0 ),
						new THREE.Vector3( -cp2.y, -cp2.x, 0 ),
						new THREE.Vector3( -end.y, -end.x, 0 )
					);
					
					var bPoints = bCurve.getPoints(32);
					
					_.each(bPoints,function(point,index){
						if(index == 0){
							if(s == 0){
								pathPoints.push(point);		
							}	
						}else{
							pathPoints.push(point);
						}
					});
					break;
			}
		}
		path = new THREE.Path(pathPoints);
		
		//meshPoints = path.getPoints(32);
		var shape = new THREE.Shape( pathPoints );
		
		//creo la curva						
		
		var curveOffset = {
			x : 0,
			y : 0,
			z : 0	
		}
		// Controlla che directionSources non sia null o undefined
		if(!directionSources || !Array.isArray(directionSources)){
			directionSources = [];
		}
		for(var s=0;s<directionSources.length;s++){
			var segment = directionSources[s];
			
			// Controlla che segment esista e sia un array con almeno un elemento
			if(!segment || !Array.isArray(segment) || segment.length === 0 || !segment[0] || !segment[0].points){
				continue;
			}
			
			if(s == 0){
				curveOffset.x = segment[0].points[0];
				curveOffset.y = segment[0].points[1];
				curveOffset.z = segment[0].points[2];
			}
						
			switch(segment[0].type){
				case "line":
					
					var start = {
						x : (segment[0].points[0] + (drawAreaSizes.w/2) - curveOffset.x)/10,
						y : (segment[0].points[1] - curveOffset.y)/10,
						z : (curveType == "3d")?(segment[0].points[2] - curveOffset.z)/10 : ((drawAreaSizes.h/2) - curveOffset.z)/10,
					};
					
					var end = {
						x : (segment[0].points[6] + (drawAreaSizes.w/2) - curveOffset.x)/10,
						y : (segment[0].points[7] - curveOffset.y)/10,
						z : (curveType == "3d")?(segment[0].points[8] - curveOffset.z)/10 : ((drawAreaSizes.h/2) - curveOffset.z)/10,
					};
					
					var curveSeg = new THREE.CubicBezierCurve3(
						new THREE.Vector3( start.x, start.y, start.z ),
						new THREE.Vector3( start.x, start.y, start.z ),
						new THREE.Vector3( end.x, end.y, end.z),
						new THREE.Vector3( end.x, end.y, end.z)
					);
	
					//curve = curveSeg;
					curve.add(curveSeg);
					break;
					
				case "curve":
	
					var start = {
						x : (segment[0].points[0] + (drawAreaSizes.w/2) - curveOffset.x)/10,
						y : (segment[0].points[1] - curveOffset.y)/10,
						z : (curveType == "3d")?(segment[0].points[2] - curveOffset.z)/10 : ((drawAreaSizes.h/2) - curveOffset.z)/10,
					};
					
					var cp1 = {
						x : (segment[0].points[3] + (drawAreaSizes.w/2) - curveOffset.x)/10,
						y : (segment[0].points[4] - curveOffset.y)/10,
						z : (curveType == "3d")?(segment[0].points[5] - curveOffset.z)/10 : ((drawAreaSizes.h/2) - curveOffset.z)/10,
					};
					
					var cp2 = {
						x : (segment[0].points[6] + (drawAreaSizes.w/2) - curveOffset.x)/10,
						y : (segment[0].points[7] - curveOffset.y)/10,
						z : (curveType == "3d")?(segment[0].points[8] - curveOffset.z)/10 : ((drawAreaSizes.h/2) - curveOffset.z)/10,
					};
	
					
					var end = {
						x : (segment[0].points[9] + (drawAreaSizes.w/2) - curveOffset.x)/10,
						y : (segment[0].points[10] - curveOffset.y)/10,
						z : (curveType == "3d")?(segment[0].points[11] - curveOffset.z)/10 : ((drawAreaSizes.h/2) - curveOffset.z)/10,
					};
					
					var curveSeg = new THREE.CubicBezierCurve3(
						new THREE.Vector3( start.x, start.y, start.z ),
						new THREE.Vector3( cp1.x, cp1.y, cp1.z ),
						new THREE.Vector3( cp2.x, cp2.y, cp2.z ),
						new THREE.Vector3( end.x, end.y, end.z )
					);
					//curve = curveSeg;
					curve.add(curveSeg);
					break;
			}
		}
		var extrudeSettings = {
			steps			: 32,
			extrudePath		: curve,
			bevelEnabled	: false,
			curveSegments 	: 32
		};
		
		return {
			shape : shape,
			extrudeSettings : extrudeSettings
		}
	}

	
	//calcola il boundingbox della mesh
	$scope.computeMeshBB = function(mesh){
		if(!mesh){
			return new THREE.Box3(new THREE.Vector3(), new THREE.Vector3());
		}
		var realMesh = mesh;
		if($scope.hammeredObjects.hasOwnProperty(mesh.name)){
			realMesh = mesh.clone();
			realMesh.children = [];
		}

		if(mesh.updateMatrixWorld){
			mesh.updateMatrixWorld(true);
		}

		var workableBox = null;
		if(realMesh.geometry && typeof realMesh.geometry.computeBoundingBox === "function"){
			realMesh.geometry.computeBoundingBox();
		}
		if(realMesh.geometry && realMesh.geometry.boundingBox){
			workableBox = realMesh.geometry.boundingBox.clone();
			workableBox.applyMatrix4(mesh.matrixWorld);
		}else{
			workableBox = new THREE.Box3().setFromObject(mesh);
		}

		if(!workableBox || !isFinite(workableBox.min.x) || !isFinite(workableBox.max.x)){
			workableBox = new THREE.Box3(new THREE.Vector3(), new THREE.Vector3());
		}
	    
	    return workableBox;
	}

	$scope.getSceneObjectByName = function(name){
		if(!name){
			return null;
		}
		for(var i = 0; i < $scope.sceneObjects.length; i++){
			if($scope.sceneObjects[i] && $scope.sceneObjects[i].name === name){
				return $scope.sceneObjects[i];
			}
		}
		return $scope.scene.getObjectByName(name,true);
	}
	
	//calcola le dimensioni del boundingbox della mesh
	$scope.computeMeshSizes = function(mesh,returnBB){
		if(!mesh){
			return null;
		}
		var workableBox = new THREE.Box3(
			new THREE.Vector3(),
			new THREE.Vector3()
		);
		var axes = ["x","y","z"];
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
		};

		if(!mesh.hasOwnProperty("length")){
			workableBox = $scope.computeMeshBB(mesh);	
		}else{
			for(var m=0;m<mesh.length;m++){
				var subMeshBB = $scope.computeMeshBB(mesh[m]);	

				for(var a=0;a<axes.length;a++){
					var axis = axes[a];
					
					if(!initialized["min"][axis]){
						workableBox["min"][axis] = subMeshBB["min"][axis];
						initialized["min"][axis] = true;
					}else{
						workableBox["min"][axis] = Math.min(workableBox["min"][axis],subMeshBB["min"][axis]);	
					}
					
					if(!initialized["max"][axis]){
						workableBox["max"][axis] = subMeshBB["max"][axis];
						initialized["max"][axis] = true;
					}else{
						workableBox["max"][axis] = Math.max(workableBox["max"][axis],subMeshBB["max"][axis]);
					}
				}

				var uuid = mesh[m].name;
				if($scope.replicas.hasOwnProperty(uuid)){
					_.each($scope.replicas[uuid].replicas,function(replica){
						var replicaBB = $scope.computeMeshBB(replica);	

						for(var a=0;a<axes.length;a++){
							var axis = axes[a];
							workableBox["min"][axis] = Math.min(workableBox["min"][axis],replicaBB["min"][axis]);	
							workableBox["max"][axis] = Math.max(workableBox["max"][axis],replicaBB["max"][axis]);
						}
					});
				}
			}
			
		}
		
		if(!returnBB){
			return workableBox.max.sub(workableBox.min);	
		}else{
			return {
				sizes : workableBox.max.clone().sub(workableBox.min.clone()),
				bb : workableBox
			}
		}
	    
	}
	
	//crea una geometria
	$scope.createGeometry = function(constructor,args){
		function F(){
	        return constructor.apply(this, args);
	    }

	    F.prototype = constructor.prototype;
	    return new F();
	}

	// Ricostruisce una ExtrudeGeometry dai dati splineVertices
	// Usato per duplicare correttamente le spline (tracciato a punti)
	$scope.rebuildSplineGeometry = function(splineVertices, closedPath, depth){
		if(!splineVertices || !Array.isArray(splineVertices) || splineVertices.length < 2){
			console.warn("rebuildSplineGeometry: vertici insufficienti o invalidi", splineVertices);
			return null;
		}

		// Valida che tutti i vertici abbiano x e y numerici
		for(var vi = 0; vi < splineVertices.length; vi++){
			var vtx = splineVertices[vi];
			if(!vtx || typeof vtx.x !== 'number' || typeof vtx.y !== 'number' ||
			   isNaN(vtx.x) || isNaN(vtx.y)){
				console.warn("rebuildSplineGeometry: vertice invalido all'indice " + vi, vtx);
				return null;
			}
		}

		try {
			var shape = new THREE.Shape();

			// Funzione helper per convertire da cm a mm
			var convertToMM = function(p){
				if(!p || typeof p.x !== 'number' || typeof p.y !== 'number'){
					return { x: 0, y: 0 };
				}
				return {
					x: p.x * 10,
					y: -p.y * 10
				};
			};

			// Costruisce il path dallo shape
			for(var i = 0; i < splineVertices.length; i++){
				var v = splineVertices[i];
				var nv = convertToMM(v);

				if(i === 0){
					shape.moveTo(nv.x, nv.y);
				} else {
					var prev = splineVertices[i - 1];

					if(prev.type === 'bezier' && v.type === 'bezier' && prev.cp2 && v.cp1){
						var cp2 = convertToMM(prev.cp2);
						var cp1 = convertToMM(v.cp1);
						shape.bezierCurveTo(cp2.x, cp2.y, cp1.x, cp1.y, nv.x, nv.y);
					} else if(prev.type === 'bezier' && prev.cp2){
						var cp2 = convertToMM(prev.cp2);
						shape.quadraticCurveTo(cp2.x, cp2.y, nv.x, nv.y);
					} else if(v.type === 'bezier' && v.cp1){
						var cp1 = convertToMM(v.cp1);
						shape.quadraticCurveTo(cp1.x, cp1.y, nv.x, nv.y);
					} else {
						shape.lineTo(nv.x, nv.y);
					}
				}
			}

			// Se il tracciato è chiuso, chiudi la forma
			if(closedPath && splineVertices.length > 2){
				var first = splineVertices[0];
				var last = splineVertices[splineVertices.length - 1];
				var nfirst = convertToMM(first);

				if(last.type === 'bezier' && first.type === 'bezier' && last.cp2 && first.cp1){
					var cp2 = convertToMM(last.cp2);
					var cp1 = convertToMM(first.cp1);
					shape.bezierCurveTo(cp2.x, cp2.y, cp1.x, cp1.y, nfirst.x, nfirst.y);
				} else if(last.type === 'bezier' && last.cp2){
					var cp2 = convertToMM(last.cp2);
					shape.quadraticCurveTo(cp2.x, cp2.y, nfirst.x, nfirst.y);
				} else if(first.type === 'bezier' && first.cp1){
					var cp1 = convertToMM(first.cp1);
					shape.quadraticCurveTo(cp1.x, cp1.y, nfirst.x, nfirst.y);
				} else {
					shape.lineTo(nfirst.x, nfirst.y);
				}
			}

			var extrudeSettings = {
				depth: depth,
				bevelEnabled: false
			};

			var geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);

			// Ruota di -90 gradi attorno all'asse X per metterla orizzontale sul piano
			var rotationMatrix = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
			geometry.applyMatrix(rotationMatrix);

			// Copia le proprietà spline sulla nuova geometria
			geometry.splineVertices = JSON.parse(JSON.stringify(splineVertices));
			geometry.splineClosedPath = closedPath;

			return geometry;
		} catch(e) {
			console.warn("rebuildSplineGeometry: errore durante la creazione", e);
			return null;
		}
	}

	$scope.canEditSplineSource = function(mesh){
		if(!mesh || !$scope.sceneObjects.includes(mesh) || !mesh.parent ||
			$scope.isChildOfBooled(mesh) || mesh.children.length || mesh.replicaMaster || mesh.replicaCoords) return false;
		var geometry = mesh.geometry;
		var recipe = geometry.splineRecipe;
		var points = geometry.splineVertices;
		var finitePoint = function(point){
			return point && Number.isFinite(point.x) && Number.isFinite(point.y);
		};
		return (geometry.type === "ExtrudeGeometry" || geometry.type === "Geometry") &&
			!geometry.twist && !geometry.bend && !geometry.taper && !geometry.roundSize &&
			recipe && recipe.version === 1 && recipe.coordinates === "workplane-cm-xz" &&
			Number.isFinite(recipe.depth) && recipe.depth > 0 &&
			Array.isArray(recipe.offset) && recipe.offset.length === 3 && recipe.offset.every(Number.isFinite) &&
			typeof geometry.splineClosedPath === "boolean" &&
			Array.isArray(points) && points.length >= (geometry.splineClosedPath ? 3 : 2) &&
			points.every(function(point){
				return finitePoint(point) && (point.type === "linear" || point.type === "bezier") &&
					finitePoint(point.cp1) && finitePoint(point.cp2);
			}) && Array.isArray(mesh.transformations) && mesh.transformations.every(function(matrix){
				return matrix && matrix.elements && matrix.elements.length === 16 && matrix.elements.every(Number.isFinite) &&
					Math.abs(matrix.determinant()) > 1e-12;
			});
	};

	$scope.applySplineLocalFrame = function(geometry, recipe, transforms){
		var offset = recipe.offset;
		if(offset.some(function(value){ return value !== 0; })) geometry.translate(offset[0], offset[1], offset[2]);
		transforms.forEach(function(matrix){ geometry.applyMatrix(matrix); });
		geometry.computeBoundingBox();
		geometry.computeBoundingSphere();
	};

	$scope.matchesSplineSource = function(mesh){
		if(!$scope.canEditSplineSource(mesh)) return false;
		var geometry = mesh.geometry;
		var expected = $scope.rebuildSplineGeometry(geometry.splineVertices, geometry.splineClosedPath, geometry.splineRecipe.depth);
		if(!expected) return false;
		$scope.applySplineLocalFrame(expected, geometry.splineRecipe, mesh.transformations);
		var matches = expected.vertices.length === geometry.vertices.length && expected.faces.length === geometry.faces.length &&
			expected.vertices.every(function(vertex, index){
				return vertex.distanceToSquared(geometry.vertices[index]) < 1e-12;
			}) && expected.faces.every(function(face, index){
				var current = geometry.faces[index];
				return face.a === current.a && face.b === current.b && face.c === current.c;
			});
		expected.dispose();
		return matches;
	};

	$scope.canEditFreehandSource = function(mesh){
		if(!mesh || !$scope.sceneObjects.includes(mesh) || !mesh.parent || $scope.isChildOfBooled(mesh) ||
			mesh.children.length || mesh.replicaMaster || mesh.replicaCoords) return false;
		var geometry = mesh.geometry;
		var recipe = geometry.freehandRecipe;
		if(geometry.type !== "FreehandGeometry" || geometry.twist || geometry.bend || geometry.taper ||
			geometry.roundSize || !recipe || recipe.version !== 1 || recipe.coordinates !== "workplane-cm") return false;
		var settings = recipe.settings;
		return settings && typeof settings.enableJunctions === "boolean" &&
			["drawWidth", "drawHeight", "junctorWidth", "junctorHeight"].every(function(key){
				return Number.isFinite(settings[key]) && settings[key] > 0;
			}) && Number.isFinite(settings.drawSmoothness) && settings.drawSmoothness >= 0 && settings.drawSmoothness <= 1 &&
			Array.isArray(recipe.offset) && recipe.offset.length === 3 && recipe.offset.every(Number.isFinite) &&
			Array.isArray(recipe.pieces) && recipe.pieces.length > 0 &&
			recipe.pieces.every(function(piece){
				return Array.isArray(piece) && piece.every(function(point){
					return point && Number.isFinite(point.x) && Number.isFinite(point.y);
				});
			}) && Array.isArray(mesh.transformations) && mesh.transformations.every(function(matrix){
				return matrix && matrix.elements && matrix.elements.every(Number.isFinite) && Math.abs(matrix.determinant()) > 1e-12;
			});
	};

	$scope.cloneFreehandDrawingGeometry = function(source){
		// A core mesh clone omits runtime listeners attached by either renderer.
		var geometry = source.clone();
		Object.setPrototypeOf(geometry, Object.getPrototypeOf(source));
		geometry.type = source.type;
		geometry.parameters = angular.copy(source.parameters);
		geometry.curvePoints = angular.copy(source.curvePoints);
		geometry.freehandRecipe = angular.copy(source.freehandRecipe);
		return geometry;
	};

	$scope.canEditLatheSource = function(mesh){
		if(!mesh || !$scope.sceneObjects.includes(mesh) || !mesh.parent || $scope.isChildOfBooled(mesh) ||
			mesh.children.length || mesh.replicaMaster || mesh.replicaCoords) return false;
		var geometry = mesh.geometry;
		var source = geometry.latheSource;
		if(geometry.type !== "LatheGeometry" || geometry.latheRecipe || geometry.twist || geometry.bend ||
			geometry.taper || geometry.roundSize || !source || source.version !== 1 ||
			source.coordinates !== "workplane-cm-axis-x0") return false;
		var settings = source.settings;
		return settings && Number.isInteger(settings.segments) && settings.segments >= 3 && settings.segments <= 100 &&
			Number.isFinite(settings.drawSmoothness) && settings.drawSmoothness >= 0 && settings.drawSmoothness <= 1 &&
			Number.isFinite(settings.wallThickness) && settings.wallThickness >= (settings.solidFill ? 0 : 1) &&
			typeof settings.solidFill === "boolean" &&
			Array.isArray(source.offset) && source.offset.length === 3 && source.offset.every(Number.isFinite) &&
			Array.isArray(source.profiles) && source.profiles.some(function(profile){ return profile && profile.length >= 2; }) &&
			source.profiles.every(function(profile){
				return Array.isArray(profile) && profile.every(function(point){
					return point && Number.isFinite(point.x) && Number.isFinite(point.y);
				});
			}) && Array.isArray(mesh.transformations) && mesh.transformations.every(function(matrix){
				return matrix && matrix.elements && matrix.elements.every(Number.isFinite) && Math.abs(matrix.determinant()) > 1e-12;
			});
	};

	$scope.matchesLatheSource = function(mesh){
		if(!$scope.canEditLatheSource(mesh)) return false;
		var original = mesh.geometry;
		var candidate;
		try {
			candidate = LatheDrawing.buildSource(original.latheSource, mesh.transformations);
		} catch(error) {
			return false;
		}
		if(!candidate) return false;
		var matches = original.vertices.length === candidate.vertices.length && original.faces.length === candidate.faces.length &&
			candidate.vertices.every(function(vertex, index){
				return vertex.distanceToSquared(original.vertices[index]) < 1e-12;
			}) && candidate.faces.every(function(face, index){
				var other = original.faces[index];
				return face.a === other.a && face.b === other.b && face.c === other.c;
			});
		candidate.dispose();
		return matches;
	};

	$scope.cloneLatheDrawingGeometry = function(source){
		var geometry = source.clone();
		Object.setPrototypeOf(geometry, Object.getPrototypeOf(source));
		geometry.type = source.type;
		geometry.parameters = angular.copy(source.parameters);
		geometry.latheSource = angular.copy(source.latheSource);
		if(source.slicesSources !== undefined) geometry.slicesSources = source.slicesSources;
		return geometry;
	};

	$scope.replaceDrawingGeometry = function(mesh, geometry, userData){
		function refresh(){
			var name = mesh.name;
			if($scope.wireframes[name]) $scope.wireframes[name].invalidateGeometry(mesh);
			if($scope.outlines[name]) $scope.outlines[name].rebuildGeometry();
			if($scope.projections[name]) $scope.projections[name].update();
		}

		var previousGeometry = mesh.geometry;
		var previousUserData = mesh.userData;
		var wasDirty = $scope.notSaved;
		mesh.geometry = geometry;
		if(userData) mesh.userData = userData;
		try {
			refresh();
			$scope.initHistory(undefined, undefined, {commitImmediately: true});
		} catch(error) {
			mesh.geometry = previousGeometry;
			mesh.userData = previousUserData;
			$scope.notSaved = wasDirty;
			refresh();
			throw error;
		}
		previousGeometry.dispose();
	};

	// Clona una geometria in modo sicuro con fallback multipli
	// Gestisce geometrie che falliscono con clone() standard
	$scope.safeCloneGeometry = function(sourceGeom){
		if(!sourceGeom) return null;

		var newGeom = null;

		// Metodo 1: clone() standard
		try {
			newGeom = sourceGeom.clone();
			if(newGeom && newGeom.faces && newGeom.faces.length > 0){
				return newGeom;
			}
			console.warn("safeCloneGeometry: clone() ha prodotto geometria senza facce");
		} catch(e) {
			console.warn("safeCloneGeometry: clone() fallito:", e.message);
		}

		// Metodo 2: copia manuale di vertices e faces
		if(sourceGeom.vertices && sourceGeom.vertices.length > 0 &&
		   sourceGeom.faces && sourceGeom.faces.length > 0){
			try {
				newGeom = new THREE.Geometry();
				// Copia vertices
				for(var vi = 0; vi < sourceGeom.vertices.length; vi++){
					newGeom.vertices.push(sourceGeom.vertices[vi].clone());
				}
				// Copia faces
				for(var fi = 0; fi < sourceGeom.faces.length; fi++){
					var oldFace = sourceGeom.faces[fi];
					var newFace = new THREE.Face3(oldFace.a, oldFace.b, oldFace.c);
					if(oldFace.normal) newFace.normal.copy(oldFace.normal);
					if(oldFace.color) newFace.color.copy(oldFace.color);
					if(oldFace.vertexNormals){
						for(var vn = 0; vn < oldFace.vertexNormals.length; vn++){
							newFace.vertexNormals[vn] = oldFace.vertexNormals[vn].clone();
						}
					}
					newGeom.faces.push(newFace);
				}
				// Copia faceVertexUvs
				if(sourceGeom.faceVertexUvs && sourceGeom.faceVertexUvs[0]){
					newGeom.faceVertexUvs[0] = [];
					for(var ui = 0; ui < sourceGeom.faceVertexUvs[0].length; ui++){
						var oldUvs = sourceGeom.faceVertexUvs[0][ui];
						if(oldUvs){
							var newUvs = [];
							for(var uvi = 0; uvi < oldUvs.length; uvi++){
								newUvs.push(oldUvs[uvi].clone());
							}
							newGeom.faceVertexUvs[0].push(newUvs);
						}
					}
				}
				newGeom.computeFaceNormals();
				newGeom.computeVertexNormals();
				newGeom.computeBoundingBox();
				return newGeom;
			} catch(e) {
				console.warn("safeCloneGeometry: copia manuale fallita:", e.message);
			}
		}

		// Metodo 3: ritorna la geometria originale (condivisa)
		console.warn("safeCloneGeometry: tutti i metodi falliti, uso geometria originale");
		return sourceGeom;
	}

	function removeObjectOutline(name, owner){
		var outline = $scope.outlines[name];
		if(!outline || (owner && outline.object !== owner)) return;
		if(outline.parent) outline.parent.remove(outline);
		delete $scope.outlines[name];
		outline.dispose();
	}

	$scope.syncObjectOutline = function(object){
		if($scope.isModifier(object)) return;
		if(object.geometry.roundSize > 0){
			removeObjectOutline(object.name, object);
			return;
		}
		var outline = $scope.outlines[object.name];
		if(!outline){
			outline = new THREE.EdgesWireframe(object);
			$scope.outlines[object.name] = outline;
			$scope.scene.add(outline);
		}
		return outline;
	};

	//rimuovi un oggetto dalla scena
	$scope.deleteObject = function(obj){

		if(obj.replicaMaster){
			//elimina tutte le sue repliche
			_.each($scope.replicas[obj.name].replicas,function(replica){
				$scope.deleteObject(replica);
			});

			delete($scope.replicas[obj.name]);
		}

		if(obj.parent) obj.parent.remove(obj);
		obj.traverse(function(object){
			var registeredRoot = $scope.sceneObjects.indexOf(object) !== -1;
			if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(object)){
				ScholastiCADGeometryAuthority.release(object);
			}
			object.geometry.dispose();
			object.material.dispose();
			$scope.sceneObjects = _.filter($scope.sceneObjects,function(obj){
				return obj !== object;
			});
			
			$scope.selectedObjects = _.filter($scope.selectedObjects,function(obj){
				return obj !== object;
			});
			
			//se è una mesh vera ( e non un modificatore ) cancella anche la sua proiezione a terra ed il wireframe
			if(registeredRoot && object.geometry.type != "ModifierGeometry"){ 
				//rimuovo la proiezione a terra
				$scope.scene.remove($scope.projections[object.name]);
				delete($scope.projections[object.name]);
				
				//rimuovo il wireframe
				$scope.scene.remove($scope.wireframes[object.name]);
				delete($scope.wireframes[object.name]);

				removeObjectOutline(object.name, object);
			}
		});
	}
	
	//svuota il gruppo di selezione
	$scope.deselectAll = function(){
		if($scope.cancelPendingScale) $scope.cancelPendingScale();
		$scope.selectionGroup.flush();
		$scope.selectedObjects = [];
		$scope.selectObjects();
	}

	//deseleziona una mesh
	$scope.deselectObject = function(object){
		if($scope.cancelPendingScale) $scope.cancelPendingScale();
		$scope.selectedObjects = _.filter($scope.selectedObjects,function(obj){
			return obj !== object;
		});
		$scope.selectionGroup.deselect(object);
		$scope.syncSelectionEdgeHelpers();
		$scope.updateSelectionOutline();
	}

	$scope.addImportedObjects = function(objects){
		if(!objects.length) return;
		objects.forEach(function(object){ $scope.addObject(object); });
		$scope.initHistory(undefined, undefined, { commitImmediately: true });
	};

	//realizza l'importazione di un OBJ
	$scope.doImportOBJ = function(geometry){
		geometry.computeBoundingBox();
        geometry.center();
        geometry.computeFlatVertexNormals();
        var mat = new THREE.MeshLambertMaterial({color: new THREE.Color("rgb(220, 65, 244)"),side: THREE.FrontSide,flatShading:true});
        var object = new THREE.Mesh(geometry, mat);
        
        object.originalHex = new THREE.Color("rgb(220, 65, 244)");		
		
		object.castShadow = true;
		object.receiveShadow = false;
        
        var pivot = new THREE.Group();

		pivot.add(object);
		
		//ribalto la faccenda
		pivot.quaternion.setFromEuler(new THREE.Euler(
			-Math.PI / 2,
			0,
			0,
			"XYZ"	
		));
		pivot.updateMatrix(); 
		pivot.updateMatrixWorld(); 
		
		for(c = pivot.children.length - 1;c >= 0; c--){
			var child = pivot.children[c];
			child.applyMatrix( pivot.matrixWorld );
			
			pivot.remove(child);
			
			var rotationMatrix = new THREE.Matrix4();
		
			//quaterna di base
			var quaternion = new THREE.Quaternion();
			
			//traslazione di base
			var translation = new THREE.Vector3(0,0,0);
			
			//setto la scala a seconda della scala della mesh
			var scale = child.scale.clone();
			
			//setto la quaterna a seconda della rotazione della mesh
			quaternion.setFromEuler(child.rotation.clone());
			//compongo la matrice ed aggiornaro la mesh
			rotationMatrix.compose(translation,quaternion,scale);
			child.updateMatrix();
			child.geometry.applyMatrix( rotationMatrix );
			child.geometry.computeBoundingBox();	
			
			//resetto rotazione e scala ai valori di default
			child.rotation.set( 0, 0, 0 );
			child.scale.set( 1, 1, 1 );
			child.updateMatrix(); 
			child.updateMatrixWorld(); 
		}
		
		var sizes = $scope.computeMeshSizes(object);
		object.position.copy(new THREE.Vector3(0,sizes.y/2,0));
		$scope.addImportedObjects([object]);
        
        $scope.render();
	}

	//realizza l'importazione di un STL
	$scope.doImportSTL = function(geometry){
		geometry.computeBoundingBox();
        geometry.center();
        geometry.computeFlatVertexNormals();
        var mat = new THREE.MeshLambertMaterial({color: new THREE.Color("rgb(55, 219, 208)"),side: THREE.FrontSide,flatShading:true});
        var object = new THREE.Mesh(geometry, mat);
        
        object.originalHex = new THREE.Color("rgb(55, 219, 208)");		
		
		object.castShadow = true;
		object.receiveShadow = false;
        
        var pivot = new THREE.Group();

		pivot.add(object);
		
		//ribalto la faccenda
		pivot.quaternion.setFromEuler(new THREE.Euler(
			-Math.PI / 2,
			0,
			0,
			"XYZ"	
		));
		pivot.updateMatrix(); 
		pivot.updateMatrixWorld(); 
		
		for(c = pivot.children.length - 1;c >= 0; c--){
			var child = pivot.children[c];
			child.applyMatrix( pivot.matrixWorld );
			
			pivot.remove(child);
			
			var rotationMatrix = new THREE.Matrix4();
		
			//quaterna di base
			var quaternion = new THREE.Quaternion();
			
			//traslazione di base
			var translation = new THREE.Vector3(0,0,0);
			
			//setto la scala a seconda della scala della mesh
			var scale = child.scale.clone();
			
			//setto la quaterna a seconda della rotazione della mesh
			quaternion.setFromEuler(child.rotation.clone());
			//compongo la matrice ed aggiornaro la mesh
			rotationMatrix.compose(translation,quaternion,scale);
			child.updateMatrix();
			child.geometry.applyMatrix( rotationMatrix );
			child.geometry.computeBoundingBox();	
			
			//resetto rotazione e scala ai valori di default
			child.rotation.set( 0, 0, 0 );
			child.scale.set( 1, 1, 1 );
			child.updateMatrix(); 
			child.updateMatrixWorld(); 
		}
		
		var sizes = $scope.computeMeshSizes(object);
		object.position.copy(new THREE.Vector3(0,sizes.y/2,0));
		$scope.addImportedObjects([object]);
        
        $scope.render();
	}

	//duplica gli oggetti selezionati
	$scope.duplicateObjects = function(){
		$scope.cancelPendingScale();
		$scope.selectionGroup.flush();
		
		var scannedObjects = [];
		var newObjects = [];
		var reliefBatches = new Map();
		function remapReliefBatch(copy){
			var trace = copy.userData?.vectorRelief;
			var batch = trace?.batch;
			if(typeof batch !== "string" || !batch) return;
			if(!reliefBatches.has(batch)) reliefBatches.set(batch, copy.uuid);
			trace.batch = reliefBatches.get(batch);
		}
		
		_.each($scope.selectedObjects,function(obj){
			
			//se ho un mesh modifier selezionato prendi la mesh hammered
			if($scope.isModifier(obj)){
				obj2 = $scope.getMeshFromModifier(obj);
				obj = obj2;
				
				if(scannedObjects.indexOf(obj.name) >= 0){
					return;
				}else{
					scannedObjects.push(obj.name);
				}
			}
			
			//mesh da clonare
			var oldObject = obj;
			if(!oldObject.children.length && (oldObject.geometry.type === "ArchGeometry" ||
				(oldObject.geometry.type === "ImportedGeometry" && oldObject.userData?.depthRelief) ||
				oldObject.geometry.type === "LineSolidGeometry" ||
				THREE.ScholafabraLogoGeometry?.isCAD?.(oldObject.geometry) ||
				THREE.MeasurementCalibration.state(oldObject) === "unverified" ||
				(oldObject.userData && oldObject.userData.freeMeasurementSolid))){
				var snapshotDuplicate = oldObject.clone(false);
				remapReliefBatch(snapshotDuplicate);
				snapshotDuplicate.name = "";
				snapshotDuplicate.geometry = $scope.cloneGeometry(oldObject.geometry);
				snapshotDuplicate.material = oldObject.material.clone();
				snapshotDuplicate.originalHex = oldObject.originalHex.clone();
				snapshotDuplicate.hole = oldObject.hole;
				snapshotDuplicate.transformations = oldObject.transformations.map(cloneSerializableMatrix4).filter(Boolean);
				newObjects.push($scope.addObject(snapshotDuplicate, {
					translation: oldObject.position.clone(), rotation: oldObject.rotation.clone(), scale: oldObject.scale.clone()
				}, true));
				return;
			}
            if(window.ScholastiCADSetSquareWorker && window.ScholastiCADSetSquareWorker.has(oldObject)){
                var workerDuplicate = window.ScholastiCADSetSquareWorker.duplicate(oldObject);
                newObjects.push($scope.addObject(workerDuplicate,workerDuplicate.rawTransform));
                return;
            }
			if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(oldObject)){
				var exactDuplicate = THREE.ScholastiCADExactGeometryProxy.cloneMesh(oldObject);
				exactDuplicate.name = '';
				newObjects.push($scope.addObject(exactDuplicate, exactDuplicate.rawTransform));
				return;
			}

			var freehandSource = $scope.canEditFreehandSource(oldObject);
			var latheSource = $scope.canEditLatheSource(oldObject);
			if(freehandSource || latheSource || $scope.matchesSplineSource(oldObject)){
				var drawingDuplicate = oldObject.clone();
				remapReliefBatch(drawingDuplicate);
				drawingDuplicate.name = "";
				if(latheSource){
					drawingDuplicate.geometry = $scope.cloneLatheDrawingGeometry(oldObject.geometry);
				}else{
					drawingDuplicate.geometry = freehandSource ? $scope.cloneFreehandDrawingGeometry(oldObject.geometry) :
						$scope.cloneGeometry(oldObject.geometry);
				}
				drawingDuplicate.material = oldObject.material.clone();
				drawingDuplicate.originalHex = oldObject.originalHex.clone();
				drawingDuplicate.hole = oldObject.hole;
				drawingDuplicate.transformations = oldObject.transformations.map(function(matrix){ return matrix.clone(); });
				var drawingTransform = {
					rotation: oldObject.rawTransform.rotation.clone(),
					scale: oldObject.rawTransform.scale.clone(),
					translation: oldObject.rawTransform.translation.clone()
				};
				newObjects.push($scope.addObject(drawingDuplicate, drawingTransform, latheSource));
				return;
			}

			//nuova mesh
			var newObject = oldObject.clone();
			newObject.traverse(remapReliefBatch);
			var duplicateSources = sourceObjectsForClone(oldObject, newObject);
			var oldObjPosition = oldObject.position.clone();
			newObject.scale.copy(oldObject.scale.clone());
			newObject.rotation.copy(oldObject.rotation.clone());
			newObject.transformations = [];
			
			var params = [];
			// Recupero parametri geometria: per alcune custom geometry serve ricostruire
			// la signature corretta (argomenti + options object) o si perdono opzioni.
			if(oldObject.geometry && oldObject.geometry.parameters){
				var geomParams = oldObject.geometry.parameters;
				if(oldObject.geometry.type === "ScholafabraLogoGeometry"){
					params = [
						geomParams.size, geomParams.height, geomParams.segments, geomParams.bevelEnabled,
						geomParams.bevelThickness, geomParams.bevelSize, geomParams.bevelSegments,
						geomParams.heightSegments, geomParams.showPittogramma, geomParams.showLettering, geomParams.logoGenerator
					];
				}else if(oldObject.geometry.type == "SimpleRulerGeometry"){
					params = [
						geomParams.length,
						geomParams.width,
						geomParams.height,
						geomParams.units,
						geomParams.showNumbers,
						geomParams.reversed,
						geomParams.roundCorners,
						{
							negativeMarks: geomParams.negativeMarks !== undefined ? !!geomParams.negativeMarks : false,
							tickWidth: geomParams.tickWidth !== undefined ? geomParams.tickWidth : 0.4,
							enableChamfer: geomParams.enableChamfer !== undefined ? !!geomParams.enableChamfer : false,
							chamferDepth: geomParams.chamferDepth !== undefined ? geomParams.chamferDepth : 3,
							negativeDepth: geomParams.negativeDepth !== undefined ? geomParams.negativeDepth : 0.8,
							mmTickExtra: geomParams.mmTickExtra !== undefined ? geomParams.mmTickExtra : 0,
							baseWall: geomParams.baseWall !== undefined ? geomParams.baseWall : 1
						}
					];
				}else if(oldObject.geometry.type == "SimpleSetSquareGeometry"){
					params = [
						geomParams.legA,
						geomParams.legB,
						geomParams.thickness,
						geomParams.type,
						geomParams.withWindow,
						geomParams.showNumbers,
						geomParams.negativeMarks,
						{
							border: geomParams.border !== undefined ? geomParams.border : 15,
							tickWidth: geomParams.tickWidth !== undefined ? geomParams.tickWidth : 0.4,
							markDepth: geomParams.markDepth !== undefined ? geomParams.markDepth : 0.6,
							markSide: geomParams.markSide !== undefined ? geomParams.markSide : 'A+B',
							roundCorners: geomParams.roundCorners !== undefined ? geomParams.roundCorners : 0,
							mmTickExtra: geomParams.mmTickExtra !== undefined ? geomParams.mmTickExtra : 0,
							enableChamfer: geomParams.enableChamfer !== undefined ? !!geomParams.enableChamfer : false,
							chamferDepth: geomParams.chamferDepth !== undefined ? geomParams.chamferDepth : 3,
							baseWall: geomParams.baseWall !== undefined ? geomParams.baseWall : 1,
                            canonicalDirectBeta: geomParams.canonicalDirectBeta === true
						}
					];
				}else{
					for(var prop in geomParams){
						if(geomParams.hasOwnProperty(prop)){
							params.push(geomParams[prop]);
						}
					}
				}
			}

			if(oldObject.geometry.type == "TextGeometry"){
				//aggiungi i parametri specifici per il testo
				var duplicateParams = ScholastiCADLegacyTextFonts.recipe(oldObject.geometry.textParams);
				var font = duplicateParams.font;
				var fontExploded = font.split("-");
				// SPJ reconstruction already associates the source font, independently of the UI cache.
				var duplicateFont = oldObject.geometry._textRecipeFont || $scope.loadedFonts[font];

				var loader = new THREE.FontLoader();
					
				if(duplicateFont){
					params = {
						font			: duplicateFont,
						size			: duplicateParams.size,
						height			: duplicateParams.height,
						curveSegments	: duplicateParams.curveSegments,
						bevelEnabled	: duplicateParams.bevelEnabled,
						bevelThickness	: duplicateParams.bevelThickness,
						bevelSize		: duplicateParams.bevelSize
					};

					//creo la nuova geometria
					var newGeom = new THREE.TextGeometry( duplicateParams.text, params );
					newGeom.textParams = superClone(duplicateParams);
					ScholastiCADTextReconstruction.track(newGeom,duplicateFont);

					newGeom.computeBoundingBox();
					
					var rotationMatrix = new THREE.Matrix4();
						
					//quaterna di base
					var quaternion = new THREE.Quaternion();
					
					//traslazione di base
					var translation = new THREE.Vector3(0,0,0);
					
					//setto la scala a seconda della scala della mesh
					var scale = new THREE.Vector3(1,1,1);
					
					//setto la quaterna a seconda della rotazione della mesh
					quaternion.setFromEuler(new THREE.Euler(
						Math.PI * 1.5,
						0,
						0,
						"XYZ"	
					));
					//compongo la matrice ed aggiornaro la mesh
					rotationMatrix.compose(translation,quaternion,scale);
					newGeom.applyMatrix( rotationMatrix );
					newGeom.center();
				
				}else{
					//se il font che ha realizzato questa mesh non è fra i caricati allora caricalo e dopo esegui il resto
					// Mappatura per gestire nomi di file diversi
					var fontFileName = font;
					if(fontExploded[0] === "notosansbengali"){
						// Mappa i nomi per Noto Sans Bengali
						if(font === "notosansbengali-thin"){
							fontFileName = "NotoSansBengali_Thin_Regular";
						}else if(font === "notosansbengali-light"){
							fontFileName = "NotoSansBengali_Light_Regular";
						}else if(font === "notosansbengali-regular"){
							fontFileName = "NotoSansBengali_Regular";
						}else if(font === "notosansbengali-semibold"){
							fontFileName = "NotoSansBengali_SemiBold_Regular";
						}else if(font === "notosansbengali-bold"){
							fontFileName = "NotoSansBengali_Bold";
						}else if(font === "notosansbengali-extrabold"){
							fontFileName = "NotoSansBengali_ExtraBold_Regular";
						}
					}else if(fontExploded[0] === "notoserifbengali"){
						// Mappa i nomi per Noto Serif Bengali
						if(font === "notoserifbengali-thin"){
							fontFileName = "NotoSerifBengali_Thin_Regular";
						}else if(font === "notoserifbengali-light"){
							fontFileName = "NotoSerifBengali_Light_Regular";
						}else if(font === "notoserifbengali-regular"){
							fontFileName = "NotoSerifBengali_Regular";
						}else if(font === "notoserifbengali-semibold"){
							fontFileName = "NotoSerifBengali_SemiBold_Regular";
						}else if(font === "notoserifbengali-bold"){
							fontFileName = "NotoSerifBengali_Bold";
						}else if(font === "notoserifbengali-extrabold"){
							fontFileName = "NotoSerifBengali_ExtraBold_Regular";
						}
					}else if(fontExploded[0] === "notosansarabic"){
						// Mappa i nomi per Noto Sans Arabic
						if(font === "notosansarabic-thin"){
							fontFileName = "NotoSansArabicThin_Regular";
						}else if(font === "notosansarabic-light"){
							fontFileName = "NotoSansArabicLight_Regular";
						}else if(font === "notosansarabic-regular"){
							fontFileName = "NotoSansArabic_Regular";
						}else if(font === "notosansarabic-semibold"){
							fontFileName = "NotoSansArabicSemiBold_Regular";
						}else if(font === "notosansarabic-bold"){
							fontFileName = "NotoSansArabic_Bold";
						}else if(font === "notosansarabic-extrabold"){
							fontFileName = "NotoSansArabicExtraBold_Regular";
						}else if(font === "notosansarabic-black"){
							fontFileName = "NotoSansArabicBlack_Regular";
						}
					}else if(fontExploded[0] === "notosanssimpchinese"){
						// Mappa i nomi per Noto Sans SC
						if(font === "notosanssimpchinese-regular"){
							fontFileName = "NotoSansSC_Regular";
						}else if(font === "notosanssimpchinese-bold"){
							fontFileName = "NotoSansSC_Bold";
						}else if(font === "notosanssimpchinese-black"){
							fontFileName = "NotoSansSCBlack_Regular";
						}
					}
					loader.load( $scope.fontFolder+fontExploded[0]+"/"+fontFileName+'.json', function ( fontLoaded ) {
						//setto i parametri
						params = {
							size			: duplicateParams.size,
							height			: duplicateParams.height,
							curveSegments	: duplicateParams.curveSegments,
							bevelEnabled	: duplicateParams.bevelEnabled,
							bevelThickness	: duplicateParams.bevelThickness,
							bevelSize		: duplicateParams.bevelSize
						};

						//creo la nuova geometria
						var newGeom = new THREE.TextGeometry( duplicateParams.text, params );
						newGeom.textParams = superClone(duplicateParams);
						ScholastiCADTextReconstruction.track(newGeom,fontLoaded);

						newGeom.computeBoundingBox();
					
						var rotationMatrix = new THREE.Matrix4();
							
						//quaterna di base
						var quaternion = new THREE.Quaternion();
						
						//traslazione di base
						var translation = new THREE.Vector3(0,0,0);
						
						//setto la scala a seconda della scala della mesh
						var scale = new THREE.Vector3(1,1,1);
						
						//setto la quaterna a seconda della rotazione della mesh
						quaternion.setFromEuler(new THREE.Euler(
							Math.PI * 1.5,
							0,
							0,
							"XYZ"	
						));
						//compongo la matrice ed aggiornaro la mesh
						rotationMatrix.compose(translation,quaternion,scale);
						newGeom.applyMatrix( rotationMatrix );
						newGeom.center();
					});	
				}
			}else{
				//se non è un testo crea la geometria a seconda del tipo di geometria di partenza
				var newGeom = null;

				// PRIORITÀ ASSOLUTA: se ha splineVertices, è una spline (tracciato a punti)
				// Questo controllo deve venire PRIMA di createGeometry perché le spline
				// separate da booleane hanno geometry.type="Geometry" con parameters invalidi
				if(oldObject.geometry && oldObject.geometry.splineVertices){
					var depth = 50; // default
					if(oldObject.geometry.parameters && oldObject.geometry.parameters.options){
						depth = oldObject.geometry.parameters.options.depth || 50;
					}
					var closedPath = oldObject.geometry.splineClosedPath || false;
					newGeom = $scope.rebuildSplineGeometry(
						oldObject.geometry.splineVertices,
						closedPath,
						depth
					);
					if(newGeom){
						// Spline ricostruita con successo, salta createGeometry
					} else {
						// Fallback: usa clone
						console.warn("rebuildSplineGeometry fallito (pre-createGeometry), uso clone()");
						newGeom = oldObject.geometry.clone();
						if(newGeom){
							newGeom.splineVertices = JSON.parse(JSON.stringify(oldObject.geometry.splineVertices));
							newGeom.splineClosedPath = closedPath;
						}
					}
				}

				// Se non è una spline, usa il metodo standard
				if(!newGeom){
					try {
						// Prova createGeometry
						newGeom = $scope.createGeometry(THREE[ oldObject.geometry.type ],params);

						// Verifica che la geometria sia valida (abbia facce)
						if(!newGeom || !newGeom.faces || newGeom.faces.length === 0){
							console.warn("createGeometry ha prodotto geometria senza facce, provo clone()");
							newGeom = null;
						}
					} catch(e) {
						console.warn("createGeometry fallito:", e.message);
						newGeom = null;
					}

					// Fallback 1: geometry.clone()
					if(!newGeom && oldObject.geometry){
						try {
							newGeom = oldObject.geometry.clone();
							if(!newGeom || !newGeom.faces || newGeom.faces.length === 0){
								console.warn("geometry.clone() ha prodotto geometria senza facce, provo copia manuale");
								newGeom = null;
							}
						} catch(e) {
							console.warn("geometry.clone() fallito:", e.message);
							newGeom = null;
						}
					}

					// Fallback 2: copia manuale di vertices e faces
					if(!newGeom && oldObject.geometry && oldObject.geometry.vertices && oldObject.geometry.faces){
						try {
							newGeom = new THREE.Geometry();
							// Copia vertices
							for(var vi = 0; vi < oldObject.geometry.vertices.length; vi++){
								newGeom.vertices.push(oldObject.geometry.vertices[vi].clone());
							}
							// Copia faces
							for(var fi = 0; fi < oldObject.geometry.faces.length; fi++){
								var oldFace = oldObject.geometry.faces[fi];
								var newFace = new THREE.Face3(oldFace.a, oldFace.b, oldFace.c);
								if(oldFace.normal) newFace.normal.copy(oldFace.normal);
								if(oldFace.color) newFace.color.copy(oldFace.color);
								newGeom.faces.push(newFace);
							}
							// Copia faceVertexUvs se presenti
							if(oldObject.geometry.faceVertexUvs && oldObject.geometry.faceVertexUvs[0]){
								newGeom.faceVertexUvs[0] = [];
								for(var ui = 0; ui < oldObject.geometry.faceVertexUvs[0].length; ui++){
									var oldUvs = oldObject.geometry.faceVertexUvs[0][ui];
									if(oldUvs){
										var newUvs = [];
										for(var uvi = 0; uvi < oldUvs.length; uvi++){
											newUvs.push(oldUvs[uvi].clone());
										}
										newGeom.faceVertexUvs[0].push(newUvs);
									}
								}
							}
							newGeom.computeFaceNormals();
							newGeom.computeVertexNormals();
							console.log("Copia manuale riuscita: " + newGeom.vertices.length + " vertices, " + newGeom.faces.length + " faces");
						} catch(e) {
							console.error("Anche copia manuale fallita:", e.message);
							// Ultimo fallback: usa la geometria originale (condivisa)
							newGeom = oldObject.geometry;
						}
					}

					// Se ancora non abbiamo nulla, usa la geometria originale
					if(!newGeom){
						console.warn("Tutti i metodi falliti, uso geometria originale (condivisa)");
						newGeom = oldObject.geometry;
					}
				}

				// Se l'originale era BooledGeometry/ImportedGeometry ma newGeom è una Geometry semplice,
				// crea una nuova BooledGeometry/ImportedGeometry e importa i dati
				if(newGeom && oldObject.geometry.type == "BooledGeometry" && newGeom.type != "BooledGeometry"){
					var booledGeom = new THREE.BooledGeometry(oldObject.geometry.mode || "union");
					booledGeom.importFromGeometry(newGeom);
					newGeom = booledGeom;
					console.log("Convertito Geometry in BooledGeometry per preservare separabilità");
				} else if(newGeom && oldObject.geometry.type == "ImportedGeometry" && newGeom.type != "ImportedGeometry"){
					var importedGeom = new THREE.ImportedGeometry();
					importedGeom.importFromGeometry(newGeom);
					newGeom = importedGeom;
					console.log("Convertito Geometry in ImportedGeometry per preservare separabilità");
				}

				if(newGeom && newGeom.type == "TorusGeometry"){
					newGeom.applyMatrix(
						new THREE.Matrix4().compose(
							new THREE.Vector3(0,0,0),
							new THREE.Quaternion().setFromEuler(new THREE.Euler(
								Math.PI * 1.5,
								0,
								0,
								"XYZ"	
							)),
							new THREE.Vector3(1,1,1)
						)
					);
				}	
			}
			
			// Verifica sia newGeom.type che oldObject.geometry.type per gestire i fallback
			var isBooledOrImported = (newGeom.type == "BooledGeometry" || newGeom.type == "ImportedGeometry" ||
				oldObject.geometry.type == "BooledGeometry" || oldObject.geometry.type == "ImportedGeometry");
			var isHammered = (newGeom.type == "HammeredGeometry" || oldObject.geometry.type == "HammeredGeometry");

			if((isBooledOrImported || isHammered) && typeof newGeom.importFromGeometry === 'function'){
				newGeom.importFromGeometry(oldObject.geometry);
			}

			if(isBooledOrImported){
				//setto i parametri dei figli prendendoli da quelli dei figli della mesh di partenza
				newObject.traverse(function(child){
					var originalChild = duplicateSources.get(child.uuid);

					// Controllo null per sicurezza
					if(!originalChild) return;

					var rawTransform = {
						"rotation" 		: new THREE.Euler(0,0,0,"XYZ"),
						"scale" 		: new THREE.Vector3(1,1,1),
						"translation" 	: new THREE.Vector3(0,0,0)
					};
					//zazzamaglia varia
					child.rawTransform = rawTransform;
					child.rawTransform.scale.copy(originalChild.rawTransform.scale.clone());
					child.rawTransform.rotation.copy(originalChild.rawTransform.rotation.clone());
					// Its own colour and its own list of changes: what happens to the copy must not reach the original.
					child.originalHex = originalChild.originalHex && originalChild.originalHex.clone();
					child.transformations = (originalChild.transformations || []).slice();
					child.hole = originalChild.hole;

					// IMPORTANTE: THREE.Mesh.clone() NON clona la geometry, la condivide!
					// Dobbiamo clonare esplicitamente la geometry per evitare modifiche all'originale
					if(originalChild.geometry){
						// Caso 1: Spline (tracciato a punti)
						if(originalChild.geometry.splineVertices){
							var depth = 50;
							if(originalChild.geometry.parameters && originalChild.geometry.parameters.options){
								depth = originalChild.geometry.parameters.options.depth || 50;
							}
							var closedPath = originalChild.geometry.splineClosedPath || false;
							var rebuiltGeom = $scope.rebuildSplineGeometry(
								originalChild.geometry.splineVertices,
								closedPath,
								depth
							);
							if(rebuiltGeom){
								child.geometry = rebuiltGeom;
							} else {
								// Fallback: copia manuale
								child.geometry = $scope.safeCloneGeometry(originalChild.geometry);
								if(child.geometry){
									child.geometry.splineVertices = JSON.parse(JSON.stringify(originalChild.geometry.splineVertices));
									child.geometry.splineClosedPath = originalChild.geometry.splineClosedPath;
								}
							}
						}
						// Caso 2: Geometria normale - clona se è condivisa
						else if(child.geometry === originalChild.geometry || !child.geometry){
							child.geometry = $scope.safeCloneGeometry(originalChild.geometry);
						}
					}

				});
			}
			
			if(newGeom.type == "HammeredGeometry"){
				//rimuovo i mesh modifiers
				newObject.children = [];
			}
			
			if(oldObject.geometry.type == "ExtrudeGeometry"){
				//recupero i parametri specifici per le mesh di estrusione
				// PRIORITÀ: se ha splineVertices, è una spline (tracciato a punti)
				// Questo controllo deve venire PRIMA di shapeSources perché le spline
				// potrebbero avere dati shapeSources corrotti dopo separazione da booleane
				if(oldObject.geometry.splineVertices){
					// Ricostruisci la geometria dai dati splineVertices invece di clonarla
					// (THREE.Geometry.clone() non funziona correttamente per ExtrudeGeometry già clonate)
					var depth = 50; // default
					if(oldObject.geometry.parameters && oldObject.geometry.parameters.options){
						depth = oldObject.geometry.parameters.options.depth || 50;
					}
					var closedPath = oldObject.geometry.splineClosedPath || false;
					newGeom = $scope.rebuildSplineGeometry(
						oldObject.geometry.splineVertices,
						closedPath,
						depth
					);
					if(!newGeom){
						// Fallback al clone se la ricostruzione fallisce
						console.warn("rebuildSplineGeometry fallito, uso clone()");
						newGeom = oldObject.geometry.clone();
						if(newGeom){
							newGeom.splineVertices = JSON.parse(JSON.stringify(oldObject.geometry.splineVertices));
							newGeom.splineClosedPath = closedPath;
						}
					}
				} else if(oldObject.geometry.shapeSources && oldObject.geometry.directionSources){
					// ExtrudeGeometry normale (non spline)
					var params = [];

					var shapeSources = JSON.parse(oldObject.geometry.shapeSources);
					var directionSources = JSON.parse(oldObject.geometry.directionSources);
					var drawAreaSizes = oldObject.geometry.drawAreaSizes;
					var curveType = oldObject.geometry.curveType;
					var geometryParams = $scope.computeExtrudeParams(shapeSources,directionSources,drawAreaSizes,curveType);

					params.push(geometryParams.shape);
					params.push(geometryParams.extrudeSettings);

					newGeom = $scope.createGeometry(THREE[ oldObject.geometry.type ],params);

					newGeom.slicesSources = oldObject.geometry.slicesSources;
					newGeom.shapeSources = oldObject.geometry.shapeSources;
					newGeom.directionSources = oldObject.geometry.directionSources;
					newGeom.drawAreaSizes = drawAreaSizes;
					newGeom.curveType = curveType;
					newGeom.center();
				} else {
					// Fallback per ExtrudeGeometry senza splineVertices né shapeSources
					newGeom = oldObject.geometry.clone();
				}
				
			}else if(oldObject.geometry.type == "FreehandGeometry"){
				//recupero i parametri specifici per le mesh disegnate a mano
				
				var curvePoints = oldObject.geometry.curvePoints;
				var geometry = null;
				var drawGeom = null;
				for(var p=0;p<curvePoints.length;p++){
					var simplifiedCurvePoints = curvePoints[p];
					
					if(curvePoints[p].smoothness > 0){
						var simplifiedCurvePoints = simplify(curvePoints[p].points,curvePoints[p].smoothness,false);
					}

					var path = new THREE.CatmullRomCurve3(simplifiedCurvePoints);
					//var tube = new THREE.FreehandGeometry(path, curvePoints[p].precision, curvePoints[p].width, curvePoints[p].height);
					if(curvePoints[p].hasOwnProperty("role")){
						var tube = new THREE.FreehandGeometry(path, curvePoints[p].precision, curvePoints[p].width, curvePoints[p].height);
						
						tube.computeBoundingBox();
						drawGeom.computeBoundingBox();
						
						var drawBB = drawGeom.boundingBox;
						var junctorBB = tube.boundingBox;
						var junctorSizes = junctorBB.max.sub(junctorBB.min);
						
						
						var junctorMatrix = new THREE.Matrix4();
						var quaternion = new THREE.Quaternion();
						var translation = new THREE.Vector3(0,0,drawBB.max.z - junctorSizes.z/2);
						var scale = new THREE.Vector3(1,1,1);
						junctorMatrix.compose(translation,quaternion,scale);
						
						tube.applyMatrix( junctorMatrix );
					}else{
						var tube = new THREE.FreehandGeometry(path, curvePoints[p].precision, curvePoints[p].width, curvePoints[p].height);
					}
					
					if(p==0){
						geometry = tube;
						drawGeom = tube.clone();
					}else{
						geometry.merge(tube);
					}
					
				}
			
				geometry.applyMatrix(new THREE.Matrix4().makeRotationX(Math.PI/2))
				geometry.curvePoints = curvePoints;
				geometry.center();
				
				newGeom = geometry;
			}else if(oldObject.geometry.type == "LatheGeometry"){
				//recupero i parametri specifici per le mesh di rotazione
				newGeom.center();
				newGeom.scale( - 1, 1, 1 );
				newGeom.slicesSources = oldObject.geometry.slicesSources;
			}

			//aggiorno la geometria della nuova mesh
			newObject.geometry = newGeom;
			
			var rawTransform = {
				"rotation" 		: new THREE.Euler(0,0,0,"XYZ"),
				"scale" 		: new THREE.Vector3(1,1,1),
				"translation" 	: new THREE.Vector3(0,0,0)
			};
			//zazzamaglia varia
			newObject.rawTransform = rawTransform;
			newObject.rawTransform.scale.copy(oldObject.rawTransform.scale.clone());
			newObject.rawTransform.rotation.copy(oldObject.rawTransform.rotation.clone());
			
			newObject.hole = oldObject.hole;
			newObject.material = oldObject.material.clone();
			newObject.originalHex = oldObject.originalHex.clone();
			newObject.material.color = oldObject.originalHex.clone();
			
			// Duplica "sul posto": stessa posizione del solido originale.
			newObject.position.copy(oldObjPosition);

			// Verifica sia newGeom che oldObject.geometry per gestire fallback
			var isSpecialGeom = (newGeom.type == "BooledGeometry" || newGeom.type == "HammeredGeometry" || newGeom.type == "ImportedGeometry" ||
				oldObject.geometry.type == "BooledGeometry" || oldObject.geometry.type == "HammeredGeometry" || oldObject.geometry.type == "ImportedGeometry");

			if(!isSpecialGeom){
				var meshRotation = new THREE.Euler(
					newObject.rawTransform.rotation.x,
					newObject.rawTransform.rotation.y,
					newObject.rawTransform.rotation.z,
					"XYZ"
				);

				var meshScale = new THREE.Vector3(
					newObject.rawTransform.scale.x,
					newObject.rawTransform.scale.y,
					newObject.rawTransform.scale.z
				);

				_.each(oldObject.transformations,function(matrix){
					newObject.transformations.push(matrix);

					newObject.updateMatrix();
					newObject.geometry.applyMatrix( matrix );
				});
				newObject.rotation.set( 0, 0, 0 );
				newObject.scale.set( 1, 1, 1 );
				newObject.updateMatrix();
				newObject.updateMatrixWorld();
			}
			
			if(oldObject.geometry.twist){
				newObject.geometry.twist = superClone(oldObject.geometry.twist);

				var twister = new MOD3.ModifierStack( MOD3.LibraryThree, newObject );
				var s = THREE.Math.degToRad(newObject.geometry.twist.s);
				var t = THREE.Math.degToRad(newObject.geometry.twist.t);

				var normal = new THREE.Vector3(
					Math.cos(s) * Math.sin(t),
					Math.cos(t),
					Math.sin(s) * Math.sin(t)
				);

				
				mod = new MOD3.Twist( 0 );
				mod.vector.xyz[0] = normal.x;
				mod.vector.xyz[1] = normal.y;
				mod.vector.xyz[2] = normal.z;

					
		        mod.angle = THREE.Math.degToRad(newObject.geometry.twist.angle);
		        twister.addModifier( mod );
		        twister.apply();
			}

			if(oldObject.geometry.taper){
				newObject.geometry.taper = superClone(oldObject.geometry.taper);

				if(!twister){
					var twister = new MOD3.ModifierStack( MOD3.LibraryThree, newObject );
				}

				mod = new MOD3.Taper(0);
				mod.force = newObject.geometry.taper.taperForce;
				mod.power = newObject.geometry.taper.taperPower;

				mod.vector.xyz[0] = $scope.taperDimensions[newObject.geometry.taper.taperDimensions][0];
				mod.vector.xyz[1] = $scope.taperDimensions[newObject.geometry.taper.taperDimensions][1];
				mod.vector.xyz[2] = $scope.taperDimensions[newObject.geometry.taper.taperDimensions][2];

				mod.vector2.xyz[0] = $scope.taperNormals[newObject.geometry.taper.taperNormal][0];
				mod.vector2.xyz[1] = $scope.taperNormals[newObject.geometry.taper.taperNormal][1];
				mod.vector2.xyz[2] = $scope.taperNormals[newObject.geometry.taper.taperNormal][2];

		        twister.addModifier( mod );
		        twister.apply();
			}

			if(oldObject.geometry.bend){
				newObject.geometry.bend = superClone(oldObject.geometry.bend);

				if(!twister){
					var twister = new MOD3.ModifierStack( MOD3.LibraryThree, newObject );
				}
				mod = new MOD3.Bend();
				mod.angle = THREE.Math.degToRad(newObject.geometry.bend.angle);
				mod.force = newObject.geometry.bend.force;
				mod.offset = newObject.geometry.bend.offset;
				mod.constraint = 0;
		        
		        twister.addModifier( mod );
		        twister.apply();
			}

			if(oldObject.geometry.hasOwnProperty("roundSize") && oldObject.geometry.hasOwnProperty("roundPrecision") && $scope.checkRoundable(oldObject.geometry.type)){
				newObject = $scope.roundMesh(newObject,oldObject.geometry.roundSize,oldObject.geometry.roundPrecision);
			}
			
			newObject.name = "";
			var toAdd = $scope.addObject(newObject,newObject.rawTransform);
			if(toAdd.children.length > 0){
				for(c = toAdd.children.length - 1;c >= 0; c--){
					toAdd.children[c].traverse(function(ch){
						ch.name = $scope.nextMeshName();
						if(ch.geometry){
							var newGeometry = $scope.cloneGeometry(ch.geometry);
							if(newGeometry){
								ch.geometry = newGeometry;
							}
						}
						if(ch.material){
							ch.material = ch.material.clone();
							if(ch.originalHex){
								ch.material.color = ch.originalHex.clone();
							}
						}
					});
				}
			}
			newObjects.push(toAdd);
		});


		
		
		$scope.initHistory();
		$scope.selectedObjects = newObjects;
		$scope.selectObjects();
		$scope.render();
	}
	
	//attivo fullscreen
	$scope.enterFullscreen = function() {
		if (document.documentElement.requestFullscreen) {
			document.documentElement.requestFullscreen();
		}else if(document.documentElement.msRequestFullscreen) {
			document.documentElement.msRequestFullscreen();
		}else if(document.documentElement.mozRequestFullScreen) {
			document.documentElement.mozRequestFullScreen();
		}else if(document.documentElement.webkitRequestFullscreen) {
			document.documentElement.webkitRequestFullscreen();
		}
		$scope.fullscreen = true;
		$scope.$broadcast("$$rebind::"+"mainBurp");
    }
    
    //disattivo fullscreen
    $scope.exitFullscreen = function(){
		if (document.exitFullscreen) {
			document.exitFullscreen();
    	}else if(document.msExitFullscreen) {
	      	document.msExitFullscreen();
		}else if(document.mozCancelFullScreen) {
			document.mozCancelFullScreen();
		}else if(document.webkitExitFullscreen) {
			document.webkitExitFullscreen();
    	}
		$scope.fullscreen = false;
		$scope.$broadcast("$$rebind::"+"mainBurp");
    }

    //esportazione in formato OBJ
//cerca una mesh figlia in un oggetto seriazlizzato
    $scope.findChildInSerializedObj = function(parent,childName,childUUID){
		var found = null;
		_.each(parent,function(child){
			if(childUUID ? child.uuid === childUUID : child.name === childName){
				found = child;
			}else if(child.hasOwnProperty("children") && (found == null)){
				found = $scope.findChildInSerializedObj(child.children,childName,childUUID);
			}
		});
		return found;
	}

	//svuota il gruppo di selezione
	$scope.flushSelectionGroup = function(){
		$scope.cancelPendingScale();
		$scope.transformer.detach();
		$scope.selectionGroup.flush();
		$scope.selectedObjects = [];
		$scope.selectObjects();
		$scope.transformer.hideEditableQuotas();
		$scope.render();
	}
	
	//formatta un numero specificando un numero di decimali
	$scope.formatNumber = function(number,decimals){
		var decimals = (decimals === undefined)?0:decimals;

		return parseFloat((Math.round(number * 100) / 100).toFixed(decimals));
	}

	//controlla se è possibile attivare il pulsante di fullscreen
    $scope.fullscreenable = function(){
	    return (
		    document.documentElement.requestFullscreen ||
		    document.documentElement.msRequestFullscreen || 
		    document.documentElement.mozRequestFullScreen || 
		    document.documentElement.webkitRequestFullscreen
	    );
    }
	
	//calcola il bounding box di un gruppo di mesh
	$scope.getComplexBoundingBox = function(object3D) {
		var geometry = object3D.geometry;
		geometry.computeBoundingBox();
		var workableBox = geometry.boundingBox.clone();
	    var box = {
		    x : {
			    min : workableBox.min.x,
			    max : workableBox.max.x
		    },
		    y : {
			    min : workableBox.min.y,
			    max : workableBox.max.y
		    },
		    z : {
			    min : workableBox.min.z,
			    max : workableBox.max.z
		    }
	    };
	    
	    for(var c=0;c<object3D.children.length;c++){
			var obj3D = object3D.children[c];
		    var geometry = obj3D.geometry;
		    geometry.computeBoundingBox();
		    var workableBox = geometry.boundingBox.clone();
	        workableBox.applyMatrix4(obj3D.matrixWorld);
	        
			box.x.min = Math.min(box.x.min,workableBox.min.x);
			box.y.min = Math.min(box.y.min,workableBox.min.y);
			box.z.min = Math.min(box.z.min,workableBox.min.z);
			
			box.x.max = Math.max(box.x.max,workableBox.max.x);
			box.y.max = Math.max(box.y.max,workableBox.max.y);
			box.z.max = Math.max(box.z.max,workableBox.max.z);
	    }
	    return box;
	}

		
	//recupera una mesh a partire da un suo modifier
	$scope.getMeshFromModifier = function(modifier){
		var parentName = modifier.name.split("-");
		return $scope.scene.getObjectByName(parentName[0],true);
	}

	//ritorna la replica partendo dalle sue coordinate
	$scope.getReplicaFromCoords = function(master,level,num){
		var toReturn = null;
		_.each($scope.replicas[master].replicas,function(replica){
			var replicaCoords = {
				level : parseInt(replica.replicaCoords.level),
				num : parseInt(replica.replicaCoords.num),
			}
			if((replicaCoords.level == level) && (replicaCoords.num == num)){
				toReturn = replica;
			}
		});
		return toReturn;
	}
	
	//recupera le mesh da salvare
	$scope.getMeshesForSave = function(onlySelected, captureHistoryGeometry, previousHistoryState){
		if($scope.cancelPendingScale) $scope.cancelPendingScale();
		var toSave = [];
		var previousDrawingRecords = historyDrawingRecordsByName(previousHistoryState);
		var transformerState = $scope.transformer.getMode();
		
		$scope.selectionGroup.flush();
		var toScan = $scope.sceneObjects;
		if(onlySelected){
			toScan = $scope.selectedObjects;
		}
		//$scope.render();
		for(var o=0;o<toScan.length;o++){
			// Skip oggetti senza parent (orfani)
			if(!toScan[o] || !toScan[o].parent){
				continue;
			}
			if(!toScan[o].replicaOf){
				if(!$scope.isDefined(toScan[o].parent.geometry) || toScan[o].parent.geometry.type != "BooledGeometry"){
					syncRawTransformFromObject(toScan[o]);

					var clonedObject = toScan[o].clone();
					var saveSources = sourceObjectsForClone(toScan[o], clonedObject);
					if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
						ScholastiCADGeometryAuthority.copyObjectTree(toScan[o],clonedObject);
					}

					// IMPORTANTE: clone() non copia le proprietà personalizzate (originalHex, hole, ecc.)
					// Copiamole manualmente per permettere a walkChildren di ripristinare il colore del materiale
					if(toScan[o].originalHex){
						clonedObject.originalHex = toScan[o].originalHex.clone();
					}
					if(toScan[o].hole !== undefined){
						clonedObject.hole = toScan[o].hole;
					}

					// Per BooledGeometry: sanitizza le geometrie dei children (fix per spline)
					// Salva i parametri spline dei children prima di sanitizzare
					var childrenSplineParams = {};
					if(clonedObject.geometry && clonedObject.geometry.type === "BooledGeometry"){
						clonedObject.traverse(function(child){
							if(child === clonedObject) return; // salta se stesso
							var originalChild = saveSources.get(child.uuid);
							if(originalChild && originalChild.geometry){
								// Salva e deep-clone le proprietà spline
								if(originalChild.geometry.splineVertices){
									childrenSplineParams[child.name] = {
										splineVertices: JSON.parse(JSON.stringify(originalChild.geometry.splineVertices)),
										splineClosedPath: originalChild.geometry.splineClosedPath
									};
									// Clona la geometry e rimuovi proprietà problematiche per evitare errori toJSON
									if(child.geometry){
										var cleanGeometry = THREE.MeasurementCalibration.state(originalChild) === "unverified"
									? new THREE.Geometry().copy(child.geometry) : child.geometry.clone();
										delete cleanGeometry.splineVertices;
										delete cleanGeometry.splineClosedPath;
										child.geometry = cleanGeometry;
									}
								}
							}
						});
					}

					// Salva i parametri delle geometrie personalizzate prima della serializzazione
					var scholafabraParams = null;
					if(clonedObject.geometry && clonedObject.geometry.type === "ScholafabraLogoGeometry"){
						scholafabraParams = clonedObject.geometry.parameters;
						// Converti temporaneamente in Geometry standard per la serializzazione
						var tempGeometry = new THREE.Geometry();
						tempGeometry.vertices = clonedObject.geometry.vertices;
						tempGeometry.faces = clonedObject.geometry.faces;
						tempGeometry.type = "Geometry";
						clonedObject.geometry = tempGeometry;
					}

					// Gestione SimpleRulerGeometry (ma NON per BooledGeometry - i figli vengono gestiti separatamente)
					var simpleRulerParams = null;
					var originalGeomType = toScan[o].geometry ? toScan[o].geometry.type : null;
					if(clonedObject.geometry &&
					   clonedObject.geometry.type === "SimpleRulerGeometry" &&
					   originalGeomType !== "BooledGeometry"){
						simpleRulerParams = clonedObject.geometry.parameters;
						// Converti temporaneamente in Geometry standard per la serializzazione
						var tempGeometry = new THREE.Geometry();
						tempGeometry.vertices = clonedObject.geometry.vertices;
						tempGeometry.faces = clonedObject.geometry.faces;
						tempGeometry.type = "Geometry";
						clonedObject.geometry = tempGeometry;
					}

					// Gestione SimpleSetSquareGeometry (ma NON per BooledGeometry)
					var simpleSetSquareParams = null;
					if(clonedObject.geometry &&
					   clonedObject.geometry.type === "SimpleSetSquareGeometry" &&
					   originalGeomType !== "BooledGeometry"){
						simpleSetSquareParams = clonedObject.geometry.parameters;
						var tempGeometry2 = new THREE.Geometry();
						tempGeometry2.vertices = clonedObject.geometry.vertices;
						tempGeometry2.faces = clonedObject.geometry.faces;
						tempGeometry2.type = "Geometry";
						clonedObject.geometry = tempGeometry2;
					}

					// Gestione geometrie spline (ExtrudeGeometry con splineVertices)
					// Per evitare errori toJSON, rimuoviamo splineVertices dalla geometry clonata
					// (splineVertices viene salvato separatamente da toScan[o].geometry)
					if(clonedObject.geometry &&
					   clonedObject.geometry.splineVertices &&
					   originalGeomType !== "BooledGeometry"){
						// Clona la geometry correttamente, poi rimuovi proprietà problematiche
						var cleanGeometry = clonedObject.geometry.clone();
						delete cleanGeometry.splineVertices;
						delete cleanGeometry.splineClosedPath;
						clonedObject.geometry = cleanGeometry;
					}

					if(clonedObject.geometry.type != "BooledGeometry"){
						clonedObject.children = [];
					}

					var toSaveObject = $scope.walkChildren(clonedObject);
					var serializedObj = toSaveObject.toJSON();
					if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
						ScholastiCADGeometryAuthority.writeObject(toSaveObject, serializedObj);
					}
					// Final vertex snapshots are authoritative, including their local frame.
					if(!toScan[o].geometry.parameters && !toScan[o].geometry.textParams &&
						!toScan[o].geometry.slicesSources && !toScan[o].geometry.shapeSources){
						serializedObj.geometries.forEach(function(record){
							if(record.uuid === serializedObj.object.geometry){
								record.modifierGeometryRepresentation = "final";
							}
						});
					}
					
					// Aggiungi i parametri salvati all'oggetto serializzato
					if(scholafabraParams){
						serializedObj.scholafabraParams = superClone(scholafabraParams);
						// Editable construction payload plus an exact current local-frame snapshot.
						// The snapshot already includes modifiers; load must not apply them twice.
						serializedObj.scholafabraGeometryRepresentation = "final";
						if(THREE.ScholafabraLogoGeometry.hasValidBooleanBody(toScan[o].geometry)){
							serializedObj.scholafabraBooleanBody = toScan[o].geometry.booleanBody.toJSON();
						}
					}

					// Aggiungi parametri SimpleRulerGeometry
					if(originalGeomType === "SimpleRulerGeometry"){
						if(simpleRulerParams) serializedObj.simpleRulerParams = simpleRulerParams;
						// Imposta il tipo sia in object.geometry che in geometries[0]
						if(serializedObj.object && serializedObj.object.geometry){
							serializedObj.object.geometry.type = "SimpleRulerGeometry";
						}
						if(serializedObj.geometries && serializedObj.geometries[0]){
							serializedObj.geometries[0].type = "SimpleRulerGeometry";
							serializedObj.geometries[0].parameters = simpleRulerParams;
						}
					}

					// Aggiungi parametri SimpleSetSquareGeometry
					if(originalGeomType === "SimpleSetSquareGeometry"){
						if(simpleSetSquareParams) serializedObj.simpleSetSquareParams = simpleSetSquareParams;
						if(serializedObj.object && serializedObj.object.geometry){
							serializedObj.object.geometry.type = "SimpleSetSquareGeometry";
						}
						if(serializedObj.geometries && serializedObj.geometries[0]){
							serializedObj.geometries[0].type = "SimpleSetSquareGeometry";
							serializedObj.geometries[0].parameters = simpleSetSquareParams;
						}
					}

					//per ora serve solo per le BooledGeometries
					if(serializedObj.object.hasOwnProperty("children")){
						serializedObj.object.children = $scope.scanChildrenForSave(serializedObj.object.children, serializedObj, toSaveObject.name, saveSources, captureHistoryGeometry);
					}

					if(toScan[o].geometry.hasOwnProperty("roundSize")){
						serializedObj.roundSize = toScan[o].geometry.roundSize;
						serializedObj.object.roundSize = toScan[o].geometry.roundSize;
					}

					if(toScan[o].geometry.hasOwnProperty("roundPrecision")){
						serializedObj.roundPrecision = toScan[o].geometry.roundPrecision;
						serializedObj.object.roundPrecision = toScan[o].geometry.roundPrecision;
					}

					if(toScan[o].hasOwnProperty("replicaOf")){
						serializedObj.replicaOf = toScan[o].replicaOf;
						serializedObj.object.replicaOf = toScan[o].replicaOf;
					}

					if(toScan[o].hasOwnProperty("replicaCoords")){
						serializedObj.replicaCoords = toScan[o].replicaCoords;
						serializedObj.object.replicaCoords = toScan[o].replicaCoords;
					}

					if(toScan[o].hasOwnProperty("replicaMaster")){
						serializedObj.replicaMaster = toScan[o].replicaMaster;
						serializedObj.object.replicaMaster = toScan[o].replicaMaster;
						serializedObj.replicaModel = superClone($scope.replicas[toScan[o].name].model);
						serializedObj.object.replicaModel = superClone($scope.replicas[toScan[o].name].model);
					}

					if(toScan[o].geometry.hasOwnProperty("twist")){
						serializedObj.twist = toScan[o].geometry.twist;
						serializedObj.object.twist = toScan[o].geometry.twist;
					}

					if(toScan[o].geometry.hasOwnProperty("bend")){
						serializedObj.bend = toScan[o].geometry.bend;
						serializedObj.object.bend = toScan[o].geometry.bend;
					}

					if(toScan[o].geometry.hasOwnProperty("taper")){
						serializedObj.taper = toScan[o].geometry.taper;
						serializedObj.object.taper = toScan[o].geometry.taper;
					}

					// Salva i parametri specifici per geometrie spline (tracciato a punti)
					if(toScan[o].geometry.hasOwnProperty("splineVertices")){
						serializedObj.splineVertices = JSON.parse(JSON.stringify(toScan[o].geometry.splineVertices));
						serializedObj.object.splineVertices = serializedObj.splineVertices;
					}
					if(toScan[o].geometry.hasOwnProperty("splineClosedPath")){
						serializedObj.splineClosedPath = toScan[o].geometry.splineClosedPath;
						serializedObj.object.splineClosedPath = toScan[o].geometry.splineClosedPath;
					}
					if(toScan[o].geometry.splineRecipe){
						serializedObj.object.splineRecipe = angular.copy(toScan[o].geometry.splineRecipe);
					}
					var finalSplineRecord = THREE.ObjectLoader.findFinalSplineGeometry(serializedObj);
					if(finalSplineRecord) finalSplineRecord.modifierGeometryRepresentation = "final";

					// Salva il tipo personalizzato per PrismapoligonaleGeometry
					if(toScan[o].geometry.type === "PrismapoligonaleGeometry"){
						serializedObj.customGeometryType = "PrismapoligonaleGeometry";
						serializedObj.object.customGeometryType = "PrismapoligonaleGeometry";
						// Salva anche i parametri del cilindro per ricrearlo correttamente
						if(toScan[o].geometry.parameters){
							serializedObj.prismapoligonaleParams = toScan[o].geometry.parameters;
							serializedObj.object.prismapoligonaleParams = toScan[o].geometry.parameters;
						}
					}
					
					// Assicurati che transformations sia sempre un array e filtra le identita'
					serializedObj.transformations = sanitizeSerializedTransformations(toScan[o].transformations || []);
					var safeOriginalHex = getSafeObjectColor(toScan[o], serializedObj.materials);
					serializedObj.originalHex = safeOriginalHex.clone();

					// Forza il colore del materiale serializzato a corrispondere a originalHex
					// (il clone potrebbe avere un colore diverso a causa di selezione/highlight)
					if(serializedObj.materials && serializedObj.materials.length > 0){
						var correctHex = safeOriginalHex.getHex();
						if(serializedObj.materials[0].color !== correctHex){
							serializedObj.materials[0].color = correctHex;
						}
					}

					serializedObj.hole = toScan[o].hole;
					
					serializedObj.rawTransform = {
						rotation : toScan[o].rawTransform.rotation.clone(),
						scale : toScan[o].rawTransform.scale.clone(),
						translation		: toScan[o].rawTransform.translation.clone()
					};
					if(serializedObj.object){
						delete serializedObj.object.rawTransform;
						delete serializedObj.object.originalHex;
						delete serializedObj.object.hole;
					}

					if(toScan[o]._preserveSerializedLocalFrame === true){
						serializedObj._preserveSerializedLocalFrame = true;
						if(serializedObj.object){
							serializedObj.object._preserveSerializedLocalFrame = true;
						}
					}
					
					if(toScan[o].geometry.type == "BooledGeometry"){
						// Leggi dall'oggetto ORIGINALE (non dal clone) per evitare vertici azzerati
						var origGeom = toScan[o].geometry;
						serializedObj.geometries[0].booled = origGeom.booled;
						serializedObj.geometries[0].mode = origGeom.mode;

						// Serializza vertici come plain objects (stesso pattern di HammeredGeometry)
						var booledVertices = [];
						for(var bv = 0; bv < origGeom.vertices.length; bv++){
							booledVertices.push({
								x: origGeom.vertices[bv].x,
								y: origGeom.vertices[bv].y,
								z: origGeom.vertices[bv].z
							});
						}

						// Serializza facce come plain objects
						var booledFaces = [];
						for(var bf = 0; bf < origGeom.faces.length; bf++){
							var bFace = origGeom.faces[bf];
							var bFaceObj = {
								a: bFace.a,
								b: bFace.b,
								c: bFace.c,
								normal: {
									x: bFace.normal.x,
									y: bFace.normal.y,
									z: bFace.normal.z
								},
								vertexNormals: [],
								color: bFace.color ? {r: bFace.color.r, g: bFace.color.g, b: bFace.color.b} : {r:1, g:1, b:1},
								vertexColors: [],
								materialIndex: bFace.materialIndex
							};
							for(var bvn = 0; bvn < bFace.vertexNormals.length; bvn++){
								bFaceObj.vertexNormals.push({
									x: bFace.vertexNormals[bvn].x,
									y: bFace.vertexNormals[bvn].y,
									z: bFace.vertexNormals[bvn].z
								});
							}
							booledFaces.push(bFaceObj);
						}

						serializedObj.geometries[0].customGeometryAttributes = {
							vertices: booledVertices,
							faces: booledFaces
						};

						// Warning se i vertici sono tutti zero
						if(booledVertices.length > 0){
							var allZero = true;
							for(var chk = 0; chk < Math.min(booledVertices.length, 10); chk++){
								if(booledVertices[chk].x !== 0 || booledVertices[chk].y !== 0 || booledVertices[chk].z !== 0){
									allZero = false;
									break;
								}
							}
							if(allZero){
								console.warn('[Save] ATTENZIONE: BooledGeometry con vertici tutti zero per oggetto:', toScan[o].name);
							}
						}
					}

					// Salva proprietà isometrie se presenti (per preservare posizioni alla separazione)
					if(toScan[o]._isometrieMerge){
						serializedObj._isometrieMerge = true;
						serializedObj.object._isometrieMerge = true;
					}
					if(toScan[o]._isometrieWorldMatrix){
						var iwm = toScan[o]._isometrieWorldMatrix;
						serializedObj._isometrieWorldMatrix = iwm.toArray();
						serializedObj.object._isometrieWorldMatrix = iwm.toArray();
					}
					if(toScan[o]._isometrieSeparationBaseWorldMatrix){
						var isbm = toScan[o]._isometrieSeparationBaseWorldMatrix;
						serializedObj._isometrieSeparationBaseWorldMatrix = isbm.toArray();
						serializedObj.object._isometrieSeparationBaseWorldMatrix = isbm.toArray();
					}
					// Salva la posizione originale del booledObject per calcolare il delta durante separa
					if(toScan[o]._originalWorldPosition){
						serializedObj._originalWorldPosition = toScan[o]._originalWorldPosition.toArray();
						serializedObj.object._originalWorldPosition = toScan[o]._originalWorldPosition.toArray();
					}
					if(Array.isArray(toScan[o]._isometrieParts)){
						var savedParts = [];
						for(var ip = 0; ip < toScan[o]._isometrieParts.length; ip++){
							var iPart = toScan[o]._isometrieParts[ip];
							if(iPart && iPart.name && iPart.matrixWorld){
								savedParts.push({
									name: iPart.name,
									matrixWorld: iPart.matrixWorld.toArray()
								});
							}
						}
						serializedObj._isometrieParts = savedParts;
						serializedObj.object._isometrieParts = savedParts;
					}
					if(Array.isArray(toScan[o]._isometriePartsSerialized)){
						serializedObj._isometriePartsSerialized = superClone(toScan[o]._isometriePartsSerialized);
						serializedObj.object._isometriePartsSerialized = serializedObj._isometriePartsSerialized;
					}


					if(toScan[o].geometry.type == "HammeredGeometry"){
						serializedObj.geometries[0].hammeredVertices = [];
						serializedObj.geometries[0].hammeredFaces = [];
						_.each(toScan[o].geometry.vertices,function(vertex){
							serializedObj.geometries[0].hammeredVertices.push({
								x : vertex.x,
								y : vertex.y,
								z : vertex.z
							})
						});
						
						_.each(toScan[o].geometry.faces,function(face){
							serializedObj.geometries[0].hammeredFaces.push({
								a : face.a,
								b : face.b,
								c : face.c,
								normal : {
									x : face.normal.x,
									y : face.normal.y,
									z : face.normal.z,
								}
							})
						});
					}


						
					/*if(toSaveObject.geometry.type == "HammeredGeometry"){
						serializedObj.geometries[0].hammered = true;
					}*/
					
					if(toScan[o].geometry.type == "TextGeometry"){
						serializedObj.textParams = toScan[o].geometry.textParams;
						serializedObj.geometries[0].textParams = toScan[o].geometry.textParams;
					}
					
					if(toScan[o].geometry.type == "LatheGeometry"){
						serializedObj.slicesSources = toScan[o].geometry.slicesSources;
						serializedObj.geometries[0].slicesSources = toScan[o].geometry.slicesSources;
					}

					if(toScan[o].geometry.type == "ExtrudeGeometry"){
						serializedObj.slicesSources = toScan[o].geometry.slicesSources;
						serializedObj.geometries[0].slicesSources = toScan[o].geometry.slicesSources;
						serializedObj.directionSources = toScan[o].geometry.directionSources;
						serializedObj.geometries[0].directionSources = toScan[o].geometry.directionSources;
						serializedObj.extrudeSettings = toScan[o].geometry.extrudeSettings;
						serializedObj.geometries[0].extrudeSettings = toScan[o].geometry.extrudeSettings;
						serializedObj.shapeSources = toScan[o].geometry.shapeSources;
						serializedObj.geometries[0].shapeSources = toScan[o].geometry.shapeSources;
						serializedObj.drawAreaSizes = toScan[o].geometry.drawAreaSizes;
						serializedObj.geometries[0].drawAreaSizes = toScan[o].geometry.drawAreaSizes;
						serializedObj.curveType = toScan[o].geometry.curveType;
						serializedObj.geometries[0].curveType = toScan[o].geometry.curveType;
					}

					// History already owns a separate copy of the final drawing mesh.
					if(!captureHistoryGeometry){
						THREE.ObjectLoader.writeFinalDrawingMesh(serializedObj.geometries.find(function(record){
							return record.uuid === serializedObj.object.geometry;
						}), toScan[o].geometry);
					}
					if(typeof ScholastiCADExactPoseCheckpoint !== 'undefined')ScholastiCADExactPoseCheckpoint.bindRecord(toScan[o],serializedObj);
					if(captureHistoryGeometry){
						captureDrawingGeometryForHistory(serializedObj, toScan[o], previousDrawingRecords.get(serializedObj.object.name));
					}
					toSave.push(serializedObj);


				}
			}
		}
		$scope._suppressGroundClampOnNextModeSwitch = true;
		try{
			$scope.selectObjects();
		}finally{
			$scope._suppressGroundClampOnNextModeSwitch = false;
		}
		$scope._suppressGroundClampOnce = true;
		try{
			$scope.transformer.setMode(transformerState);
		}finally{
			$scope._suppressGroundClampOnce = false;
		}
		//$scope.transformerLabels.setMode(transformerState);
		
		//$scope.render();
		
		return toSave;
	}

	//recupera la mesh dal suo id
	$scope.getObjectById = function(id){
		var toReturn = null;
		$scope.scene.traverse(function(obj){
			if(obj.uuid == id){
				toReturn = obj;
				return;
			}
		});

		return toReturn;
	}	
	//resetta la griglia sulla posizione di home
	$scope.goHome = function(){
		$scope.moveCamera(homePosition($scope.gridSize), new THREE.Vector3(), 0, 1);
	}
	// It shows the whole plane: one of 250 mm from edge to edge, a larger one from farther away in proportion.
	function homePosition(plane){
		return new THREE.Vector3(0, 200, 225).multiplyScalar(Math.max(1, plane.w / 250, plane.h / 250));
	}
	// A project on a larger plane is seen whole as soon as it opens. On the same plane the view stays where it is.
	function showLargerPlane(plane){
		if(plane.w <= $scope.gridSize.w && plane.h <= $scope.gridSize.h) return;
		$scope.moveCamera(homePosition(plane), new THREE.Vector3(), 0, 1);
		$scope.finishCameraMotion();
	}

	$scope.getUserLevel = function(){
		return $("body").data("interface");
	}

	$scope.getKidInterface = function(){
		return localStorageService.get("kidInterface");
	}

	$scope.initOverlapBadges = function(){
		if(!THREE.OverlapBadges || !$scope.renderer || !$scope.camera){
			return;
		}
		var overlapConfig = $scope.overlapBadgesConfig || {};
		var overlapConfigKey = JSON.stringify(overlapConfig);
		if($scope.overlapBadges){
			$scope.overlapBadges.setRenderer($scope.renderer);
			$scope.overlapBadges.setCamera($scope.camera);
			if($scope._overlapBadgesConfigKey !== overlapConfigKey){
				$scope.overlapBadges.setOptions(overlapConfig);
				$scope._overlapBadgesConfigKey = overlapConfigKey;
			}
			return;
		}

		$scope.overlapBadges = new THREE.OverlapBadges({
			drawAreaSelector: overlapConfig.drawAreaSelector,
			badgesContainerId: overlapConfig.badgesContainerId,
			badgeIdPrefix: overlapConfig.badgeIdPrefix,
			positionSnap: overlapConfig.positionSnap,
			rotationSnapDeg: overlapConfig.rotationSnapDeg,
			scaleSnap: overlapConfig.scaleSnap,
			updateIntervalMs: overlapConfig.updateIntervalMs,
			enabled: overlapConfig.enabled,
			renderer: $scope.renderer,
			camera: $scope.camera,
			isModifierFn: function(object){
				return $scope.isModifier(object);
			}
		});
		$scope._overlapBadgesConfigKey = overlapConfigKey;
	};

	$scope.clearOverlapBadges = function(){
		if($scope.overlapBadges){
			$scope.overlapBadges.clear();
		}
	};

	$scope.updateOverlapBadges = function(force){
		if(!$scope.overlapBadges){
			$scope.initOverlapBadges();
		}
		if($scope.overlapBadges){
			var overlapConfig = $scope.overlapBadgesConfig || {};
			var overlapConfigKey = JSON.stringify(overlapConfig);
			if($scope._overlapBadgesConfigKey !== overlapConfigKey){
				$scope.overlapBadges.setOptions(overlapConfig);
				$scope._overlapBadgesConfigKey = overlapConfigKey;
			}
			$scope.overlapBadges.setRenderer($scope.renderer);
			$scope.overlapBadges.setCamera($scope.camera);
			$scope.overlapBadges.update($scope.sceneObjects, force);
		}
	};

	$scope.isKidsFreehand = function(){
		return ($scope.getUserLevel() == 0 && localStorageService.get("kidInterface") == "freehand");
	}

	$scope.getOutlineSelectionTargets = function(objects){
		var targets = [];
		var seen = {};

		function collectMeshTargets(object){
			if(!object){
				return;
			}

			if(object.isMesh){
				if(!seen[object.uuid]){
					seen[object.uuid] = true;
					targets.push(object);
				}
				return;
			}

			if(object.children && object.children.length > 0){
				_.each(object.children, function(child){
					collectMeshTargets(child);
				});
			}
		}

		_.each(objects || [], function(object){
			collectMeshTargets(object);
		});

		return targets;
	};

	$scope.updateSelectionOutline = function(){
		// Outline post-process disattivato: usiamo silhouette helper custom per solo contorno esterno.
		if($scope.outlinePass){
			$scope.outlinePass.selectedObjects = [];
		}
		return;

		if(!$scope.outlinePass){
			console.warn("[SelectionOutline] OutlinePass non disponibile, uso fallback edges.");
			return;
		}

		// OutlinePass lavora in modo affidabile su Mesh: flatten di Group/Booled in lista mesh.
		var outlineTargets = $scope.getOutlineSelectionTargets($scope.selectedObjects);
		$scope.outlinePass.selectedObjects = outlineTargets;
		if($scope._selectionOutlineLastCount !== outlineTargets.length){
			$scope._selectionOutlineLastCount = outlineTargets.length;
			console.log("[SelectionOutline] selected meshes:", outlineTargets.length);
		}
	};

	$scope.buildNormalOffsetShellGeometry = function(sourceGeometry, localOffset){
		if(!sourceGeometry || !localOffset || localOffset <= 0){
			return sourceGeometry && sourceGeometry.clone ? sourceGeometry.clone() : sourceGeometry;
		}

		if(sourceGeometry.isGeometry){
			var shellGeometry = sourceGeometry.clone();
			shellGeometry.computeFaceNormals();
			shellGeometry.computeVertexNormals();

			var vertexNormals = [];
			for(var i = 0; i < shellGeometry.vertices.length; i++){
				vertexNormals.push(new THREE.Vector3());
			}

			_.each(shellGeometry.faces, function(face){
				var normals = (face.vertexNormals && face.vertexNormals.length === 3)
					? face.vertexNormals
					: [face.normal, face.normal, face.normal];
				vertexNormals[face.a].add(normals[0]);
				vertexNormals[face.b].add(normals[1]);
				vertexNormals[face.c].add(normals[2]);
			});

			for(var v = 0; v < shellGeometry.vertices.length; v++){
				var n = vertexNormals[v];
				if(n.lengthSq() < 1e-8){
					n.copy(shellGeometry.vertices[v]);
					if(n.lengthSq() < 1e-8){
						n.set(0, 1, 0);
					}
				}
				n.normalize();
				shellGeometry.vertices[v].add(n.multiplyScalar(localOffset));
			}

			shellGeometry.verticesNeedUpdate = true;
			shellGeometry.computeFaceNormals();
			shellGeometry.computeVertexNormals();
			shellGeometry.computeBoundingBox();
			shellGeometry.computeBoundingSphere();
			return shellGeometry;
		}

		if(sourceGeometry.isBufferGeometry){
			var shellBufferGeometry = sourceGeometry.clone();
			if(!shellBufferGeometry.attributes.normal){
				shellBufferGeometry.computeVertexNormals();
			}

			var posAttr = shellBufferGeometry.attributes.position;
			var normalAttr = shellBufferGeometry.attributes.normal;
			if(posAttr && normalAttr){
				for(var p = 0; p < posAttr.count; p++){
					var nx = normalAttr.getX(p);
					var ny = normalAttr.getY(p);
					var nz = normalAttr.getZ(p);
					var nLen = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1;
					posAttr.setXYZ(
						p,
						posAttr.getX(p) + (nx / nLen) * localOffset,
						posAttr.getY(p) + (ny / nLen) * localOffset,
						posAttr.getZ(p) + (nz / nLen) * localOffset
					);
				}
				posAttr.needsUpdate = true;
			}

			shellBufferGeometry.computeBoundingBox();
			shellBufferGeometry.computeBoundingSphere();
			return shellBufferGeometry;
		}

		return sourceGeometry.clone ? sourceGeometry.clone() : sourceGeometry;
	};

	$scope.buildBottomContactLinesGeometry = function(sourceGeometry, localOffset){
		if(!sourceGeometry){
			return null;
		}

		var geometry = sourceGeometry;
		if(sourceGeometry.isBufferGeometry){
			geometry = new THREE.Geometry().fromBufferGeometry(sourceGeometry);
		}

		if(!geometry || !geometry.vertices || !geometry.faces || geometry.vertices.length === 0 || geometry.faces.length === 0){
			return null;
		}
		geometry.computeFaceNormals();

		var minY = Infinity;
		var maxY = -Infinity;
		_.each(geometry.vertices, function(vertex){
			if(vertex.y < minY){ minY = vertex.y; }
			if(vertex.y > maxY){ maxY = vertex.y; }
		});

		var epsilon = Math.max((maxY - minY) * 0.002, 0.05);
		var nearBottom = [];
		for(var vi = 0; vi < geometry.vertices.length; vi++){
			nearBottom[vi] = (geometry.vertices[vi].y <= minY + epsilon);
		}

		var bottomFace = [];
		for(var fi = 0; fi < geometry.faces.length; fi++){
			var face = geometry.faces[fi];
			bottomFace[fi] = !!(nearBottom[face.a] && nearBottom[face.b] && nearBottom[face.c]);
		}

		var edgeMap = {};
		function addEdge(a, b, faceIndex){
			var min = Math.min(a, b);
			var max = Math.max(a, b);
			var key = min + "_" + max;
			if(!edgeMap[key]){
				edgeMap[key] = { a: min, b: max, faces: [], nonBottomNormals: [] };
			}
			edgeMap[key].faces.push(faceIndex);
			if(!bottomFace[faceIndex]){
				edgeMap[key].nonBottomNormals.push(geometry.faces[faceIndex].normal.clone());
			}
		}

		for(var f = 0; f < geometry.faces.length; f++){
			var face3 = geometry.faces[f];
			addEdge(face3.a, face3.b, f);
			addEdge(face3.b, face3.c, f);
			addEdge(face3.c, face3.a, f);
		}

		var segments = [];
		_.each(edgeMap, function(edge){
			if(!nearBottom[edge.a] || !nearBottom[edge.b]){
				return;
			}

			var hasBottomFace = false;
			var allBottomFaces = true;
			_.each(edge.faces, function(faceIndex){
				if(bottomFace[faceIndex]){
					hasBottomFace = true;
				}else{
					allBottomFaces = false;
				}
			});

			// Tiene il perimetro esterno del "tappo" inferiore, scartando diagonali interne triangolate.
			if(!hasBottomFace || allBottomFaces){
				return;
			}

			var va = geometry.vertices[edge.a];
			var vb = geometry.vertices[edge.b];
			var edgeNormal = new THREE.Vector3();
			_.each(edge.nonBottomNormals, function(n){
				edgeNormal.add(n);
			});
			if(edgeNormal.lengthSq() < 1e-8){
				edgeNormal.set(0, 1, 0);
			}else{
				edgeNormal.normalize();
			}

			var inflate = Math.max(localOffset || 0, 0);
			var ax = va.x + edgeNormal.x * inflate;
			var ay = va.y + edgeNormal.y * inflate;
			var az = va.z + edgeNormal.z * inflate;
			var bx = vb.x + edgeNormal.x * inflate;
			var by = vb.y + edgeNormal.y * inflate;
			var bz = vb.z + edgeNormal.z * inflate;
			segments.push(ax, ay, az, bx, by, bz);
		});

		if(segments.length === 0){
			return null;
		}

		var lineGeometry = new THREE.BufferGeometry();
		lineGeometry.addAttribute("position", new THREE.BufferAttribute(new Float32Array(segments), 3));
		lineGeometry.computeBoundingSphere();
		return lineGeometry;
	};

	$scope.removeSelectionEdgeHelper = function(meshUuid){
		var helper = $scope.selectionEdgeHelpers[meshUuid];
		if(!helper){
			return;
		}
		if(helper.parent){
			helper.parent.remove(helper);
		}
		helper.traverse(function(child){
			if(child && child.geometry){
				child.geometry.dispose();
			}
			if(child && child.material){
				child.material.dispose();
			}
		});
		delete $scope.selectionEdgeHelpers[meshUuid];
	};

	$scope.createSelectionSilhouetteMaterial = function(){
		return new THREE.ShaderMaterial({
			uniforms: {
				outlineColor: { value: new THREE.Color($scope.selectionOutlineColorHex || "#ff00ff") },
				outlineOpacity: { value: $scope.selectionOutlineOpacity || 0.9 },
				outlineThickness: { value: Math.max($scope.selectionOutlineThicknessPx || 3.0, 0.0) },
				viewport: { value: new THREE.Vector2(1, 1) }
			},
			vertexShader: [
				"uniform float outlineThickness;",
				"uniform vec2 viewport;",
				"void main(){",
				"	vec3 viewNormal = normalize(normalMatrix * normal);",
				"	vec2 projectedNormal = viewNormal.xy;",
				"	float projectedLen = length(projectedNormal);",
				"	if(projectedLen > 1e-5){",
				"		projectedNormal /= projectedLen;",
				"	}else{",
				"		projectedNormal = vec2(0.0, 1.0);",
				"	}",
				"	vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);",
				"	vec2 pixelToNdc = vec2(2.0 / max(viewport.x, 1.0), 2.0 / max(viewport.y, 1.0));",
				"	clipPos.xy += projectedNormal * (outlineThickness * pixelToNdc) * clipPos.w;",
				"	gl_Position = clipPos;",
				"}"
			].join("\n"),
			fragmentShader: [
				"uniform vec3 outlineColor;",
				"uniform float outlineOpacity;",
				"void main(){",
				"	gl_FragColor = vec4(outlineColor, outlineOpacity);",
				"}"
			].join("\n"),
			side: THREE.BackSide,
			transparent: true,
			depthTest: true,
			depthWrite: false,
			polygonOffset: true,
			polygonOffsetFactor: 2,
			polygonOffsetUnits: 2
		});
	};

	$scope.syncSelectionEdgeHelpers = function(){
		if(!$scope.selectionOutlineEnabled){
			_.each(_.keys($scope.selectionEdgeHelpers), function(meshUuid){
				$scope.removeSelectionEdgeHelper(meshUuid);
			});
			return;
		}

		if(!$scope.scene){
			return;
		}

		var selectedMeshes = $scope.getOutlineSelectionTargets($scope.selectedObjects);
		var selectedMap = {};

		_.each(selectedMeshes, function(mesh){
			if(!mesh || !mesh.geometry || mesh.geometry.type === "ModifierGeometry"){
				return;
			}
			selectedMap[mesh.uuid] = mesh;

			var helper = $scope.selectionEdgeHelpers[mesh.uuid];
			if(!helper || helper.userData.sourceGeometryId !== mesh.geometry.id){
				if(helper){
					$scope.removeSelectionEdgeHelper(mesh.uuid);
				}

				// Fallback outline "solo contorno esterno": un solo guscio backface.
				helper = new THREE.Group();
				helper.frustumCulled = false;
				helper.renderOrder = 1000;
				helper.matrixAutoUpdate = false;
				helper.userData.sourceMeshUuid = mesh.uuid;
				helper.userData.sourceGeometryId = mesh.geometry.id;
				helper.raycast = function(){ return null; };
				var shellGeometry = mesh.geometry.clone ? mesh.geometry.clone() : mesh.geometry;
				if(shellGeometry && shellGeometry.isBufferGeometry){
					shellGeometry = new THREE.Geometry().fromBufferGeometry(shellGeometry);
				}
				if(shellGeometry && shellGeometry.isGeometry){
					if(typeof shellGeometry.mergeVertices === "function"){
						shellGeometry.mergeVertices();
					}
					shellGeometry.computeFaceNormals();
					shellGeometry.computeVertexNormals();
					shellGeometry.computeBoundingBox();
					shellGeometry.computeBoundingSphere();
				}else if(shellGeometry && shellGeometry.isBufferGeometry && !shellGeometry.attributes.normal){
					shellGeometry.computeVertexNormals();
					shellGeometry.computeBoundingBox();
					shellGeometry.computeBoundingSphere();
				}
				var shellMaterial = $scope.createSelectionSilhouetteMaterial();
				var shellMesh = new THREE.Mesh(shellGeometry, shellMaterial);
				shellMesh.scale.set(1, 1, 1);
				shellMesh.matrixAutoUpdate = true;
				shellMesh.frustumCulled = false;
				shellMesh.renderOrder = 1200;
				shellMesh.raycast = function(){ return null; };
				helper.add(shellMesh);

				$scope.scene.add(helper);
				$scope.selectionEdgeHelpers[mesh.uuid] = helper;
			}
		});

		_.each(_.keys($scope.selectionEdgeHelpers), function(meshUuid){
			if(!selectedMap[meshUuid]){
				$scope.removeSelectionEdgeHelper(meshUuid);
			}
		});

		$scope.updateSelectionEdgeHelpersTransforms();
	};

	$scope.updateSelectionEdgeHelpersTransforms = function(){
		var pos = new THREE.Vector3();
		var quat = new THREE.Quaternion();
		var scale = new THREE.Vector3();
		var drawingBufferSize = ($scope.renderer && $scope.renderer.getDrawingBufferSize) ? $scope.renderer.getDrawingBufferSize() : null;
		var viewportW = drawingBufferSize ? (drawingBufferSize.width || drawingBufferSize.x) : $("#draw-area").width();
		var viewportH = drawingBufferSize ? (drawingBufferSize.height || drawingBufferSize.y) : $("#draw-area").height();
		var outlineThickness = Math.max($scope.selectionOutlineThicknessPx || 3.0, 0.0);
		var outlineOpacity = Math.max(Math.min($scope.selectionOutlineOpacity || 0.9, 1.0), 0.0);
		var outlineColor = new THREE.Color($scope.selectionOutlineColorHex || "#ff00ff");

		_.each($scope.selectionEdgeHelpers, function(helper, meshUuid){
			if(!helper){
				return;
			}
			var mesh = $scope.scene.getObjectByProperty("uuid", meshUuid);
			if(!mesh){
				$scope.removeSelectionEdgeHelper(meshUuid);
				return;
			}

			mesh.updateMatrixWorld(true);
			mesh.matrixWorld.decompose(pos, quat, scale);
			helper.matrix.compose(pos, quat, scale);
			helper.matrixWorldNeedsUpdate = true;
			helper.traverse(function(child){
				if(!child || !child.material || !child.material.uniforms){
					return;
				}
				var uniforms = child.material.uniforms;
				if(uniforms.viewport && uniforms.viewport.value){
					uniforms.viewport.value.set(Math.max(viewportW, 1), Math.max(viewportH, 1));
				}
				if(uniforms.outlineThickness){
					uniforms.outlineThickness.value = outlineThickness;
				}
				if(uniforms.outlineOpacity){
					uniforms.outlineOpacity.value = outlineOpacity;
				}
				if(uniforms.outlineColor && uniforms.outlineColor.value){
					uniforms.outlineColor.value.copy(outlineColor);
				}
			});
		});
	};

	$scope.updatePostProcessingSize = function(){
		if(!$scope.renderer || !$scope.composer){
			return;
		}

		var drawingBufferSize = $scope.renderer.getDrawingBufferSize ? $scope.renderer.getDrawingBufferSize() : null;
		var width = drawingBufferSize ? (drawingBufferSize.width || drawingBufferSize.x) : $("#draw-area").width();
		var height = drawingBufferSize ? (drawingBufferSize.height || drawingBufferSize.y) : $("#draw-area").height();

		if(!width || !height){
			return;
		}

		$scope.composer.setSize(width, height);
		if($scope.outlinePass && typeof $scope.outlinePass.setSize === "function"){
			$scope.outlinePass.setSize(width, height);
			if($scope.outlinePass.resolution && typeof $scope.outlinePass.resolution.set === "function"){
				$scope.outlinePass.resolution.set(width, height);
			}
		}
		if($scope.updateSelectionBloomSize){
			$scope.updateSelectionBloomSize(width, height);
		}
	};

	// Implementazione outline esterna (js/selection-outline.js):
	// sovrascrive la logica locale con una versione modulare.
	if(window.SelectionOutlineManager && typeof window.SelectionOutlineManager.attach === "function"){
		window.SelectionOutlineManager.attach($scope);
	}
	if(window.SelectionBloomManager && typeof window.SelectionBloomManager.attach === "function"){
		window.SelectionBloomManager.attach($scope);
	}

	$scope.setKidInterface = function(interface,object){
		localStorageService.set("kidInterface",interface);
		
		if(interface == "freehand"){
			$scope.renderer.setSize( 200, 200 );
			$scope.updatePostProcessingSize();
			$scope.camera.zoom = 1;
			if($scope.camera instanceof THREE.PerspectiveCamera){
				$scope.camera.aspect = (200/200);
			}
			$scope.camera.position.set( 0, 200, 400 );
			$scope.camera.lookAt( new THREE.Vector3() ); 
			$scope.updateMainCameraProjection();
			$scope.orbit.disable();
			$scope.deselectAll();
			$timeout(function(){
				$rootScope.$broadcast("initKidsFreehand",{object:object});	
				$(".total").removeClass("hided");
			},1);
			
		}else{
			$timeout(function(){
				$scope.camera.zoom = 1;
				$scope.updateMainCameraProjection();
				$scope.renderer.setSize( $("#draw-area").width(), $("#draw-area").height() );	
				$scope.updatePostProcessingSize();
				$scope.orbit.enable();	
				$scope.orbit.update();
				$scope.render();
				$(".total").removeClass("hided");
			},10);
			
		}
		
		$scope.orbit.update();
		$scope.render();
	
	}

	$scope.ensureSurfaceGlowMaterial = function(obj){
		if(!$scope.surfaceGlowEnabled || !obj || !obj.material){
			return obj ? obj.material : null;
		}

		var materials = Array.isArray(obj.material) ? obj.material : [obj.material];
		_.each(materials, function(material){
			if(!material){
				return;
			}
			// Nessuna conversione a Phong: manteniamo materiali opachi senza riflessi.
			if(material.isMeshPhongMaterial){
				if(material.specular){
					material.specular.setHex(0x000000);
				}
				if(typeof material.shininess === "number"){
					material.shininess = 0;
				}
			}
		});

		return obj.material;
	};

	$scope.applySurfaceGlowStyle = function(obj, isSelected){
		if(!$scope.surfaceGlowEnabled || !obj || !obj.material){
			return;
		}

		var selectedColor = new THREE.Color($scope.surfaceGlowSelectedColorHex || "#f8448f");
		var normalStrength = Math.max($scope.surfaceGlowNormalStrength || 0.08, 0);
		var selectedStrength = Math.max($scope.surfaceGlowSelectedStrength || 0.26, 0);
		var selectedBlend = Math.max(Math.min($scope.surfaceGlowSelectedBlend || 0.45, 1), 0);

		var materials = Array.isArray(obj.material) ? obj.material : [obj.material];
		$scope.ensureSurfaceGlowMaterial(obj);
		_.each(materials, function(material){
			if(!material || !material.color){
				return;
			}

			if(obj.hole){
				if(material.emissive){
					material.emissive.setHex(0x111111);
				}
				if(material.specular){
					material.specular.setHex(0x000000);
				}
				if(typeof material.shininess === "number"){
					material.shininess = 0;
				}
				material.needsUpdate = true;
				return;
			}

			var baseColor = obj.originalHex ? (obj.originalHex.clone ? obj.originalHex.clone() : new THREE.Color(obj.originalHex)) : material.color.clone();
			if(material.emissive){
				if(isSelected){
					var selectedEmissive = baseColor.clone().multiplyScalar(selectedStrength);
					selectedEmissive.lerp(selectedColor, selectedBlend);
					material.emissive.copy(selectedEmissive);
				}else{
					material.emissive.copy(baseColor.clone().multiplyScalar(normalStrength));
				}
			}

			if(material.specular){
				material.specular.setHex(0x000000);
			}
			if(typeof material.shininess === "number"){
				material.shininess = 0;
			}
			material.needsUpdate = true;
		});
	};
	
	//sostituito highlight giallo: manteniamo materiale originale e usiamo outline post-processing
	$scope.highlightObjects = function(){
		var selectedMap = {};
		var selectedUuidMap = {};
		var selectedMeshes = $scope.getOutlineSelectionTargets($scope.selectedObjects);
		_.each(selectedMeshes, function(mesh){
			if(mesh && mesh.name){
				selectedMap[mesh.name] = true;
			}
			if(mesh && mesh.uuid){
				selectedUuidMap[mesh.uuid] = true;
			}
		});

		// Forza sempre il colore base del materiale: niente tint giallo sui selezionati.
		_.each($scope.sceneObjects,function(object){
			if(!object || !object.name){
				return;
			}

			var objectsToRestore = [object];
			if($scope.hammeredObjects.hasOwnProperty(object.name)){
				objectsToRestore = objectsToRestore.concat($scope.hammeredObjects[object.name]);
			}

			_.each(objectsToRestore, function(obj){
				if(!obj || !obj.material){
					return;
				}
				var materials = Array.isArray(obj.material) ? obj.material : [obj.material];
				_.each(materials, function(material){
					if(!material || !material.color){
						return;
					}
					if(obj.hole){
						material.color.setHex(0xcccccc);
					}else if(obj.originalHex){
						material.color.set(obj.originalHex.clone ? obj.originalHex.clone() : obj.originalHex);
					}
				});
				$scope.applySurfaceGlowStyle(obj, !!selectedUuidMap[obj.uuid]);
			});
		});

		// Bordi spigoli: colore standard + colore selezione.
		_.each($scope.outlines, function(outline, name){
			if(!outline || !outline.material || !outline.material.color){
				return;
			}
			if(selectedMap[name]){
				outline.material.color.setHex(0x000000);
				outline.material.opacity = 0.95;
			}else{
				outline.material.color.setHex(0x414142);
				outline.material.opacity = 0.6;
			}
			outline.material.transparent = true;
			outline.material.needsUpdate = true;
		});

		$scope.syncSelectionEdgeHelpers();
		$scope.updateSelectionOutline();
		if($scope.updateSelectionBloomTargets){
			$scope.updateSelectionBloomTargets();
		}
		$scope.render();
	}

	// Mantiene l'aspetto "senza riflessi" anche durante trasformazioni continue (scale/rotate).
	$scope.refreshSelectedSurfaceGlow = function(){
		if(!$scope.surfaceGlowEnabled || !$scope.selectedObjects || $scope.selectedObjects.length === 0){
			return;
		}
		var selectedMeshes = $scope.getOutlineSelectionTargets ? $scope.getOutlineSelectionTargets($scope.selectedObjects) : [];
		_.each(selectedMeshes, function(mesh){
			if(!mesh || !mesh.material){
				return;
			}
			var materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
			_.each(materials, function(material){
				if(!material || !material.color){
					return;
				}
				if(mesh.hole){
					material.color.setHex(0xcccccc);
				}else if(mesh.originalHex){
					material.color.set(mesh.originalHex.clone ? mesh.originalHex.clone() : mesh.originalHex);
				}
			});
			$scope.applySurfaceGlowStyle(mesh, true);
		});
	};
	
	//rendi vuoto / pieno un oggetto
	$scope.holeObject = function(){
		if(!$scope.isGeometryToolAllowed())return;
		if($scope.selectedObjects.length != 1){
			return;
		}else{
			var obj = $scope.selectedObjects[0];
			obj.hole = !obj.hole;
		}
		
		if(obj.hole){
			obj.material.transparent = true;
			obj.material.opacity = 0.4;
			obj.material.color.setHex(0xcccccc);
		}else{
			obj.material.transparent = false;
			obj.material.opacity = 1;
			obj.material.color.set(obj.originalHex.clone());
		}
		if($scope.outlines[obj.name]) $scope.outlines[obj.name].visible = true;

		if(obj.replicaMaster){
			_.each($scope.replicas[obj.name].replicas,function(replica){
				replica.hole = obj.hole;
				replica.material.transparent = obj.material.transparent;
				replica.material.opacity = obj.material.opacity;
			});
		}

		if($scope.updateSelectionBloomTargets){
			$scope.updateSelectionBloomTargets();
		}

		$scope.initHistory();

		$scope.render();
	}

	//centra l'oggetto selezionato sugli assi orizzontali del piano di lavoro (X/Z)
	$scope.centerSelectedObjectOnWorkplane = function(){
		if(!$scope.checkCenterableObject()){
			return;
		}

		var obj = $scope.selectedObjects[0];
		if(!obj){
			return;
		}

		obj.updateMatrixWorld(true);
		var worldBounds = null;
		var preferOwnGeometryBounds = !!(
			obj._isometrieMerge ||
			(obj.geometry && obj.geometry.type === "BooledGeometry")
		);

		if(preferOwnGeometryBounds && obj.geometry){
			obj.geometry.computeBoundingBox();
			if(obj.geometry.boundingBox){
				worldBounds = obj.geometry.boundingBox.clone();
				worldBounds.applyMatrix4(obj.matrixWorld);
			}
		}

		if(!worldBounds){
			worldBounds = new THREE.Box3().setFromObject(obj);
		}
		if(!worldBounds || worldBounds.isEmpty()){
			return;
		}
		var worldCenter = worldBounds.getCenter(new THREE.Vector3());

		obj.position.x -= worldCenter.x;
		obj.position.z -= worldCenter.z;
		obj.updateMatrixWorld(true);
		if(obj.rawTransform && obj.rawTransform.translation){
			obj.rawTransform.translation.copy(obj.position);
		}

		$scope.selectObjects();
		$scope.initHistory();
	}

	if(window.attachInsertPlacement){
		window.attachInsertPlacement($scope);
	}
	if(window.attachRaycastIntersectables){
		window.attachRaycastIntersectables($scope);
	}
	if(window.attachExportCore){
		window.attachExportCore($scope, $uibModal, isTouch);
	}
	if(window.attachSvgImport){
		window.attachSvgImport($scope, $rootScope);
	}

	var collaborationHelper = window.ScholastiCADProjectCollaborationState;
	var collaborationState = collaborationHelper.createInactiveState();
	var collaborationTimer = null;
	var collaborationModalOpen = 0;
	var collaborationListenerSuspended = false;
	var collaborationVisibilityListenerAttached = false;
	var collaborationModalInteractionCleanups = [];
	var collaborationPointerFocusTarget = null;
	var collaborationPointerFocusBlurHandler = null;
	var collaborationModalInstanceIndex = 0;

	function collaborationVisible(){
		return document.visibilityState
			? document.visibilityState === "visible"
			: !document.hidden;
	}
	function collaborationParticipantName(role){
		var participant = collaborationHelper.participantForRole(collaborationState, role);
		return participant ? participant.displayName : "";
	}
	function syncCollaborationScope(asyncDigest){
		var projected = {
			active: collaborationState.active,
			guideName: collaborationState.active ? collaborationParticipantName("guide") : "",
			reviewName: collaborationState.active ? collaborationParticipantName("review") : "",
			reminderIntervalMinutes: collaborationState.reminderIntervalMinutes,
			reminder: angular.copy(collaborationState.reminder)
		};
		if(asyncDigest){
			$scope.$evalAsync(function(){ $scope.collaboration = projected; });
		}else{
			$scope.collaboration = projected;
		}
	}
	function clearCollaborationTimer(){
		window.clearTimeout(collaborationTimer);
		collaborationTimer = null;
	}
	function scheduleCollaborationTimer(){
		clearCollaborationTimer();
		if(
			!collaborationState.active ||
			!collaborationVisible() ||
			collaborationState.reminder.active
		){ return; }
		var remaining = Math.max(
			1,
			(collaborationState.reminderIntervalMinutes * 60 * 1000) -
				collaborationHelper.elapsedVisibleMs(collaborationState, Date.now())
		);
		collaborationTimer = window.setTimeout(function(){
			collaborationState = collaborationHelper.checkpoint(
				collaborationState,
				Date.now(),
				collaborationVisible()
			);
			syncCollaborationScope(true);
			scheduleCollaborationTimer();
		}, remaining);
	}
	function onCollaborationVisibilityChange(){
		collaborationState = collaborationHelper.checkpoint(
			collaborationState,
			Date.now(),
			collaborationVisible()
		);
		syncCollaborationScope(true);
		scheduleCollaborationTimer();
	}
	function attachCollaborationVisibilityListener(){
		if(collaborationVisibilityListenerAttached){ return; }
		document.addEventListener("visibilitychange", onCollaborationVisibilityChange, false);
		collaborationVisibilityListenerAttached = true;
	}
	function detachCollaborationVisibilityListener(){
		if(!collaborationVisibilityListenerAttached){ return; }
		document.removeEventListener("visibilitychange", onCollaborationVisibilityChange, false);
		collaborationVisibilityListenerAttached = false;
	}
	syncCollaborationScope(false);

	function collaborationMinitoolOpen(){
		return !!(
			$scope.showAlignPanelFlag ||
			$scope.showBlocklyPanelFlag ||
			$scope.showFreehandPanelFlag ||
			$scope.showRotationPanelFlag ||
			$scope.showLathePanelFlag ||
			$scope.showArchPanelFlag ||
			$scope.showLinePanelFlag ||
			$scope.showSplinePanelFlag ||
			$scope.showUserdefinedPanelFlag ||
			$scope.showIsometriePanelFlag ||
			$scope.showVectorReliefPanelFlag ||
			$scope.showSplitPanelFlag
		);
	}
	function collaborationTransitionUnavailable(action, allowCurrentModal){
		var reason = "";
		if(
			!!$scope.saving ||
			!!$scope.loading ||
			!!$scope.importing ||
			!!$scope.importingSVG ||
			!!$scope.importingOBJ ||
			!!$scope.importingSPJ
		){
			reason = ScholastiCADI18n.t("collaboration.reason.saveImportInProgress");
		}else if(
			!!$scope.booling ||
			!!$scope.generating ||
			!!$scope.blockling ||
			!!$scope.hammering ||
			!!$scope.placing ||
			!!$scope.insertMode ||
			!!$scope.transforming ||
			!!$scope.arrowTransforming ||
			!!$scope.translateMode
		){
			reason = ScholastiCADI18n.t("collaboration.reason.modelOperationInProgress");
		}else if(
			!!$scope.journalSaving ||
			$scope.journalImageState === "processing" ||
			$scope.journalAudioState === "requesting" ||
			$scope.journalAudioState === "recording" ||
			$scope.journalAudioState === "processing" ||
			$scope.journalCaptureState === "aiming" ||
			$scope.journalCaptureState === "capturing" ||
			!!$scope.journalPrintMode
		){
			reason = ScholastiCADI18n.t("collaboration.reason.journalOperationInProgress");
		}else if(
			!!$scope.journalReaderOpen ||
			!!$scope.showProjectJournalFlag ||
			collaborationMinitoolOpen()
		){
			reason = ScholastiCADI18n.t("collaboration.reason.activeSurface");
		}else if(document.querySelector(".modal.in") && !(allowCurrentModal && collaborationModalOpen > 0)){
			reason = ScholastiCADI18n.t("collaboration.reason.openModal");
		}
		if(!reason && action !== "start" && !collaborationState.active){
			reason = ScholastiCADI18n.t("collaboration.reason.inactiveSession");
		}
		return reason;
	}
	$scope.collaborationActionUnavailable = function(action){
		return !!collaborationTransitionUnavailable(action, false);
	};
	$scope.collaborationActionReason = function(action){
		return collaborationTransitionUnavailable(action, false);
	};
	$scope.collaborationExchangeAriaLabel = function(){
		return collaborationState.active
			? ScholastiCADI18n.t("collaboration.exchange.ariaActive", { reviewName: collaborationParticipantName("review") })
			: ScholastiCADI18n.t("collaboration.exchange.ariaInactive");
	};
	function normalizeCollaborationInputMode(inputMode){
		return inputMode === "keyboard" || inputMode === "pointer"
			? inputMode
			: "unknown";
	}
	function collaborationInputModeFromClick(event){
		return event && Number(event.detail) > 0 ? "pointer" : "unknown";
	}
	$scope.collaborationCommandKeydown = function(event, action){
		if(!event || (event.key !== "Enter" && event.key !== " ")){ return; }
		event.preventDefault();
		event.stopPropagation();
		if(action === "header"){
			$scope.openCollaborationFromHeader(null, "keyboard");
		}else if(action === "exchange"){
			$scope.openCollaborationExchange(null, "keyboard");
		}else if(action === "continue"){
			$scope.continueCollaboration(null, "keyboard");
		}
	};

	function clearCollaborationPointerRestoredFocus(){
		if(collaborationPointerFocusTarget){
			collaborationPointerFocusTarget.classList.remove("collaboration-pointer-restored-focus");
			if(collaborationPointerFocusBlurHandler){
				collaborationPointerFocusTarget.removeEventListener("blur", collaborationPointerFocusBlurHandler, false);
			}
		}
		collaborationPointerFocusTarget = null;
		collaborationPointerFocusBlurHandler = null;
	}
	function focusCollaborationElement(id, inputMode){
		$timeout(function(){
			var target = document.getElementById(id);
			var normalizedMode = normalizeCollaborationInputMode(inputMode);
			clearCollaborationPointerRestoredFocus();
			if(!target || !document.documentElement.contains(target)){ return; }
			if(normalizedMode === "pointer"){
				collaborationPointerFocusTarget = target;
				collaborationPointerFocusBlurHandler = function onCollaborationPointerFocusBlur(){
					clearCollaborationPointerRestoredFocus();
				};
				target.classList.add("collaboration-pointer-restored-focus");
				target.addEventListener("blur", collaborationPointerFocusBlurHandler, false);
			}
			try {
				target.focus({
					preventScroll: true,
					focusVisible: normalizedMode !== "pointer"
				});
			} catch(error){
				target.focus();
			}
		}, 0, false);
	}
	function suspendModelerKeyboardForCollaboration(){
		if(collaborationListenerSuspended){ return; }
		window.removeEventListener("keydown", $scope.onKeyDown);
		window.removeEventListener("keyup", $scope.onKeyUp);
		$scope.orbit.enableKeys = false;
		collaborationListenerSuspended = true;
	}
	function restoreModelerKeyboardAfterCollaboration(){
		if(!collaborationListenerSuspended){ return; }
		window.addEventListener("keydown", $scope.onKeyDown, false);
		window.addEventListener("keyup", $scope.onKeyUp, false);
		$scope.orbit.enableKeys = true;
		collaborationListenerSuspended = false;
	}
	function hideCollaborationHeaderTooltip(){
		var command = document.getElementById("collaboration-header-command");
		if(command && window.jQuery){ window.jQuery(command).tooltip("hide"); }
	}
	function openCollaborationModal(options, inputMode){
		var modalInputMode = normalizeCollaborationInputMode(inputMode);
		var modalInteractionElement = null;
		var interactionDetached = false;
		var existingWindowClass = options.windowClass ? options.windowClass + " " : "";
		collaborationModalInstanceIndex += 1;
		var collaborationWindowClass = "collaboration-modal-instance-" + collaborationModalInstanceIndex;
		options.windowClass = existingWindowClass + "collaboration-modal-window " + collaborationWindowClass;
		collaborationModalOpen += 1;
		suspendModelerKeyboardForCollaboration();
		var modalInstance = $uibModal.open(options);
		var modalClosed = modalInstance.closed || modalInstance.result;
		modalInstance.collaborationWindowClass = collaborationWindowClass;
		function onCollaborationModalPointerInteraction(){
			modalInputMode = "pointer";
		}
		function onCollaborationModalKeydown(){
			modalInputMode = "keyboard";
		}
		function detachCollaborationModalInteractionListeners(){
			if(interactionDetached){ return; }
			interactionDetached = true;
			if(modalInteractionElement){
				modalInteractionElement.removeEventListener("pointerdown", onCollaborationModalPointerInteraction, false);
				modalInteractionElement.removeEventListener("mousedown", onCollaborationModalPointerInteraction, false);
				modalInteractionElement.removeEventListener("touchstart", onCollaborationModalPointerInteraction, false);
				modalInteractionElement.removeEventListener("keydown", onCollaborationModalKeydown, false);
			}
			var cleanupIndex = collaborationModalInteractionCleanups.indexOf(detachCollaborationModalInteractionListeners);
			if(cleanupIndex >= 0){ collaborationModalInteractionCleanups.splice(cleanupIndex, 1); }
		}
		collaborationModalInteractionCleanups.push(detachCollaborationModalInteractionListeners);
		$timeout(function attachCollaborationModalInteractionListeners(){
			modalInteractionElement = document.querySelector("." + collaborationWindowClass);
			if(!modalInteractionElement || interactionDetached){ return; }
			modalInteractionElement.addEventListener("pointerdown", onCollaborationModalPointerInteraction, false);
			modalInteractionElement.addEventListener("mousedown", onCollaborationModalPointerInteraction, false);
			modalInteractionElement.addEventListener("touchstart", onCollaborationModalPointerInteraction, false);
			modalInteractionElement.addEventListener("keydown", onCollaborationModalKeydown, false);
		}, 0, false);
		modalInstance.collaborationInputMode = function(){
			return normalizeCollaborationInputMode(modalInputMode);
		};
		modalClosed.finally(function(){
			detachCollaborationModalInteractionListeners();
			hideCollaborationHeaderTooltip();
			collaborationModalOpen = Math.max(0, collaborationModalOpen - 1);
			if(collaborationModalOpen === 0){
				restoreModelerKeyboardAfterCollaboration();
			}
		});
		return modalInstance;
	}
	function focusFirstCollaborationModalControl(modalInstance){
		var focusTeardownStarted = false;
		var pendingInitialFocus = null;
		function cancelInitialFocus(){
			focusTeardownStarted = true;
			if(pendingInitialFocus){
				$timeout.cancel(pendingInitialFocus);
				pendingInitialFocus = null;
			}
		}
		modalInstance.result.finally(cancelInitialFocus);
		modalInstance.rendered.then(function(){
			if(focusTeardownStarted){ return; }
			pendingInitialFocus = $timeout(function focusOwnedCollaborationModalControl(){
				pendingInitialFocus = null;
				if(focusTeardownStarted){ return; }
				var modalWindow = document.querySelector("." + modalInstance.collaborationWindowClass);
				if(
					!modalWindow ||
					!document.documentElement.contains(modalWindow) ||
					!modalWindow.classList.contains("in")
				){ return; }
				var control = modalWindow.querySelector(
					".collaboration-modal-body input, " +
					".collaboration-modal-body select, " +
					".modal-footer button:not(.close)"
				);
				if(
					!control ||
					control.disabled ||
					!modalWindow.contains(control) ||
					!document.documentElement.contains(control) ||
					typeof control.focus !== "function"
				){ return; }
				control.focus();
			}, 0, false);
		});
		(modalInstance.closed || modalInstance.result).finally(cancelInitialFocus);
	}
	$scope.openCollaborationSetup = function(event, inputMode){
		if(collaborationTransitionUnavailable("start", false)){ return false; }
		var commandInputMode = inputMode
			? normalizeCollaborationInputMode(inputMode)
			: collaborationInputModeFromClick(event);
		var modalInstance = openCollaborationModal({
			templateUrl: "collaborationSetupModal.html",
			size: "sm",
			backdrop: "static",
			ariaLabelledBy: "collaboration-setup-title",
			controller: function($scope, $uibModalInstance, blockedReason){
				$scope.form = { firstName: "", secondName: "", interval: "15" };
				$scope.errors = {};
				$scope.blockedReason = blockedReason;
				$scope.cancel = function(){ $uibModalInstance.dismiss("cancel"); };
				$scope.start = function(){
					var reason = blockedReason();
					if(reason){ return; }
					var firstNameResult = collaborationHelper.normalizeParticipantName($scope.form.firstName, "Persona 1");
					var secondNameResult = collaborationHelper.normalizeParticipantName($scope.form.secondName, "Persona 2");
					$scope.errors = {
						firstName: !firstNameResult.valid,
						secondName: !secondNameResult.valid
					};
					if($scope.errors.firstName || $scope.errors.secondName){
						$timeout(function(){
							var invalidField = document.getElementById(
								$scope.errors.firstName ? "collaboration-person-1" : "collaboration-person-2"
							);
							if(invalidField){ invalidField.focus(); }
						}, 0, false);
						return;
					}
					$uibModalInstance.close(angular.copy($scope.form));
				};
			},
			resolve: {
				blockedReason: function(){
					return function(){ return collaborationTransitionUnavailable("start", true); };
				}
			}
		}, commandInputMode);
		focusFirstCollaborationModalControl(modalInstance);
		modalInstance.result.then(function(form){
			if(collaborationTransitionUnavailable("start", true)){ return; }
			collaborationState = collaborationHelper.startPairSession(
				form.firstName,
				form.secondName,
				Number(form.interval),
				Date.now(),
				collaborationVisible()
			);
			syncCollaborationScope(false);
			attachCollaborationVisibilityListener();
			scheduleCollaborationTimer();
		});
		(modalInstance.closed || modalInstance.result).finally(function(){
			focusCollaborationElement(
				collaborationState.active ? "collaboration-exchange" : "collaboration-header-command",
				modalInstance.collaborationInputMode()
			);
		});
		return true;
	};
	$scope.openCollaborationFromHeader = function(event, inputMode){
		var commandInputMode = inputMode
			? normalizeCollaborationInputMode(inputMode)
			: collaborationInputModeFromClick(event);
		hideCollaborationHeaderTooltip();
		return collaborationState.active
			? $scope.openCollaborationDetails(null, commandInputMode)
			: $scope.openCollaborationSetup(null, commandInputMode);
	};
	$scope.scholasticadClassroomCommandKeydown = function(event){
		if(!event || (event.key !== "Enter" && event.key !== " ")){ return; }
		event.preventDefault();
		event.stopPropagation();
		$scope.openScholasticadClassroomComingSoon(null, "keyboard");
	};
	$scope.openScholasticadClassroomComingSoon = function(event, inputMode){
		var commandInputMode = inputMode
			? normalizeCollaborationInputMode(inputMode)
			: collaborationInputModeFromClick(event);
		var command = document.getElementById("scholasticad-classroom-header-command");
		if(command && window.jQuery){ window.jQuery(command).tooltip("hide"); }
		var modalInstance = openCollaborationModal({
			templateUrl: "scholasticadClassroomComingSoonModal.html",
			size: "sm",
			backdrop: "static",
			ariaLabelledBy: "scholasticad-classroom-coming-soon-title",
			windowClass: "scholasticad-classroom-coming-soon-window",
			controller: function($scope, $uibModalInstance){
				$scope.close = function(){ $uibModalInstance.close(); };
			}
		}, commandInputMode);
		focusFirstCollaborationModalControl(modalInstance);
		(modalInstance.closed || modalInstance.result).finally(function(){
			focusCollaborationElement(
				"scholasticad-classroom-header-command",
				modalInstance.collaborationInputMode()
			);
		});
		return true;
	};
	$scope.continueCollaboration = function(event, inputMode){
		if(!collaborationState.active){ return false; }
		normalizeCollaborationInputMode(
			inputMode ? inputMode : collaborationInputModeFromClick(event)
		);
		collaborationState = collaborationHelper.continueSame(
			collaborationState,
			Date.now(),
			collaborationVisible()
		);
		syncCollaborationScope(false);
		scheduleCollaborationTimer();
		return true;
	};
	$scope.openCollaborationExchange = function(event, inputMode, restoredFocusId){
		if(collaborationTransitionUnavailable("exchange", false)){ return false; }
		var commandInputMode = inputMode
			? normalizeCollaborationInputMode(inputMode)
			: collaborationInputModeFromClick(event);
		var pendingState = collaborationHelper.prepareExchange(collaborationState);
		var preview = collaborationHelper.exchangePreview(pendingState);
		var modalInstance = openCollaborationModal({
			templateUrl: "collaborationExchangeModal.html",
			size: "sm",
			backdrop: "static",
			ariaLabelledBy: "collaboration-exchange-title",
			controller: function($scope, $uibModalInstance, exchangePreview, blockedReason, handoffBlockedReason){
				$scope.preview = exchangePreview;
				$scope.blockedReason = blockedReason;
				$scope.handoffBlockedReason = handoffBlockedReason;
				$scope.cancel = function(){ $uibModalInstance.dismiss("cancel"); };
				$scope.prepareJournalHandoff = function(){
					if(blockedReason() || handoffBlockedReason()){ return; }
					$uibModalInstance.close("journal");
				};
				$scope.confirm = function(){
					if(blockedReason()){ return; }
					$uibModalInstance.close("confirm");
				};
			},
			resolve: {
				exchangePreview: function(){ return preview; },
				blockedReason: function(){
					return function(){ return collaborationTransitionUnavailable("exchange", true); };
				},
				handoffBlockedReason: function(){
					return function(){
						return window.ScholastiCADProjectJournalComposerState.hasMeaningfulDraft(
							$scope.journalDraft
						)
							? ScholastiCADI18n.t("collaboration.handoff.reason.draftExists")
							: "";
					};
				}
			}
		}, commandInputMode);
		focusFirstCollaborationModalControl(modalInstance);
		var exchangeAction = null;
		modalInstance.result.then(function(action){
			exchangeAction = action;
			if(action !== "confirm"){ return; }
			if(collaborationTransitionUnavailable("exchange", true)){ return; }
			collaborationState = collaborationHelper.confirmExchange(
				pendingState,
				Date.now(),
				collaborationVisible()
			);
			syncCollaborationScope(false);
			scheduleCollaborationTimer();
		});
		(modalInstance.closed || modalInstance.result).finally(function(){
			if(exchangeAction === "journal"){
				openProjectJournalForCollaborationHandoff({
					pendingState: pendingState,
					inputMode: modalInstance.collaborationInputMode(),
					participants: pendingState.participants
				});
				return;
			}
			focusCollaborationElement("collaboration-exchange", modalInstance.collaborationInputMode());
		});
		if(restoredFocusId){
			modalInstance.rendered.then(function(){
				focusCollaborationElement(restoredFocusId, modalInstance.collaborationInputMode());
			});
		}
		return true;
	};
	function collaborationDetails(){
		return {
			guide: collaborationParticipantName("guide"),
			review: collaborationParticipantName("review"),
			interval: collaborationState.reminderIntervalMinutes
		};
	}
	function collaborationDetailsCountdown(){
		if(collaborationState.reminder.active){ return "Promemoria attivo"; }
		return collaborationHelper.formatReminderRemainingMs(
			collaborationHelper.getReminderRemainingMs(
				collaborationState,
				Date.now(),
				collaborationVisible()
			)
		);
	}
	function updateCollaborationDetails(guideName, reviewName, intervalMinutes){
		if(!collaborationState.active){ return null; }
		var intervalChanged = Number(intervalMinutes) !== Number(collaborationState.reminderIntervalMinutes);
		collaborationState = collaborationHelper.updateActivePairSession(
			collaborationState,
			guideName,
			reviewName,
			intervalMinutes,
			Date.now(),
			collaborationVisible()
		);
		syncCollaborationScope(false);
		if(intervalChanged){ scheduleCollaborationTimer(); }
		return collaborationDetails();
	}
	function resetCollaborationSession(){
		clearCollaborationTimer();
		detachCollaborationVisibilityListener();
		collaborationState = collaborationHelper.reset(collaborationState);
		syncCollaborationScope(false);
	}
	function openCollaborationEndConfirmation(returnToDetails, inputMode){
		if(collaborationTransitionUnavailable("end", false)){ return false; }
		var endCancelled = false;
		var modalInstance = openCollaborationModal({
			templateUrl: "collaborationEndModal.html",
			size: "sm",
			backdrop: "static",
			ariaLabelledBy: "collaboration-end-title",
			controller: function($scope, $uibModalInstance, blockedReason){
				$scope.blockedReason = blockedReason;
				$scope.cancel = function(){ $uibModalInstance.dismiss("cancel"); };
				$scope.confirm = function(){
					if(blockedReason()){ return; }
					$uibModalInstance.close("confirm");
				};
			},
			resolve: {
				blockedReason: function(){
					return function(){ return collaborationTransitionUnavailable("end", true); };
				}
			}
		}, normalizeCollaborationInputMode(inputMode));
		focusFirstCollaborationModalControl(modalInstance);
		modalInstance.result.then(function(){
			if(collaborationTransitionUnavailable("end", true)){ return; }
			resetCollaborationSession();
		}, function(){
			endCancelled = true;
		});
		(modalInstance.closed || modalInstance.result).finally(function(){
			if(!collaborationState.active){
				focusCollaborationElement("collaboration-header-command", modalInstance.collaborationInputMode());
			}else if(endCancelled && returnToDetails){
				$timeout(function(){
					$scope.openCollaborationDetails(null, modalInstance.collaborationInputMode());
				}, 0);
			}else if(!returnToDetails){
				focusCollaborationElement("collaboration-header-command", modalInstance.collaborationInputMode());
			}
		});
		return true;
	}
	$scope.openCollaborationDetails = function(event, inputMode){
		if(collaborationTransitionUnavailable("details", false)){ return false; }
		var commandInputMode = inputMode
			? normalizeCollaborationInputMode(inputMode)
			: collaborationInputModeFromClick(event);
		var endRequested = false;
		var modalInstance = openCollaborationModal({
			templateUrl: "collaborationDetailsModal.html",
			size: "sm",
			backdrop: "static",
			ariaLabelledBy: "collaboration-details-title",
			controller: function($scope, $uibModalInstance, details, blockedReason, updateDetails, readCountdown){
				var detailsCountdownTicker = null;
				$scope.details = details;
				$scope.detailsCountdown = readCountdown();
				$scope.editing = false;
				$scope.draft = null;
				$scope.errors = {};
				$scope.blockedReason = blockedReason;
				$scope.close = function(){ $uibModalInstance.dismiss("close"); };
				function refreshDetailsCountdown(){
					$scope.detailsCountdown = readCountdown();
				}
				function clearDetailsCountdownTicker(){
					if(!detailsCountdownTicker){ return; }
					$interval.cancel(detailsCountdownTicker);
					detailsCountdownTicker = null;
				}
				detailsCountdownTicker = $interval(refreshDetailsCountdown, 1000);
				$scope.$on("$destroy", clearDetailsCountdownTicker);
				function focusDetailsControl(id){
					$timeout(function(){
						var control = document.getElementById(id);
						if(control){ control.focus(); }
					}, 0, false);
				}
				$scope.beginEdit = function(){
					$scope.editing = true;
					$scope.errors = {};
					$scope.draft = {
						guideName: $scope.details.guide,
						reviewName: $scope.details.review,
						interval: String($scope.details.interval)
					};
					focusDetailsControl("collaboration-details-guide-name");
				};
				$scope.cancelEdit = function(){
					$scope.editing = false;
					$scope.draft = null;
					$scope.errors = {};
					focusDetailsControl("collaboration-details-edit");
				};
				$scope.saveEdit = function(){
					if(!$scope.draft){ return; }
					var guideResult = collaborationHelper.normalizeParticipantName($scope.draft.guideName, "");
					var reviewResult = collaborationHelper.normalizeParticipantName($scope.draft.reviewName, "");
					var intervalValid = collaborationHelper.ALLOWED_INTERVALS.indexOf(Number($scope.draft.interval)) >= 0;
					$scope.errors = {
						guideName: !guideResult.valid,
						reviewName: !reviewResult.valid,
						interval: !intervalValid
					};
					if($scope.errors.guideName || $scope.errors.reviewName || $scope.errors.interval){
						focusDetailsControl(
							$scope.errors.guideName
								? "collaboration-details-guide-name"
								: ($scope.errors.reviewName ? "collaboration-details-review-name" : "collaboration-details-interval")
						);
						return;
					}
					var updated = updateDetails(
						$scope.draft.guideName,
						$scope.draft.reviewName,
						Number($scope.draft.interval)
					);
					if(!updated){
						$uibModalInstance.dismiss("inactive");
						return;
					}
					$scope.details = updated;
					refreshDetailsCountdown();
					$scope.editing = false;
					$scope.draft = null;
					$scope.errors = {};
					focusDetailsControl("collaboration-details-edit");
				};
				$scope.requestEnd = function(){
					if(blockedReason()){ return; }
					$uibModalInstance.close("end");
				};
			},
			resolve: {
				details: function(){ return collaborationDetails(); },
				blockedReason: function(){
					return function(){ return collaborationTransitionUnavailable("details", true); };
				},
				updateDetails: function(){
					return updateCollaborationDetails;
				},
				readCountdown: function(){
					return collaborationDetailsCountdown;
				}
			}
		}, commandInputMode);
		focusFirstCollaborationModalControl(modalInstance);
		modalInstance.result.then(function(action){
			endRequested = action === "end";
		});
		(modalInstance.closed || modalInstance.result).finally(function(){
			if(endRequested){
				$timeout(function(){
					openCollaborationEndConfirmation(true, modalInstance.collaborationInputMode());
				}, 0);
			}else{
				focusCollaborationElement("collaboration-header-command", modalInstance.collaborationInputMode());
			}
		});
		return true;
	};

	function emptyJournalDraft(){
		return { text: "", authors: [], authorInput: "", image: null, audio: null, attachSpj: false };
	}
	function journalPreferenceStorage(){
		try { return window.localStorage; }
		catch(error){ return null; }
	}
	function resetJournalSnapshotSelection(){
		if($scope.journalDraft){ $scope.journalDraft.attachSpj = false; }
		if($scope.journalErrors){ $scope.journalErrors.snapshot = ""; }
		if($scope.journalErrorKeys){ $scope.journalErrorKeys.snapshot = null; }
	}
	var journalPreferencesHelper = window.ScholastiCADProjectJournalPreferences;
	$scope.journalDraft = emptyJournalDraft();
	$scope.journalHandoffContext = null;
	var journalHandoffContinuation = null;
	var journalHandoffKeydownAttached = false;
	$scope.journalComposerExpanded = true;
	$scope.journalErrors = {};
	$scope.journalErrorKeys = {};
	$scope.journalRecoverableCopiesEnabled = journalPreferencesHelper.read(journalPreferenceStorage());
	$scope.journalReminderIntervalMinutes = journalPreferencesHelper.readReminderIntervalMinutes(journalPreferenceStorage());
	$scope.journalImageState = "idle";
	$scope.journalCaptureState = "idle";
	$scope.journalCaptureError = "";
	$scope.journalCaptureErrorKey = null;
	function clearJournalError(field){
		$scope.journalErrors[field] = "";
		$scope.journalErrorKeys[field] = null;
	}
	function setJournalErrorKey(field, key){
		$scope.journalErrors[field] = "";
		$scope.journalErrorKeys[field] = key;
	}
	function journalStorageErrorMessage(error, fallbackKey){
		var codeKeys = {
			IMAGE_TOO_LARGE: "journal.error.image.tooLarge",
			AUDIO_TOO_LARGE: "journal.error.audio.tooLarge",
			SNAPSHOT_TOO_LARGE: "journal.error.snapshot.tooLarge",
			ENTRY_DELTA_TOO_LARGE: "journal.error.entryTooLarge",
			JOURNAL_SAVE_UNAVAILABLE: "journal.error.saveUnavailable"
		};
		if(error && error.code && codeKeys[error.code]){
			return ScholastiCADI18n.t(codeKeys[error.code]);
		}
		return (error && error.message) || ScholastiCADI18n.t(fallbackKey);
	}
	function applyJournalValidation(validation){
		$scope.journalErrors = validation.errors || {};
		$scope.journalErrorKeys = {};
		var keys = {
			AUTHORS_REQUIRED: "journal.error.authorsRequired",
			CONTENT_REQUIRED: "journal.error.contentRequired"
		};
		var codes = validation.errorCodes || {};
		if(codes.authors){ setJournalErrorKey("authors", keys[codes.authors]); }
		if(codes.content){ setJournalErrorKey("content", keys[codes.content]); }
	}
	$scope.journalCaptureSession = window.ScholastiCADProjectJournalViewportCapture.createSession(null);
	$scope.journalAudioState = "idle";
	$scope.journalRecordingSeconds = 0;
	$scope.journalMediaRecorder = null;
	$scope.journalAudioChunks = [];
	$scope.journalMediaStream = null;
	$scope.journalRecordingTimer = null;
	$scope.journalDiscardRecording = false;
	$scope.journalSaving = false;
	$scope.journalReaderOpen = false;
	$scope.journalReaderIndex = -1;
	$scope.journalReaderEntries = [];
	var journalReaderReturnFocusElement = null;
	$scope.journalPrintMode = false;
	$scope.journalPrintEntries = [];
	var journalPrintReturnFocusElement = null;
	var journalPrintMediaQuery = null;
	var journalPrintCallReturned = false;
	var journalPrintMediaExited = false;
	var journalEntryManagementHelper = window.ScholastiCADProjectJournalEntryManagement;
	var journalEntryManagementState = journalEntryManagementHelper.createState();
	$scope.journalMutableEntryId = null;
	$scope.journalEditingEntryId = null;
	function syncJournalEntryManagementState(){
		$scope.journalMutableEntryId = journalEntryManagementState.mutableEntryId;
		$scope.journalEditingEntryId = journalEntryManagementState.editingEntryId;
	}
	$scope.journalReminderActive = false;
	var journalReminderHelper = window.ScholastiCADProjectJournalReminderState;
	var journalReminderState = null;
	var journalReminderTimer = null;
	var JOURNAL_REMINDER_CHECKPOINT_MS = 30 * 1000;
	function journalReminderVisible(){
		return document.visibilityState
			? document.visibilityState === "visible"
			: !document.hidden;
	}
	function journalReminderStorage(){
		try { return window.sessionStorage; }
		catch(error){ return null; }
	}
	function journalReminderThresholdMs(){
		return journalPreferencesHelper.reminderIntervalMilliseconds(
			$scope.journalReminderIntervalMinutes
		);
	}
	function journalReminderNavigationType(){
		try{
			var entries = window.performance && window.performance.getEntriesByType
				? window.performance.getEntriesByType("navigation")
				: [];
			if(entries && entries.length && entries[0].type){ return entries[0].type; }
			if(window.performance && window.performance.navigation){
				if(window.performance.navigation.type === 1){ return "reload"; }
				if(window.performance.navigation.type === 2){ return "back_forward"; }
			}
		}catch(error){}
		return "navigate";
	}
	function persistJournalReminder(now){
		var storage = journalReminderStorage();
		var persistedState = journalReminderHelper.pause(
			journalReminderState,
			typeof now === "number" ? now : Date.now(),
			journalReminderThresholdMs()
		);
		var serialized = journalReminderHelper.serialize(persistedState);
		if(!storage || !serialized){ return; }
		try { storage.setItem(journalReminderHelper.STORAGE_KEY, serialized); }
		catch(error){}
	}
	function syncJournalReminderActive(asyncDigest){
		var active = !!(journalReminderState && journalReminderState.reminderActive);
		if($scope.journalReminderActive === active){ return; }
		if(asyncDigest){
			$scope.$evalAsync(function(){ $scope.journalReminderActive = active; });
		}else{
			$scope.journalReminderActive = active;
		}
	}
	function clearJournalReminderTimer(){
		window.clearTimeout(journalReminderTimer);
		journalReminderTimer = null;
	}
	function scheduleJournalReminderTimer(){
		clearJournalReminderTimer();
		if(!journalReminderVisible() || !journalReminderState || journalReminderState.reminderActive){ return; }
		var now = Date.now();
		var remaining = Math.max(
			0,
			journalReminderThresholdMs() - journalReminderHelper.elapsedAt(journalReminderState, now)
		);
		var delay = Math.max(1, Math.min(JOURNAL_REMINDER_CHECKPOINT_MS, remaining));
		journalReminderTimer = window.setTimeout(function(){
			var tickNow = Date.now();
			journalReminderState = journalReminderHelper.checkpoint(
				journalReminderState,
				tickNow,
				journalReminderVisible(),
				journalReminderThresholdMs()
			);
			persistJournalReminder(tickNow);
			syncJournalReminderActive(true);
			scheduleJournalReminderTimer();
		}, delay);
	}
	function resetJournalReminder(){
		var now = Date.now();
		journalReminderState = journalReminderHelper.reset(now, journalReminderVisible());
		syncJournalReminderActive(false);
		persistJournalReminder(now);
		scheduleJournalReminderTimer();
	}
	function onJournalReminderVisibilityChange(){
		var now = Date.now();
		journalReminderState = journalReminderHelper.checkpoint(
			journalReminderState,
			now,
			journalReminderVisible(),
			journalReminderThresholdMs()
		);
		persistJournalReminder(now);
		syncJournalReminderActive(true);
		scheduleJournalReminderTimer();
	}
	function onJournalReminderPageHide(){
		clearJournalReminderTimer();
		journalReminderState = journalReminderHelper.pause(
			journalReminderState,
			Date.now(),
			journalReminderThresholdMs()
		);
		persistJournalReminder();
	}
	function initializeJournalReminder(){
		var now = Date.now();
		var storage = journalReminderStorage();
		var serialized = null;
		if(storage){
			try { serialized = storage.getItem(journalReminderHelper.STORAGE_KEY); }
			catch(error){}
		}
		journalReminderState = journalReminderHelper.restore(
			serialized,
			now,
			journalReminderVisible(),
			journalReminderNavigationType(),
			journalReminderThresholdMs()
		);
		$scope.journalReminderActive = journalReminderState.reminderActive;
		persistJournalReminder(now);
		scheduleJournalReminderTimer();
		document.addEventListener("visibilitychange", onJournalReminderVisibilityChange, false);
		window.addEventListener("pagehide", onJournalReminderPageHide, false);
	}
	initializeJournalReminder();
	function resetJournalAudioAfterSave(){
		window.clearInterval($scope.journalRecordingTimer);
		$scope.journalRecordingTimer = null;
		if($scope.journalMediaStream){
			$scope.journalMediaStream.getTracks().forEach(function(track){ track.stop(); });
		}
		$scope.journalMediaStream = null;
		$scope.journalMediaRecorder = null;
		$scope.journalAudioChunks = [];
		$scope.journalRecordingSeconds = 0;
		$scope.journalDiscardRecording = false;
		$scope.journalAudioState = "idle";
	}
	function resetJournalImageAfterSave(){
		$scope.journalImageState = "idle";
		$scope.journalCaptureState = "idle";
		$scope.journalCaptureError = "";
		$scope.journalCaptureErrorKey = null;
		$scope.journalCaptureSession = window.ScholastiCADProjectJournalViewportCapture.createSession(null);
		removeJournalCaptureKeydown();
		var input = document.getElementById("journal-image-input");
		if(input){ input.value = ""; }
	}
	function resetJournalComposerForProjectBoundary(){
		if(journalHandoffContinuation){ consumeJournalHandoffContinuation(); }
		cleanupJournalPrint(false);
		resetJournalReaderForProjectBoundary();
		journalEntryManagementState = journalEntryManagementHelper.reset(journalEntryManagementState);
		syncJournalEntryManagementState();
		pauseJournalDraftAudio();
		var journalRecorderAtBoundary = $scope.journalMediaRecorder;
		if(
			typeof $scope.cancelJournalRecording === "function" &&
			(
				$scope.journalAudioState === "requesting" ||
				$scope.journalAudioState === "recording" ||
				$scope.journalAudioState === "processing" ||
				$scope.journalMediaRecorder ||
				$scope.journalMediaStream ||
				$scope.journalRecordingTimer
			)
		){
			if(journalRecorderAtBoundary){
				journalRecorderAtBoundary.ondataavailable = null;
				journalRecorderAtBoundary.onerror = null;
				journalRecorderAtBoundary.onstop = null;
			}
			$scope.cancelJournalRecording();
		}else{
			resetJournalAudioAfterSave();
		}
		$scope.journalRecordingTimer = null;
		$scope.journalMediaRecorder = null;
		$scope.journalMediaStream = null;
		$scope.journalAudioChunks = [];
		$scope.journalRecordingSeconds = 0;
		$scope.journalDiscardRecording = false;
		$scope.journalDraft = emptyJournalDraft();
		resetJournalImageAfterSave();
		$scope.journalErrors = {};
		$scope.journalErrorKeys = {};
		$scope.journalSaving = false;
		$scope.journalComposerExpanded = window.ScholastiCADProjectJournalComposerState.shouldExpandOnOpen(
			$scope.projectJournalEntries,
			$scope.journalDraft
		);
		resetJournalReminder();
	}
	function resetRuntimeForProjectBoundary(){
		resetJournalComposerForProjectBoundary();
	}
	$scope.journalPersistence = window.ScholastiCADProjectJournal.createPersistenceController();
	var JOURNAL_MAX_RECORDING_SECONDS = 120;
	var JOURNAL_IMAGE_OPTIONS = window.ScholastiCADProjectJournalImageOptimizer.mergeOptions();
	var JOURNAL_BUDGET_LIMITS = {
		largeProjectBytes: 25 * 1024 * 1024,
		maxEntryDeltaBytes: 25 * 1024 * 1024,
		maxImageBytes: JOURNAL_IMAGE_OPTIONS.hardDataUrlBytes,
		maxAudioBytes: 10 * 1024 * 1024,
		maxSnapshotBytes: 10 * 1024 * 1024
	};

	function journalComposerBusyState(){
		return {
			journalSaving: $scope.journalSaving,
			journalImageState: $scope.journalImageState,
			journalAudioState: $scope.journalAudioState,
			journalCaptureState: $scope.journalCaptureState
		};
	}
	function journalEntryById(entryId){
		entryId = entryId === undefined || entryId === null ? null : String(entryId);
		for(var index = 0; index < $scope.projectJournalEntries.length; index += 1){
			if(String($scope.projectJournalEntries[index].id) === entryId){
				return $scope.projectJournalEntries[index];
			}
		}
		return null;
	}
	function journalEntryManagementAvailable(){
		return window.ScholastiCADProjectJournalComposerState.canCollapse(journalComposerBusyState());
	}
	function journalEntryMutationAllowed(entryId){
		return (
			journalEntryManagementAvailable() &&
			journalEntryManagementHelper.canMutate(journalEntryManagementState, entryId) &&
			!!journalEntryById(entryId)
		);
	}
	function clearJournalComposerAfterPersistence(){
		pauseJournalDraftAudio();
		$scope.journalDraft = emptyJournalDraft();
		resetJournalImageAfterSave();
		resetJournalAudioAfterSave();
		$scope.journalErrors = {};
		$scope.journalErrorKeys = {};
	}
	function removeJournalHandoffKeydown(){
		if(!journalHandoffKeydownAttached){ return; }
		document.removeEventListener("keydown", onJournalHandoffKeydown, true);
		journalHandoffKeydownAttached = false;
	}
	function consumeJournalHandoffContinuation(){
		var continuation = journalHandoffContinuation;
		journalHandoffContinuation = null;
		$scope.journalHandoffContext = null;
		removeJournalHandoffKeydown();
		return continuation;
	}
	function hideProjectJournal(){
		$scope.showProjectJournalFlag = false;
		$("#project-journal-panel").removeClass("on animated2 fadeInDown");
	}
	function discardJournalHandoff(reopenExchange){
		var continuation = consumeJournalHandoffContinuation();
		if(!continuation){ return false; }
		clearJournalComposerAfterPersistence();
		$scope.journalComposerExpanded = $scope.projectJournalEntries.length === 0;
		hideProjectJournal();
		if(reopenExchange){
			$timeout(function(){
				if(document.querySelector("#project-journal-panel .project-journal-shell")){ return; }
				$scope.openCollaborationExchange(null, continuation.inputMode, "collaboration-journal-handoff");
			}, 0, false);
		}
		return true;
	}
	function onJournalHandoffKeydown(event){
		if(event.key !== "Escape" || !journalHandoffContinuation){ return; }
		event.preventDefault();
		event.stopPropagation();
		$scope.$evalAsync(function(){ discardJournalHandoff(true); });
	}
	function persistJournalEntryChange(operationEntry, proposedEntries, budgetOptions, done){
		$scope.journalSaving = true;
		return $scope.journalPersistence.save(operationEntry, function(complete){
			return $scope.saveToLocalStorage(false, true, complete, proposedEntries, budgetOptions);
		}, function(error){
			$scope.safeApply(function(){
				$scope.journalSaving = false;
				done(error || null);
			});
		});
	}
	function focusJournalElementAfterRender(id, scrollIntoView){
		$timeout(function(){
			var element = document.getElementById(id);
			if(!element){ return; }
			if(scrollIntoView){
				element.scrollIntoView({ block: "start", behavior: "auto" });
				try { element.focus({ preventScroll: true }); }
				catch(error){ element.focus(); }
				return;
			}
			element.focus();
		}, 0, false);
	}
	function pauseJournalDraftAudio(){
		var player = document.querySelector("#journal-composer-content audio");
		if(player && typeof player.pause === "function"){ player.pause(); }
	}
	function pauseJournalAudioPlayers(exceptPlayer){
		Array.prototype.forEach.call(document.querySelectorAll("#project-journal-panel audio, #journal-reader-overlay audio"), function(player){
			if(player !== exceptPlayer && typeof player.pause === "function"){ player.pause(); }
		});
	}
	function resetJournalReaderState(restoreFocus){
		pauseJournalAudioPlayers();
		var returnFocus = journalReaderReturnFocusElement;
		var reset = window.ScholastiCADProjectJournalReaderState.resetState();
		$scope.journalReaderOpen = reset.open;
		$scope.journalReaderIndex = reset.index;
		$scope.journalReaderEntries = reset.entries;
		journalReaderReturnFocusElement = null;
		if(restoreFocus && returnFocus){
			$timeout(function(){
				if(document.documentElement.contains(returnFocus)){ returnFocus.focus(); }
			}, 0, false);
		}
	}
	function resetJournalReaderForProjectBoundary(){
		resetJournalReaderState(false);
	}
	function focusJournalPrintCommand(){
		var target = journalPrintReturnFocusElement || document.getElementById("journal-print-open");
		journalPrintReturnFocusElement = null;
		if(!target){ return; }
		$timeout(function(){
			if(document.documentElement.contains(target)){ target.focus(); }
		}, 0, false);
	}
	function cleanupJournalPrint(restoreFocus){
		var hadPrintState = (
			$scope.journalPrintMode ||
			$scope.journalPrintEntries.length ||
			document.body.classList.contains("journal-print-mode")
		);
		document.body.classList.remove("journal-print-mode");
		$scope.journalPrintMode = false;
		$scope.journalPrintEntries = [];
		journalPrintCallReturned = false;
		journalPrintMediaExited = false;
		if(restoreFocus && hadPrintState){ focusJournalPrintCommand(); }
	}
	function onJournalAfterPrint(){
		$scope.$evalAsync(function(){ cleanupJournalPrint(true); });
	}
	function onJournalPrintMediaChange(event){
		if(event.matches){ return; }
		journalPrintMediaExited = true;
		if(journalPrintCallReturned){
			$scope.$evalAsync(function(){ cleanupJournalPrint(true); });
		}
	}
	window.addEventListener("afterprint", onJournalAfterPrint, false);
	if(typeof window.matchMedia === "function"){
		journalPrintMediaQuery = window.matchMedia("print");
		if(journalPrintMediaQuery.addEventListener){
			journalPrintMediaQuery.addEventListener("change", onJournalPrintMediaChange);
		}else if(journalPrintMediaQuery.addListener){
			journalPrintMediaQuery.addListener(onJournalPrintMediaChange);
		}
	}
	$scope.journalPrintCanStart = function(){
		return (
			$scope.projectJournalEntries.length > 0 &&
			window.ScholastiCADProjectJournalComposerState.canCollapse(journalComposerBusyState())
		);
	};
	$scope.openJournalPrintOptions = function(){
		journalPrintReturnFocusElement = document.getElementById("journal-print-open") || document.activeElement;
		var printRequested = false;
		var modalInstance = $uibModal.open({
			templateUrl: "journalPrintOptionsModal.html",
			controller: "journalPrintOptionsModalController",
			size: "md",
			backdrop: "static",
			ariaLabelledBy: "journal-print-options-title",
			resolve: {
				canPrintJournal: function(){ return $scope.journalPrintCanStart; },
				hasSavedEntries: function(){
					return function(){ return $scope.projectJournalEntries.length > 0; };
				}
			}
		});
		modalInstance.result.then(function(action){
			if(action === "print"){
				printRequested = true;
				$scope.startJournalPrint();
			}
		}).finally(function(){
			if(!printRequested){ focusJournalPrintCommand(); }
		});
	};
	$scope.startJournalPrint = function(){
		if(!$scope.journalPrintCanStart()){ return false; }
		$scope.journalPrintEntries = window.ScholastiCADProjectJournalReaderState.chronologicalEntries(
			$scope.projectJournalEntries
		);
		if(!$scope.journalPrintEntries.length){ return false; }
		journalPrintCallReturned = false;
		journalPrintMediaExited = false;
		$scope.journalPrintMode = true;
		document.body.classList.add("journal-print-mode");
		$timeout(function(){
			window.requestAnimationFrame(function(){
				window.requestAnimationFrame(function(){
					var documentElement = document.getElementById("journal-print-document");
					var renderedEntries = documentElement
						? documentElement.querySelectorAll(".journal-print-entry").length
						: 0;
					if(
						!$scope.journalPrintMode ||
						!documentElement ||
						renderedEntries !== $scope.journalPrintEntries.length
					){
						$scope.$evalAsync(function(){ cleanupJournalPrint(true); });
						return;
					}
					try { window.print(); }
					catch(error){
						$scope.$evalAsync(function(){ cleanupJournalPrint(true); });
						return;
					}
					finally {
						journalPrintCallReturned = true;
						if(journalPrintMediaExited){
							$scope.$evalAsync(function(){ cleanupJournalPrint(true); });
						}
					}
				});
			});
		}, 0, false);
		return true;
	};
	$scope.cleanupJournalPrint = function(){
		cleanupJournalPrint(true);
	};
	function focusJournalReaderAfterRender(){
		$timeout(function(){
			var content = document.querySelector("#journal-reader-overlay .journal-reader-content");
			if(content){ content.scrollTop = 0; }
			var title = document.getElementById("journal-reader-title");
			if(title){ title.focus(); }
		}, 0, false);
	}
	function journalReaderTargetUsesNavigationKeys(target){
		if(!target || !target.closest){ return false; }
		return !!target.closest(
			"audio, input, textarea, select, " +
			"[contenteditable]:not([contenteditable='false']), " +
			"[role='slider'], [role='spinbutton'], [role='combobox'], [role='listbox'], " +
			"[role='tree'], [role='grid'], [role='tablist']"
		);
	}
	function trapJournalReaderFocus(event){
		var overlay = document.getElementById("journal-reader-overlay");
		if(!overlay){ return; }
		var focusable = Array.prototype.filter.call(
			overlay.querySelectorAll("button:not([disabled]), audio[controls], [tabindex]:not([tabindex='-1'])"),
			function(element){ return element.offsetParent !== null; }
		);
		if(!focusable.length){
			event.preventDefault();
			var title = document.getElementById("journal-reader-title");
			if(title){ title.focus(); }
			return;
		}
		var first = focusable[0];
		var last = focusable[focusable.length - 1];
		if(document.activeElement && document.activeElement.id === "journal-reader-title"){
			event.preventDefault();
			(event.shiftKey ? last : first).focus();
		}else if(event.shiftKey && document.activeElement === first){
			event.preventDefault();
			last.focus();
		}else if(!event.shiftKey && document.activeElement === last){
			event.preventDefault();
			first.focus();
		}
	}
	function setJournalReaderIndex(index){
		if(!$scope.journalReaderOpen){ return; }
		pauseJournalAudioPlayers();
		$scope.journalReaderIndex = window.ScholastiCADProjectJournalReaderState.clampIndex(
			index,
			$scope.journalReaderEntries.length
		);
		focusJournalReaderAfterRender();
	}
	$scope.journalReaderCanOpen = function(){
		return (
			!$scope.journalReaderOpen &&
			$scope.projectJournalEntries.length > 0 &&
			window.ScholastiCADProjectJournalComposerState.canCollapse(journalComposerBusyState())
		);
	};
	$scope.openJournalReader = function(){
		if(!$scope.journalReaderCanOpen()){ return; }
		var entries = window.ScholastiCADProjectJournalReaderState.chronologicalEntries($scope.projectJournalEntries);
		if(!entries.length){ return; }
		journalReaderReturnFocusElement = document.getElementById("journal-reader-open") || document.activeElement;
		pauseJournalAudioPlayers();
		$scope.journalReaderEntries = entries;
		$scope.journalReaderIndex = window.ScholastiCADProjectJournalReaderState.initialIndex(entries);
		$scope.journalReaderOpen = true;
		focusJournalReaderAfterRender();
	};
	$scope.closeJournalReader = function(){
		if(!$scope.journalReaderOpen){ return; }
		resetJournalReaderState(true);
	};
	$scope.journalReaderCanGoPrevious = function(){
		return window.ScholastiCADProjectJournalReaderState.canGoPrevious(
			$scope.journalReaderIndex,
			$scope.journalReaderEntries.length
		);
	};
	$scope.journalReaderCanGoNext = function(){
		return window.ScholastiCADProjectJournalReaderState.canGoNext(
			$scope.journalReaderIndex,
			$scope.journalReaderEntries.length
		);
	};
	$scope.previousJournalReaderEntry = function(){
		if(!$scope.journalReaderCanGoPrevious()){ return; }
		setJournalReaderIndex(window.ScholastiCADProjectJournalReaderState.previousIndex(
			$scope.journalReaderIndex,
			$scope.journalReaderEntries.length
		));
	};
	$scope.nextJournalReaderEntry = function(){
		if(!$scope.journalReaderCanGoNext()){ return; }
		setJournalReaderIndex(window.ScholastiCADProjectJournalReaderState.nextIndex(
			$scope.journalReaderIndex,
			$scope.journalReaderEntries.length
		));
	};
	$scope.onJournalReaderAudioPlay = function(player){
		pauseJournalAudioPlayers(player);
	};
	$scope.journalReaderAuthorLabel = window.ScholastiCADProjectJournalReaderState.authorLabel;
	$scope.journalReaderHasValidDate = window.ScholastiCADProjectJournalReaderState.hasValidCreatedAt;
	$scope.journalReaderKeydown = function(event){
		if(!$scope.journalReaderOpen){ return; }
		if(event.key === "Tab"){
			trapJournalReaderFocus(event);
			return;
		}
		if(event.key === "Escape"){
			event.preventDefault();
			$scope.closeJournalReader();
			return;
		}
		if(event.ctrlKey || event.altKey || event.metaKey || journalReaderTargetUsesNavigationKeys(event.target)){ return; }
		if(event.key === "ArrowLeft"){
			event.preventDefault();
			$scope.previousJournalReaderEntry();
		}else if(event.key === "ArrowRight"){
			event.preventDefault();
			$scope.nextJournalReaderEntry();
		}else if(event.key === "Home"){
			event.preventDefault();
			setJournalReaderIndex(window.ScholastiCADProjectJournalReaderState.firstIndex($scope.journalReaderEntries.length));
		}else if(event.key === "End"){
			event.preventDefault();
			setJournalReaderIndex(window.ScholastiCADProjectJournalReaderState.lastIndex($scope.journalReaderEntries.length));
		}
	};
	$scope.journalHasMeaningfulDraft = function(){
		return window.ScholastiCADProjectJournalComposerState.hasMeaningfulDraft($scope.journalDraft);
	};
	$scope.journalCanMutateEntry = function(entry){
		return !!entry && journalEntryManagementHelper.canMutate(journalEntryManagementState, entry.id);
	};
	$scope.beginJournalEntryEdit = function(entry){
		if(!entry || !journalEntryMutationAllowed(entry.id)){ return false; }
		if($scope.journalEditingEntryId){ return false; }
		if(window.ScholastiCADProjectJournalComposerState.hasMeaningfulDraft($scope.journalDraft)){
			$scope.journalComposerExpanded = true;
			setJournalErrorKey("general", "journal.error.editDraftExists");
			return false;
		}
		var currentEntry = journalEntryById(entry.id);
		var transition = journalEntryManagementHelper.beginEdit(journalEntryManagementState, currentEntry.id);
		if(!transition.accepted){ return false; }
		journalEntryManagementState = transition.state;
		syncJournalEntryManagementState();
		$scope.journalDraft = {
			text: currentEntry.text || "",
			authors: angular.copy(currentEntry.authors || []),
			authorInput: "",
			image: angular.copy(currentEntry.image),
			audio: angular.copy(currentEntry.audio),
			attachSpj: false
		};
		$scope.journalImageState = currentEntry.image ? "ready" : "idle";
		$scope.journalAudioState = currentEntry.audio ? "ready" : "idle";
		$scope.journalErrors = {};
		$scope.journalErrorKeys = {};
		$scope.journalComposerExpanded = true;
		focusJournalElementAfterRender("journal-entry-text", false);
		return true;
	};
	$scope.cancelJournalEntryEdit = function(){
		var editingId = journalEntryManagementState.editingEntryId;
		if(!editingId || !journalEntryManagementAvailable()){ return false; }
		clearJournalComposerAfterPersistence();
		journalEntryManagementState = journalEntryManagementHelper.cancelEdit(journalEntryManagementState);
		syncJournalEntryManagementState();
		$scope.journalComposerExpanded = $scope.projectJournalEntries.length === 0;
		focusJournalElementAfterRender(
			$scope.projectJournalEntries.length ? "journal-entry-" + editingId : "journal-entry-text",
			false
		);
		return true;
	};
	$scope.journalComposerCanCollapse = function(){
		return window.ScholastiCADProjectJournalComposerState.canCollapse(journalComposerBusyState());
	};
	$scope.expandJournalComposer = function(){
		$scope.journalComposerExpanded = true;
		focusJournalElementAfterRender("journal-entry-text", false);
	};
	$scope.collapseJournalComposer = function(){
		if(
			!$scope.projectJournalEntries.length ||
			!window.ScholastiCADProjectJournalComposerState.canCollapse(journalComposerBusyState())
		){ return; }
		pauseJournalDraftAudio();
		$scope.journalComposerExpanded = false;
		focusJournalElementAfterRender("journal-composer-toggle", false);
	};

	function openProjectJournalForCollaborationHandoff(handoff){
		var validHandoff = !!(
			handoff &&
			handoff.pendingState &&
			handoff.pendingState.pendingExchange &&
			Array.isArray(handoff.participants) &&
			handoff.participants.length === 2
		);
		var captureBlocked = (
			$scope.journalCaptureState === "aiming" ||
			$scope.journalCaptureState === "capturing"
		);
		var draftBlocked = window.ScholastiCADProjectJournalComposerState.hasMeaningfulDraft(
			$scope.journalDraft
		);
		if(!validHandoff || captureBlocked || draftBlocked){
			if(handoff && handoff.inputMode){
				$scope.openCollaborationExchange(
					null,
					handoff.inputMode,
					"collaboration-journal-handoff"
				);
			}
			return false;
		}
		journalHandoffContinuation = {
			pendingState: handoff.pendingState,
			inputMode: normalizeCollaborationInputMode(handoff.inputMode)
		};
		$scope.journalHandoffContext = {
			titleKey: "journal.handoff.title",
			descriptionKey: "journal.handoff.description",
			placeholderKey: "journal.handoff.placeholder"
		};
		$scope.journalDraft.authors = window.ScholastiCADProjectJournal.normalizeAuthors(
			handoff.participants.map(function(participant){ return participant.displayName; })
		);
		$scope.journalDraft.authorInput = "";
		clearJournalError("authors");
		if(!journalHandoffKeydownAttached){
			document.addEventListener("keydown", onJournalHandoffKeydown, true);
			journalHandoffKeydownAttached = true;
		}
		$scope.openProjectJournal();
		focusJournalElementAfterRender("journal-entry-text", false);
		return true;
	}
	$scope.openProjectJournal = function(){
		if($scope.journalCaptureState === "aiming" || $scope.journalCaptureState === "capturing"){ return; }
		$scope.journalComposerExpanded = window.ScholastiCADProjectJournalComposerState.shouldExpandOnOpen(
			$scope.projectJournalEntries,
			$scope.journalDraft
		);
		$scope.showProjectJournalFlag = true;
		$("#project-journal-panel").addClass("on animated2 fadeInDown");
	};
	$scope.closeProjectJournal = function(){
		if(journalHandoffContinuation){
			discardJournalHandoff(true);
			return;
		}
		if($scope.journalReaderOpen){ resetJournalReaderState(false); }
		if($scope.journalAudioState === "requesting" || $scope.journalAudioState === "recording" || $scope.journalAudioState === "processing"){
			$scope.cancelJournalRecording();
		}
		hideProjectJournal();
	};
	$scope.cancelJournalHandoff = function(){
		if(!journalEntryManagementAvailable()){ return false; }
		return discardJournalHandoff(true);
	};
	$scope.addJournalAuthor = function(){
		var value = String($scope.journalDraft.authorInput || "").trim();
		if(value){
			$scope.journalDraft.authors = window.ScholastiCADProjectJournal.normalizeAuthors($scope.journalDraft.authors.concat([value]));
			$scope.journalDraft.authorInput = "";
			clearJournalError("authors");
		}
	};
	$scope.removeJournalAuthor = function(index){ $scope.journalDraft.authors.splice(index, 1); };
	$scope.journalAuthorKeydown = function(event){
		if(event.key === "Enter" || event.key === ","){
			event.preventDefault();
			$scope.addJournalAuthor();
		}
	};

	var journalCaptureKeydownAttached = false;
	function removeJournalCaptureKeydown(){
		if(!journalCaptureKeydownAttached){ return; }
		window.removeEventListener("keydown", onJournalCaptureKeydown, true);
		journalCaptureKeydownAttached = false;
	}
	function restoreJournalAfterCapture(){
		$scope.journalComposerExpanded = true;
		$scope.showProjectJournalFlag = true;
		$("#project-journal-panel").addClass("on animated2 fadeInDown");
	}
	function onJournalCaptureKeydown(event){
		if(
			event.key !== "Escape" ||
			$scope.journalCaptureState !== "aiming" ||
			document.querySelector(".modal.in")
		){
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		$scope.safeApply(function(){ $scope.cancelJournalViewportCapture(); });
	}
	function journalCaptureErrorKey(error){
		var keys = {
			CANVAS_UNAVAILABLE: "journal.capture.error.canvasUnavailable",
			RENDER_UNAVAILABLE: "journal.capture.error.renderUnavailable",
			RENDER_FAILED: "journal.capture.error.renderFailed",
			BLOB_FAILED: "journal.capture.error.blobFailed",
			BLOB_MIME_MISMATCH: "journal.capture.error.blobMimeMismatch",
			DECODE_UNAVAILABLE: "journal.capture.error.decodeUnavailable",
			DECODE_FAILED: "journal.capture.error.decodeFailed",
			ANALYSIS_UNAVAILABLE: "journal.capture.error.analysisUnavailable",
			EMPTY_CAPTURE: "journal.capture.error.emptyCapture",
			UNIFORM_CAPTURE: "journal.capture.error.uniformCapture",
			VIEWPORT_RESIZED: "journal.capture.error.viewportResized",
			SOURCE_TOO_LARGE: "journal.capture.error.sourceTooLarge",
			DECODED_IMAGE_TOO_LARGE: "journal.capture.error.decodedImageTooLarge",
			RESULT_TOO_LARGE: "journal.capture.error.resultTooLarge",
			ENCODE_MIME_MISMATCH: "journal.capture.error.encodeMimeMismatch",
			INVALID_RESULT: "journal.capture.error.invalidResult"
		};
		return keys[error && error.code] || "journal.capture.error.captureFailed";
	}
	$scope.journalCaptureUnavailable = function(){
		return (
			$scope.journalSaving ||
			$scope.journalImageState === "processing" ||
			$scope.journalAudioState === "requesting" ||
			$scope.journalAudioState === "recording" ||
			$scope.journalAudioState === "processing" ||
			$scope.journalCaptureState === "aiming" ||
			$scope.journalCaptureState === "capturing"
		);
	};
	$scope.beginJournalViewportCapture = function(){
		if(!$scope.journalComposerExpanded || $scope.journalCaptureUnavailable()){ return; }
		var next = window.ScholastiCADProjectJournalViewportCapture.transition(
			$scope.journalCaptureSession,
			"BEGIN",
			{ image: $scope.journalDraft.image }
		);
		if(!next.accepted){ return; }
		$scope.journalCaptureSession = next;
		$scope.journalCaptureState = next.state;
		$scope.journalCaptureError = "";
		$scope.journalCaptureErrorKey = null;
		$scope.showProjectJournalFlag = false;
		$("#project-journal-panel").removeClass("on animated2 fadeInDown");
		if(!journalCaptureKeydownAttached){
			window.addEventListener("keydown", onJournalCaptureKeydown, true);
			journalCaptureKeydownAttached = true;
		}
	};
	$scope.cancelJournalViewportCapture = function(){
		var next = window.ScholastiCADProjectJournalViewportCapture.transition(
			$scope.journalCaptureSession,
			"CANCEL"
		);
		if(!next.accepted){ return; }
		$scope.journalCaptureSession = next;
		$scope.journalCaptureState = next.state;
		$scope.journalDraft.image = next.image;
		$scope.journalCaptureError = "";
		$scope.journalCaptureErrorKey = null;
		removeJournalCaptureKeydown();
		restoreJournalAfterCapture();
	};
	$scope.captureJournalViewport = function(){
		var next = window.ScholastiCADProjectJournalViewportCapture.transition(
			$scope.journalCaptureSession,
			"CAPTURE"
		);
		if(!next.accepted){ return; }
		$scope.journalCaptureSession = next;
		$scope.journalCaptureState = next.state;

		var canvas = $scope.renderer && $scope.renderer.domElement;
		window.ScholastiCADProjectJournalViewportCapture.captureCanvas(
			canvas,
			function(){ $scope.render({omitLessonReference:true}); }
		).then(function(capture){
			return window.ScholastiCADProjectJournalImageOptimizer.optimize(capture.blob, {
				source: "canvas-capture",
				originalName: "vista-modello.png"
			}, JOURNAL_IMAGE_OPTIONS);
		}).then(function(image){
			var success = window.ScholastiCADProjectJournalViewportCapture.transition(
				$scope.journalCaptureSession,
				"SUCCEED",
				{ image: image }
			);
			if(!success.accepted || success.state !== "idle" || success.error){
				throw success.error || new window.ScholastiCADProjectJournalViewportCapture.ViewportCaptureError(
					"INVALID_RESULT",
					"L'immagine catturata non è valida."
				);
			}
			$scope.safeApply(function(){
				$scope.journalCaptureSession = success;
				$scope.journalCaptureState = success.state;
				$scope.journalDraft.image = success.image;
				$scope.journalImageState = "ready";
				clearJournalError("image");
				$scope.journalCaptureError = "";
				$scope.journalCaptureErrorKey = null;
				var input = document.getElementById("journal-image-input");
				if(input){ input.value = ""; }
				removeJournalCaptureKeydown();
				restoreJournalAfterCapture();
			});
		}).catch(function(error){
			$scope.safeApply(function(){
				var failure = window.ScholastiCADProjectJournalViewportCapture.transition(
					$scope.journalCaptureSession,
					"FAIL",
					{ error: error }
				);
				$scope.journalCaptureSession = failure;
				$scope.journalCaptureState = failure.state;
				$scope.journalDraft.image = failure.image;
				$scope.journalCaptureError = "";
				$scope.journalCaptureErrorKey = journalCaptureErrorKey(error);
				removeJournalCaptureKeydown();
				restoreJournalAfterCapture();
			});
		});
	};
	$scope.handleJournalImage = function(input){
		var file = input && input.files && input.files[0];
		if(!file){ return; }
		if($scope.journalImageState === "processing" || $scope.journalCaptureState === "aiming" || $scope.journalCaptureState === "capturing"){
			input.value = "";
			return;
		}
		$scope.safeApply(function(){
			$scope.journalImageState = "processing";
			clearJournalError("image");
			$scope.journalCaptureError = "";
			$scope.journalCaptureErrorKey = null;
		});
		window.ScholastiCADProjectJournalImageOptimizer.optimize(file, {
			source: "upload",
			originalName: file.name
		}, JOURNAL_IMAGE_OPTIONS).then(function(image){
			$scope.safeApply(function(){
				$scope.journalDraft.image = image;
				$scope.journalImageState = "ready";
				clearJournalError("image");
			});
		}).catch(function(error){
			var keys = {
				INVALID_SOURCE: "journal.error.image.invalidSource",
				SOURCE_TOO_LARGE: "journal.error.image.sourceTooLarge",
				DECODED_IMAGE_TOO_LARGE: "journal.error.image.decodedImageTooLarge",
				DECODE_FAILED: "journal.error.image.decodeFailed",
				DECODE_UNAVAILABLE: "journal.error.image.decodeUnavailable",
				RESULT_TOO_LARGE: "journal.error.image.resultTooLarge",
				ENCODE_MIME_MISMATCH: "journal.error.image.encodeMimeMismatch"
			};
			$scope.safeApply(function(){
				$scope.journalImageState = "error";
				setJournalErrorKey("image", keys[error && error.code] || "journal.error.image.optimizeFailed");
			});
		}).then(function(){ input.value = ""; });
	};
	$scope.removeJournalImage = function(){
		if($scope.journalImageState === "processing" || $scope.journalCaptureState === "aiming" || $scope.journalCaptureState === "capturing"){ return; }
		$scope.journalDraft.image = null;
		clearJournalError("image");
		$scope.journalCaptureError = "";
		$scope.journalCaptureErrorKey = null;
		$scope.journalImageState = "idle";
		$scope.journalCaptureSession = window.ScholastiCADProjectJournalViewportCapture.createSession(null);
		var input = document.getElementById("journal-image-input");
		if(input){ input.value = ""; }
	};

	function blobToDataUrl(blob, callback){
		var reader = new FileReader();
		reader.onload = function(){ callback(null, reader.result); };
		reader.onerror = function(){ callback(new Error("read")); };
		reader.readAsDataURL(blob);
	}
	$scope.startJournalRecording = function(){
		clearJournalError("audio");
		if($scope.journalAudioState === "requesting" || $scope.journalAudioState === "recording" || $scope.journalAudioState === "processing"){ return; }
		if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder === "undefined"){
			setJournalErrorKey("audio", "journal.error.audio.unsupported");
			$scope.journalAudioState = "error";
			return;
		}
		$scope.journalAudioState = "requesting";
		$scope.journalDiscardRecording = false;
		navigator.mediaDevices.getUserMedia({ audio: true }).then(function(stream){
			if($scope.journalAudioState !== "requesting"){
				stream.getTracks().forEach(function(track){ track.stop(); });
				return;
			}
			var recorder;
			try { recorder = new MediaRecorder(stream); }
			catch(error){ stream.getTracks().forEach(function(track){ track.stop(); }); throw error; }
			$scope.safeApply(function(){
				$scope.journalMediaRecorder = recorder;
				$scope.journalMediaStream = stream;
				$scope.journalAudioChunks = [];
				$scope.journalRecordingSeconds = 0;
				$scope.journalAudioState = "recording";
			});
			var startedAt = Date.now();
			$scope.journalRecordingTimer = window.setInterval(function(){
				$scope.safeApply(function(){
					$scope.journalRecordingSeconds = Math.floor((Date.now() - startedAt) / 1000);
					if($scope.journalRecordingSeconds >= JOURNAL_MAX_RECORDING_SECONDS){ $scope.stopJournalRecording(); }
				});
			}, 250);
			recorder.ondataavailable = function(event){ if(event.data && event.data.size){ $scope.journalAudioChunks.push(event.data); } };
			recorder.onerror = function(){
				$scope.journalDiscardRecording = "error";
				window.clearInterval($scope.journalRecordingTimer);
				stream.getTracks().forEach(function(track){ track.stop(); });
				$scope.journalMediaStream = null;
				$scope.safeApply(function(){ $scope.journalAudioState = "error"; setJournalErrorKey("audio", "journal.error.audio.interrupted"); });
			};
			recorder.onstop = function(){
				var recordingDraft = $scope.journalDraft;
				window.clearInterval($scope.journalRecordingTimer);
				stream.getTracks().forEach(function(track){ track.stop(); });
				$scope.journalMediaStream = null;
				$scope.journalMediaRecorder = null;
				if($scope.journalDiscardRecording){
					$scope.safeApply(function(){ $scope.journalAudioState = $scope.journalDiscardRecording === "error" ? "error" : "idle"; $scope.journalAudioChunks = []; });
					return;
				}
				$scope.safeApply(function(){ $scope.journalAudioState = "processing"; });
				var blob = new Blob($scope.journalAudioChunks, { type: recorder.mimeType || "audio/webm" });
				if(!blob.size){ $scope.safeApply(function(){ $scope.journalAudioState = "error"; setJournalErrorKey("audio", "journal.error.audio.empty"); }); return; }
				if(blob.size > 10 * 1024 * 1024){ $scope.safeApply(function(){ $scope.journalAudioState = "error"; setJournalErrorKey("audio", "journal.error.audio.tooLarge"); }); return; }
				blobToDataUrl(blob, function(error, dataUrl){
					$scope.safeApply(function(){
						if($scope.journalDraft !== recordingDraft){ $scope.journalAudioState = "idle"; return; }
						if($scope.journalDiscardRecording){ $scope.journalAudioState = "idle"; return; }
						if(error){ $scope.journalAudioState = "error"; setJournalErrorKey("audio", "journal.error.audio.prepareFailed"); return; }
						$scope.journalDraft.audio = { dataUrl: dataUrl, mimeType: blob.type, durationSeconds: Math.max(1, $scope.journalRecordingSeconds) };
						$scope.journalAudioState = "ready";
					});
				});
			};
			recorder.start();
		}).catch(function(error){
			$scope.safeApply(function(){
				$scope.journalAudioState = "error";
				setJournalErrorKey(
					"audio",
					error && (error.name === "NotAllowedError" || error.name === "SecurityError")
						? "journal.error.audio.permissionDenied"
						: "journal.error.audio.unavailable"
				);
			});
		});
	};
	$scope.stopJournalRecording = function(){
		if($scope.journalAudioState === "recording" && $scope.journalMediaRecorder && $scope.journalMediaRecorder.state !== "inactive"){
			$scope.journalAudioState = "processing";
			$scope.journalMediaRecorder.stop();
		}
	};
	$scope.cancelJournalRecording = function(){
		$scope.journalDiscardRecording = true;
		window.clearInterval($scope.journalRecordingTimer);
		if($scope.journalMediaRecorder && $scope.journalMediaRecorder.state !== "inactive"){ $scope.journalMediaRecorder.stop(); }
		if($scope.journalMediaStream){ $scope.journalMediaStream.getTracks().forEach(function(track){ track.stop(); }); }
		$scope.journalMediaStream = null;
		$scope.journalAudioState = "idle";
	};
	$scope.removeJournalAudio = function(){ $scope.journalDraft.audio = null; clearJournalError("audio"); $scope.journalAudioState = "idle"; };
	$scope.formatJournalDuration = function(seconds){
		seconds = Math.max(0, parseInt(seconds || 0, 10));
		return (seconds < 600 ? "0" : "") + Math.floor(seconds / 60) + ":" + (seconds % 60 < 10 ? "0" : "") + (seconds % 60);
	};
	$scope.formatJournalDate = function(value){
		var date = new Date(value);
		if(isNaN(date.getTime())){ return ""; }
		var locale = ScholastiCADI18n && typeof ScholastiCADI18n.getLocale === "function"
			? ScholastiCADI18n.getLocale()
			: currentLanguage;
		return new Intl.DateTimeFormat(locale || "it", { dateStyle: "long", timeStyle: "short" }).format(date);
	};
	$scope.journalAudioUrl = function(dataUrl){ return $sce.trustAsResourceUrl(dataUrl); };
	$scope.saveJournalEntry = function(){
		if($scope.journalSaving || $scope.journalImageState === "processing" || $scope.journalCaptureState === "aiming" || $scope.journalCaptureState === "capturing" || $scope.journalAudioState === "requesting" || $scope.journalAudioState === "recording" || $scope.journalAudioState === "processing"){ return; }
		$scope.journalComposerExpanded = true;
		$scope.addJournalAuthor();
		var draft = angular.copy($scope.journalDraft);
		if(journalEntryManagementState.editingEntryId){
			var editingId = journalEntryManagementState.editingEntryId;
			if(
				editingId !== journalEntryManagementState.mutableEntryId ||
				!journalEntryMutationAllowed(editingId)
			){
				setJournalErrorKey("general", "journal.error.entryNoLongerMutable");
				return;
			}
			var validation = window.ScholastiCADProjectJournal.validateDraft(draft);
			applyJournalValidation(validation);
			if(!validation.valid){ return; }
			var replacement = journalEntryManagementHelper.replaceEntry(
				$scope.projectJournalEntries,
				editingId,
				{
					text: String(draft.text || "").trim(),
					authors: window.ScholastiCADProjectJournal.normalizeAuthors(draft.authors),
					image: draft.image || null,
					audio: draft.audio || null
				}
			);
			if(!replacement.accepted){
				setJournalErrorKey("general", "journal.error.entryUnavailable");
				return;
			}
			var updatedEntry = replacement.entries.filter(function(entry){
				return String(entry.id) === String(editingId);
			})[0];
			persistJournalEntryChange(updatedEntry, replacement.entries, {
				entry: updatedEntry,
				limits: JOURNAL_BUDGET_LIMITS
			}, function(error){
				if(error){
					$scope.journalErrors.storage = journalStorageErrorMessage(error, "journal.error.saveEditFailed");
					return;
				}
				var completed = journalEntryManagementHelper.completeEdit(journalEntryManagementState, editingId);
				if(!completed.accepted){
					setJournalErrorKey("general", "journal.error.editUnauthorized");
					return;
				}
				$scope.projectJournalEntries = replacement.entries;
				journalEntryManagementState = completed.state;
				syncJournalEntryManagementState();
				clearJournalComposerAfterPersistence();
				$scope.journalComposerExpanded = false;
				focusJournalElementAfterRender("journal-entry-" + editingId, true);
			});
			return;
		}
		draft.attachSpj = window.ScholastiCADProjectJournalPreferences.shouldAttachSnapshot(
			$scope.journalRecoverableCopiesEnabled,
			draft.attachSpj
		);
		var created = window.ScholastiCADProjectJournal.prepareEntry(draft, function(){
			if(typeof $scope.buildSPJData !== "function"){ throw new Error("Snapshot SPJ non disponibile."); }
			return $scope.buildSPJData(false, { includeJournal: false });
		});
		applyJournalValidation(created.validation);
		if(created.error){ setJournalErrorKey("snapshot", "journal.error.snapshotUnavailable"); return; }
		if(!created.entry){ return; }
		var proposedEntries = window.ScholastiCADProjectJournal.normalizeEntries($scope.projectJournalEntries.concat([created.entry]));
		$scope.journalSaving = true;
		$scope.journalPersistence.save(created.entry, function(done){
			return $scope.saveToLocalStorage(false, true, done, proposedEntries, {
				entry: created.entry,
				limits: JOURNAL_BUDGET_LIMITS
			});
		}, function(error){
			$scope.safeApply(function(){
				$scope.journalSaving = false;
				if(error){
					$scope.journalErrors.storage = journalStorageErrorMessage(error, "journal.error.saveEntryFailed");
					return;
				}
				$scope.projectJournalEntries = proposedEntries;
				journalEntryManagementState = journalEntryManagementHelper.markCreated(
					journalEntryManagementState,
					created.entry.id
				);
				syncJournalEntryManagementState();
				clearJournalComposerAfterPersistence();
				$scope.journalComposerExpanded = false;
				resetJournalReminder();
				var handoffContinuation = consumeJournalHandoffContinuation();
				if(handoffContinuation){
					if(
						collaborationState.active &&
						handoffContinuation.pendingState &&
						handoffContinuation.pendingState.pendingExchange
					){
						collaborationState = collaborationHelper.confirmExchange(
							handoffContinuation.pendingState,
							Date.now(),
							collaborationVisible()
						);
						syncCollaborationScope(false);
						scheduleCollaborationTimer();
					}
					hideProjectJournal();
					$timeout(function(){
						focusCollaborationElement(
							"collaboration-exchange",
							handoffContinuation.inputMode
						);
					}, 0, false);
					return;
				}
				focusJournalElementAfterRender("journal-entry-" + created.entry.id, true);
			});
		});
	};
	$scope.requestJournalEntryDelete = function(entry){
		if(!entry || !journalEntryMutationAllowed(entry.id)){ return false; }
		var requestedId = String(entry.id);
		var modalInstance = $uibModal.open({
			templateUrl: "journalDeleteEntryModal.html",
			controller: "journalDeleteEntryModalController",
			size: "sm",
			backdrop: "static"
		});
		modalInstance.result.then(function(){
			if(!journalEntryMutationAllowed(requestedId)){ return; }
			var removal = journalEntryManagementHelper.removeEntry($scope.projectJournalEntries, requestedId);
			if(!removal.accepted){ return; }
			persistJournalEntryChange(removal.removedEntry, removal.entries, null, function(error){
				if(error){
					$scope.journalErrors.storage = journalStorageErrorMessage(error, "journal.error.deleteEntryFailed");
					return;
				}
				if(!journalEntryMutationAllowed(requestedId)){ return; }
				var completed = journalEntryManagementHelper.completeDelete(journalEntryManagementState, requestedId);
				if(!completed.accepted){ return; }
				var wasEditing = journalEntryManagementState.editingEntryId === requestedId;
				var removedElement = document.getElementById("journal-entry-" + requestedId);
				var removedAudio = removedElement && removedElement.querySelector("audio");
				if(removedAudio && typeof removedAudio.pause === "function"){ removedAudio.pause(); }
				$scope.projectJournalEntries = removal.entries;
				journalEntryManagementState = completed.state;
				syncJournalEntryManagementState();
				if(wasEditing){
					clearJournalComposerAfterPersistence();
				}
				if($scope.journalReaderOpen){ resetJournalReaderState(false); }
				$scope.journalComposerExpanded = removal.entries.length === 0;
				focusJournalElementAfterRender(
					removal.entries.length ? "journal-composer-toggle" : "journal-entry-text",
					false
				);
			});
		});
		return true;
	};
	$scope.downloadJournalSnapshot = function(entry){
		if(!entry || !entry.spjSnapshot){ return; }
		var name = ($scope.modelerSettings.projectName || "progetto") + "-diario-" + entry.createdAt.slice(0, 10);
		saveAs(new Blob([entry.spjSnapshot], { type: "text/plain" }), name + ".spj");
	};


	
	//converte un'immagine in stringa base64
	$scope.imageToDataUri = function(img, width, height) {
	    var canvas = document.createElement('canvas');
	    var ctx = canvas.getContext('2d');
	    ctx.fillStyle = "#ffffff";
	    
	    canvas.width = width;
	    canvas.height = height;	
	    ctx.drawImage(img, 0, 0, width, height);
	    
	    return canvas.toDataURL("image/jpeg", 0.8);
	}

	$scope.importProject = function(){
		//apro la modale per l'importazione
		var modalInstance = $uibModal.open({
			templateUrl: 'importProjectModal.html',
			controller: 'importProjectModalController',
			size: "md",
			scope: $scope,
			backdrop : "static"
      	});
      	
      	window.removeEventListener( 'keydown', $scope.onKeyDown );
		window.removeEventListener( 'keyup', $scope.onKeyUp );
		window.removeEventListener( 'mousedown', $scope.onWindowMouseDown );
		window.removeEventListener( 'touchstart', $scope.onWindowMouseDown );
		window.removeEventListener( 'mouseup', $scope.onWindowMouseUp );
		window.removeEventListener( 'touchend', $scope.onWindowMouseUp );
		

		var importErrorMessage = function(detail){
			return ScholastiCADI18n.t("file.error.importCorruptedPrefix") + detail + ScholastiCADI18n.t("file.error.importErrorSuffix");
		};
		
		modalInstance.result.then(
      		function (file) {
	      		$timeout(function(){
	      			switch(file.format){
                        case "srelief": {
                            const history = $scope.history;
                            $scope.importing = true;
                            $rootScope.$broadcast("$$rebind::overlaysBurp");
                            $timeout(function(){
                                try {
                                    if ($scope.history !== history || $scope.$$destroyed) return;
                                    const object = file.build();
                                    $scope.addImportedObjects([object]);
                                    $rootScope.$broadcast("objectLoaded",{object:object});
                                } catch (error) {
                                    console.error("SRelief import", error);
                                    alert(ScholastiCADI18n.t("import.srelief.invalid"));
                                } finally {
                                    $scope.importing = false;
                                    $rootScope.$broadcast("$$rebind::overlaysBurp");
                                    $scope.render();
                                }
                            }, 100);
                            break;
                        }
	      				case "stl":
	      					$scope.importing = true;
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");
	      					
	      					// Usa setTimeout per permettere al browser di renderizzare l'overlay prima delle operazioni pesanti
	      					$timeout(function(){
	      						var loader = new THREE.STLLoader();
	      						
	      						// Se file.file è un ArrayBuffer (lettura locale), usa parse direttamente
	      						// Altrimenti è un URL e usa load
	      						if(file.file instanceof ArrayBuffer || file.file instanceof Uint8Array){
	      							try{
	      								var geom = loader.parse(file.file);
	      								var geometry = new THREE.ImportedGeometry().fromBufferGeometry(geom);
	      								
	      								// Mostra alert se necessario, mantenendo l'overlay visibile
	      								if(geometry.faces.length > 100000){
	      									$scope.importing = false;
	      									$rootScope.$broadcast("$$rebind::overlaysBurp");
	      									$timeout(function(){
											if(confirm(ScholastiCADI18n.t("import.complexShapeConfirm", { faces: geometry.faces.length }))){
	      											$scope.importing = true;
	      											$rootScope.$broadcast("$$rebind::overlaysBurp");
	      											$timeout(function(){
	      												$scope.doImportSTL(geometry);
	      												$scope.importing = false; 
	      												$rootScope.$broadcast("$$rebind::overlaysBurp");
	      											}, 100);
	      										} else {
	      											$scope.importing = false;
	      											$rootScope.$broadcast("$$rebind::overlaysBurp");
	      										}
	      									}, 100);
	      								}else{
	      									$scope.doImportSTL(geometry);
	      									$scope.importing = false; 
	      									$rootScope.$broadcast("$$rebind::overlaysBurp");
	      								}
	      							}catch(err){
	      								$scope.importing = false;
	      								$rootScope.$broadcast("$$rebind::overlaysBurp");
	      								$scope.render();
	      								$timeout(function(){
										alert(importErrorMessage(err));
	      								},1);
	      							}
	      						} else {
	      							// Caricamento da URL (comportamento originale)
					  				loader.load(file.file, function (geom) {
					  					try{
											var geometry = new THREE.ImportedGeometry().fromBufferGeometry(geom);
										
										
											if(geometry.faces.length > 100000){
												$scope.importing = false;
												$rootScope.$broadcast("$$rebind::overlaysBurp");
												$timeout(function(){
													if(confirm(ScholastiCADI18n.t("import.complexShapeConfirm", { faces: geometry.faces.length }))){
														$scope.importing = true;
														$rootScope.$broadcast("$$rebind::overlaysBurp");
														$timeout(function(){
															$scope.doImportSTL(geometry);
															$scope.importing = false; 
															$rootScope.$broadcast("$$rebind::overlaysBurp");
														}, 100);
													} else {
														$scope.importing = false;
														$rootScope.$broadcast("$$rebind::overlaysBurp");
													}
												}, 100);
											}else{
												$scope.doImportSTL(geometry);
												$scope.importing = false; 
												$rootScope.$broadcast("$$rebind::overlaysBurp");
											}
											
									}catch(err){
										$scope.importing = false;
										$rootScope.$broadcast("$$rebind::overlaysBurp");
										$scope.render();
										$timeout(function(){
										alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix")+err+ScholastiCADI18n.t("file.error.importErrorSuffix"));
										},1);
									}
						    	});
	      						}
	      					}, 100);
	      					break;

	      				case "obj":
	      					$scope.importingOBJ = true;
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");

	      					$timeout(function(){
		      					var loader = new THREE.OBJLoader();

		      					// Funzione per processare la geometria OBJ (condivisa tra parse e load)
		      					var processOBJGeometry = function(geom) {
		      						try{
									var geometry = new THREE.ImportedGeometry();

									geom.traverse(function(child){
										if(child.geometry){
											if(child.geometry.type == "BufferGeometry"){
												var childGeometry = new THREE.ImportedGeometry().fromBufferGeometry(child.geometry);
											}else{
												var childGeometry = child.geometry;
											}
											geometry.merge(childGeometry);
										}
									});
										
									if(geometry.faces.length > 100000){
										if(confirm(ScholastiCADI18n.t("import.complexShapeConfirm", { faces: geometry.faces.length }))){
											$scope.doImportOBJ(geometry);
										}
									}else{
										$scope.doImportOBJ(geometry);
									}

									

									
									$scope.importingOBJ = false; 
									$rootScope.$broadcast("$$rebind::overlaysBurp");
								}catch(err){
									$scope.importingOBJ = false;
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.render();
									$timeout(function(){
										alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix")+err+ScholastiCADI18n.t("file.error.importErrorSuffix"));
									},1);
								}
		      					};

		      					// Fix: gestisci tutti i tipi di file.file
		      					console.log('[OBJLoader] file.file type:', typeof file.file, 'instanceof:', file.file.constructor.name);

		      					if(file.file instanceof ArrayBuffer || file.file instanceof Uint8Array){
		      						// File binario: converti in stringa e usa parse
		      						var decoder = new TextDecoder('utf-8');
		      						var objText = decoder.decode(file.file);
		      						var geom = loader.parse(objText);
		      						processOBJGeometry(geom);
		      					}else if(typeof file.file === 'string'){
		      						// Distingui tra contenuto OBJ e URL
		      						var isOBJContent = file.file.indexOf('\nv ') !== -1 ||
		      						                   file.file.indexOf('\nf ') !== -1 ||
		      						                   file.file.indexOf('v ') === 0 ||
		      						                   file.file.indexOf('# ') === 0;
		      						if(isOBJContent){
		      							// Contenuto OBJ: usa parse
		      							var geom = loader.parse(file.file);
		      							processOBJGeometry(geom);
		      						}else{
		      							// URL: usa load
		      							loader.load(file.file, processOBJGeometry);
		      						}
		      					}else{
		      						// Tipo sconosciuto: prova load come fallback
		      						console.warn('[OBJLoader] Tipo file.file non riconosciuto, provo load()');
		      						loader.load(file.file, processOBJGeometry);
		      					}
	      					}, 100);
	      					break;

	      				case "spj":
	      					$scope.importingSPJ = true; 
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");
	      					
	      					// Funzione per processare il testo JSON
	      					var processSPJ = function(text) {
	      						try{
									// Pulisci eventuali valori "undefined" come stringa nel testo prima del parsing
									if(typeof text === 'string'){
										// Rimuovi eventuali occorrenze di "undefined" come valore (non come stringa)
										text = text.replace(/:\s*undefined\s*([,}\]])/g, ': null$1');
									}
									var parsedData = JSON.parse(text);
									var importedJournalEntries = window.ScholastiCADProjectJournal.prepareImportedEntries(parsedData);

									// Gestisci sia il formato vecchio (array) che il nuovo formato (oggetto con objects e backgrounds)
									var objects = null;
									var backgrounds = null;
									var fileGridSize = null;
									var fileMaxPlaneHeight = null;

									if(Array.isArray(parsedData)){
										// Formato vecchio: array diretto di oggetti
										objects = parsedData;
									} else if(parsedData && typeof parsedData === 'object' && Array.isArray(parsedData.objects)){
										// Formato nuovo: oggetto con objects e backgrounds
										objects = parsedData.objects;
										backgrounds = parsedData.backgrounds || null;
										fileGridSize = parsedData.gridSize || null;
										fileMaxPlaneHeight = parsedData.maxPlaneHeight || null;
									} else {
										throw new Error("Formato file SPJ non valido");
									}
									var preparedProject = prepareSPJObjects(objects);
									var journalImportSucceeded = true;

									// Gestisci le dimensioni del piano di lavoro
									if(fileGridSize && fileGridSize.w && fileGridSize.h){
										var currentW = $scope.gridSize ? $scope.gridSize.w : 250;
										var currentH = $scope.gridSize ? $scope.gridSize.h : 190;
										var currentMaxH = $scope.maxPlaneHeight || 200;
										var newMaxH = fileMaxPlaneHeight || currentMaxH;

										// Controlla se il piano del file è più grande di quello attuale
										if(fileGridSize.w > currentW || fileGridSize.h > currentH || newMaxH > currentMaxH){
											var msg = ScholastiCADI18n.t("import.workplaneAdjust.confirm", { currentWidth: currentW, currentDepth: currentH, currentHeight: currentMaxH, projectWidth: fileGridSize.w, projectDepth: fileGridSize.h, projectHeight: newMaxH });

											if(confirm(msg)){
												// Aggiorna tramite selected_preset che attiva il watcher
												$scope.modelerSettings.selected_preset = {
													x: fileGridSize.w,
													y: newMaxH,
													z: fileGridSize.h
												};
												// Aggiorna anche il preset "Personalizzate" per consistenza
												if($scope.presets && $scope.presets[0]) {
													$scope.presets[0].x = fileGridSize.w;
													$scope.presets[0].y = newMaxH;
													$scope.presets[0].z = fileGridSize.h;
												}
												showLargerPlane(fileGridSize);
												toastr.success(ScholastiCADI18n.t("import.workplaneAdjust.updated", { width: fileGridSize.w, depth: fileGridSize.h }));
											} else {
												toastr.warning(ScholastiCADI18n.t("import.workplaneAdjust.notUpdated"));
											}
										}
									}

									publishSPJProject(preparedProject);
									$scope.projectJournalEntries = importedJournalEntries;
									$scope.modelerSettings.projectName = (file.fileName || "").replace(/\.spj$/i, "");

									publishBackgrounds(backgrounds);
									markOpenedProject();
									
									if(journalImportSucceeded){
										resetRuntimeForProjectBoundary();
									}
									$scope.importingSPJ = false;
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.render();
								}catch(err){
									$scope.importingSPJ = false;
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.render();
									$timeout(function(){
										alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix")+err+ScholastiCADI18n.t("file.error.importErrorSuffix"));
									},1);
								}
	      					};
	      					
	      					// Se il file è già testo (caricato localmente), processalo direttamente
	      					// Controlla se è testo oppure se file.file è una stringa che sembra JSON (non un URL)
	      					if(file.isText && typeof file.file === 'string'){
	      						// È testo JSON caricato localmente
	      						processSPJ(file.file);
	      					} else if(file.file instanceof File || file.file instanceof Blob){
	      						// Se è un oggetto File o Blob, leggilo come testo
	      						var reader = new FileReader();
	      						reader.onload = function(e) {
	      							processSPJ(e.target.result);
	      						};
	      						reader.onerror = function(e) {
	      							$scope.importingSPJ = false;
	      							$rootScope.$broadcast("$$rebind::overlaysBurp");
	      							$scope.render();
	      							$timeout(function(){
									alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix") + ScholastiCADI18n.t("file.error.importReadFailure") + ScholastiCADI18n.t("file.error.importErrorSuffix"));
	      							},1);
	      						};
	      						reader.readAsText(file.file);
	      					} else if(typeof file.file === 'string'){
	      						// Se è una stringa, controlla se sembra JSON o un URL
	      						var trimmed = file.file.trim();
	      						// Se inizia con [ o { è probabilmente JSON, altrimenti è un URL/path
	      						if(trimmed.indexOf('[') === 0 || trimmed.indexOf('{') === 0){
	      							// È JSON diretto
	      							processSPJ(file.file);
	      						} else {
	      							// Altrimenti è un URL/path, usa FileLoader
	      							var loader = new THREE.FileLoader( THREE.DefaultLoadingManager );
									loader.load( file.file, processSPJ);
	      						}
	      					} else {
	      						// Se non è una stringa né un File, mostra errore
	      						$scope.importingSPJ = false;
	      						$rootScope.$broadcast("$$rebind::overlaysBurp");
	      						$scope.render();
	      						$timeout(function(){
								alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix") + ScholastiCADI18n.t("file.error.importUnsupportedType") + ScholastiCADI18n.t("file.error.importErrorSuffix"));
	      						},1);
	      					}
	      					break;

	      				case "svg":
	      					$scope.importingSVG = true;
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");
	      					
	      					$timeout(function(){
	      						var loader = new THREE.SVGLoader();
	      						var blobUrlToCleanup = null;
	      						
	      						// Se è un blob URL creato localmente, ricordalo per pulirlo dopo
	      						if(file.isBlobUrl){
	      							blobUrlToCleanup = file.file;
	      						}

	      						loader.load( file.file, function ( text ) {
	      							var svgElement = text;
	      							if(typeof svgElement === "string"){
	      								var parser = new DOMParser();
	      								var doc = parser.parseFromString(svgElement, 'image/svg+xml');
	      								svgElement = doc.documentElement;
	      							}

	      							if($scope.importSvgElement){
	      								var svgOptions = file.svgOptions || {};
	      								var svgMeta = file.svgMeta || null;
	      								var scaleX = 1;
	      								var scaleY = 1;
	      								if(svgOptions.scaleMode === "percent" && svgOptions.scalePercent){
	      									scaleX = parseFloat(svgOptions.scalePercent) / 100;
	      									scaleY = scaleX;
	      								}else if(svgOptions.scaleMode === "width" && svgMeta && svgMeta.width){
	      									scaleX = parseFloat(svgOptions.targetWidth) / svgMeta.width;
	      									scaleY = svgOptions.maintainAspectRatio ? scaleX : 1;
	      								}else if(svgOptions.scaleMode === "height" && svgMeta && svgMeta.height){
	      									scaleY = parseFloat(svgOptions.targetHeight) / svgMeta.height;
	      									scaleX = svgOptions.maintainAspectRatio ? scaleY : 1;
	      								}
	      								if(!isFinite(scaleX) || scaleX <= 0){
	      									scaleX = 1;
	      								}
	      								if(!isFinite(scaleY) || scaleY <= 0){
	      									scaleY = 1;
	      								}
	      								$scope.importSvgElement(svgElement, {
	      									scale: 8,
	      									scaleX: scaleX,
	      									scaleY: scaleY,
	      									simplify: 0.01,
	      									amount: svgOptions.extrude || 10,
	      									stencil: !!svgOptions.stencil,
	      									minLoopArea: svgOptions.minLoopArea
	      								});
	      							}

									// Pulisci il blob URL se è stato creato localmente
									if(blobUrlToCleanup){
										URL.revokeObjectURL(blobUrlToCleanup);
									}

									$scope.importingSVG = false;
									$timeout(function(){

									},2000);
									$rootScope.$broadcast("$$rebind::overlaysBurp");
								});
	      					}, 100);
	      					break;
	      			}

		      		
			    		  	
			    	if(isTouch){
				    	window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
						window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
			    	}else{
				    	window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
				    	window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
			    	}	
	      			window.addEventListener( 'keydown', $scope.onKeyDown, false );
		  			window.addEventListener( 'keyup', $scope.onKeyUp, false );
		  		},1000);
	  			//$scope.render();
    		}, 
    		function() {
	    		if(isTouch){
			    	window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
					window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
		    	}else{
			    	window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
			    	window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
		    	}	
	    		window.addEventListener( 'keydown', $scope.onKeyDown, false );
				window.addEventListener( 'keyup', $scope.onKeyUp, false );
    		}
		);
	}

	// History is session-local. Keep the final drawing meshes alongside the
	// recipe records used by the project loader, without changing the SPJ format.
	var drawingGeometryByHistoryRecord = new WeakMap();

	var drawingGeometryMetadata = [
		"parameters", "slicesSources", "curvePoints", "splineVertices",
		"splineClosedPath", "splineRecipe", "shapeCenter", "directionSources", "extrudeSettings",
		"shapeSources", "drawAreaSizes", "curveType", "twist", "bend", "taper",
		"roundSize", "roundPrecision", "hole", "booled", "_handDrawnLathe", "latheRecipe", "latheSource", "freehandRecipe"
	];

	function cloneDrawingGeometry(source){
		var geometry = source.clone();
		Object.setPrototypeOf(geometry, Object.getPrototypeOf(source));
		geometry.type = source.type;
		drawingGeometryMetadata.forEach(function(key){
			if(source[key] !== undefined) geometry[key] = _.cloneDeep(source[key]);
		});
		return geometry;
	}

	function historyGeometryListsMatch(left, right, equal){
		if(left.length !== right.length) return false;
		for(var i = 0; i < left.length; i++){
			if(!equal(left[i], right[i])) return false;
		}
		return true;
	}

	function historyGeometryVectorsMatch(left, right){
		return left.x === right.x && left.y === right.y &&
			left.z === right.z && left.w === right.w;
	}

	function historyGeometryColorsMatch(left, right){
		return left.r === right.r && left.g === right.g && left.b === right.b;
	}

	function historyGeometryFacesMatch(left, right){
		return left.a === right.a && left.b === right.b && left.c === right.c &&
			left.materialIndex === right.materialIndex &&
			historyGeometryVectorsMatch(left.normal, right.normal) &&
			historyGeometryColorsMatch(left.color, right.color) &&
			historyGeometryListsMatch(left.vertexNormals, right.vertexNormals, historyGeometryVectorsMatch) &&
			historyGeometryListsMatch(left.vertexColors, right.vertexColors, historyGeometryColorsMatch);
	}

	function historyDrawingMetadataMatches(left, right, ancestors){
		if(Object.is(left, right)) return true;
		if(!left || !right || typeof left !== "object" || typeof right !== "object") return false;
		// cloneDeep copies the own data of recipe objects, including Three.js
		// points and paths whose prototype may be flattened by the clone.
		var tag = Object.prototype.toString.call(left);
		if(tag !== Object.prototype.toString.call(right)) return false;
		if(tag !== "[object Object]" && tag !== "[object Array]") return _.isEqual(left, right);
		if(Array.isArray(left) && left.length !== right.length) return false;
		if(ancestors.has(left)) return ancestors.get(left) === right;
		var keys = Object.keys(left);
		if(keys.length !== Object.keys(right).length) return false;
		ancestors.set(left, right);
		var equal = keys.every(function(key){
			return Object.prototype.hasOwnProperty.call(right, key) &&
				historyDrawingMetadataMatches(left[key], right[key], ancestors);
		});
		ancestors.delete(left);
		return equal;
	}

	function drawingGeometryMatchesHistory(source, saved){
		// Match the state copied by Geometry.copy and cloneDrawingGeometry.
		// Renderer update flags are transient and the restored mesh has fresh caches.
		return source.type === saved.type && source.name === saved.name &&
			Object.getPrototypeOf(source) === Object.getPrototypeOf(saved) &&
			historyGeometryListsMatch(source.vertices, saved.vertices, historyGeometryVectorsMatch) &&
			historyGeometryListsMatch(source.faces, saved.faces, historyGeometryFacesMatch) &&
			historyGeometryListsMatch(source.colors, saved.colors, historyGeometryColorsMatch) &&
			historyGeometryListsMatch(source.faceVertexUvs, saved.faceVertexUvs, function(left, right){
				return historyGeometryListsMatch(left, right, function(leftFace, rightFace){
					return historyGeometryListsMatch(leftFace, rightFace, historyGeometryVectorsMatch);
				});
			}) &&
			["morphTargets", "morphNormals", "skinWeights", "skinIndices", "lineDistances", "boundingBox", "boundingSphere"]
				.every(function(key){ return _.isEqual(source[key], saved[key]); }) &&
			drawingGeometryMetadata.every(function(key){
				return Object.is(source[key], saved[key]) ||
					historyDrawingMetadataMatches(source[key], saved[key], new Map());
			});
	}

	function historyDrawingRecordsByName(state){
		var records = new Map();
		(state || []).forEach(function(record){
			if(drawingGeometryByHistoryRecord.has(record)) records.set(record.object.name, record);
		});
		return records;
	}

	function captureDrawingGeometryForHistory(record, root, previousRecord){
		var geometries = new Map();
		var previousGeometries = previousRecord && drawingGeometryByHistoryRecord.get(previousRecord);
		function capture(node, object, previousNode){
			if(!node || !object) return;
			var geometry = object.geometry;
			if(node.geometry && geometry && !geometries.has(node.geometry) &&
				(geometry.type === "LatheGeometry" || geometry.type === "FreehandGeometry" ||
				((geometry.type === "ExtrudeGeometry" || geometry.type === "Geometry") && geometry.splineVertices) ||
				geometry._handDrawnLathe)){
				var saved = previousNode && previousGeometries.get(previousNode.geometry);
				// Only the snapshot owns this copy. Restoration always clones it.
				geometries.set(node.geometry, saved && drawingGeometryMatchesHistory(geometry, saved)
					? saved : cloneDrawingGeometry(geometry));
			}
			// The serialized Object3D tree preserves the live child order.
			(node.children || []).forEach(function(child, index){
				capture(child, object.children[index], previousNode && previousNode.children && previousNode.children[index]);
			});
		}
		capture(record.object, root, previousRecord && previousRecord.object);
		if(geometries.size) drawingGeometryByHistoryRecord.set(record, geometries);
	}

	function cloneHistorySnapshot(toSave){
		var snapshot = JSON.parse(JSON.stringify(toSave));
		if(typeof ScholastiCADExactPoseCheckpoint !== 'undefined')ScholastiCADExactPoseCheckpoint.copyRecords(toSave,snapshot);
		toSave.forEach(function(record, index){
			var geometry = drawingGeometryByHistoryRecord.get(record);
			if(geometry) drawingGeometryByHistoryRecord.set(snapshot[index], geometry);
		});
		return snapshot;
	}

	function cloneHistoryLoadRecord(record){
		// ObjectLoader reconstructs these buffers into new vertices, faces and
		// attributes. Keep the large inputs read-only during this decode only.
		var meshInputs = new Set();
		(record.geometries || []).forEach(function(geometry){
			if(geometry.type === "BooledGeometry" && geometry.customGeometryAttributes){
				meshInputs.add(geometry.customGeometryAttributes);
			}
			if(geometry.data && (geometry.type === "Geometry" || geometry.type === "ImportedGeometry" ||
				geometry.type === "BooledGeometry" || geometry.type === "BlocklyGeometry")){
				["vertices", "faces", "normals", "colors", "uvs"].forEach(function(key){
					if(Array.isArray(geometry.data[key])) meshInputs.add(geometry.data[key]);
				});
			}
		});
		// Loader fixups and editable metadata work on this private record.
		return _.cloneDeep(record, function(value){
			if(meshInputs.has(value)) return value;
		});
	}

	//aggiorna la storia
	$scope.initHistory = function(force, preparedExactState, options){
		if(preparingSPJ){ return; }
		var history = $scope.history;
		var recordSnapshot=function(toSave){
			var snapshot = cloneHistorySnapshot(toSave);
			// Prepare the complete snapshot before replacing an abandoned redo branch.
			var insertAt = Math.min(history.actualState + 1, history.states.length);
			history.states.splice(insertAt, history.states.length - insertAt, snapshot);
			history.actualState = insertAt;
			$scope.$broadcast("$$rebind::historyBurp");
		};
		if(typeof preparedExactState !== 'undefined'){
			if(!ScholastiCADGeometryAuthority.enabled()){
				var error=new Error('Prepared exact History state requires the developer flag.');error.code='EXACT_AUTHORITY_DISABLED';throw error;
			}
			// Already serialized by getMeshesForSave. Avoid a deferred half-publication.
			var sceneRoots = new Map($scope.sceneObjects.map(function(object){ return [object.name, object]; }));
			var previousDrawingRecords = historyDrawingRecordsByName(history.states[history.actualState]);
			preparedExactState.forEach(function(record){
				captureDrawingGeometryForHistory(record, sceneRoots.get(record.object.name), previousDrawingRecords.get(record.object.name));
			});
			recordSnapshot(preparedExactState);
		}else if(options && options.commitImmediately === true){
			// Record a completed scene operation in the same task as publication.
			recordSnapshot($scope.getMeshesForSave(false, true, history.states[history.actualState]));
		}else{
			$timeout(function(){
				// Project replacement installs a different History.
				if($scope.history === history){
					recordSnapshot($scope.getMeshesForSave(false, true, history.states[history.actualState]));
				}
			},10);
		}
		
		if(typeof(force) == "undefined"){
			$scope.notSaved = true;
			$scope.$broadcast("$$rebind::historyBurp");
		}
		
	}

	$scope.isAnonymous = function(){
		return userInfos.id == -1;
	}
	
	//controlla se una mesh è figlia di una mesh risultato di operzioni booleane
	$scope.isChildOfBooled = function(object){
		if(!object || !$scope.isDefined(object.parent)){
			return false;
		}
		return (
			($scope.isDefined(object.parent.geometry) && object.parent.geometry.type == "BooledGeometry") ||
			($scope.isDefined(object.parent.geometry) && object.parent.geometry.type == "ConvexGeometry")
		);
	}

	$scope.resolveSelectableObject = function(object){
		if(!object){
			return null;
		}

		var resolved = object;
		while(
			resolved.parent &&
			resolved.parent.type !== "Scene" &&
			resolved.parent.type !== "SelectionGroup" &&
			$scope.isDefined(resolved.parent.geometry) &&
			(
				resolved.parent.geometry.type == "BooledGeometry" ||
				resolved.parent.geometry.type == "ConvexGeometry"
			)
		){
			resolved = resolved.parent;
		}

		return resolved;
	}
	
	//controlla se qualcosa è definito o no
	$scope.isDefined = function(some){
		return ((typeof(some) != "undefined") && (some != null));
	}
	
	$scope.dbgTransform = function(tag, obj) {
		if(!obj) {
			console.log(tag + " - obj nullo");
			return;
		}
		obj.updateMatrixWorld(true);
		var localCenter = null;
		if(obj.geometry) {
			if(!obj.geometry.boundingBox) {
				obj.geometry.computeBoundingBox();
			}
			if(obj.geometry.boundingBox) {
				localCenter = new THREE.Vector3();
				obj.geometry.boundingBox.getCenter(localCenter);
			}
		}
		var worldBox = new THREE.Box3().setFromObject(obj);
		var worldCenter = new THREE.Vector3();
		if(!worldBox.isEmpty()) {
			worldBox.getCenter(worldCenter);
		}
		console.log(tag, {
			name: obj.name,
			position: obj.position ? obj.position.clone() : null,
			rotation: obj.rotation ? obj.rotation.clone() : null,
			scale: obj.scale ? obj.scale.clone() : null,
			matrix: obj.matrix ? obj.matrix.clone() : null,
			matrixWorld: obj.matrixWorld ? obj.matrixWorld.clone() : null,
			localCenter: localCenter,
			worldCenter: worldBox.isEmpty() ? null : worldCenter,
			rawTransform: obj.rawTransform || null,
			transformationsCount: obj.transformations ? obj.transformations.length : 0,
			isometrieMerge: !!obj._isometrieMerge,
			isometrieWorldMatrix: !!obj._isometrieWorldMatrix
		});
	};
	
	//controlla se il sistema operativo è IOS
	$scope.isIos = function(){
		return (
			$("html").hasClass("ipad") ||
			$("html").hasClass("ipod") ||
			$("html").hasClass("iphone")
		);
	}
	
	//controlla se la mesh è un modifier
	$scope.isModifier = function(object){
		return (object && object.geometry && object.geometry.type == "ModifierGeometry");
	}
	
	//controllo se un indirizzo è raggiungibile
	// DISABILITATO per uso locale - non fa chiamate HTTP
	$scope.isReachable = function(ip){
		// Imposta sempre come non disponibile per uso locale
		$scope.in3DireAvailable = false;
		// Non esegue alcuna chiamata HTTP - funzione disabilitata
		return;
	}
	
	//controlla se la mesh è booleana e se si può separare nelle mesh originali
	$scope.isUnbooleanable = function(){
		return (
			$scope.selectedObjects.length == 1 &&
			$scope.selectedObjects[0] &&
			$scope.selectedObjects[0].geometry &&
			$scope.selectedObjects[0].geometry.type == "BooledGeometry" &&
			$scope.selectedObjects[0].geometry.mode != "none" && 
			$scope.selectedObjects[0].children &&
			$scope.selectedObjects[0].children.length > 0
		);
	}
	
	//carica un oggetto salvato
	// Decode through the existing loader in private registries before replacing a project.
	var preparingSPJ = false;
	function prepareSPJObjects(objects){
		var saved = {};
		var keys = ["scene", "sceneObjects", "selectedObjects", "selectionGroup", "projections", "wireframes", "outlines", "replicas", "hammeredObjects", "meshesIndex"];
		keys.forEach(function(key){ saved[key] = $scope[key]; });
		var savedNames = reservedMeshNames;
		var savedRender = $scope.render;
		var savedTransformerObject = $scope.transformer.object;
		var savedMode = $scope.transformer.getMode();
		var privateScene = new THREE.Scene();
		var privateSelection = new THREE.SelectionGroup();
		var prepared;
		privateScene.add(privateSelection);
		try{
			preparingSPJ = true;
			$scope.scene = privateScene;
			$scope.sceneObjects = [];
			$scope.selectedObjects = [];
			$scope.selectionGroup = privateSelection;
			$scope.projections = {};
			$scope.wireframes = {};
			$scope.outlines = {};
			$scope.replicas = {};
			$scope.hammeredObjects = {};
			reservedMeshNames = new Set(savedNames);
			$scope.render = function(){};
			$scope.reserveObjectNames(objects);
			objects.forEach(function(obj){
				// Assicurati che transformations sia sempre un array (non undefined)
				if(!obj.transformations || !Array.isArray(obj.transformations)){
					obj.transformations = [];
				}
				if(!obj.object.transformations || !Array.isArray(obj.object.transformations)){
					obj.object.transformations = [];
				}

				// Assicurati che le proprietà ExtrudeGeometry non siano null se presenti
				if(obj.geometries && obj.geometries[0] && obj.geometries[0].type == "ExtrudeGeometry"){
					if(obj.hasOwnProperty("shapeSources") && obj.shapeSources === null){
						delete obj.shapeSources;
					}
					if(obj.hasOwnProperty("directionSources") && obj.directionSources === null){
						delete obj.directionSources;
					}
					if(obj.hasOwnProperty("slicesSources") && obj.slicesSources === null){
						delete obj.slicesSources;
					}
					if(obj.hasOwnProperty("drawAreaSizes") && obj.drawAreaSizes === null){
						delete obj.drawAreaSizes;
					}
					if(obj.hasOwnProperty("curveType") && obj.curveType === null){
						delete obj.curveType;
					}
				}

				obj.object.name = "";

				$scope.loadObject(obj);
			});
			privateSelection.flush();
			// A serialization failure must leave the open project and its History intact.
			var historySnapshot = cloneHistorySnapshot($scope.getMeshesForSave(false, true));
			prepared = {
				historySnapshot: historySnapshot,
				nodes: privateScene.children.filter(function(node){ return node !== privateSelection; }),
				objects: $scope.sceneObjects,
				projections: $scope.projections,
				wireframes: $scope.wireframes,
				outlines: $scope.outlines,
				replicas: $scope.replicas,
				hammeredObjects: $scope.hammeredObjects,
				meshesIndex: $scope.meshesIndex,
				names: reservedMeshNames
			};
			return prepared;
		}finally{
			if(!prepared) Object.keys($scope.outlines).forEach(function(name){ removeObjectOutline(name); });
			keys.forEach(function(key){ $scope[key] = saved[key]; });
			reservedMeshNames = savedNames;
			$scope.render = savedRender;
			$scope.transformer.detach();
			$scope.transformer.setMode(savedMode);
			if(savedTransformerObject) $scope.transformer.attach(savedTransformerObject);
			$scope.ruler.setObj(saved.selectedObjects.length ? saved.selectionGroup : null);
			preparingSPJ = false;
			privateSelection.geometry.dispose();
			privateSelection.material.dispose();
		}
	}

	function publishSPJProject(prepared){
        window.ScholastiCADSetSquareWorker?.invalidateCSG();
		$scope.deselectAll();
		$scope.sceneObjects.slice().forEach(function(object){ $scope.deleteObject(object); });
		prepared.nodes.forEach(function(node){ $scope.scene.add(node); });
		$scope.sceneObjects = prepared.objects;
		$scope.projections = prepared.projections;
		$scope.wireframes = prepared.wireframes;
		$scope.outlines = prepared.outlines;
		$scope.replicas = prepared.replicas;
		$scope.hammeredObjects = prepared.hammeredObjects;
		$scope.meshesIndex = prepared.meshesIndex;
		reservedMeshNames = prepared.names;
		$scope.history = { actualState: 0, states: [prepared.historySnapshot] };
		$scope.notSaved = false;
		$scope.$broadcast("$$rebind::historyBurp");
	}

	// Use a common empty value so deleting the last saved item counts, but adding and removing it on a blank plane does not.
	function projectParts(preset, journalEntries){
		var images = $scope.backgroundImages || {};
		journalEntries = journalEntries || $scope.projectJournalEntries;
		return [
			$scope.sceneObjects.length ? $scope.history.states[$scope.history.actualState] : null,
			journalEntries.length ? journalEntries : null,
			preset ? preset.x : $scope.gridSize.w,
			preset ? preset.z : $scope.gridSize.h,
			preset ? preset.y : $scope.maxPlaneHeight,
			images.horizontal || null,
			images.vertical || null,
			// The original size is noted by the CAD when the image arrives: it is not an edit.
			images.horizontal || images.vertical ? JSON.stringify($scope.imageSettings, function(key, value){ return key === 'originalGridSize' ? undefined : value; }) : null
		];
	}
	// On startup and project replacement Angular applies the selected preset on the next digest.
	var partsOnFile;
	function markOpenedProject(){
		partsOnFile = projectParts($scope.modelerSettings.selected_preset);
	}
	markOpenedProject();
	$scope.markProjectOnFile = function(){ partsOnFile = projectParts(); };
	// notSaved cannot tell: it stays true after a save.
	$scope.hasWorkNotOnFile = function(){
		return projectParts().some(function(part, index){ return part !== partsOnFile[index]; });
	};

	// The backgrounds belong to the project: those of the one before leave with it.
	function publishBackgrounds(backgrounds){
		var defaults = function(){ return { maintainAspectRatio: true, anchor: 'center', opacity: 50 }; };
		window.removeBackgroundImagePlane($scope, 'imagePlane');
		window.removeBackgroundImagePlane($scope, 'verticalImagePlane');
		$scope.imagePreviews = null;
		$scope.backgroundImages = backgrounds && {
			horizontal: backgrounds.horizontal || null,
			vertical: backgrounds.vertical || null
		};
		$scope.imageSettings = backgrounds && {
			horizontal: backgrounds.imageSettings?.horizontal || defaults(),
			vertical: backgrounds.imageSettings?.vertical || defaults()
		};
		if(!backgrounds) return;
		// At startup the planes may not be ready yet.
		$timeout(function(){
			var images = $scope.backgroundImages || {}, settings = $scope.imageSettings || {};
			if(images.horizontal) window.applyTextureToHorizontalPlane($scope.plane2, images.horizontal, $scope.gridSize, $scope, settings.horizontal);
			if(images.vertical) window.applyTextureToVerticalPlane($scope.maxHeightPlane, images.vertical, $scope, settings.vertical);
			$scope.render();
		}, 100);
	}

	$scope.loadObject = function(obj, historyRecord){
		var drawingGeometry = drawingGeometryByHistoryRecord.get(historyRecord || obj);
		var preserveDrawingSnapshot = !!(drawingGeometry && obj.object && drawingGeometry.has(obj.object.geometry));
		var preserveFinalDrawing = !!THREE.ObjectLoader.findFinalSplineGeometry(obj) ||
			!!(obj.object && (obj.geometries || []).some(function(record){
				return record.uuid === obj.object.geometry && THREE.ObjectLoader.isFinalDrawingRecord(record);
			}));
		// A baked drawing also owns its saved pose. The synthetic selection pass
		// would ground the mesh and could change that pose after decoding.
		var preserveDrawingMesh = preserveDrawingSnapshot || preserveFinalDrawing;
		var decodeSetSquareRecipe = THREE.ScholastiCADDecodeSetSquareRecipe;
		var serializedSetSquare = obj.simpleSetSquareParams || (obj.geometries || []).some(function(g){
			return decodeSetSquareRecipe(g) !== g;
		}) || (obj.object && typeof obj.object.geometry === "object" &&
			decodeSetSquareRecipe(obj.object.geometry) !== obj.object.geometry);
		if(serializedSetSquare){
			// This is a serialized recipe, not a scene object. All loader fixups
			// below operate on a private decode tree, including Boolean children.
			obj = JSON.parse(JSON.stringify(obj));
			if(Array.isArray(obj.geometries)) obj.geometries = obj.geometries.map(decodeSetSquareRecipe);
			if(obj.object && typeof obj.object.geometry === "object") obj.object.geometry = decodeSetSquareRecipe(obj.object.geometry);
		}
		// Parser aliases are temporary. History can reuse the original records.
		var requiresParserAlias = function(record){
			return record && (record.type === "PrismapoligonaleGeometry" ||
				record.type === "ScholafabraLogoGeometry" || record.type === "SimpleRulerGeometry");
		};
		if((obj.geometries || []).some(requiresParserAlias) ||
			(obj.object && requiresParserAlias(obj.object.geometry))){
			obj = Object.assign({}, obj);
			if(Array.isArray(obj.geometries)) obj.geometries = obj.geometries.map(function(g){ return Object.assign({}, g); });
			if(obj.object){
				obj.object = Object.assign({}, obj.object);
				if(obj.object.geometry && typeof obj.object.geometry === "object") obj.object.geometry = Object.assign({}, obj.object.geometry);
			}
		}

		var loader = new THREE.ObjectLoader();
		var serializedObjectBranch = obj.object || null;
		var originalHex = obj.originalHex !== undefined ? obj.originalHex : (serializedObjectBranch ? serializedObjectBranch.originalHex : null);
		var replicaOf = null;
		var replicaMaster = null;
		var replicaCoords = null;
		var twist = null;
		var bend = null;
		var taper = null;

		//var initialTransformations = null;
		
		if(obj.hasOwnProperty("replicaOf")){
			// Le repliche vengono gestite dal master, skip
			return;
		}

		if(obj.hasOwnProperty("replicaCoords")){
			replicaCoords = obj.replicaCoords;
		}

		if(obj.hasOwnProperty("replicaMaster")){
			replicaMaster = obj.replicaMaster;
		}

		if(obj.hasOwnProperty("twist")){
			twist = obj.twist;
		}

		if(obj.hasOwnProperty("bend")){
			bend = obj.bend;
		}

		if(obj.hasOwnProperty("taper")){
			taper = obj.taper;
		}

		// Parametri spline (tracciato a punti)
		var splineVertices = null;
		var splineClosedPath = false;
		var splineSource = obj.hasOwnProperty("splineVertices") ? obj : (serializedObjectBranch || {});
		if(splineSource.hasOwnProperty("splineVertices")){
			splineVertices = superClone(splineSource.splineVertices);
		}
		if(splineSource.hasOwnProperty("splineClosedPath")){
			splineClosedPath = splineSource.splineClosedPath;
		}

		var rawTransformSource = (obj.rawTransform && obj.rawTransform.rotation && obj.rawTransform.scale && obj.rawTransform.translation)
			? obj.rawTransform
			: ((serializedObjectBranch && serializedObjectBranch.rawTransform && serializedObjectBranch.rawTransform.rotation && serializedObjectBranch.rawTransform.scale && serializedObjectBranch.rawTransform.translation)
				? serializedObjectBranch.rawTransform
				: null);
		var preserveSerializedLocalFrame = obj._preserveSerializedLocalFrame === true ||
			(serializedObjectBranch && serializedObjectBranch._preserveSerializedLocalFrame === true);
		var rawTransform = null;
		if(rawTransformSource){
			rawTransform = {
				"rotation" 			: new THREE.Euler(rawTransformSource.rotation._x,rawTransformSource.rotation._y,rawTransformSource.rotation._z,
					preserveDrawingMesh && rawTransformSource.rotation._order || "XYZ"),
				"scale" 			: new THREE.Vector3(rawTransformSource.scale.x,rawTransformSource.scale.y,rawTransformSource.scale.z),
				"translation"		: new THREE.Vector3(rawTransformSource.translation.x,rawTransformSource.translation.y,rawTransformSource.translation.z),
			};
		}else{
			// Fallback per file SPJ/oggetti che non hanno rawTransform
			var fallbackPos = new THREE.Vector3();
			var fallbackQuat = new THREE.Quaternion();
			var fallbackScale = new THREE.Vector3(1,1,1);
			if(obj.object && Array.isArray(obj.object.matrix)){
				var m = new THREE.Matrix4();
				m.fromArray(obj.object.matrix);
				m.decompose(fallbackPos, fallbackQuat, fallbackScale);
			}else if(obj.object){
				if(obj.object.position){
					fallbackPos.set(obj.object.position[0] || 0, obj.object.position[1] || 0, obj.object.position[2] || 0);
				}
				if(obj.object.scale){
					fallbackScale.set(obj.object.scale[0] || 1, obj.object.scale[1] || 1, obj.object.scale[2] || 1);
				}
				if(obj.object.rotation){
					var rot = obj.object.rotation;
					var e = new THREE.Euler(rot[0] || 0, rot[1] || 0, rot[2] || 0, "XYZ");
					fallbackQuat.setFromEuler(e);
				}
			}
			rawTransform = {
				"rotation" 			: new THREE.Euler().setFromQuaternion(fallbackQuat, "XYZ"),
				"scale" 			: fallbackScale,
				"translation"		: fallbackPos
			};
		}
		
		if(typeof(originalHex) == "number"){
			var shiftColor = new THREE.Color().setHex(obj.originalHex);	
		} else if(originalHex && typeof originalHex === 'object'){
			if(originalHex.hasOwnProperty('r') && originalHex.hasOwnProperty('g') && originalHex.hasOwnProperty('b')){
				// Se originalHex è un oggetto con proprietà r, g, b (serializzato da THREE.Color.toJSON())
				var shiftColor = new THREE.Color(originalHex.r, originalHex.g, originalHex.b);
			} else if(typeof originalHex.clone === 'function'){
				// Se è già un oggetto THREE.Color
				var shiftColor = originalHex.clone();
			} else {
				// Fallback: crea un colore di default
				var shiftColor = new THREE.Color(0x808080);
			}
		} else {
			// Fallback: crea un colore di default
			var shiftColor = new THREE.Color(0x808080);
		}	

		var serializedObj = obj;
		var hole = obj.hole !== undefined ? obj.hole : !!(serializedObjectBranch && serializedObjectBranch.hole);
		
		// The geometry table includes operands. Only the referenced root record
		// can authorize a parametric replacement of the object being loaded.
		var geometryReference = obj.object && obj.object.geometry;
		var geometryRecords = obj.geometries || [];
		var rootGeometry = typeof geometryReference === "string" ? geometryRecords.find(function(record){
			return record.uuid === geometryReference;
		}) : geometryReference;
		var rootGeometryType = rootGeometry && rootGeometry.type;
		// Older standalone records can identify the primitive through root metadata.
		var hasGenericRootType = !rootGeometryType || rootGeometryType === "Geometry";
		var isPrismapoligonale = rootGeometryType === "PrismapoligonaleGeometry" ||
			((hasGenericRootType || rootGeometryType === "CylinderGeometry") &&
				((obj.object && obj.object.customGeometryType === "PrismapoligonaleGeometry") ||
					obj.customGeometryType === "PrismapoligonaleGeometry"));
		var prismapoligonaleParams = isPrismapoligonale && (
			(obj.object && obj.object.prismapoligonaleParams) || obj.prismapoligonaleParams ||
			(rootGeometry && rootGeometry.parameters));

		var isScholafabra = rootGeometryType === "ScholafabraLogoGeometry" ||
			(hasGenericRootType && !!obj.scholafabraParams);
		var scholafabraParams = isScholafabra && (obj.scholafabraParams || (rootGeometry && rootGeometry.parameters));
		// Historical logo snapshots also contain baked coordinates without the explicit marker.
		var preserveLogoSnapshot = isScholafabra && (obj.scholafabraGeometryRepresentation === "final" ||
			(rootGeometry && rootGeometry.data && Array.isArray(rootGeometry.data.vertices)));

		// The optional historical Boolean body is a derived cache. The saved
		// logo mesh is enough to rebuild it lazily if used as an operand.
		if(Object.prototype.hasOwnProperty.call(obj, "scholafabraBooleanBody")){
			delete obj.scholafabraBooleanBody;
		}

		// ObjectLoader needs aliases for the whole tree. This does not classify the root.
		var normalizeParserType = function(record){
			if(!record) return;
			if(record.type === "PrismapoligonaleGeometry") record.type = "CylinderGeometry";
			if(record.type === "ScholafabraLogoGeometry") record.type = "Geometry";
		};
		geometryRecords.forEach(normalizeParserType);
		if(typeof geometryReference === "object") normalizeParserType(geometryReference);

		var simpleRulerParams = null;
		var isSimpleRuler = rootGeometryType === "SimpleRulerGeometry";
		var getSimpleRulerParamsFromGeom = function(geom){
			if(!geom){
				return null;
			}
			if(geom.parameters){
				return geom.parameters;
			}
			// Nei JSON salvati, i parametri possono essere direttamente sul geometry
			if(geom.length !== undefined || geom.width !== undefined || geom.height !== undefined){
				return {
					length: geom.length,
					width: geom.width,
					height: geom.height,
					units: geom.units,
					showNumbers: geom.showNumbers,
					reversed: geom.reversed,
					roundCorners: geom.roundCorners,
					negativeMarks: geom.negativeMarks,
					tickWidth: geom.tickWidth
				};
			}
			return null;
		};
		if(isSimpleRuler){
			simpleRulerParams = getSimpleRulerParamsFromGeom(rootGeometry) || obj.simpleRulerParams;
			rootGeometry.type = "Geometry";
		}

		var simpleSetSquareParams = null;
		var isSimpleSetSquare = rootGeometryType === "SimpleSetSquareGeometry";
		var regeneratedSetSquareGeometryOnLoad = false;
		var getSetSquareParamsFromGeom = function(geom){
			if(!geom) return null;
			if(geom.parameters) return geom.parameters;
			if(geom.legA !== undefined || geom.legB !== undefined){
				return {
					legA: geom.legA,
					legB: geom.legB,
					thickness: geom.thickness,
					type: geom.type,
					withWindow: geom.withWindow,
					showNumbers: geom.showNumbers,
					negativeMarks: geom.negativeMarks,
					border: geom.border,
					tickWidth: geom.tickWidth,
					markDepth: geom.markDepth,
					markSide: geom.markSide,
					roundCorners: geom.roundCorners,
					mmTickExtra: geom.mmTickExtra
				};
			}
			return null;
		};
		if(isSimpleSetSquare){
			simpleSetSquareParams = getSetSquareParamsFromGeom(rootGeometry) || obj.simpleSetSquareParams;
			rootGeometry.type = "Geometry";
		}

		var toolSnapshots = new Map();
		var recordsById = new Map(geometryRecords.map(function(record){ return [record.uuid, record]; }));
		function collectToolSnapshots(node){
			if(!node) return;
			var record = recordsById.get(node.geometry);
			var type = node === obj.object ? rootGeometryType : node.geometryType || (record && record.type);
            var csgParams = node === obj.object ? simpleSetSquareParams : node.simpleSetSquareParams || (record && record.parameters);
            var isCSGSnapshot = type === "SimpleSetSquareGeometry" && csgParams && csgParams.setSquareGenerator === "csg-v1";
            if(isCSGSnapshot && !THREE.MeasurementCalibration.hasSnapshot(record)) throw new Error("SETSQUARE_CSG_SNAPSHOT_MISSING");
            if(THREE.MeasurementCalibration.isToolType(type) && (isCSGSnapshot || !(node.userData && node.userData.measurementCalibrated)) &&
				THREE.MeasurementCalibration.hasSnapshot(record)){
				toolSnapshots.set(record.uuid, {type: type, params: type === "SimpleRulerGeometry"
					? node.simpleRulerParams || (node === obj.object && simpleRulerParams)
					: isCSGSnapshot ? csgParams : node.simpleSetSquareParams || (node === obj.object && simpleSetSquareParams)});
			}
			(node.children || []).forEach(collectToolSnapshots);
		}
		collectToolSnapshots(obj.object);
		if(toolSnapshots.size){
			obj = Object.assign({}, obj, {geometries: geometryRecords.map(function(record){
				return toolSnapshots.has(record.uuid)
					? Object.assign({}, record, {type: "Geometry", modifierGeometryRepresentation: "final"})
					: record;
			})});
		}
		var keepToolSnapshot = toolSnapshots.has(geometryReference);
        if(simpleSetSquareParams?.setSquareGenerator === "csg-v1" && !keepToolSnapshot){
            throw new Error("SETSQUARE_CSG_SNAPSHOT_MISSING");
        }
		var canVerifyToolSnapshot = keepToolSnapshot && !(obj.transformations || []).length &&
			!(obj.object.transformations || []).length && !twist && !taper && !bend &&
			!obj.roundSize && !!(simpleRulerParams || simpleSetSquareParams) &&
			!(simpleSetSquareParams && (simpleSetSquareParams.canonicalDirectBeta || simpleSetSquareParams.setSquareGenerator === "csg-v1"));
		var preserveArchFrame = rootGeometryType === "ArchGeometry" && rootGeometry.archFrame !== undefined;
		var preserveLineFrame = rootGeometryType === "LineSolidGeometry" && rootGeometry.lineFrame !== undefined;
		var preserveLoadedMesh = preserveDrawingMesh || keepToolSnapshot || preserveArchFrame || preserveLineFrame ||
			!!(obj.object && obj.object.userData && obj.object.userData.freeMeasurementSolid && THREE.MeasurementCalibration.hasSnapshot(rootGeometry));

		var geometryLocalFrameRestoreSerializedEntry = obj;
		// Historical final snapshots already contain modifier output too. Preserve
		// their root frame instead of centering the deformed vertices a second time.
		var obj = loader.parse(obj, {
			restoreHistoryGeometry: drawingGeometry && function(uuid){
				var geometry = drawingGeometry.get(uuid);
				return geometry && cloneDrawingGeometry(geometry);
			},
			preserveModifierGeometryFrame: (isScholafabra || twist || taper || bend) && serializedObjectBranch
				? serializedObjectBranch.geometry : null
		});
		if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(obj)){
			// Restore external pose, without recenter/bake or modifier replay.
			if(obj.children.length || twist || taper || bend || replicaMaster){
				var exactLoadError=new Error('Exact object lifecycle operation is not supported yet.');exactLoadError.code='EXACT_OPERATION_UNSUPPORTED';throw exactLoadError;
			}
			obj.originalHex=shiftColor.clone();obj.hole=hole;
			$scope.addObject(obj,{translation:obj.position.clone(),rotation:obj.rotation.clone(),scale:obj.scale.clone()});
			if(typeof ScholastiCADExactPoseCheckpoint !== 'undefined')ScholastiCADExactPoseCheckpoint.restoreRecord(historyRecord || geometryLocalFrameRestoreSerializedEntry,obj);
			$rootScope.$broadcast('objectLoaded',{object:obj});
			return;
		}
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			var hasActiveExactChild=false;
			obj.traverse(function(child){if(child !== obj && ScholastiCADGeometryAuthority.isActive(child))hasActiveExactChild=true;});
			if(hasActiveExactChild)ScholastiCADGeometryAuthority.assertLegacyOperation([obj], 'Exact operand hierarchy loading');
		}
		obj.traverse(function(child){
			var snapshot = child.geometry && toolSnapshots.get(child.geometry.uuid);
			if(snapshot){
				child.geometry.type = snapshot.type;
				if(snapshot.params) child.geometry.parameters = angular.copy(snapshot.params);
				child.geometry._measurementSnapshot = true;
			}
		});
		hydrateBooledChildrenFromSerialized(obj, geometryLocalFrameRestoreSerializedEntry, drawingGeometry);
		if(!preserveLoadedMesh && THREE.ScholastiCADGeometryLocalFrameRestore && typeof THREE.ScholastiCADGeometryLocalFrameRestore.restoreIfObjectLoaderRecentered === "function"){
			obj._hist008GeometryFrameRestoreReport = THREE.ScholastiCADGeometryLocalFrameRestore.restoreIfObjectLoaderRecentered(geometryLocalFrameRestoreSerializedEntry, obj, { tolerance: 1e-5 });
		}
		if(preserveSerializedLocalFrame){
			obj._preserveSerializedLocalFrame = true;
		}

		obj.traverse(function(child){
			if((preserveLoadedMesh && child === obj) || (child.geometry && child.geometry._measurementSnapshot) ||
				THREE.ObjectLoader.isFinalLoadedDrawingMesh(child.geometry) ||
				(drawingGeometry && child.geometry && drawingGeometry.has(child.geometry.uuid))) return;
			if(child.geometry && child.geometry.faces && child.geometry.faces.length > 0){
				_.each(child.geometry.faces,function(face){
					//resetto le facce al colore originale
					face.color.setHex(0xffffff);
				});
			}
		});
		
		// Ricrea PrismapoligonaleGeometry se necessario
		if(isPrismapoligonale && obj.geometry){
			// Ricrea la geometria come CylinderGeometry con i parametri salvati
			var params = prismapoligonaleParams || obj.geometry.parameters || {
				radiusTop: 10,
				radiusBottom: 10,
				height: 20,
				radialSegments: 6,
				heightSegments: 1,
				openEnded: false,
				thetaStart: 0,
				thetaLength: Math.PI * 2
			};
			var newGeometry = new THREE.CylinderGeometry(
				params.radiusTop || params.radiusTop === 0 ? params.radiusTop : 10,
				params.radiusBottom || params.radiusBottom === 0 ? params.radiusBottom : 10,
				params.height || 20,
				params.radialSegments || 6,
				params.heightSegments || 1,
				params.openEnded || false,
				params.thetaStart || 0,
				params.thetaLength || Math.PI * 2
			);
			newGeometry.type = "PrismapoligonaleGeometry";
			newGeometry.computeFlatVertexNormals();
			
			// Sostituisci la geometria
			obj.geometry.dispose();
			obj.geometry = newGeometry;
		}
		
		// Ricrea ScholafabraLogoGeometry se necessario
		if(isScholafabra && obj.geometry && scholafabraParams){
			var params = scholafabraParams;
			var logoValue = function(key, fallback){ return params[key] !== undefined && params[key] !== null ? params[key] : fallback; };
			var newGeometry = new THREE.ScholafabraLogoGeometry(
				logoValue("size", 40),
				logoValue("height", 10),
				logoValue("segments", 10),
				logoValue("bevelEnabled", false),
				logoValue("bevelThickness", 0),
				logoValue("bevelSize", 0),
				logoValue("bevelSegments", 0),
				logoValue("heightSegments", 1),
				params.showPittogramma !== undefined ? params.showPittogramma : true,
				params.showLettering !== undefined ? params.showLettering : true,
				params.logoGenerator
			);
			if(preserveLogoSnapshot){
				newGeometry.copy(obj.geometry);
				// Historical saves may contain this auxiliary cache. The serialized
				// final Logo mesh is authoritative; rebuild the derivative only if a
				// later Boolean operand actually needs it.
			}
			newGeometry.type = "ScholafabraLogoGeometry";
			if(THREE.ScholafabraLogoGeometry.invalidateBooleanBody){
				THREE.ScholafabraLogoGeometry.invalidateBooleanBody(newGeometry);
			}
			newGeometry.computeFlatVertexNormals();

			// Sostituisci la geometria
			obj.geometry.dispose();
			obj.geometry = newGeometry;
		}

		// Ricrea SimpleRulerGeometry se necessario
		if(isSimpleRuler && obj.geometry && (!keepToolSnapshot || canVerifyToolSnapshot)){
			var params = simpleRulerParams || obj.geometry.parameters || {
				length: 100,
				width: 25,
				height: 2.5,
				units: 'centimeters',
				showNumbers: false,
				reversed: false,
				roundCorners: 0
			};

			var newGeometry;
			try {
				newGeometry = new THREE.SimpleRulerGeometry(
					params.length || 100,
					params.width || 25,
					params.height || 2.5,
					params.units || 'centimeters',
					params.showNumbers || false,
					params.reversed || false,
					params.roundCorners || 0,
					{
						negativeMarks: params.negativeMarks || false,
						tickWidth: params.tickWidth || 0.4,
						enableChamfer: params.enableChamfer || false,
						chamferDepth: params.chamferDepth || 3,
						negativeDepth: params.negativeDepth || 0.8,
						mmTickExtra: params.mmTickExtra || 0,
						baseWall: params.baseWall || 1
					}
				);
			} catch(error) {
				if(!keepToolSnapshot) throw error;
			}
			if(newGeometry) newGeometry.type = "SimpleRulerGeometry";

			// Verifica che la geometria abbia facce
			if(keepToolSnapshot){
				if(newGeometry && !THREE.MeasurementCalibration.hasNonUnitScale(obj.scale) &&
					THREE.MeasurementCalibration.matchesRecipe(obj.geometry, newGeometry)){
					obj.userData = Object.assign({}, obj.userData, {measurementCalibrated: true});
				}
				if(newGeometry) newGeometry.dispose();
			}else if(newGeometry.faces && newGeometry.faces.length > 0){
				newGeometry.computeBoundingBox();
				newGeometry.computeFlatVertexNormals();
				obj.geometry.dispose();
				obj.geometry = newGeometry;
			}
		}

		// Ricrea SimpleSetSquareGeometry se necessario
		if(isSimpleSetSquare && obj.geometry && (!keepToolSnapshot || canVerifyToolSnapshot)){
			var ssParams = simpleSetSquareParams || obj.geometry.parameters || {
				legA: 100,
				legB: 100,
				thickness: 3,
				type: 'isosceles',
				withWindow: true,
				showNumbers: false,
				negativeMarks: true
			};

			var newSetSquareGeom;
			try {
				newSetSquareGeom = new THREE.SimpleSetSquareGeometry(
					ssParams.legA || 100,
					ssParams.legB || 100,
					ssParams.thickness || 3,
					ssParams.type || 'isosceles',
					ssParams.withWindow !== undefined ? ssParams.withWindow : true,
					ssParams.showNumbers || false,
					ssParams.negativeMarks !== undefined ? ssParams.negativeMarks : true,
					{
						border: ssParams.border || 15,
						tickWidth: ssParams.tickWidth || 0.4,
						markDepth: ssParams.markDepth || 0.6,
						markSide: ssParams.markSide || 'A+B',
						roundCorners: ssParams.roundCorners || 0,
						mmTickExtra: ssParams.mmTickExtra || 0,
						enableChamfer: ssParams.enableChamfer || false,
						chamferDepth: ssParams.chamferDepth || 3,
						baseWall: ssParams.baseWall || 1,
	                            canonicalDirectBeta: ssParams.canonicalDirectBeta === true
					}
				);
			} catch(error) {
				if(!keepToolSnapshot) throw error;
			}
			if(newSetSquareGeom) newSetSquareGeom.type = "SimpleSetSquareGeometry";

			if(keepToolSnapshot){
				if(newSetSquareGeom && !THREE.MeasurementCalibration.hasNonUnitScale(obj.scale) &&
					THREE.MeasurementCalibration.matchesRecipe(obj.geometry, newSetSquareGeom)){
					obj.userData = Object.assign({}, obj.userData, {measurementCalibrated: true});
				}
				if(newSetSquareGeom) newSetSquareGeom.dispose();
			}else if(newSetSquareGeom.canonicalDirectWorker || (newSetSquareGeom.faces && newSetSquareGeom.faces.length > 0)){
				newSetSquareGeom.computeBoundingBox();
				newSetSquareGeom.computeFlatVertexNormals();
				obj.geometry.dispose();
				obj.geometry = newSetSquareGeom;
				regeneratedSetSquareGeometryOnLoad = true;
			}
		}

		if(!preserveLoadedMesh && obj.geometry && obj.geometry.faces && obj.geometry.faces.length > 0){
			obj.geometry.computeFlatVertexNormals();
		}

		obj.originalHex = shiftColor.clone();
		obj.hole = hole;
		obj.material.color.set(obj.originalHex.clone());
	

		var preserveFinalMeshMaterial = preserveLoadedMesh || isScholafabra || $scope.getDerivedMeshInspectorCapabilities(obj).finalMesh;
		if(obj.hole){
			obj.material.transparent = true;
			obj.material.opacity = 0.4;
		}else if(!preserveFinalMeshMaterial){
			obj.material.transparent = false;
			obj.material.opacity = 1;
		}

		// Final meshes serialize their current (already deformed) vertices. Keep
		// modifier metadata, but only replay against reconstructible source geometry.
		// This also handles historical records without introducing a data migration.
		var replayLoadedModifiers = !preserveLoadedMesh && !preserveLogoSnapshot && !!(obj.geometry.parameters || obj.geometry.textParams ||
			obj.geometry.slicesSources || obj.geometry.shapeSources);
		if(!preserveDrawingSnapshot){
			if(twist != null){ obj.geometry.twist = twist; }
			if(taper != null){ obj.geometry.taper = taper; }
			if(bend != null){ obj.geometry.bend = bend; }
		}
		if(replayLoadedModifiers && twist != null){
			var twister = new MOD3.ModifierStack( MOD3.LibraryThree, obj );
			var s = THREE.Math.degToRad(obj.geometry.twist.s);
			var t = THREE.Math.degToRad(obj.geometry.twist.t);

			var normal = new THREE.Vector3(
				Math.cos(s) * Math.sin(t),
				Math.cos(t),
				Math.sin(s) * Math.sin(t)
			);

			
			mod = new MOD3.Twist( 0 );
			mod.vector.xyz[0] = normal.x;
			mod.vector.xyz[1] = normal.y;
			mod.vector.xyz[2] = normal.z;

				
	        mod.angle = THREE.Math.degToRad(obj.geometry.twist.angle);
	        twister.addModifier( mod );
	        twister.apply();
		}

		if(replayLoadedModifiers && taper != null){
			obj.geometry.taper = taper;

			if(!twister){
				var twister = new MOD3.ModifierStack( MOD3.LibraryThree, obj );
			}
			mod = new MOD3.Taper(0);
			mod.force = obj.geometry.taper.taperForce;
			mod.power = obj.geometry.taper.taperPower;

			mod.vector.xyz[0] = $scope.taperDimensions[obj.geometry.taper.taperDimensions][0];
			mod.vector.xyz[1] = $scope.taperDimensions[obj.geometry.taper.taperDimensions][1];
			mod.vector.xyz[2] = $scope.taperDimensions[obj.geometry.taper.taperDimensions][2];

			mod.vector2.xyz[0] = $scope.taperNormals[obj.geometry.taper.taperNormal][0];
			mod.vector2.xyz[1] = $scope.taperNormals[obj.geometry.taper.taperNormal][1];
			mod.vector2.xyz[2] = $scope.taperNormals[obj.geometry.taper.taperNormal][2];
	        
	        twister.addModifier( mod );
	        twister.apply();
		}

		if(replayLoadedModifiers && bend != null){
			obj.geometry.bend = bend;

			if(!twister){
				var twister = new MOD3.ModifierStack( MOD3.LibraryThree, obj );
			}
			mod = new MOD3.Bend();
			mod.angle = THREE.Math.degToRad(obj.geometry.bend.angle);
			mod.force = obj.geometry.bend.force;
			mod.offset = obj.geometry.bend.offset;
			mod.constraint = 0;
	        
	        twister.addModifier( mod );
	        twister.apply();
		}

		if(THREE.ScholafabraLogoGeometry.invalidateBooleanBody){
			THREE.ScholafabraLogoGeometry.invalidateBooleanBody(obj.geometry);
		}

		// Ripristina proprietà spline (tracciato a punti)
		if(!preserveDrawingSnapshot && splineVertices != null){
			obj.geometry.splineVertices = splineVertices;
			obj.geometry.splineClosedPath = splineClosedPath;
			if(splineSource.splineRecipe || (serializedObjectBranch && serializedObjectBranch.splineRecipe)){
				obj.geometry.splineRecipe = superClone(splineSource.splineRecipe || serializedObjectBranch.splineRecipe);
				obj.geometry.splineClosedPath = splineSource.splineClosedPath;
			}
		}

		if(obj.geometry.type == "BooledGeometry"){
			var newChildren = [];
			var serializedChildren = (serializedObj.object && serializedObj.object.children) ? serializedObj.object.children : [];
			var serializedChildrenByGeom = {};

			for(var sc = 0; sc < serializedChildren.length; sc++){
				if(serializedChildren[sc] && serializedChildren[sc].geometry){
					serializedChildrenByGeom[serializedChildren[sc].geometry] = serializedChildren[sc];
				}
			}

			obj.traverse(function(child){
				if($scope.isDefined(child.parent)){

					var serializedChild = $scope.findChildInSerializedObj(serializedChildren,child.name,child.uuid);
					if(!serializedChild && child.geometry && child.geometry.uuid && serializedChildrenByGeom[child.geometry.uuid]){
						serializedChild = serializedChildrenByGeom[child.geometry.uuid];
					}
					if(!serializedChild){
						return;
					}
					
					if(serializedChild.name){
						child.name = serializedChild.name;
					}
					
					child.hole = serializedChild.hole;
					if(typeof serializedChild.originalHex === "number"){
						child.originalHex = new THREE.Color().setHex(serializedChild.originalHex);
					}else if(serializedChild.originalHex && typeof serializedChild.originalHex === "object"){
						if(serializedChild.originalHex.r !== undefined && serializedChild.originalHex.g !== undefined && serializedChild.originalHex.b !== undefined){
							child.originalHex = new THREE.Color(
								serializedChild.originalHex.r,
								serializedChild.originalHex.g,
								serializedChild.originalHex.b
							);
						} else {
							child.originalHex = new THREE.Color(0x808080);
						}
					}else{
						child.originalHex = new THREE.Color(0x808080);
					}
					if(child.material && child.originalHex){
						child.material.color.set(child.originalHex.clone());
					}

					if(serializedChild.roundSize){
						child.geometry.roundSize = serializedChild.roundSize;
					}

					if(serializedChild.roundPrecision){
						child.geometry.roundPrecision = serializedChild.roundPrecision;
					}
						
					if(serializedChild.rawTransform && serializedChild.rawTransform.rotation && serializedChild.rawTransform.scale && serializedChild.rawTransform.translation){
						child.rawTransform = {
							"rotation" : new THREE.Euler(
								serializedChild.rawTransform.rotation._x,
								serializedChild.rawTransform.rotation._y,
								serializedChild.rawTransform.rotation._z,
								"XYZ"
							),
							"scale" : new THREE.Vector3(
								serializedChild.rawTransform.scale.x,
								serializedChild.rawTransform.scale.y,
								serializedChild.rawTransform.scale.z
							),
							"translation" : new THREE.Vector3(
								serializedChild.rawTransform.translation.x,
								serializedChild.rawTransform.translation.y,
								serializedChild.rawTransform.translation.z
							)
						};
					}else{
						child.rawTransform = {
							"rotation" : new THREE.Euler(0,0,0,"XYZ"),
							"scale" : new THREE.Vector3(1,1,1),
							"translation" : child.position ? child.position.clone() : new THREE.Vector3(0,0,0)
						};
					}
					
					// Ripristina la matrice world pre-booleana per lo sgroup corretto
					if(serializedChild._preBoolWorldMatrixElements && serializedChild._preBoolWorldMatrixElements.length === 16){
						child._preBoolWorldMatrix = new THREE.Matrix4();
						child._preBoolWorldMatrix.fromArray(serializedChild._preBoolWorldMatrixElements);
					}

					var preserveChildDrawingSnapshot = drawingGeometry && drawingGeometry.has(child.geometry.uuid);
					restoreBooledChildTransformations(child, serializedChild);
					
					// Per i figli delle booleane non riapplicare rawTransform alla geometria:
					// le trasformazioni serializzate hanno già la rotazione/scala bakeate.
					// Se riapplichiamo anche rawTransform, alcuni pezzi (es. Roundedroof) ruotano due volte
					// e poi si separano con orientamento errato.
					var serializedPos = new THREE.Vector3(
						child.rawTransform.translation.x,
						child.rawTransform.translation.y,
						child.rawTransform.translation.z
					);
					if(!preserveChildDrawingSnapshot && !child.geometry._measurementSnapshot &&
						!THREE.ObjectLoader.isFinalLoadedDrawingMesh(child.geometry) &&
						!((child.geometry.type === "ArchGeometry" || child.geometry.type === "LineSolidGeometry") &&
							THREE.ObjectLoader.isFinalLoadedGeometry(child.geometry))){
						child.position.copy(serializedPos);
						child.rotation.set(0, 0, 0);
						child.scale.set(1, 1, 1);
					}
					child.updateMatrix();
					child.updateMatrixWorld(true);

					if(!preserveChildDrawingSnapshot && child.geometry.hasOwnProperty("roundSize") && child.geometry.hasOwnProperty("roundPrecision") && $scope.checkRoundable(child.geometry.type)){
						child = $scope.roundMesh(child,child.geometry.roundSize,child.geometry.roundPrecision);
					}

					// Ricrea geometrie custom per i figli delle booleane
					if(!child.geometry._measurementSnapshot && serializedChild.geometryType === "SimpleRulerGeometry" && serializedChild.simpleRulerParams){
						var rulerParams = serializedChild.simpleRulerParams;
						var newRulerGeom = new THREE.SimpleRulerGeometry(
							rulerParams.length || 100,
							rulerParams.width || 25,
							rulerParams.height || 2.5,
							rulerParams.units || 'centimeters',
							rulerParams.showNumbers || false,
							rulerParams.reversed || false,
							rulerParams.roundCorners || 0,
							{
								negativeMarks: rulerParams.negativeMarks || false,
								tickWidth: rulerParams.tickWidth || 0.4,
								enableChamfer: rulerParams.enableChamfer || false,
								chamferDepth: rulerParams.chamferDepth || 3,
								negativeDepth: rulerParams.negativeDepth || 0.8,
								mmTickExtra: rulerParams.mmTickExtra || 0,
								baseWall: rulerParams.baseWall || 1
							}
						);
						newRulerGeom.type = "SimpleRulerGeometry";
						newRulerGeom.computeFlatVertexNormals();

						// Riapplica le trasformazioni alla nuova geometria
						_.each(child.transformations, function(matrix){
							newRulerGeom.applyMatrix(matrix);
						});

						// Sostituisci la geometria
						if(child.geometry){
							child.geometry.dispose();
						}
						child.geometry = newRulerGeom;
						child.geometry.computeBoundingBox();
					}

					// Ricrea SimpleSetSquareGeometry per i figli delle booleane
					if(!child.geometry._measurementSnapshot && serializedChild.geometryType === "SimpleSetSquareGeometry" && serializedChild.simpleSetSquareParams){
						var ssqParams = serializedChild.simpleSetSquareParams;
						var newSSQGeom = new THREE.SimpleSetSquareGeometry(
							ssqParams.legA || 100,
							ssqParams.legB || 100,
							ssqParams.thickness || 3,
							ssqParams.type || 'isosceles',
							ssqParams.withWindow !== undefined ? ssqParams.withWindow : true,
							ssqParams.showNumbers || false,
							ssqParams.negativeMarks !== undefined ? ssqParams.negativeMarks : true,
							{
								border: ssqParams.border || 15,
								tickWidth: ssqParams.tickWidth || 0.4,
								markDepth: ssqParams.markDepth || 0.6,
								markSide: ssqParams.markSide || 'A+B',
								roundCorners: ssqParams.roundCorners || 0,
								mmTickExtra: ssqParams.mmTickExtra || 0,
								enableChamfer: ssqParams.enableChamfer || false,
								chamferDepth: ssqParams.chamferDepth || 3,
								baseWall: ssqParams.baseWall || 1,
                            canonicalDirectBeta: ssqParams.canonicalDirectBeta === true
							}
						);
						newSSQGeom.type = "SimpleSetSquareGeometry";
						newSSQGeom.computeFlatVertexNormals();

						_.each(child.transformations, function(matrix){
							newSSQGeom.applyMatrix(matrix);
						});

						if(child.geometry){
							child.geometry.dispose();
						}
						child.geometry = newSSQGeom;
						child.geometry.computeBoundingBox();
					}

					// Ricrea ScholafabraLogoGeometry per i figli delle booleane
					if(serializedChild.geometryType === "ScholafabraLogoGeometry" && serializedChild.scholafabraParams){
						var logoParams = serializedChild.scholafabraParams;
						var logoRecord = geometryRecords.find(function(record){ return record.uuid === serializedChild.geometry; });
						if(logoParams.logoGenerator === THREE.ScholafabraLogoGeometry.CAD_GENERATOR &&
							THREE.ObjectLoader.hasSerializedVertexGeometry(logoRecord)){
							THREE.ScholafabraLogoGeometry.restoreSnapshot(child.geometry, logoParams);
						}else{
							var childLogoValue = function(key, fallback){ return logoParams[key] !== undefined && logoParams[key] !== null ? logoParams[key] : fallback; };
							var newLogoGeom = new THREE.ScholafabraLogoGeometry(
								childLogoValue("size", 40),
								childLogoValue("height", 10),
								childLogoValue("segments", 10),
								logoParams.bevelEnabled || false,
								logoParams.bevelThickness || 0,
								logoParams.bevelSize || 0,
								logoParams.bevelSegments || 0,
								logoParams.heightSegments || 1,
								logoParams.showPittogramma !== undefined ? logoParams.showPittogramma : true,
								logoParams.showLettering !== undefined ? logoParams.showLettering : true,
								logoParams.logoGenerator
							);
							newLogoGeom.type = "ScholafabraLogoGeometry";
							newLogoGeom.computeFlatVertexNormals();
							_.each(child.transformations, function(matrix){
								newLogoGeom.applyMatrix(matrix);
							});
							if(child.geometry){
								child.geometry.dispose();
							}
							child.geometry = newLogoGeom;
						}
						child.geometry.computeBoundingBox();
					}

					// Ricrea PrismapoligonaleGeometry per i figli delle booleane
					// NOTA: PrismapoligonaleGeometry è una CylinderGeometry con type personalizzato
					if(serializedChild.geometryType === "PrismapoligonaleGeometry" && serializedChild.prismaParams){
						var prismaParams = serializedChild.prismaParams;
						// Usa CylinderGeometry con i parametri corretti (non esiste THREE.PrismapoligonaleGeometry)
						var newPrismaGeom = new THREE.CylinderGeometry(
							prismaParams.radiusTop || prismaParams.radiusTop === 0 ? prismaParams.radiusTop : 10,
							prismaParams.radiusBottom || prismaParams.radiusBottom === 0 ? prismaParams.radiusBottom : 10,
							prismaParams.height || 20,
							prismaParams.radialSegments || 6,
							prismaParams.heightSegments || 1,
							prismaParams.openEnded || false,
							prismaParams.thetaStart || 0,
							prismaParams.thetaLength || Math.PI * 2
						);
						newPrismaGeom.type = "PrismapoligonaleGeometry";
						newPrismaGeom.computeFlatVertexNormals();
						_.each(child.transformations, function(matrix){
							newPrismaGeom.applyMatrix(matrix);
						});
						if(child.geometry){
							child.geometry.dispose();
						}
						child.geometry = newPrismaGeom;
						child.geometry.computeBoundingBox();
					}

					// Ripristina proprietà spline per i figli delle booleane (tracciato a punti)
					if(!preserveChildDrawingSnapshot && serializedChild.geometryType === "SplineExtrudeGeometry" && serializedChild.splineVertices){
						// La geometria è già stata parsata come ExtrudeGeometry/Geometry
						// Aggiungiamo solo le proprietà spline per permettere editing futuro
						if(child.geometry){
							child.geometry.splineVertices = JSON.parse(JSON.stringify(serializedChild.splineVertices));
							child.geometry.splineClosedPath = serializedChild.splineClosedPath !== undefined ? serializedChild.splineClosedPath : false;
							if(serializedChild.splineRecipe) child.geometry.splineRecipe = superClone(serializedChild.splineRecipe);
						}
					}
				}
			});
		}

		if(obj.geometry.type === "ImportedGeometry" && (obj.userData?.vectorRelief || obj.userData?.depthRelief)){
			obj.transformations = sanitizeSerializedTransformations(serializedObj.transformations || []).map(cloneSerializableMatrix4).filter(Boolean);
		}
		if(
			obj.geometry.type != "ImportedGeometry" &&
			obj.geometry.type != "HammeredGeometry" &&
			obj.geometry.type != "BooledGeometry"
		){	
			//riapplico tutte le trasformazioni
			obj.transformations = [];
			var serializedTransformations = (serializedObj.transformations && Array.isArray(serializedObj.transformations))
				? serializedObj.transformations
				: ((serializedObj.object && serializedObj.object.transformations && Array.isArray(serializedObj.object.transformations))
					? serializedObj.object.transformations
					: []);

			// Controlla che transformations non sia null o undefined.
			// Le Geometry con data.vertices sono gia' serializzate/bakeate; le geometrie
			// parametriche (es. BoxGeometry) devono invece replayare transformations[].
			var serializedGeometry = null;
			if(serializedObj.geometries && serializedObj.geometries.length > 0){
				var serializedGeometryId = serializedObj.object ? serializedObj.object.geometry : null;
				if(serializedGeometryId){
					for(var sg = 0; sg < serializedObj.geometries.length; sg++){
						if(serializedObj.geometries[sg].uuid === serializedGeometryId || serializedObj.geometries[sg].id === serializedGeometryId){
							serializedGeometry = serializedObj.geometries[sg];
							break;
						}
					}
				}
				if(!serializedGeometry){
					serializedGeometry = serializedObj.geometries[0];
				}
			}
			var serializedGeometryIsBaked = !!(
				serializedGeometry &&
				(serializedGeometry.type === "Geometry" || serializedGeometry.type === "BlocklyGeometry") &&
				serializedGeometry.data &&
				Array.isArray(serializedGeometry.data.vertices)
			);
			// Ruler was regenerated from parameters above: its serialized vertex
			// snapshot is no longer the loaded geometry and must not suppress replay.
			var shouldReplaySerializedTransformationsOnLoad = !preserveLoadedMesh && !preserveLogoSnapshot && (isScholafabra || isSimpleRuler || regeneratedSetSquareGeometryOnLoad || !serializedGeometryIsBaked);
			if(serializedTransformations.length > 0){
				_.each(serializedTransformations,function(matrix){
					var transformationMatrix = cloneSerializableMatrix4(matrix);
					if(!transformationMatrix){
						return;
					}
					obj.transformations.push(transformationMatrix);
					if(shouldReplaySerializedTransformationsOnLoad){
						obj.updateMatrix();
						obj.geometry.applyMatrix( transformationMatrix );
					}
				});
			}
			if(!preserveLoadedMesh && !preserveLogoSnapshot){
				obj.rotation.set( 0, 0, 0 );
				obj.scale.set( 1, 1, 1 );
			}
			obj.updateMatrix(); 
			obj.updateMatrixWorld();
			
			// Ripristina le proprietà ExtrudeGeometry se presenti (e non null)
			if(!preserveDrawingSnapshot && obj.geometry.type == "ExtrudeGeometry"){
				if(serializedObj.hasOwnProperty("slicesSources") && serializedObj.slicesSources != null){
					obj.geometry.slicesSources = serializedObj.slicesSources;
				}
				if(serializedObj.hasOwnProperty("directionSources") && serializedObj.directionSources != null){
					obj.geometry.directionSources = serializedObj.directionSources;
				}
				if(serializedObj.hasOwnProperty("shapeSources") && serializedObj.shapeSources != null){
					obj.geometry.shapeSources = serializedObj.shapeSources;
				}
				if(serializedObj.hasOwnProperty("drawAreaSizes") && serializedObj.drawAreaSizes != null){
					obj.geometry.drawAreaSizes = serializedObj.drawAreaSizes;
				}
				if(serializedObj.hasOwnProperty("curveType") && serializedObj.curveType != null){
					obj.geometry.curveType = serializedObj.curveType;
				}
				if(serializedObj.hasOwnProperty("extrudeSettings") && serializedObj.extrudeSettings != null){
					obj.geometry.extrudeSettings = serializedObj.extrudeSettings;
				}
			}
			
		}

		
		
		if(replicaOf == null){
			if(replicaMaster != null){
				var model = superClone(serializedObj.replicaModel);
				obj.replicaMaster = replicaMaster;
			}
			$scope.addObject(obj,rawTransform,preserveLoadedMesh);

			if(replicaMaster != null){
				$scope.replicas[obj.name] = {
					model : model,
					replicas : []
				}

				$scope.placeReplicas(obj.name);
			}

			// A final Logo snapshot or reconstructed SetSquare owns its local geometry and
			// persisted pose. A synthetic select/deselect here only subtracts and
			// re-adds the selection centre, losing translation bits on reload.
			// addObject has initialized bounds/helpers already. Keep the ordinary
			// selection path below the workplane or when another selection is active.
			var loadedGeometryNeedsNoSelection = (preserveLogoSnapshot || regeneratedSetSquareGeometryOnLoad) &&
				$scope.selectedObjects.length === 0 && $scope.selectionGroup.children.length === 0 &&
				obj.children.length === 0 && !replicaMaster && !obj.modifierStack &&
				!obj.geometry.twist && !obj.geometry.bend && !obj.geometry.taper &&
				obj.quaternion.x === 0 && obj.quaternion.y === 0 && obj.quaternion.z === 0 && Math.abs(obj.quaternion.w) === 1 &&
				obj.scale.x === 1 && obj.scale.y === 1 && obj.scale.z === 1 &&
				obj.geometry.boundingBox &&
				obj.geometry.boundingBox.clone().applyMatrix4(obj.matrixWorld).min.y >= 0;
			if(!preserveLoadedMesh && !loadedGeometryNeedsNoSelection){
				$scope.selectedObjects.push(obj);
				$scope.selectObjects();
				$scope.deselectObject(obj);
			}
		}

		if(!preserveLoadedMesh && serializedObj.hasOwnProperty("roundSize") && serializedObj.hasOwnProperty("roundPrecision") && $scope.checkRoundable(obj.geometry.type)){
			obj = $scope.roundMesh(obj,serializedObj.roundSize,serializedObj.roundPrecision);
		}

		// Ripristina proprietà isometrie se presenti nel file salvato
		if(serializedObj._isometrieMerge){
			obj._isometrieMerge = true;
			obj._fromIsometrie = true;
		}
		if(serializedObj._isometrieWorldMatrix){
			var restoredMatrix = new THREE.Matrix4();
			restoredMatrix.fromArray(serializedObj._isometrieWorldMatrix);
			obj._isometrieWorldMatrix = restoredMatrix;
		}
		if(serializedObj._isometrieSeparationBaseWorldMatrix){
			var restoredSeparationBaseMatrix = new THREE.Matrix4();
			restoredSeparationBaseMatrix.fromArray(serializedObj._isometrieSeparationBaseWorldMatrix);
			obj._isometrieSeparationBaseWorldMatrix = restoredSeparationBaseMatrix;
		}else if(serializedObj._isometrieMerge && obj._isometrieWorldMatrix){
			obj._isometrieSeparationBaseWorldMatrix = obj._isometrieWorldMatrix.clone();
		}
		// Ripristina la posizione originale del booledObject
		if(serializedObj._originalWorldPosition){
			obj._originalWorldPosition = new THREE.Vector3().fromArray(serializedObj._originalWorldPosition);
		}
		if(Array.isArray(serializedObj._isometrieParts)){
			obj._isometrieParts = [];
			for(var rp = 0; rp < serializedObj._isometrieParts.length; rp++){
				var rPart = serializedObj._isometrieParts[rp];
				if(rPart && rPart.name && rPart.matrixWorld){
					var restoredPartMatrix = new THREE.Matrix4();
					restoredPartMatrix.fromArray(rPart.matrixWorld);
					obj._isometrieParts.push({
						name: rPart.name,
						matrixWorld: restoredPartMatrix
					});
				}
			}
		}
		if(Array.isArray(serializedObj._isometriePartsSerialized)){
			obj._isometriePartsSerialized = superClone(serializedObj._isometriePartsSerialized);
		}

		if(obj.geometry.type == "HammeredGeometry" || obj.geometry.type == "BooledGeometry"){
			$scope.selectionGroup.flush();
			$scope.selectedObjects = [];
			$scope.selectedObjects.push(obj);
			$scope.selectObjects();
			$scope.selectionGroup.flush();
			$scope.selectedObjects = [];
			$scope.selectObjects();
		}

		
		

		if(typeof ScholastiCADExactPoseCheckpoint !== 'undefined')ScholastiCADExactPoseCheckpoint.restoreRecord(historyRecord || geometryLocalFrameRestoreSerializedEntry,obj);
		$rootScope.$broadcast('objectLoaded',{object:obj});		
	}
	// A solid that comes back from a file, from History or from the browser stays where it was, even below the workplane
	// or beyond its edges. Loading selects it for a moment, and the handles would bring it back inside.
	var loadObject = $scope.loadObject;
	$scope.loadObject = function(){
		loadingObject = true;
		try{ return loadObject.apply($scope, arguments); }finally{ loadingObject = false; }
	};

	$scope.$on("objectLoaded",function(event,args){
		var match = /^mesh(\d+)$/.exec(args.object.name);
		if(match) $scope.meshesIndex = Math.max($scope.meshesIndex, Number(match[1]));
	});
	
	//carica un progetto salvato
	$scope.loadProject = function(project,sceneToLoad){
		if($scope.cancelPendingScale) $scope.cancelPendingScale();

		$scope.transformer.detach();
		$scope.selectionGroup.flush();
		$scope.selectedObjects = [];
		$scope.selectObjects();
		$scope.ruler.visible = true;
		$scope.ruler.toggle();
		$scope.history = {
			actualState : 0,
			states 		: []	
		};

		$rootScope.$broadcast("startLoadingProject");
			
		if($scope.sceneObjects.length > 0){
			_.each($scope.sceneObjects,function(element){
				$scope.deleteObject(element);
			});
		}
		
		if(!$scope.isDefined(project) && !$scope.isDefined(sceneToLoad)){
			$scope.initHistory();
		}else{
			$scope.activeContextualTool = "";
			$scope.orbit.center.copy(new THREE.Vector3());
			var ownerType = "id";
		
			$scope.meshesIndex = project.meshesIndex;
			$scope.projectJournalEntries = window.ScholastiCADProjectJournal.normalizeEntries(project.journalEntries || []);
			$scope.modelerSettings = project.modelerSettings;
			// Assicurati che antialias sia inizializzato (per progetti vecchi che non lo hanno)
			if($scope.modelerSettings.antialias === undefined){
				$scope.modelerSettings.antialias = true;
			}
			// Assicurati che autosave sia inizializzato (per progetti vecchi che non lo hanno)
			if($scope.modelerSettings.autosave === undefined){
				$scope.modelerSettings.autosave = true;
			}
			// Assicurati che autoSaveInterval sia inizializzato (per progetti vecchi che non lo hanno)
			if($scope.modelerSettings.autoSaveInterval === undefined || $scope.modelerSettings.autoSaveInterval === null){
				$scope.modelerSettings.autoSaveInterval = 30;
			}
			// Compatibilit? vecchi progetti: engine booleane
			if(
				$scope.modelerSettings.booleanEngine === undefined ||
				$scope.modelerSettings.booleanEngine === null ||
				$scope.modelerSettings.booleanEngine === "legacyThreeCSG"
			){
				$scope.modelerSettings.booleanEngine = "manifold";
			}
			if($scope.modelerSettings.booleanEngineFallback === undefined || $scope.modelerSettings.booleanEngineFallback === null){
				$scope.modelerSettings.booleanEngineFallback = true;
			}
			if($scope.modelerSettings.decimals === undefined || $scope.modelerSettings.decimals === null){
				$scope.modelerSettings.decimals = true;
			}
			$scope.initBooleanEngine();
			// Aggiorna auto-save con le nuove impostazioni
			$scope.setupAutoSave();
			$scope.grid.setDecimals($scope.modelerSettings.decimals);
			$scope.grid.setSize(project.modelerSettings.gridSize);
			$scope.replicas = project.replicas;
			
			$scope.maxHeightPlane.setSize({
				w : project.modelerSettings.gridSize.w,
				h : project.modelerSettings.maxPlaneHeight
			});
			$scope.maxHeightPlane.position.copy(new THREE.Vector3(
				0,
				$scope.modelerSettings.maxPlaneHeight/2,
				-$scope.modelerSettings.gridSize.h/2
			));
			$scope.maxHeightPlane.visible = project.modelerSettings.maxPlaneVisible;
			
			// Aggiorna la visibilità dei figli
			if(typeof $scope.maxHeightPlane.updateChildrenVisibility === 'function'){
				$scope.maxHeightPlane.updateChildrenVisibility();
			}
			$scope.updateWorkplaneGuides();
			$scope.transformer.planeBounds = project.modelerSettings.planeBounds;
			$scope.transformer.setTranslationSnap(project.modelerSettings.translationSnap);
			$scope.transformer.setScaleSnap(project.modelerSettings.scaleSnap);
			$scope.transformer.setRotationSnap(THREE.Math.degToRad(project.modelerSettings.rotationSnap));
			$scope.maxPlaneHeight = project.modelerSettings.maxPlaneHeight;
			$scope.cameraZoom = project.cameraZoom;	
			
			$rootScope.$broadcast("setCameraZoom",{zoom:$scope.cameraZoom});
			
			$scope.camera.position.copy(
				new THREE.Vector3(
					sugarcadApp.savedProject.cameraPosition[0],
					sugarcadApp.savedProject.cameraPosition[1],
					sugarcadApp.savedProject.cameraPosition[2]
				)	
			);
			
			$scope.orbit.setConstraintInitialDistance($scope.camera.position.clone());
	
			if($scope.sceneObjects.length > 0){
				_.each($scope.sceneObjects,function(element){
					var todel = element;
					$scope.deleteObject(todel);
				});
			}
			
			savedScene = $scope.parseSavedScene(sceneToLoad);
			$scope.reserveObjectNames(savedScene);

			
			for(var o=0;o<savedScene.length;o++){
				$scope.loadObject(savedScene[o]);
			}

			/*_.each($scope.sceneObjects,function(obj){
				if(obj.replicaMaster){
					$scope.placeReplicas(obj.name);
				}
			});*/

			$scope.initHistory(true);
			$scope.render();
			resetRuntimeForProjectBoundary();
			$rootScope.$broadcast("projectLoaded");
		}
	}
	
	//carica la scena
	$scope.loadScene = function(){
		sugarcadApp.savedProject = localStorageService.get("project");
		sugarcadApp.scene = localStorageService.get("scene");
		if(localStorageService.get("antialias") != null){
			sugarcadApp.antialias = localStorageService.get("antialias") == "true";
		}else{
			sugarcadApp.antialias = true;
			localStorageService.set("antialias",true);
		}
	}
	
	//funzione di logout
	$scope.logout = function(){
		localStorageService.clearAll();
		window.location.href = "index.php?act=logout";
	}

	//mappa il colore della mesh con colori di Minecraft
	$scope.mapMineColor = function(color){
		var hexColor = "#"+(color).toString(16);
		var minDistance = Infinity;
		var color = "";
		for(colorHex in $scope.mineColors){
			var distance = chroma.distance(hexColor, colorHex);
			if(distance < minDistance){
				minDistance = distance;
				color = colorHex.replace("#","0x");
				colorPlain = colorHex;
			}
		}

		return {
			color 		: colorPlain,
			mineIndex 	: $scope.mineColorIndexes.indexOf(parseInt(color))
		};
	}

	$scope.moveWithArrows = function(direction){
		if($scope.transformer.getMode() === "scale" && !$scope.canScaleSelection()) return;
		// su : 38
		// giu : 40
		// sinistra : 37
		// destra : 39

		$scope.onObjectTransformationStart();
		if(!$scope.isDefined($scope.transformer.object)){
			return;
		}
		
		var transformerMode = $scope.transformer.getMode();
		var position = $scope.transformer.object.position.clone();
		$scope.arrowTransforming = true;
		

		switch(transformerMode){
			case "translate":
				var offset = new THREE.Vector3();
				var step = 0.01;
				if($scope.modelerSettings.snap){	      		
		   			step = $scope.modelerSettings.translationSnap;
				}
				switch(direction){
					case 37: //sx
						offset.x -= step;
						break;

					case 38: //up
						if($scope.ctrlPressed){
							offset.y += step;
						}else{
							offset.z -= step;
						}
						break;

					case 39: //dx
						offset.x += step;
						break;

					case 40: //down
						if($scope.ctrlPressed){
							offset.y -= step;
						}else{
							offset.z += step;
						}
						break;
				}
				if($scope.modelerSettings.planeBounds){
					var bbox = $scope.transformer.object.bb.clone();
					bbox.min.sub($scope.transformer.object.position);
					bbox.max.sub($scope.transformer.object.position);
					var objectWidth = (bbox.max.x - bbox.min.x);
					var objectHeight = (bbox.max.y - bbox.min.y);
					var objectDepth = (bbox.max.z - bbox.min.z);
					
					var boundsMin = new THREE.Vector3(
						(- $scope.modelerSettings.gridSize.w/2 + (objectWidth/2)),
						(objectHeight/2),
						(- $scope.modelerSettings.gridSize.h/2 + (objectDepth/2))
					);
					
					var boundsMax = new THREE.Vector3(
						($scope.modelerSettings.gridSize.w/2 - (objectWidth/2)),
						($scope.modelerSettings.maxPlaneHeight - (objectHeight/2)),
						($scope.modelerSettings.gridSize.h/2 - (objectDepth/2))
					);
					
					$scope.transformer.object.position.copy(position.add(offset).clamp(boundsMin,boundsMax));
					//$scope.transformer.position.copy(position.add(offset).clamp(boundsMin,boundsMax));
				}else{
					//$scope.transformer.position.copy(position.add(offset));
					$scope.transformer.object.position.copy(position.add(offset));
				}
				break;

			case "rotate":
				
				var offset = new THREE.Euler();
				var step = THREE.Math.degToRad(1);
				if($scope.modelerSettings.rotationSnap){	      		
		   			step = THREE.Math.degToRad($scope.modelerSettings.rotationSnap);
				}
				switch(direction){
					case 37: //sx
						offset.y -= step;
						break;

					case 38: //up
						if($scope.ctrlPressed){
							offset.z += step;
						}else{
							offset.x -= step;
						}
						break;

					case 39: //dx
						offset.y += step;
						break;

					case 40: //down
						if($scope.ctrlPressed){
							offset.z -= step;
						}else{
							offset.x += step;
						}
						break;
				}
				$scope.transformer.object.rotation.x += offset.x;
				$scope.transformer.object.rotation.y += offset.y;
				$scope.transformer.object.rotation.z += offset.z;
			
				if($scope.transformer.planeBounds){
					var meshSizes = $scope.computeMeshSizes($scope.transformer.object);
					var boundsMin = new THREE.Vector3(
						- $scope.gridSize.w/2 + (meshSizes.x/2),
						(meshSizes.y/2),
						- $scope.gridSize.h/2 + (meshSizes.z/2)
					);
					
					var boundsMax = new THREE.Vector3(
						$scope.gridSize.w/2 - (meshSizes.x/2),
						$scope.modelerSettings.maxPlaneHeight - (meshSizes.y/2),
						$scope.gridSize.h/2 - (meshSizes.z/2)
					);
					//console.log(posClone.clamp(boundsMin,boundsMax));
					$scope.transformer.object.position.copy(position.clamp(boundsMin,boundsMax));	
				}
				var yDiff = 0;
				if(($scope.transformer.object.position.y - (meshSizes.y/2)) <= 0){
					
					yDiff = -($scope.transformer.object.position.clone().y - (meshSizes.y/2));
					$scope.transformer.object.position.y = (meshSizes.y/2);
				}

				break;

			case "scale":
				var offset = new THREE.Vector3();
				var step = 0.01;
				if($scope.modelerSettings.scaleSnap != null){	      		
		   			step = $scope.modelerSettings.scaleSnap;
				}
				var meshSizes = $scope.computeMeshSizes($scope.transformer.object);

				switch(direction){
					case 37: //sx
						offset.x -= step;
						break;

					case 38: //up
						if($scope.ctrlPressed){
							offset.z += step;
						}else{
							offset.y += step;
						}
						break;

					case 39: //dx
						offset.x += step;
						break;

					case 40: //down
						if($scope.ctrlPressed){
							offset.z -= step;
						}else{
							offset.y -= step;
						}
						break;
				}

				var newScale = new THREE.Vector3(
					((meshSizes.x + offset.x) * $scope.transformer.object.scale.x) / meshSizes.x,
					((meshSizes.y + offset.y) * $scope.transformer.object.scale.y) / meshSizes.y,
					((meshSizes.z + offset.z) * $scope.transformer.object.scale.z) / meshSizes.z
				);

				$scope._regularPyramidScaleAxisOverride = offset.x !== 0 ? "X" : (offset.z !== 0 ? "Z" : "Y");
				$scope.transformer.object.scale.copy(newScale);
				var meshSizes = $scope.computeMeshSizes($scope.transformer.object);

				var boundsMin = new THREE.Vector3(
					- $scope.gridSize.w/2 + (meshSizes.x/2),
					(meshSizes.y/2),
					- $scope.gridSize.h/2 + (meshSizes.z/2)
				);
				
				var boundsMax = new THREE.Vector3(
					$scope.gridSize.w/2 - (meshSizes.x/2),
					$scope.modelerSettings.maxPlaneHeight - (meshSizes.y/2),
					$scope.gridSize.h/2 - (meshSizes.z/2)
				);

				//console.log(posClone.y,meshSizes.y,boundsMin.y,boundsMax.y);
			
				if($scope.transformer.planeBounds){
					//console.log(posClone.clamp(boundsMin,boundsMax));
					$scope.transformer.object.position.copy(position.clamp(boundsMin,boundsMax));	
				}
				
				var yDiff = 0;
				if(($scope.transformer.object.position.y - (meshSizes.y/2)) <= 0){
					
					yDiff = -($scope.transformer.object.position.clone().y - (meshSizes.y/2));
					$scope.transformer.object.position.y = (meshSizes.y/2);
				}

				/*$scope.transformer.object.scale.x += newScale.x;
				$scope.transformer.object.scale.y += newScale.y;
				$scope.transformer.object.scale.z += newScale.z;*/


				break;
		}
		
		//$scope.transformer.object.position.applyMatrix4( worldRotationMatrix );

		$scope.transformer.update();
		//$scope.transformerLabels.update();
		$scope.onObjectTransformationRunning();
	}
	
	//crea un nuovo progetto
	$scope.newProject = function(){
		$scope.cancelLessonCameraMotion?.();
        window.ScholastiCADSetSquareWorker?.invalidateCSG();
		
		// An edit open in the Settings panel has no History step until it closes.
		var losesWork = $scope.hasWorkNotOnFile() || $scope.journalHasMeaningfulDraft() ||
			($scope.activeContextualTool === "settings" && $scope.hasPendingSettingsEdit());
		
		if(confirm(ScholastiCADI18n.t(losesWork ? "project.new.confirmWithUnsavedChanges" : "project.new.confirmEmptyOrClean"))){
			// The panel leaves its solid before the solid goes.
			if($scope.activeContextualTool === "settings") $rootScope.$broadcast("fireSwitchTool", {tool: "settings"});
			// The printer belongs to this computer, not to the project.
			localStorageService.clearAll("(?!printer$)");
			$scope.projectJournalEntries = [];
			publishBackgrounds(null);
			$scope.journalComposerExpanded = true;
			resetJournalSnapshotSelection();
			$scope.notSaved = true;
			
			//crea il nuovo progetto
			$scope.transformer.detach();
			$scope.selectionGroup.flush();
			$scope.selectedObjects = [];
			$scope.selectObjects();
			
			$scope.meshesIndex = 0;
			reservedMeshNames.clear();
			$scope.modelerSettings = {
				projectName		: "",
				decimals		: true,
				selected_preset : $scope.presets[0],
				snap			: true,
				rotationSnap 	: 5,
				scaleSnap 		: 1,
				translationSnap : 1,
				lockProportions : false,
				// Saving by itself is a choice of the person: it goes on as it is now.
				autosave 		: $scope.autoSaveEnabled,
				autoSaveInterval : $scope.autoSaveInterval / 1000,
				gridSize 		: $scope.gridSize,
				maxPlaneHeight	: $scope.maxPlaneHeight,
				maxPlaneVisible	: true,
				planeBounds		: true,
				antialias		: true,
				maxIsometryCopies : 50
			};
			
			$scope.history = {
				actualState : 0,
				states 		: []	
			};
			
			if($scope.sceneObjects.length > 0){
				_.each($scope.sceneObjects,function(element){
					$scope.deleteObject(element);
				});
			}
			
			$scope.initHistory();
			markOpenedProject();
			$scope.cancelCameraMotion();
			$scope.camera.position.set( 0, 200, 400 );
			$scope.orbit.center.set( 0, 0, 0 );
			$scope.camera.lookAt( new THREE.Vector3() ); 
			$scope.render();
			resetRuntimeForProjectBoundary();
			recordDiagnostic("new_project", { result: "success", sourceArea: "headbar", objectCountRange: "0" });


		}
		$scope.$broadcast("$$rebind::"+"mainBurp");
	}
	
	$scope.octoPrint = function(){
		//apro la modale per l'importazione
		var modalInstance = $uibModal.open({
			templateUrl		: 'octoprintModal.html',
			controller		: 'octoPrintController',
			scope 			: $scope,
			size			: "lg",
			backdrop 		: "static"
      	});
      	
      	window.removeEventListener( 'keydown', $scope.onKeyDown );
		window.removeEventListener( 'keyup', $scope.onKeyUp );
		window.removeEventListener( 'mousedown', $scope.onWindowMouseDown );
		window.removeEventListener( 'touchstart', $scope.onWindowMouseDown );
		window.removeEventListener( 'mouseup', $scope.onWindowMouseUp );
		window.removeEventListener( 'touchend', $scope.onWindowMouseUp );
				
		modalInstance.result.then(
      		function (file) {
	      		
	      		$timeout(function(){
	      					      		
			    		  	
			    	if(isTouch){
				    	window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
						window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
			    	}else{
				    	window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
				    	window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
			    	}	
	      			window.addEventListener( 'keydown', $scope.onKeyDown, false );
		  			window.addEventListener( 'keyup', $scope.onKeyUp, false );
		  		},1000);
	  			//$scope.render();
    		}, 
    		function() {
	    		if(isTouch){
			    	window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
					window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
		    	}else{
			    	window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
			    	window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
		    	}	
	    		window.addEventListener( 'keydown', $scope.onKeyDown, false );
				window.addEventListener( 'keyup', $scope.onKeyUp, false );
    		}
		);
	}

	//apri la modale per le preferenze del progetto
	$scope.openPreferencesModal = function(){
		$(".menu-shortlinks").blur();
		$scope.orbit.enableKeys = false;
		
		// Assicurati che antialias sia inizializzato
		if($scope.modelerSettings.antialias === undefined){
			$scope.modelerSettings.antialias = true;
		}
		if($scope.modelerSettings.decimals === undefined || $scope.modelerSettings.decimals === null){
			$scope.modelerSettings.decimals = true;
		}
		if(!$scope.shareAccess){
			$scope.shareAccess = {
				enabled: false,
				unlocked: false,
				sessionPassword: ""
			};
		}
		
		var modalInstance = $uibModal.open({
			templateUrl: 'preferencesModal.html',
			controller: 'preferencesModalController',
			size: "md",
			windowClass: "preferences-modal-window",
			backdrop : "static",
			resolve: {
				preferences: function () {
					return $scope.modelerSettings;
        		},
        		presets: function(){
	        		return $scope.presets;
        		},
        		shareAccess: function(){
	        		return angular.copy($scope.shareAccess);
				},
				journalRecoverableCopiesEnabled: function(){
					return $scope.journalRecoverableCopiesEnabled;
				},
				journalReminderIntervalMinutes: function(){
					return $scope.journalReminderIntervalMinutes;
				},
				journalReminderIntervalOptions: function(){
					return journalPreferencesHelper.ALLOWED_REMINDER_INTERVAL_MINUTES.slice();
				},
				onJournalRecoverableCopiesDisabled: function(){
					return resetJournalSnapshotSelection;
        		}
        	}
      	});
      	
      	window.removeEventListener( 'keydown', $scope.onKeyDown );
		window.removeEventListener( 'keyup', $scope.onKeyUp );
		window.removeEventListener( 'mousedown', $scope.onWindowMouseDown );
		window.removeEventListener( 'touchstart', $scope.onWindowMouseDown );
		window.removeEventListener( 'mouseup', $scope.onWindowMouseUp );
		window.removeEventListener( 'touchend', $scope.onWindowMouseUp );
      	
      	modalInstance.result.then(
      		function (modalData) {
      			var preferences = modalData;
      			if(modalData && modalData.preferences){
      				preferences = modalData.preferences;
      			}
      			if(modalData && modalData.shareAccess){
      				$scope.shareAccess = modalData.shareAccess;
      			}
				if(modalData && Object.prototype.hasOwnProperty.call(modalData, "journalRecoverableCopiesEnabled")){
					var journalPreferenceStorageInstance = journalPreferenceStorage();
					var journalPreferenceResult = journalPreferencesHelper.persist(
						journalPreferenceStorageInstance,
						modalData.journalRecoverableCopiesEnabled
					);
					$scope.journalRecoverableCopiesEnabled = journalPreferenceResult.enabled;
					if(!$scope.journalRecoverableCopiesEnabled){ resetJournalSnapshotSelection(); }
					var journalReminderPreferenceResult = journalPreferencesHelper.persistReminderIntervalMinutes(
						journalPreferenceStorageInstance,
						modalData.reminderIntervalMinutes
					);
					$scope.journalReminderIntervalMinutes = journalReminderPreferenceResult.reminderIntervalMinutes;
					if(journalReminderPreferenceResult.persisted && journalReminderPreferenceResult.changed){
						resetJournalReminder();
					}
				}
	      		// Controlla se antialias è cambiato
	      		var antialiasChanged = false;
	      		if(preferences.antialias !== undefined && preferences.antialias !== $scope.modelerSettings.antialias){
	      			antialiasChanged = true;
	      		}
	      		
	      		$scope.modelerSettings = preferences;
	      	if(
	      		$scope.modelerSettings.booleanEngine === undefined ||
	      		$scope.modelerSettings.booleanEngine === null ||
	      		$scope.modelerSettings.booleanEngine === "legacyThreeCSG"
	      	){
	      		$scope.modelerSettings.booleanEngine = "manifold";
	      	}
	      	if($scope.modelerSettings.booleanEngineFallback === undefined || $scope.modelerSettings.booleanEngineFallback === null){
	      		$scope.modelerSettings.booleanEngineFallback = true;
	      	}
	      	if(preferences.decimals === undefined || preferences.decimals === null){
	      		preferences.decimals = true;
	      	}
	      	$scope.initBooleanEngine();
	      		$scope.gridSize = preferences.gridSize;
	      		$scope.maxPlaneHeight = preferences.maxPlaneHeight;
	      		
	      		// Applica sempre le nuove impostazioni auto-save (per assicurarsi che siano sincronizzate)
	      		$scope.autoSaveEnabled = preferences.autosave !== undefined ? preferences.autosave : true;
	      		$scope.autoSaveInterval = (preferences.autoSaveInterval || 30) * 1000; // Converti in millisecondi
	      		
	      		// Riavvia auto-save con nuove impostazioni (ferma il vecchio timer se presente)
	      		$scope.setupAutoSave();
	      		
	      		$scope.ruler.setModelerSettings($scope.modelerSettings);
	      		//$scope.transformerLabels.setModelerSettings($scope.modelerSettings);
	      		$scope.transformer.planeSizes.x = $scope.gridSize.w;
		  		$scope.transformer.planeSizes.y = $scope.maxPlaneHeight;
		  		$scope.transformer.planeSizes.z = $scope.gridSize.h;
		  		$scope.transformer.maxPlaneHeight = $scope.maxPlaneHeight;
		  		$scope.transformer.planeBounds = preferences.planeBounds;
	      		
	      		if($scope.modelerSettings.snap){	      		
		      		$scope.transformer.setTranslationSnap($scope.modelerSettings.translationSnap);	
					$scope.transformer.setScaleSnap($scope.modelerSettings.scaleSnap);	
					$scope.transformer.setRotationSnap(THREE.Math.degToRad($scope.modelerSettings.rotationSnap));	
				}else{
					$scope.transformer.setTranslationSnap(null);	
					$scope.transformer.setScaleSnap(null);	
					$scope.transformer.setRotationSnap(null);	
				}
				
				$scope.grid.setDecimals(preferences.decimals);
				$scope.grid.setSize(preferences.gridSize);

				// Aggiorna il preset "Personalizzate" con le nuove dimensioni
				// Questo assicura che i valori siano consistenti se l'utente riapre la modal
				if($scope.presets && $scope.presets[0]) {
					$scope.presets[0].x = preferences.gridSize.w;
					$scope.presets[0].y = preferences.maxPlaneHeight;
					$scope.presets[0].z = preferences.gridSize.h;
				}

				$scope.maxHeightPlane.setSize({
					w : preferences.gridSize.w,
					h : preferences.maxPlaneHeight
				});
				$scope.maxHeightPlane.position.copy(new THREE.Vector3(
					0,
					$scope.modelerSettings.maxPlaneHeight/2,
					-$scope.modelerSettings.gridSize.h/2
				));
				$scope.maxHeightPlane.visible = preferences.maxPlaneVisible;

				// Aggiorna la visibilità dei figli
				if(typeof $scope.maxHeightPlane.updateChildrenVisibility === 'function'){
					$scope.maxHeightPlane.updateChildrenVisibility();
				}

				// Aggiorna la geometria del piano orizzontale (plane2) per le ombre
				if($scope.plane2){
					$scope.plane2.geometry.dispose();
					$scope.plane2.geometry = new THREE.PlaneBufferGeometry(preferences.gridSize.w, preferences.gridSize.h, 1, 1);
				}
				$scope.updateWorkplaneGuides();

				// Aggiorna la shadow camera per riflettere le nuove dimensioni del piano
				if($scope.lights && $scope.lights.length > 0){
					var shadowLight = $scope.lights[0];
					if(shadowLight && shadowLight.shadow && shadowLight.shadow.camera){
						shadowLight.shadow.camera.left = -preferences.gridSize.w/2;
						shadowLight.shadow.camera.right = preferences.gridSize.w/2;
						shadowLight.shadow.camera.top = preferences.gridSize.h/2;
						shadowLight.shadow.camera.bottom = -preferences.gridSize.h/2;
						shadowLight.shadow.camera.updateProjectionMatrix();
					}
				}

				// Se antialias è cambiato, applica le modifiche (richiede reload)
				if(antialiasChanged){
					$scope.setAntialias(preferences.antialias);
					return; // setAntialias fa il reload, quindi non continuare
				}
				
				// Riapplica le immagini di sfondo se esistono, per aggiornarle alle nuove dimensioni
				if($scope.backgroundImages && (($scope.backgroundImages.horizontal && $scope.plane2) || ($scope.backgroundImages.vertical && $scope.maxHeightPlane))){
					// Ottieni le impostazioni delle immagini (se esistono)
					var imageSettings = $scope.imageSettings || {};
					
					// Riapplica l'immagine orizzontale se esiste
					if($scope.backgroundImages.horizontal && $scope.plane2){
						var horizontalSettings = imageSettings.horizontal || {maintainAspectRatio: true};
						if(typeof window.applyTextureToHorizontalPlane === 'function'){
							window.applyTextureToHorizontalPlane($scope.plane2, $scope.backgroundImages.horizontal, $scope.gridSize, $scope, horizontalSettings);
						}
					}
					
					// Riapplica l'immagine verticale se esiste
					if($scope.backgroundImages.vertical && $scope.maxHeightPlane){
						var verticalSettings = imageSettings.vertical || {maintainAspectRatio: true};
						if(typeof window.applyTextureToVerticalPlane === 'function'){
							window.applyTextureToVerticalPlane($scope.maxHeightPlane, $scope.backgroundImages.vertical, $scope, verticalSettings);
						}
					}
					
					// Forza il render
					$scope.render();
				}
				
				$scope.autosave = preferences.autosave;
				$scope.notSaved = true;

				// Triggera autosave per salvare le nuove dimensioni del piano
				if(typeof $scope.debouncedAutoSave === 'function') {
					$scope.debouncedAutoSave();
				}

	      		$scope.orbit.enableKeys = false;
	      			      		
	      		window.addEventListener( 'keydown', $scope.onKeyDown, false );
	  			window.addEventListener( 'keyup', $scope.onKeyUp, false );
	  			
	  			//if(isTouch){
			    	window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
					window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
		    	//}else{
			    	window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
			    	window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
		    	//}
		    	
		    	//aggiorno il righello
		    	var oldRuler = $scope.scene.getObjectByName("ruler",true);
		    	$scope.ruler.removeEventListener("rulerMove");
				$scope.ruler.removeEventListener("rulerEnd");
				$scope.ruler.removeEventListener("rulerUpdated");
				$scope.scene.remove(oldRuler);
				oldRuler.geometry.dispose();
				oldRuler.material.dispose();
				$(".ruler-label .measure-number").remove();
				$(".ruler-label .measure-unit").remove();
				$(".ruler-label .input-number").remove();
				$(".ruler-label").remove();
				
				$scope.ruler = new THREE.Ruler($scope.gridSize.w,$scope.gridSize.h,$scope.gridStep,$scope.renderer.domElement,$scope.orbit,$scope.transformer,$scope.scene,$scope.camera,$scope.modelerSettings, undefined, undefined, function(){
					return $scope.sceneObjects;
				});
				$scope.ruler.addEventListener("rulerMove",$scope.onRulerMove,false);
				$scope.ruler.addEventListener("rulerEnd",$scope.onRulerEnd,false);
				$scope.ruler.addEventListener("rulerUpdated",$scope.onRulerUpdated,false);
				$scope.scene.add($scope.ruler);
				
				// Inizializza TapeMeasure con callback per disattivare dopo misurazione
				$scope.tapeMeasure = new THREE.TapeMeasure($scope.renderer.domElement, $scope.scene, $scope.camera, $scope.orbit, function(){
					// Callback: disattiva tool e torna a pointer dopo aver completato la misurazione
					$scope.activeTool = "pointer";
					$scope.tapeMeasure.deactivate();
					$scope.render();
					$scope.$broadcast('$$rebind::' + 'mainBurp');
				});	
		    	
	  			$scope.render();
	  			$scope.$broadcast("$$rebind::"+"mainBurp");
    		}, 
    		function () {
// 	    		controls.enableKeys = true;
				$scope.orbit.enableKeys = false;
	    		window.addEventListener( 'keydown', $scope.onKeyDown, false );
				window.addEventListener( 'keyup', $scope.onKeyUp, false );
				//if(isTouch){
				    window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
					window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
		    	//}else{
			    	window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
			    	window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
		    	//}	
    		}
		);
	}
	
	//apre la modale per caricare immagini di sfondo
	$scope.openBackgroundImageModal = function(){
		$scope.orbit.enableKeys = false;
		
		var modalInstance = $uibModal.open({
			templateUrl: 'backgroundImageModal.html',
			controller: 'backgroundImageModalController',
			windowClass: 'background-image-modal',
			backdropClass : 'background-image-modal-backdrop',
			scope : $scope,
			size: "md",
			backdrop : "static"
      	});
      	
      	window.removeEventListener( 'keydown', $scope.onKeyDown );
		window.removeEventListener( 'keyup', $scope.onKeyUp );
		window.removeEventListener( 'mousedown', $scope.onWindowMouseDown );
		window.removeEventListener( 'touchstart', $scope.onWindowMouseDown );
		window.removeEventListener( 'mouseup', $scope.onWindowMouseUp );
		window.removeEventListener( 'touchend', $scope.onWindowMouseUp );
      	
      	modalInstance.result.then(
    		function () {
				$scope.orbit.enableKeys = false;
	    		window.addEventListener( 'keydown', $scope.onKeyDown, false );
				window.addEventListener( 'keyup', $scope.onKeyUp, false );
				window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
				window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
    		}, 
    		function () {
				$scope.orbit.enableKeys = false;
	    		window.addEventListener( 'keydown', $scope.onKeyDown, false );
				window.addEventListener( 'keyup', $scope.onKeyUp, false );
				window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
				window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
    		}
		);
	}

	//apre la modale per creare un link condivisibile del progetto corrente
	$scope.shareProjectUrl = function(){
		$(".menu-shortlinks").blur();
		if(
			!$scope.shareAccess ||
			!$scope.shareAccess.enabled ||
			!$scope.shareAccess.unlocked ||
			!$scope.shareAccess.sessionPassword
		){
			if(typeof toastr !== "undefined" && toastr && typeof toastr.warning === "function"){
				toastr.warning(ScholastiCADI18n.t("share.error.enableAndUnlock"));
			}
			return;
		}
		$scope.orbit.enableKeys = false;

		var modalInstance = $uibModal.open({
			templateUrl: 'shareUrlModal.html',
			controller: 'shareUrlModalController',
			scope : $scope,
			size: "md",
			backdrop : "static"
      	});

		var restoreEditorEvents = function(){
			$scope.orbit.enableKeys = false;
	    		window.addEventListener( 'keydown', $scope.onKeyDown, false );
			window.addEventListener( 'keyup', $scope.onKeyUp, false );
			if(isTouch){
		    	window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
				window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
	    	}else{
		    	window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );
		    	window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
	    	}
		};

		window.removeEventListener( 'keydown', $scope.onKeyDown );
		window.removeEventListener( 'keyup', $scope.onKeyUp );
		window.removeEventListener( 'mousedown', $scope.onWindowMouseDown );
		window.removeEventListener( 'touchstart', $scope.onWindowMouseDown );
		window.removeEventListener( 'mouseup', $scope.onWindowMouseUp );
		window.removeEventListener( 'touchend', $scope.onWindowMouseUp );

		modalInstance.result.then(
			function(){
				restoreEditorEvents();
			},
			function(){
				restoreEditorEvents();
			}
		);
	}

	$scope.openUpdateModal = function(){
		$scope.updateOpened = true;
		$rootScope.$broadcast("$$rebind::overlaysBurp");
	}

	$scope.openIsometrieTool = function(){
		// Se non c'è un solido selezionato, apri il modal informativo
		if($scope.selectedObjects.length <= 0){
			var modal = $('[data-remodal-id=isometrie-modal]').remodal();
			modal.open();
		} else if($scope.selectedObjects.length > 1){
			// Se sono selezionati più solidi, apri il modal che avvisa che serve solo uno
			var modal = $('[data-remodal-id=isometrie-multiple-modal]').remodal();
			modal.open();
		} else {
			// Apri il pannello isometrie
			$scope.showIsometriePanel();
		}
	}

	$scope.showIsometriePanel = function(){
		$scope.$broadcast("$$rebind::mainBurp");
		$scope.disableRender = true;
		$scope.stopAnimation();
		$scope.showIsometriePanelFlag = true;
		$("#isometrie-panel").addClass("on animated2 fadeInDown");
		
		$scope.orbit.disable();
		$scope.activeTool = "pointer";
		$timeout(function(){
			$rootScope.$broadcast("initIsometrie",{object : $scope.selectedObjects[0], gridSize:$scope.gridSize});	
		},1);
	}

	$scope.performUpdate = function(){
		$scope.updating = true;
		$rootScope.$broadcast("$$rebind::overlaysBurp");
		$http({
		    method: "post",
		    url: "updater.php",
		    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
		    transformRequest: $scope.transformRequestForPost,
		    data: {},
		    ignoreLoadingBar: true,
		    timeout : 1800000
		})
		.success(function (data, status, headers, config) {
			$scope.updateEnded = true;
			$rootScope.$broadcast("$$rebind::overlaysBurp");
			
			if(data.resp){
				if(data.resp != "ok"){
					$scope.updateResponse = data.data;	
				}
			}else{
				$scope.updateResponse = data;
			}
			//console.log(data);
		})
		.error(function(data, status, headers, config) {

		});		
	}
	
	//fai il parsing della scena salvata
	$scope.parseSavedScene = function(savedScene,objects){
		if(typeof(objects) == "undefined"){
			objects = [];
		}
		
		_.each(savedScene,function(object){
			var objIndex = -1;
			for(var o=0;o<objects.length;o++){
				if(objects[o].object.name == object.object.name){
					objIndex = o;
					break;
				}
			}
			
			if(objIndex >= 0){
				objects.splice(objIndex, 1);	
			}else{
				objects.push(object);
			}
			
			if((typeof(object.object.children) != "undefined") && object.object.children.length > 0){
				objects = $scope.parseSavedScene(object.children,objects);
			}
		});
		
		return objects;
	}

	//posiziona le repliche
	$scope.placeReplicas = function(master){
		
		var referenceMesh = $scope.scene.getObjectByName(master,true);
		var model = $scope.replicas[master].model;

		var replicaHelper = new THREE.ReplicaHelper(
			superClone(model),
			referenceMesh
		);

		if($scope.replicas[master]){
			_.each($scope.replicas[master].replicas,function(replica){
				$scope.deleteObject(replica);
			});

			$scope.replicas[master].replicas = [];
		}
		

		var hotPoints = replicaHelper.getHotPoints();


		
		_.each(hotPoints,function(points,indexOuter){
			_.each(points,function(point,index){
				if((parseFloat(point.x.toFixed(3)) != 0) || (parseFloat(point.y.toFixed(3)) != 0) || (parseFloat(point.z.toFixed(3)) != 0)){
					var meshClone = $scope.cloneMesh(referenceMesh);
					meshClone.material = referenceMesh.material.clone();

					//var meshHex = referenceMesh.material.color.getHexString();
					var meshHex = referenceMesh.originalHex.getHexString();
					var chromaColor = chroma('#'+meshHex);

					if(chromaColor.luminance() <= 0.5){
						var replicaHex = chroma('#'+meshHex).brighten(1.5).rgb();
					}else{
						var replicaHex = chroma('#'+meshHex).darken(1.5).rgb();
					}

					meshClone.material.color = new THREE.Color("rgb("+replicaHex[0]+","+replicaHex[1]+","+replicaHex[2]+")");
					meshClone.originalHex = new THREE.Color("rgb("+replicaHex[0]+","+replicaHex[1]+","+replicaHex[2]+")");
					meshClone.position.copy(point).add(referenceMesh.position.clone());
					meshClone.name = "";
					/*meshClone.initialTransformations = {
						rotation : new THREE.Euler(),
						scale : new THREE.Vector3(1,1,1),
						position : meshClone.position.clone()
					}*/

					if(model.selected == "circle" && model.types["circle"].params.keepRotation){
						var indexForRotation = index;
						if(indexOuter > 0){
							indexForRotation--;
						}

						var num = model.types["circle"].params.num;
						var angle = model.types["circle"].params.arc / num;
						var rot = -(THREE.Math.degToRad((indexForRotation+1) * angle));

						meshClone.geometry.applyMatrix(
							new THREE.Matrix4().compose(
								new THREE.Vector3(0,0,0),
								new THREE.Quaternion().setFromAxisAngle(replicaHelper.basePlane.normal,rot),
								new THREE.Vector3(1,1,1)
							)
						);
						meshClone.updateMatrix();
					}
					meshClone.replicaOf = master;
					meshClone.replicaCoords = {
						level : indexOuter,
						num : index
					}

					meshClone.children = [];

					$scope.replicas[master].replicas.push($scope.addObject(meshClone));

					if(referenceMesh.geometry.twist){
						var twister = new MOD3.ModifierStack( MOD3.LibraryThree, meshClone );
						var s = THREE.Math.degToRad(referenceMesh.geometry.twist.s);
						var t = THREE.Math.degToRad(referenceMesh.geometry.twist.t);

						var normal = new THREE.Vector3(
							Math.cos(s) * Math.sin(t),
							Math.cos(t),
							Math.sin(s) * Math.sin(t)
						);

						mod = new MOD3.Twist( 0 );
						mod.vector.xyz[0] = normal.x;
						mod.vector.xyz[1] = normal.y;
						mod.vector.xyz[2] = normal.z;

					
		            	mod.angle = THREE.Math.degToRad(referenceMesh.geometry.twist.angle);
		            	twister.addModifier( mod );
		            	twister.apply();
	            	}

	            	if(referenceMesh.geometry.taper){
						if(!twister){
							var twister = new MOD3.ModifierStack( MOD3.LibraryThree, meshClone );
						}
						mod = new MOD3.Taper(0);
						mod.force = referenceMesh.geometry.taper.taperForce;
						mod.power = referenceMesh.geometry.taper.taperPower;
					
						mod.vector.xyz[0] = $scope.taperDimensions[referenceMesh.geometry.taper.taperDimensions][0];
						mod.vector.xyz[1] = $scope.taperDimensions[referenceMesh.geometry.taper.taperDimensions][1];
						mod.vector.xyz[2] = $scope.taperDimensions[referenceMesh.geometry.taper.taperDimensions][2];

						mod.vector2.xyz[0] = $scope.taperNormals[referenceMesh.geometry.taper.taperNormal][0];
						mod.vector2.xyz[1] = $scope.taperNormals[referenceMesh.geometry.taper.taperNormal][1];
						mod.vector2.xyz[2] = $scope.taperNormals[referenceMesh.geometry.taper.taperNormal][2];
						        
				        twister.addModifier( mod );
				        twister.apply();
					}

					if(referenceMesh.geometry.bend){
						if(!twister){
							var twister = new MOD3.ModifierStack( MOD3.LibraryThree, meshClone );
						}
						mod = new MOD3.Bend();
						mod.angle = THREE.Math.degToRad(referenceMesh.geometry.bend.angle);
						mod.force = referenceMesh.geometry.bend.force;
						mod.offset = referenceMesh.geometry.bend.offset;
						mod.constraint = 0;
				        
				        twister.addModifier( mod );
				        twister.apply();
					}

					$scope.updateProjections(meshClone);
					$scope.updateWireframes(meshClone);
				}
			});
		});
	}
	
	// Shared restoration for Undo/Redo and a failed legacy Boolean History commit.
	function restoreHistorySceneSnapshot(snapshot, restoreReplicas){
		var sceneToRecover = $scope.parseSavedScene(snapshot);
		_.each($scope.sceneObjects,function(element){ $scope.deleteObject(element); });
		sceneToRecover.forEach(function(record){
			$scope.loadObject(cloneHistoryLoadRecord(record), record);
		});
		if(restoreReplicas){
			_.each($scope.sceneObjects,function(obj){ if(obj.replicaMaster){ $scope.placeReplicas(obj.name); } });
		}
	}
	// The settings panel goes on with the solid that has taken the place of its own, or closes if there is none.
	function followSettingsObject(name){
		var solid = $scope.sceneObjects.find(function(object){ return object.name === name; });
		if(solid){
			["twistNormal", "bendNormal", "taperNormal"].forEach(function(axis){ $scope.scene.remove($scope.scene.getObjectByName(axis)); });
			$scope.settingsObject = solid; // The name is the same: the camera stays where it is.
			$rootScope.$broadcast("pointToMesh", {mesh: name});
		}else{
			$rootScope.$broadcast("fireSwitchTool", {tool: "settings"});
		}
		$scope.$broadcast("$$rebind::mainBurp");
	}
	//recupera uno stato dalla storia
	$scope.recoverHistory = function(dir){
		if($scope.cancelPendingScale) $scope.cancelPendingScale();
		$timeout(function(){
			var diagnosticResult = "ignored";
			var inSettings = $scope.activeContextualTool === "settings" ? $scope.settingsObject.name : null;
			if(inSettings) $scope.recordSettingsEdit();
			//deseleziono tutti gli oggetti selezionati
			$scope.transformer.detach();
			$scope.selectionGroup.flush();
			$scope.selectedObjects = [];
			//$scope.transformerLabels.detach();
			//$scope.selectObjects();
			
			if(dir == "-"){
				//pulsante "annulla"
				if($scope.history.actualState > 0){
					diagnosticResult = "success";
					//penultimo stato
					var toRecover = $scope.history.states[$scope.history.actualState-1];
					
					restoreHistorySceneSnapshot(toRecover, true);
					$scope.deselectAll();					
					$scope.history.actualState--;
				}
			}else{
				//pulsante "ripristina"
				if($scope.history.actualState < $scope.history.states.length-1){
					diagnosticResult = "success";
					//prossimo stato
					var toRecover = $scope.history.states[$scope.history.actualState+1];
					
					restoreHistorySceneSnapshot(toRecover, false);
					$scope.deselectAll();
					$scope.history.actualState++;
				}
			}
			if(inSettings && diagnosticResult === "success") followSettingsObject(inSettings);
			$scope.$broadcast("$$rebind::historyBurp");
			
			$scope.render();
			recordDiagnostic(dir == "-" ? "undo" : "redo", { result: diagnosticResult, operation: "history", sourceArea: "headbar" });
		});
	}
	
	//funzione chiamata alla pressione del pulsante per rimuovere oggetti, o alla pressione di canc o backsapce
	$scope.removeObjects = function(){
		var del = false;
		switch($scope.selectedObjects.length){
			case 0:
				break;
			case 1:
				del = confirm(ScholastiCADI18n.t("object.deleteOneConfirm"));
				break;
			default:
				del = confirm(ScholastiCADI18n.t("object.deleteManyConfirm"));
				break;
		}
		
		if(del){
			$scope.initHistory();
			for(var c = $scope.selectionGroup.children.length ; c > 0 ; c--){
				var child = $scope.selectionGroup.children[c-1];
				$scope.deselectObject(child);
				$scope.deleteObject(child);
			}
			
			$scope.transformer.detach();
			$scope.render();
		}
	}
	
	//aggiorna la scena
	$scope.render = function(options){
		if(!$scope.disableRender){
			if($scope.orbit){
				if($scope.camera && $scope.camera instanceof THREE.PerspectiveCamera && typeof $scope.orbit.getZoomConstraint === 'function'){
					$scope.camera.zoom = $scope.orbit.getZoomConstraint();
				}
				$scope.orbit.update();
			}
			if($scope.orbitCube && typeof $scope.orbitCube.update === 'function'){
				$scope.orbitCube.update();
			}
			if($scope.steadyLight && $scope.camera){
				$scope.steadyLight.position.copy($scope.camera.position);
			}
			if($scope.steadyLightCube && $scope.cameraCube){
				$scope.steadyLightCube.position.copy($scope.cameraCube.position);
			}
			if($scope.selectionEdgeHelpers && _.size($scope.selectionEdgeHelpers) > 0){
				$scope.updateSelectionEdgeHelpersTransforms();
			}
			if($scope.refreshSelectedSurfaceGlow){
				$scope.refreshSelectedSurfaceGlow();
			}
			if($scope.renderer && $scope.scene && $scope.camera){
				var drawMainScene = function(){
				if($scope.renderSelectionBloom && $scope.renderSelectionBloom()){
					// pipeline bloom selettivo attiva (render gia eseguito)
				}else if($scope.composer && $scope.outlinePass && $scope.outlinePass.selectedObjects && $scope.outlinePass.selectedObjects.length > 0){
					$scope.composer.render();
				}else{
					$scope.renderer.render( $scope.scene, $scope.camera );
				}
				};
                var drawWithWorkplane = function(){
                    if(!options?.omitLessonReference && window.ScholastiCADPrintCheckView?.drawOnBed($scope,drawMainScene)) return;
                    if($scope.grid?.renderWithUnderside) $scope.grid.renderWithUnderside($scope.camera,$scope.plane2,drawMainScene);
                    else drawMainScene();
                };
                window.ScholastiCADLessonOverlay.draw($scope,drawWithWorkplane,options?.omitLessonReference);
                if(!options?.omitLessonReference) window.ScholastiCADPrintCheckView?.draw($scope.renderer,$scope.camera);
				$scope.updateOverlapBadges();
				
				// Aggiorna posizioni etichette TapeMeasure (mantiene dimensione costante durante zoom)
				// Aggiorna sempre, anche quando tool è disattivo, per mantenere label allineati al segmento
				if($scope.tapeMeasure){
					$scope.tapeMeasure.updateLabels();
				}
			}
			if($scope.rendererCube && $scope.sceneCube && $scope.cameraCube){
				$scope.rendererCube.render( $scope.sceneCube, $scope.cameraCube );
			}
		}
	}
	
	//ridimensiona lo screenshot da salvare
	$scope.resizeScreenshot = function(img){
		var canvas = $("#draw-area canvas");
		img.src = $scope.imageToDataUri(img, canvas.width()/2, canvas.height()/2);
		
	}
	
	//funzione per arrotondare con n cifre decimali
	$scope.round = function(value, precision) {
    	var multiplier = Math.pow(10, precision || 0);
		return Math.round(value * multiplier) / multiplier;
	}

	$scope.roundMesh = function(mesh,size,precision){
		if(THREE.MeasurementCalibration.protects(mesh)) return mesh;
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyMutation(mesh, 'Rounded edges');
		}
		
		if(size > 0){
			//$scope.scene.remove($scope.scene.getObjectByName("edges",true));
			var edges = new THREE.EdgesGeometry( mesh.geometry );
			var g = new THREE.Geometry();
			var envVertices = [];
			var meshSizes = $scope.computeMeshSizes(mesh);
			var newScale = new THREE.Vector3(1,1,1);


			newScale.x = (meshSizes.x - (2*size)) / meshSizes.x;
			newScale.y = (meshSizes.y - (2*size)) / meshSizes.y;
			newScale.z = (meshSizes.z - (2*size)) / meshSizes.z;

			//inserimento vertici da BufferGeometry a Geometry
			var a = edges.getAttribute('position').array;
			for (var i = 0; i < a.length; i+=3) {
	   			g.vertices.push(new THREE.Vector3 (a[i], a[i+1], a[i+2]));
	   		}
	   		g.mergeVertices();

			g.applyMatrix(
				new THREE.Matrix4().compose(
					new THREE.Vector3(0,0,0),
					new THREE.Quaternion(),
					newScale
				)
			);

			for(var v=0; v<g.vertices.length;v++){
				var geometry = new THREE.SphereGeometry(parseFloat(size),parseFloat(precision),parseFloat(precision)-2);

				for(var iv=0; iv<geometry.vertices.length;iv++){
					envVertices.push(geometry.vertices[iv].clone().add(g.vertices[v].clone()));
				}
			}
			
			var envGeometry = new THREE.ConvexGeometry( envVertices );

			envGeometry.computeBoundingBox();
			envGeometry.center();

			var clonedGeometry = $scope.cloneGeometry(mesh.geometry);
			clonedGeometry.vertices = envGeometry.vertices;
			clonedGeometry.faces = envGeometry.faces;
			

			mesh.geometry.dispose();
			mesh.geometry = clonedGeometry;

			mesh.geometry.roundSize = size;
			mesh.geometry.roundPrecision = precision;
			$scope.syncObjectOutline(mesh);

			//aggiorno la mappatura UV
			mesh.geometry.faceVertexUvs[0] = [];
	    	mesh.geometry.faces.forEach(function(face) {

		        var components = ['x', 'y', 'z'].sort(function(a, b) {
		            return Math.abs(face.normal[a]) > Math.abs(face.normal[b]);
		        });

		        var v1 = mesh.geometry.vertices[face.a];
		        var v2 = mesh.geometry.vertices[face.b];
		        var v3 = mesh.geometry.vertices[face.c];

		        mesh.geometry.faceVertexUvs[0].push([
		            new THREE.Vector2(v1[components[0]], v1[components[1]]),
		            new THREE.Vector2(v2[components[0]], v2[components[1]]),
		            new THREE.Vector2(v3[components[0]], v3[components[1]])
		        ]);

		    });
		}

    	mesh.geometry.uvsNeedUpdate = true;

		return mesh;
	}
	
	//workaround per chiamare $apply in modo sicuro
	$scope.safeApply = function(fn) {
		var phase = this.$root.$$phase;
		if(phase == '$apply' || phase == '$digest') {
			if(fn && (typeof(fn) === 'function')) {
				fn();
    		}
  		} else {
  			this.$apply(fn);
  		}
	};
	
	// ============================================
	// SISTEMA DI SALVATAGGIO LOCALE (localStorage)
	// ============================================
	
	// Variabili per auto-save
	$scope.autoSaveEnabled = $scope.modelerSettings.autosave !== undefined ? $scope.modelerSettings.autosave : true;
	$scope.autoSaveInterval = ($scope.modelerSettings.autoSaveInterval || 30) * 1000; // Converti secondi in millisecondi
	$scope.lastAutoSave = null;
	$scope.recentlySaved = false; // Flag per feedback visivo
	$scope.autoSaveTimer = null;
	$scope.debouncedAutoSaveTimeout = null;
	$scope.minAutoSaveInterval = 5000; // Minimo 5 secondi tra auto-save (per evitare salvataggi eccessivi)
	
	// The work held by the copy in the browser, and the work that a save still on its way is taking there.
	var workInCopy = null, workOnItsWay = null;

	// All that the copy holds but the view, piece by piece. History does not know yet an edit open in Proprietà, a drag or
	// a solid added by a program: the solids are here as they stand, by name because selecting one puts it last in the list.
	function currentWork(journalEntries){
		try{
			var work = projectParts(null, journalEntries), point = new THREE.Vector3();
			work.push(
				$scope.settingsEdits,
				// Alt locks the proportions too, while it is held. Only their button is an edit: it is counted above.
				JSON.stringify($scope.modelerSettings, function(key, value){ return key === 'lockProportions' ? undefined : value; })
			);
			$scope.scene.updateMatrixWorld();
			_.sortBy($scope.sceneObjects, "name").forEach(function(object){
				work.push(JSON.stringify(object.originalHex));
				object.geometry.vertices.forEach(function(vertex){
					point.copy(vertex).applyMatrix4(object.matrixWorld);
					work.push(point.x, point.y, point.z);
				});
			});
			return work;
		}catch(error){
			return null; // What cannot be compared is written every time.
		}
	}

	function currentView(){
		return $scope.camera.position.toArray().concat($scope.camera.zoom);
	}

	// Selecting a solid, or drawing the scene again, is enough to move a number by a few billionths.
	function sameParts(now, then){
		return !!now && !!then && now.length === then.length && now.every(function(part, index){
			return part === then[index] || (typeof part === "number" && Math.abs(part - then[index]) < 1e-6);
		});
	}

	function isInCopy(leaving){
		var last = workOnItsWay || workInCopy;
		return !!last && sameParts(currentWork(), last.work) && (!leaving || sameParts(currentView(), last.view)) &&
			// All the tabs share one copy. A tab that is not in use does not take it back from the others.
			(!!workOnItsWay || (!leaving && !document.hasFocus()) || window.scholasticadStorage.holdsLastSave());
	}

	// Preparing a large project stops the page for seconds: the automatic saving starts only when there is something new.
	// Who leaves the page finds the same view again: only then the view counts too.
	function autoSave(leaving){
		if(!$scope.autoSaveEnabled || ($scope.sceneObjects.length === 0 && !$scope.backgroundImages)) return;
		if(workOnItsWay && Date.now() - workOnItsWay.since > 60000) workOnItsWay = null; // It will not answer any more.
		if(workOnItsWay && !leaving){
			$scope.debouncedAutoSave();
		}else if(!isInCopy(leaving)){
			$scope.saveToLocalStorage(false, leaving);
		}
	}
	
	// Funzione helper per rimuovere valori undefined da un oggetto prima della serializzazione
	$scope.cleanForJSON = function(obj) {
		if (obj === null || obj === undefined) {
			return null;
		}
		if (Array.isArray(obj)) {
			return obj.map($scope.cleanForJSON).filter(function(item) { return item !== undefined; });
		}
		if (typeof obj === 'object') {
			var cleaned = {};
			for (var key in obj) {
				if (obj.hasOwnProperty(key)) {
					var cleanedValue = $scope.cleanForJSON(obj[key]);
					if (cleanedValue !== undefined) {
						cleaned[key] = cleanedValue;
					}
				}
			}
			return cleaned;
		}
		return obj;
	};

	// Funzione principale di salvataggio in localStorage
	$scope.saveToLocalStorage = function(showNotification, force, completion, journalEntriesOverride, journalBudgetOptions) {
		var completed = false;
		function complete(error, result){
			if(completed){ return; }
			completed = true;
			if(typeof completion === "function"){ completion(error || null, result || null); }
		}
		try {
			if(preparingSPJ){
				complete(new Error("Preparazione del progetto in corso."));
				return false;
			}
			// Se non è forzato (salvataggio manuale), controlla l'intervallo minimo
			if(!force && $scope.lastAutoSave) {
				var timeSinceLastSave = Date.now() - $scope.lastAutoSave;
				if(timeSinceLastSave < $scope.minAutoSaveInterval) {
					// Troppo presto, salta questo salvataggio
					complete(new Error("Salvataggio differito dall'autosave."));
					return false;
				}
			}
			
			// Verifica se ci sono oggetti da salvare
			var journalEntriesToSave = Array.isArray(journalEntriesOverride) ? journalEntriesOverride : $scope.projectJournalEntries;
			if($scope.sceneObjects.length === 0 && !$scope.backgroundImages && journalEntriesToSave.length === 0) {
				if(showNotification) {
					toastr.info(ScholastiCADI18n.t("autosave.noContent"));
				}
				complete(new Error("Nessun contenuto da salvare."));
				return false;
			}
			
			// Raccogli tutti i dati
			var meshesToSave = $scope.getMeshesForSave(false);
			var cleanedMeshes = $scope.cleanForJSON(meshesToSave);
			
			// Prepara dati sfondi
			var backgrounds = null;
			if($scope.backgroundImages && ($scope.backgroundImages.horizontal || $scope.backgroundImages.vertical)) {
				backgrounds = {
					horizontal: $scope.backgroundImages.horizontal || null,
					vertical: $scope.backgroundImages.vertical || null,
					imageSettings: $scope.imageSettings || null
				};
			}
			
			// Prepara appState
			var cameraZoom = ($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function') 
				? $scope.orbit.getZoomConstraint() 
				: $scope.cameraZoom || 1;
			
			var appState = {
				cameraZoom: cameraZoom,
				cameraPosition: [
					$scope.camera.position.x,
					$scope.camera.position.y,
					$scope.camera.position.z
				],
				modelerSettings: $scope.modelerSettings,
				gridSize: $scope.gridSize,
				maxPlaneHeight: $scope.maxPlaneHeight,
				meshesIndex: $scope.meshesIndex,
				replicas: $scope.replicas || {}
			};
			
			// Crea struttura progetto completa
			var projectData = {
				objects: cleanedMeshes,
				backgrounds: backgrounds,
				appState: appState,
				journalEntries: journalEntriesToSave,
				version: version,
				timestamp: Date.now()
			};
			if(journalBudgetOptions && journalBudgetOptions.entry){
				var baseProjectData = {
					objects: projectData.objects,
					backgrounds: projectData.backgrounds,
					appState: projectData.appState,
					journalEntries: $scope.projectJournalEntries,
					version: projectData.version,
					timestamp: projectData.timestamp
				};
				var budget = window.ScholastiCADProjectJournal.analyzeEntryBudget(baseProjectData, projectData, journalBudgetOptions.entry, journalBudgetOptions.limits);
				if(!budget.valid){
					var budgetError = new Error(budget.message);
					budgetError.code = budget.code;
					budgetError.metrics = budget.metrics;
					budgetError.canSaveWithoutSnapshot = budget.canSaveWithoutSnapshot;
					complete(budgetError);
					return false;
				}
			}
			
			// Usa il nuovo storage manager (gestisce automaticamente localStorage/IndexedDB e compressione)
			if(typeof window.scholasticadStorage !== 'undefined' && window.scholasticadStorage.save) {
				var saving = workOnItsWay = { work: currentWork(journalEntriesToSave), view: currentView(), since: Date.now() };
				window.scholasticadStorage.save(projectData, function(err, result) {
					if(workOnItsWay === saving) workOnItsWay = null;
					if(!err) workInCopy = saving;
					if(err) {
						console.error('[AutoSave] Errore durante il salvataggio:', err);
						if(showNotification) {
							toastr.error(ScholastiCADI18n.t("autosave.saveFailed"));
						}
						complete(err);
					} else {
						$scope.lastAutoSave = Date.now();
						$scope.recentlySaved = true;
						$scope.$broadcast('$$rebind::mainBurp');
						
						// Rimuovi il feedback visivo dopo 3 secondi
						$timeout(function() {
							$scope.recentlySaved = false;
							$scope.$broadcast('$$rebind::mainBurp');
						}, 3000);
						
						if(showNotification) {
							toastr.success(ScholastiCADI18n.t(result && result.method === 'indexedDB' ? "autosave.savedIndexedDb" : "autosave.savedBrowser"));
						}
						
						console.log('[AutoSave] Salvato:', {
							objects: cleanedMeshes.length,
							size: result && result.size ? result.size.toFixed(2) + 'MB' : 'sconosciuto',
							method: result && result.method || 'localStorage',
							timestamp: new Date().toISOString()
						});
						complete(null, result || { method: 'storage' });
					}
				});
				return true;
			} else {
				// Fallback al metodo vecchio se storage manager non disponibile
				var jsonString = JSON.stringify(projectData);
				var sizeBytes = new Blob([jsonString]).size;
				var sizeMB = sizeBytes / (1024 * 1024);
				
				if(sizeMB > 4) {
					console.warn('Progetto troppo grande per localStorage:', sizeMB.toFixed(2), 'MB');
					if(showNotification) {
						toastr.warning(ScholastiCADI18n.t("autosave.projectTooLarge", { size: sizeMB.toFixed(2) }));
					}
					complete(new Error("Progetto troppo grande per il fallback localStorage."));
					return false;
				}
				
				// Salva in localStorage (metodo vecchio)
				localStorageService.set('scholasticad_autosave', projectData);
				$scope.lastAutoSave = Date.now();
				$scope.recentlySaved = true;
				$scope.$broadcast('$$rebind::mainBurp');
				
				$timeout(function() {
					$scope.recentlySaved = false;
					$scope.$broadcast('$$rebind::mainBurp');
				}, 3000);
				
				if(showNotification) {
					toastr.success(ScholastiCADI18n.t("autosave.savedBrowser"));
				}
				
				console.log('[AutoSave] Salvato (fallback):', {
					objects: cleanedMeshes.length,
					size: sizeMB.toFixed(2) + 'MB',
					timestamp: new Date().toISOString()
				});
				complete(null, { method: 'localStorage-fallback', size: sizeMB });
				
				return true;
			}
		} catch(e) {
			workOnItsWay = null;
			console.error('[AutoSave] Errore durante il salvataggio:', e);
			if(e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED') {
				if(showNotification) {
					toastr.error(ScholastiCADI18n.t("autosave.storageFull"));
				}
			} else {
				if(showNotification) {
					toastr.error(ScholastiCADI18n.t("autosave.saveFailed"));
				}
			}
			complete(e);
			return false;
		}
	};
	
	// Funzione helper per caricare i dati del progetto
	function loadProjectData(saved, showConfirm) {
		// Verifica versione
		if(saved.version && saved.version !== version) {
			console.warn('[AutoSave] Versione diversa. Salvato:', saved.version, 'Attuale:', version);
			// Continua comunque, ma avvisa
		}
		
		if(showConfirm) {
			var activeLocale = ScholastiCADI18n && typeof ScholastiCADI18n.getLocale === "function" ? ScholastiCADI18n.getLocale() : currentLanguage;
			var lastSaveDate = saved.timestamp ? new Intl.DateTimeFormat(activeLocale || "it", { dateStyle:"short", timeStyle:"medium" }).format(new Date(saved.timestamp)) : ScholastiCADI18n.t("autosave.recovery.unknownDate");
			var confirmMsg = ScholastiCADI18n.t("autosave.recovery.confirm", {date:lastSaveDate});
			if(!confirm(confirmMsg)) {
				return false;
			}
		}
		$scope.projectJournalEntries = window.ScholastiCADProjectJournal.normalizeEntries(saved.journalEntries || []);
		
		// Pulisci scena corrente se necessario
		if($scope.sceneObjects.length > 0) {
			_.each($scope.sceneObjects, function(element) {
				$scope.deleteObject(element);
			});
		}

		// IMPORTANTE: Ripristina appState PRIMA di caricare gli oggetti
		// Questo assicura che gridSize sia corretto prima del caricamento
		if(saved.appState) {
			if(saved.appState.cameraZoom) {
				$scope.cameraZoom = saved.appState.cameraZoom;
				$rootScope.$broadcast("setCameraZoom", {zoom: $scope.cameraZoom});
			}
			if(saved.appState.cameraPosition && saved.appState.cameraPosition.length === 3) {
				$scope.camera.position.set(
					saved.appState.cameraPosition[0],
					saved.appState.cameraPosition[1],
					saved.appState.cameraPosition[2]
				);
			}
			if(saved.appState.modelerSettings) {
				$scope.modelerSettings = saved.appState.modelerSettings;
				// Up to 2.6.1 a new project marked the automatic saving as off while it went on. Who switched it off has an interval too.
				if($scope.modelerSettings.autosave === false && $scope.modelerSettings.autoSaveInterval == null){
					$scope.modelerSettings.autosave = true;
				}
				// Correggi selected_preset per puntare al preset corretto nell'array
				// altrimenti il binding ng-options non funziona correttamente
				if($scope.modelerSettings.selected_preset && $scope.presets) {
					var presetId = $scope.modelerSettings.selected_preset.id;
					var foundPreset = null;
					for(var i = 0; i < $scope.presets.length; i++) {
						if($scope.presets[i].id === presetId) {
							foundPreset = $scope.presets[i];
							break;
						}
					}
					if(foundPreset) {
						// Aggiorna il preset nell'array con i valori salvati
						foundPreset.x = $scope.modelerSettings.selected_preset.x || foundPreset.x;
						foundPreset.y = $scope.modelerSettings.selected_preset.y || foundPreset.y;
						foundPreset.z = $scope.modelerSettings.selected_preset.z || foundPreset.z;
						// Punta al preset nell'array
						$scope.modelerSettings.selected_preset = foundPreset;
					} else {
						// Se non trovato, usa il primo (Personalizzate)
						$scope.presets[0].x = $scope.modelerSettings.selected_preset.x || $scope.presets[0].x;
						$scope.presets[0].y = $scope.modelerSettings.selected_preset.y || $scope.presets[0].y;
						$scope.presets[0].z = $scope.modelerSettings.selected_preset.z || $scope.presets[0].z;
						$scope.modelerSettings.selected_preset = $scope.presets[0];
					}
				}
			}
			if(saved.appState.gridSize) {
				$scope.gridSize = saved.appState.gridSize;
				// Aggiorna anche modelerSettings.gridSize per consistenza
				if($scope.modelerSettings) {
					$scope.modelerSettings.gridSize = saved.appState.gridSize;
				}
				if($scope.grid && typeof $scope.grid.setSize === 'function') {
					$scope.grid.setSize(saved.appState.gridSize);
				}
				// Aggiorna anche il preset "Personalizzate" con le dimensioni salvate
				if($scope.presets && $scope.presets[0]) {
					$scope.presets[0].x = saved.appState.gridSize.w;
					$scope.presets[0].z = saved.appState.gridSize.h;
				}
				// Aggiorna boundsForInsert per i limiti del piano
				if($scope.boundsForInsert) {
					$scope.boundsForInsert.min = new THREE.Vector3(
						-saved.appState.gridSize.w/2,
						0,
						-saved.appState.gridSize.h/2
					);
					$scope.boundsForInsert.max = new THREE.Vector3(
						saved.appState.gridSize.w/2,
						0,
						saved.appState.gridSize.h/2
					);
				}
			}
			if(saved.appState.maxPlaneHeight) {
				$scope.maxPlaneHeight = saved.appState.maxPlaneHeight;
				// Aggiorna anche modelerSettings
				if($scope.modelerSettings) {
					$scope.modelerSettings.maxPlaneHeight = saved.appState.maxPlaneHeight;
				}
				// Aggiorna anche il preset "Personalizzate"
				if($scope.presets && $scope.presets[0]) {
					$scope.presets[0].y = saved.appState.maxPlaneHeight;
				}
			}
			// Aggiorna selected_preset per triggerare il watcher se necessario
			if(saved.appState.gridSize || saved.appState.maxPlaneHeight) {
				var w = saved.appState.gridSize ? saved.appState.gridSize.w : ($scope.gridSize ? $scope.gridSize.w : 250);
				var h = saved.appState.gridSize ? saved.appState.gridSize.h : ($scope.gridSize ? $scope.gridSize.h : 190);
				var maxH = saved.appState.maxPlaneHeight || $scope.maxPlaneHeight || 200;
				if($scope.modelerSettings) {
					$scope.modelerSettings.selected_preset = {
						id: 1,
						printer_name: "Personalizzate",
						x: w,
						y: maxH,
						z: h
					};
				}
			}
			if(saved.appState.meshesIndex) {
				$scope.meshesIndex = saved.appState.meshesIndex;
			}
			if(saved.appState.replicas) {
				$scope.replicas = saved.appState.replicas;
			}
		}

		// Carica oggetti (DOPO aver ripristinato gridSize)
		if(saved.objects && saved.objects.length > 0) {
			$scope.reserveObjectNames(saved.objects);
			_.each(saved.objects, function(obj) {
				try {
					// Assicurati che transformations sia sempre un array
					if(!obj.transformations || !Array.isArray(obj.transformations)) {
						obj.transformations = [];
					}
					if(!obj.object.transformations || !Array.isArray(obj.object.transformations)) {
						obj.object.transformations = [];
					}

					obj.object.name = "";
					$scope.loadObject(obj);
				} catch(err) {
					console.error('[AutoSave] Errore nel caricamento di un oggetto:', err, obj);
				}
			});
		}

		// Carica sfondi
		if(saved.backgrounds) {
			$scope.backgroundImages = {
				horizontal: saved.backgrounds.horizontal || null,
				vertical: saved.backgrounds.vertical || null
			};
			$scope.imageSettings = saved.backgrounds.imageSettings || null;

			// Applica sfondi dopo un breve delay
			$timeout(function() {
				if($scope.backgroundImages.horizontal && $scope.plane2) {
					var horizontalSettings = $scope.imageSettings && $scope.imageSettings.horizontal
						? $scope.imageSettings.horizontal
						: {maintainAspectRatio: true, anchor: 'center', opacity: 50};
					if(typeof window.applyTextureToHorizontalPlane === 'function') {
						window.applyTextureToHorizontalPlane($scope.plane2, $scope.backgroundImages.horizontal, $scope.gridSize, $scope, horizontalSettings);
					}
				}
				if($scope.backgroundImages.vertical && $scope.maxHeightPlane) {
					var verticalSettings = $scope.imageSettings && $scope.imageSettings.vertical
						? $scope.imageSettings.vertical
						: {maintainAspectRatio: true, anchor: 'center', opacity: 50};
					if(typeof window.applyTextureToVerticalPlane === 'function') {
						window.applyTextureToVerticalPlane($scope.maxHeightPlane, $scope.backgroundImages.vertical, $scope, verticalSettings);
					}
				}
				$scope.render();
			}, 200);
		}

		$scope.initHistory(true);
		$scope.render();
		resetRuntimeForProjectBoundary();

		toastr.success(ScholastiCADI18n.t("autosave.restored"));
		console.log('[AutoSave] Caricato:', {
			objects: saved.objects ? saved.objects.length : 0,
			timestamp: saved.timestamp ? new Date(saved.timestamp).toISOString() : 'sconosciuto'
		});
		
		return true;
	}
	
	// Funzione di caricamento da localStorage/IndexedDB
	$scope.loadFromLocalStorage = function(showConfirm) {
		try {
			// Prova prima con il nuovo storage manager
			if(typeof window.scholasticadStorage !== 'undefined' && window.scholasticadStorage.load) {
				window.scholasticadStorage.load(function(err, saved) {
					if(err) {
						console.error('[AutoSave] Errore durante il caricamento:', err);
						return false;
					}
					
					if(!saved) {
						// Nessun dato trovato
						return false;
					}
					
					loadProjectData(saved, showConfirm);
				});
				return true;
			}
			
			// Fallback al metodo vecchio
			var saved = localStorageService.get('scholasticad_autosave');
			if(!saved) {
				return false;
			}
			
			loadProjectData(saved, showConfirm);
			return true;
		} catch(e) {
			console.error('[AutoSave] Errore durante il caricamento:', e);
		toastr.error(ScholastiCADI18n.t("autosave.restoreFailed"));
			return false;
		}
	};
	
	// Funzione debounced per auto-save (evita salvataggi eccessivi)
	$scope.debouncedAutoSave = function() {
		if($scope.debouncedAutoSaveTimeout) {
			$timeout.cancel($scope.debouncedAutoSaveTimeout);
		}
		$scope.debouncedAutoSaveTimeout = $timeout(function() {
			// Non forzare, rispetta l'intervallo minimo
			autoSave(false);
		}, 3000); // Aspetta 3 secondi dopo l'ultima modifica
	};
	
	// Setup auto-save periodico
	$scope.setupAutoSave = function() {
		// Pulisci SEMPRE il timer esistente se presente
		if($scope.autoSaveTimer) {
			$interval.cancel($scope.autoSaveTimer);
			$scope.autoSaveTimer = null;
		}
		
		// Aggiorna impostazioni da modelerSettings
		if($scope.modelerSettings) {
			// Se autosave è undefined o null, default a true, altrimenti usa il valore (anche se false)
			$scope.autoSaveEnabled = $scope.modelerSettings.autosave !== undefined && $scope.modelerSettings.autosave !== null 
				? $scope.modelerSettings.autosave 
				: true;
			if($scope.modelerSettings.autoSaveInterval) {
				$scope.autoSaveInterval = $scope.modelerSettings.autoSaveInterval * 1000; // Converti secondi in millisecondi
			}
		}
		
		// Avvia auto-save periodico SOLO se abilitato
		if($scope.autoSaveEnabled) {
			$scope.autoSaveTimer = $interval(function() {
				// Non forzare, rispetta l'intervallo minimo
				autoSave(false);
			}, $scope.autoSaveInterval);
		} else {
			// Se disabilitato, assicurati che il timer sia null
			$scope.autoSaveTimer = null;
		}
	};
	
	// Cleanup auto-save
	$scope.cleanupAutoSave = function() {
		if($scope.autoSaveTimer) {
			$interval.cancel($scope.autoSaveTimer);
			$scope.autoSaveTimer = null;
		}
		if($scope.debouncedAutoSaveTimeout) {
			$timeout.cancel($scope.debouncedAutoSaveTimeout);
			$scope.debouncedAutoSaveTimeout = null;
		}
	};
	

	//iteratore per i figli richiamato in fase di salvataggio
	function cloneSerializableMatrix4(matrixLike){
		if(!matrixLike){
			return null;
		}
		if(matrixLike.isMatrix4 && matrixLike.elements && matrixLike.elements.length === 16){
			return matrixLike.clone();
		}
		if(matrixLike.elements && matrixLike.elements.length === 16){
			var cloned = new THREE.Matrix4();
			cloned.fromArray(matrixLike.elements);
			return cloned;
		}
		if(Array.isArray(matrixLike) && matrixLike.length === 16){
			var fromArray = new THREE.Matrix4();
			fromArray.fromArray(matrixLike);
			return fromArray;
		}
		return null;
	}

	function isIdentityMatrix4(matrix, epsilon){
		var eps = epsilon !== undefined ? epsilon : 1e-9;
		if(!matrix || !matrix.elements || matrix.elements.length !== 16){
			return false;
		}
		var identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
		for(var idx = 0; idx < 16; idx++){
			if(Math.abs(matrix.elements[idx] - identity[idx]) > eps){
				return false;
			}
		}
		return true;
	}

	function sanitizeSerializedTransformations(transformations){
		if(!Array.isArray(transformations)){
			return [];
		}
		var sanitized = [];
		_.each(transformations, function(matrixLike){
			var matrix = cloneSerializableMatrix4(matrixLike);
			if(!matrix || isIdentityMatrix4(matrix)){
				return;
			}
			sanitized.push(matrix);
		});
		return sanitized;
	}

	function syncRawTransformFromObject(object){
		if(THREE.ScholastiCADSaveTransform && THREE.ScholastiCADSaveTransform.syncObjectPoseForSave){
			THREE.ScholastiCADSaveTransform.syncObjectPoseForSave(object);
		}
	}

	function getSafeObjectColor(object, serializedMaterials){
		if(object && object.originalHex){
			if(typeof object.originalHex.clone === "function"){
				return object.originalHex.clone();
			}
			if(object.originalHex.r !== undefined && object.originalHex.g !== undefined && object.originalHex.b !== undefined){
				return new THREE.Color(object.originalHex.r, object.originalHex.g, object.originalHex.b);
			}
		}
		if(object && object.material && object.material.color){
			return object.material.color.clone();
		}
		if(serializedMaterials && serializedMaterials.length > 0 && serializedMaterials[0] && serializedMaterials[0].color !== undefined){
			return new THREE.Color().setHex(serializedMaterials[0].color);
		}
		return new THREE.Color(0x808080);
	}

	function colorFromSerializedHex(serializedHex){
		if(serializedHex === undefined || serializedHex === null){
			return null;
		}
		if(typeof serializedHex === "number"){
			return new THREE.Color().setHex(serializedHex);
		}
		if(serializedHex.r !== undefined && serializedHex.g !== undefined && serializedHex.b !== undefined){
			return new THREE.Color(serializedHex.r, serializedHex.g, serializedHex.b);
		}
		return null;
	}

	function restoreBooledChildTransformations(child, serializedChild){
		if(child._scholastiCADBooledChildTransformationsHydrated) return;
		child._scholastiCADBooledChildTransformationsHydrated = true;
		child.transformations = [];

		// Preserve the existing isometry exception when the record has no clear provenance.
		var isometry = child.geometry.type === "BooledGeometry" &&
			(serializedChild._isometrieMerge || (serializedChild._isometrieParts || []).length > 0 ||
				(serializedChild._isometriePartsSerialized || []).length > 0);
		var replay = !isometry && !THREE.ObjectLoader.isFinalLoadedGeometry(child.geometry);
		_.each(serializedChild.transformations || [], function(matrixLike){
			var matrix = cloneSerializableMatrix4(matrixLike);
			if(!matrix) return;
			child.transformations.push(matrix);
			if(replay) child.geometry.applyMatrix(matrix);
		});
	}

	function hydrateBooledChildrenFromSerialized(parsedObj, serializedObj, drawingGeometry){
		if(!parsedObj || !serializedObj || !parsedObj.geometry || parsedObj.geometry.type !== "BooledGeometry"){
			return;
		}
		var serializedChildren = (serializedObj.object && serializedObj.object.children) ? serializedObj.object.children : [];
		if(!serializedChildren.length || !parsedObj.children || !parsedObj.children.length){
			return;
		}
		var serializedChildrenByGeom = {};
		for(var sc = 0; sc < serializedChildren.length; sc++){
			if(serializedChildren[sc] && serializedChildren[sc].geometry){
				serializedChildrenByGeom[serializedChildren[sc].geometry] = serializedChildren[sc];
			}
		}
		for(var pc = 0; pc < parsedObj.children.length; pc++){
			var child = parsedObj.children[pc];
			var serializedChild = $scope.findChildInSerializedObj ? $scope.findChildInSerializedObj(serializedChildren, child.name, child.uuid) : null;
			if(!serializedChild && child.geometry && child.geometry.uuid && serializedChildrenByGeom[child.geometry.uuid]){
				serializedChild = serializedChildrenByGeom[child.geometry.uuid];
			}
			if(!serializedChild){
				continue;
			}
			if(serializedChild.name){
				child.name = serializedChild.name;
			}
			child.hole = !!serializedChild.hole;
			var childColor = colorFromSerializedHex(serializedChild.originalHex);
			if(childColor){
				child.originalHex = childColor.clone();
				if(child.material){
					if(Array.isArray(child.material)){
						_.each(child.material, function(mat){
							if(mat && mat.color){
								mat.color.copy(childColor);
							}
						});
					}else if(child.material.color){
						child.material.color.copy(childColor);
					}
				}
			}
			if(serializedChild.rawTransform && serializedChild.rawTransform.rotation && serializedChild.rawTransform.scale && serializedChild.rawTransform.translation){
				child.rawTransform = {
					rotation: new THREE.Euler(
						serializedChild.rawTransform.rotation._x,
						serializedChild.rawTransform.rotation._y,
						serializedChild.rawTransform.rotation._z,
						"XYZ"
					),
					scale: new THREE.Vector3(
						serializedChild.rawTransform.scale.x,
						serializedChild.rawTransform.scale.y,
						serializedChild.rawTransform.scale.z
					),
					translation: new THREE.Vector3(
						serializedChild.rawTransform.translation.x,
						serializedChild.rawTransform.translation.y,
						serializedChild.rawTransform.translation.z
					)
				};
			} else {
				child.rawTransform = {
					rotation: new THREE.Euler(0,0,0,"XYZ"),
					scale: new THREE.Vector3(1,1,1),
					translation: child.position ? child.position.clone() : new THREE.Vector3()
				};
			}
			if(serializedChild._preBoolWorldMatrixElements && serializedChild._preBoolWorldMatrixElements.length === 16){
				child._preBoolWorldMatrix = new THREE.Matrix4();
				child._preBoolWorldMatrix.fromArray(serializedChild._preBoolWorldMatrixElements);
			}
			if(serializedChild._isometrieMerge){
				child._isometrieMerge = true;
				child._fromIsometrie = true;
			}
			if(serializedChild._isometrieWorldMatrix && serializedChild._isometrieWorldMatrix.length === 16){
				child._isometrieWorldMatrix = new THREE.Matrix4();
				child._isometrieWorldMatrix.fromArray(serializedChild._isometrieWorldMatrix);
			}
			if(serializedChild._isometrieSeparationBaseWorldMatrix && serializedChild._isometrieSeparationBaseWorldMatrix.length === 16){
				child._isometrieSeparationBaseWorldMatrix = new THREE.Matrix4();
				child._isometrieSeparationBaseWorldMatrix.fromArray(serializedChild._isometrieSeparationBaseWorldMatrix);
			}else if(child._isometrieMerge && child._isometrieWorldMatrix){
				child._isometrieSeparationBaseWorldMatrix = child._isometrieWorldMatrix.clone();
			}
			if(Array.isArray(serializedChild._isometrieParts)){
				child._isometrieParts = [];
				for(var childIp = 0; childIp < serializedChild._isometrieParts.length; childIp++){
					var childPart = serializedChild._isometrieParts[childIp];
					if(childPart && childPart.name && childPart.matrixWorld){
						var childPartMatrix = new THREE.Matrix4();
						childPartMatrix.fromArray(childPart.matrixWorld);
						child._isometrieParts.push({
							name: childPart.name,
							matrixWorld: childPartMatrix
						});
					}
				}
			}
			if(Array.isArray(serializedChild._isometriePartsSerialized)){
				child._isometriePartsSerialized = superClone(serializedChild._isometriePartsSerialized);
			}
			var preserveChildDrawingSnapshot = drawingGeometry && drawingGeometry.has(child.geometry.uuid);
			restoreBooledChildTransformations(child, serializedChild);
			if(!preserveChildDrawingSnapshot && !child.geometry._measurementSnapshot &&
				!THREE.ObjectLoader.isFinalLoadedDrawingMesh(child.geometry) &&
				!((child.geometry.type === "ArchGeometry" || child.geometry.type === "LineSolidGeometry") &&
					THREE.ObjectLoader.isFinalLoadedGeometry(child.geometry))){
				child.position.copy(child.rawTransform.translation);
				child.rotation.set(0, 0, 0);
				child.scale.set(1, 1, 1);
			}
			child.updateMatrix();
			child.updateMatrixWorld(true);
			hydrateBooledChildrenFromSerialized(child, { object: serializedChild }, drawingGeometry);
		}
	}

	$scope.scanChildrenForSave = function(children,serializedObj,ancestorName,originals,captureHistoryGeometry){
		_.each(children,function(child,index){
			var realObj = originals.get(child.uuid);

			// Controllo null per evitare errori se l'oggetto non esiste nella scena
			if(!realObj){
				return; // continua con il prossimo child
			}
			syncRawTransformFromObject(realObj);

			// Controllo null per originalHex
			if(realObj.originalHex && typeof realObj.originalHex.clone === 'function'){
				child.originalHex = realObj.originalHex.clone();
			} else if(realObj.originalHex){
				child.originalHex = realObj.originalHex;
			} else if(realObj.material && realObj.material.color){
				child.originalHex = realObj.material.color.clone();
			}

			child.hole = !!realObj.hole;

			// Controllo null per rawTransform
			if(realObj.rawTransform){
				child.rawTransform = {
					rotation 	: realObj.rawTransform.rotation ? realObj.rawTransform.rotation.clone() : new THREE.Euler(0,0,0,"XYZ"),
					scale 		: realObj.rawTransform.scale ? realObj.rawTransform.scale.clone() : new THREE.Vector3(1,1,1),
					translation : realObj.rawTransform.translation ? realObj.rawTransform.translation.clone() : new THREE.Vector3(0,0,0)
				};
			} else {
				child.rawTransform = {
					rotation 	: new THREE.Euler(0,0,0,"XYZ"),
					scale 		: new THREE.Vector3(1,1,1),
					translation : new THREE.Vector3(0,0,0)
				};
			}

			child.transformations = sanitizeSerializedTransformations(realObj.transformations || []);
			var childGeometryRecord = serializedObj.geometries.find(function(geometry){ return geometry.uuid === child.geometry; });
			if(!captureHistoryGeometry) THREE.ObjectLoader.writeFinalDrawingMesh(childGeometryRecord, realObj.geometry);
			if(THREE.ObjectLoader.hasSerializedVertexGeometry(childGeometryRecord)){
				childGeometryRecord.modifierGeometryRepresentation = "final";
			}

			if(realObj.geometry && realObj.geometry.type == "BooledGeometry"){
				_.each(serializedObj.geometries,function(geometry,ind){
					if(realObj.geometry.uuid == geometry.uuid){
						serializedObj.geometries[ind].customGeometryAttributes = {
							faces : realObj.geometry.faces,
							vertices : realObj.geometry.vertices
						};
					}
				});
			}

			if(child.hasOwnProperty("children")){
				child.children = $scope.scanChildrenForSave(child.children,serializedObj,ancestorName,originals,captureHistoryGeometry);
			}

			if(realObj.geometry && realObj.geometry.hasOwnProperty("roundSize")){
				child.roundSize = realObj.geometry.roundSize;
			}

			if(realObj.geometry && realObj.geometry.hasOwnProperty("roundPrecision")){
				child.roundPrecision = realObj.geometry.roundPrecision;
			}

			// Salva parametri SimpleRulerGeometry per i figli delle booleane
			if(realObj.geometry && realObj.geometry.type === "SimpleRulerGeometry"){
				child.simpleRulerParams = realObj.geometry.parameters;
				child.geometryType = "SimpleRulerGeometry";
			}

			// Salva parametri SimpleSetSquareGeometry per i figli delle booleane
			if(realObj.geometry && realObj.geometry.type === "SimpleSetSquareGeometry"){
				child.simpleSetSquareParams = realObj.geometry.parameters;
				child.geometryType = "SimpleSetSquareGeometry";
                if(child.simpleSetSquareParams?.setSquareGenerator === "csg-v1" && childGeometryRecord){
                    var childSnapshot = new THREE.Geometry();
                    childSnapshot.vertices = realObj.geometry.vertices;
                    childSnapshot.faces = realObj.geometry.faces;
                    childGeometryRecord.data = childSnapshot.toJSON().data;
                    childGeometryRecord.modifierGeometryRepresentation = "final";
                }
			}

			// Salva parametri ScholafabraLogoGeometry per i figli delle booleane
			if(realObj.geometry && realObj.geometry.type === "ScholafabraLogoGeometry" && realObj.geometry.parameters){
				child.scholafabraParams = realObj.geometry.parameters;
				child.geometryType = "ScholafabraLogoGeometry";
				if(child.scholafabraParams.logoGenerator === THREE.ScholafabraLogoGeometry.CAD_GENERATOR && childGeometryRecord){
					var logoSnapshot = new THREE.Geometry();
					logoSnapshot.vertices = realObj.geometry.vertices;
					logoSnapshot.faces = realObj.geometry.faces;
					childGeometryRecord.type = "Geometry";
					delete childGeometryRecord.parameters;
					childGeometryRecord.data = logoSnapshot.toJSON().data;
					childGeometryRecord.modifierGeometryRepresentation = "final";
				}
			}

			// Salva parametri PrismapoligonaleGeometry per i figli delle booleane
			if(realObj.geometry && realObj.geometry.type === "PrismapoligonaleGeometry" && realObj.geometry.parameters){
				child.prismaParams = realObj.geometry.parameters;
				child.geometryType = "PrismapoligonaleGeometry";
			}

			// Salva parametri spline (tracciato a punti) per i figli delle booleane
			if(realObj.geometry && realObj.geometry.splineVertices){
				child.splineVertices = JSON.parse(JSON.stringify(realObj.geometry.splineVertices));
				child.splineClosedPath = realObj.geometry.splineClosedPath;
				if(realObj.geometry.splineRecipe) child.splineRecipe = superClone(realObj.geometry.splineRecipe);
				child.geometryType = "SplineExtrudeGeometry";
			}

			if(realObj._isometrieMerge){
				child._isometrieMerge = true;
			}
			if(realObj._isometrieWorldMatrix && realObj._isometrieWorldMatrix.elements){
				child._isometrieWorldMatrix = realObj._isometrieWorldMatrix.toArray();
			}
			if(realObj._isometrieSeparationBaseWorldMatrix && realObj._isometrieSeparationBaseWorldMatrix.elements){
				child._isometrieSeparationBaseWorldMatrix = realObj._isometrieSeparationBaseWorldMatrix.toArray();
			}
			if(Array.isArray(realObj._isometrieParts)){
				var childSavedParts = [];
				for(var childSaveIp = 0; childSaveIp < realObj._isometrieParts.length; childSaveIp++){
					var childSavePart = realObj._isometrieParts[childSaveIp];
					if(childSavePart && childSavePart.name && childSavePart.matrixWorld){
						childSavedParts.push({
							name: childSavePart.name,
							matrixWorld: childSavePart.matrixWorld.toArray()
						});
					}
				}
				child._isometrieParts = childSavedParts;
			}
			if(Array.isArray(realObj._isometriePartsSerialized)){
				child._isometriePartsSerialized = superClone(realObj._isometriePartsSerialized);
			}
			// Salva la matrice world pre-booleana per lo sgroup corretto
			// Questa matrice contiene la posizione originale prima del center()
			if(realObj._preBoolWorldMatrix && realObj._preBoolWorldMatrix.elements){
				child._preBoolWorldMatrixElements = Array.prototype.slice.call(realObj._preBoolWorldMatrix.elements);
				console.log("serialize: SALVATA _preBoolWorldMatrix per", realObj.name, child._preBoolWorldMatrixElements.slice(0, 4));
			} else {
				console.log("serialize: _preBoolWorldMatrix NON TROVATA per", realObj.name, "has matrix:", !!realObj._preBoolWorldMatrix);
			}

			children[index] = child;

		});

		return children;
	}

	//seleziona gli oggetti
	$scope.selectObjects = function(){
		$scope.cancelPendingScale();
		// Se tool tape è attivo, non permettere selezione
		if($scope.activeTool == "tape"){
			$scope.selectionGroup.flush();
			$scope.selectedObjects = [];
			$scope.transformer.detach();
			$scope.ruler.setObj(null);
			$scope.ruler.setTransformer($scope.transformer);
			$scope.render();
			return;
		}
		
		//$scope.cameraZoom = $scope.orbit.getZoomConstraint();
		//evidenzio gli oggetti selezionati
		$scope.highlightObjects();
		
		//svuoto il gruppo di selezione
		$scope.selectionGroup.flush();
		
		//stacco il transformer
		$scope.transformer.detach();	
		
		//stacco le transform labels
		//$scope.transformerLabels.detach();
		
		//riempio il gruppo di selezione con gli oggetti che ho selezionato

		if($scope.selectedObjects.length > 0){
			// Filtra gli oggetti undefined/null prima di aggiungerli al gruppo di selezione
			var validObjects = $scope.selectedObjects.filter(function(obj){
				return obj && obj.geometry;
			});
			
			if(validObjects.length > 0){
				_.each(validObjects,function(obj){
					if(obj.updateMatrixWorld){
						obj.updateMatrixWorld(true);
					}
					if(obj.geometry && typeof obj.geometry.computeBoundingBox === "function"){
						obj.geometry.computeBoundingBox();
					}
					if(obj.geometry && typeof obj.geometry.computeBoundingSphere === "function"){
						obj.geometry.computeBoundingSphere();
					}
				});
				//inserisco le mesh nel gruppo di selezione
				$scope.selectionGroup.addObjects(validObjects);
				//attacco il transformer al gruppo di selezione SOLO se ci sono oggetti validi
				attachingDrawingSelection = validObjects.some(function(object){
					return $scope.getDrawingSettingsFamily(object.geometry) ||
						(object.geometry.type === "ImportedGeometry" && object.userData?.depthRelief);
				});
				try{
					$scope.transformer.attach($scope.selectionGroup);
					if($scope._suppressGroundClampOnNextModeSwitch){
						$scope._suppressGroundClampOnNextModeSwitch = false;
						$scope._suppressGroundClampOnce = true;
					}
					$scope.switchTransformerMode("translate");
				}finally{
					attachingDrawingSelection = false;
					$scope._suppressGroundClampOnce = false;
				}
			}
			/*if($scope.selectedObjects.length == 1){
				//attacco le transform labels
				$scope.transformerLabels.attach($scope.selectionGroup);
				
			}else{
				//stacco le transform labels
				$scope.transformerLabels.detach();
			}*/
			$scope.ruler.setObj($scope.selectionGroup);
		}else{
			$scope.ruler.setObj(null);
		}
		
		//aggiornamento transformer nel righello
		$scope.ruler.setTransformer($scope.transformer);
		
		$scope.render();
	}
	
	//attiva / disattiva l'antialias
	$scope.setAntialias = function(toggle){
		$scope.toggleRefreshAlert(false);
		var go = false;
		
		if($scope.notSaved){
			go = confirm(ScholastiCADI18n.t("object.editUnsavedConfirm"));
		}else{
			go = true;
		}
		
		if(go){
			localStorageService.set("antialias",toggle);
			window.location.reload(true);
		}else{
			$scope.toggleRefreshAlert(true);
		}
	}
	
	//apri il pannello per allineare le mesh
	$scope.showAlignPanel = function(){
		$scope.$broadcast("$$rebind::mainBurp");
		$scope.disableRender = true;
		$scope.stopAnimation();
		$scope.showAlignPanelFlag = true;
		$("#align-panel").addClass("on animated2 fadeInDown");
		
		$scope.orbit.disable();
		$scope.activeTool = "pointer";
		$timeout(function(){
			$rootScope.$broadcast("initAlign",{objects : $scope.selectedObjects, gridSize:$scope.gridSize});	
		},1);
		
	}

	$scope.showSplitPanel = function(){
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyOperation($scope.selectedObjects, 'Split');
		}
		if(!$scope.checkSplittableObject()){
			return;
		}
		var selectedName = $scope.selectedObjects[0] && $scope.selectedObjects[0].name ? $scope.selectedObjects[0].name : null;
		if(!selectedName){
			return;
		}
		$scope.selectionGroup.flush();
		$scope.selectedObjects = [];
		var sourceObject = $scope.scene.getObjectByName(selectedName, true);
		if(!sourceObject || !sourceObject.geometry){
			return;
		}
		$scope.selectedObjects.push(sourceObject);
		$scope.$broadcast("$$rebind::mainBurp");
		$scope.disableRender = true;
		$scope.stopAnimation();
		$scope.showSplitPanelFlag = true;
		$("#split-panel").addClass("on animated2 fadeInDown");

		$scope.orbit.disable();
		$scope.activeTool = "pointer";
		$timeout(function(){
			$rootScope.$broadcast("initSplit",{object : sourceObject, gridSize:$scope.gridSize});
		},1);
	}
	
	//inizia l'animazione
	$scope.startAnimation = function(){
		if(cameraMotion) cameraMotion.keepLoop = true;
		animate();
	}
	function animate(){
		//$scope.togglePlane(false);
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = window.requestAnimationFrame( animate );
		TWEEN.update();
		$scope.render();	
	}
	
	//stoppa l'animazione
	$scope.stopAnimation = function(){
		// A view on its way arrives, whoever releases the mouse meanwhile: the loop stops then.
		if(cameraMotion){
			cameraMotion.keepLoop = false;
			return;
		}
		window.cancelAnimationFrame($scope.animationframe);
		$scope.animationframe = undefined;	
		//$scope.togglePlane(true);
	}

	//cambia la modalità del transformer
	$scope.measurementState = function(object){
		return THREE.MeasurementCalibration.state(object);
	};

	$scope.canScaleSelection = function(){
		return $scope.selectedObjects.length > 0 && !$scope.checkHammeredInSelected() &&
			!$scope.selectedObjects.some(THREE.MeasurementCalibration.protects, THREE.MeasurementCalibration);
	};

	var pendingScale = null;
	$scope.cancelPendingScale = function(){
		if(!pendingScale) return;
		var gesture = pendingScale;
		pendingScale = null;
		gesture.object.position.copy(gesture.position);
		gesture.object.quaternion.copy(gesture.rotation);
		gesture.object.scale.copy(gesture.scale);
		gesture.object.rawTransform.scale.copy(gesture.rawScale);
		gesture.object.updateMatrixWorld(true);
		$scope.transformer.cancelScaleDrag();
		$scope.arrowTransforming = false;
		$scope.transforming = false;
		$scope.orbit.setStateNone();
		$scope.stopAnimation();
	};

	$scope.canConvertMeasurementTool = function(object){
		return $scope.measurementState(object) !== "free" && !object.children.length &&
			(object.parent === $scope.scene || object.parent === $scope.selectionGroup) &&
			!object.replicaMaster && !object.replicaOf &&
			!object.geometry.workerPendingInitial && object.geometry.faces.length > 0;
	};

	$scope.convertMeasurementTool = function(object){
		if(!$scope.canConvertMeasurementTool(object)) return false;
		$scope.cancelPendingScale();
		var source = object.geometry;
		var geometry = new THREE.ImportedGeometry().copy(source);
		delete geometry.parameters;
		geometry.type = "ImportedGeometry";
		var worker = window.ScholastiCADSetSquareWorker;
		if(worker && worker.has(object)) worker.remove(object);
		object.geometry = geometry;
		delete object.userData.measurementCalibrated;
		object.userData.freeMeasurementSolid = true;
		source.dispose();
		$scope.updateWireframes();
		$scope.updateProjections();
		$scope.initHistory(undefined, undefined, {commitImmediately: true});
		$scope.render();
		return true;
	};

	$scope.switchTransformerMode = function(mode){
		if(mode === "scale" && !$scope.canScaleSelection()) return;
		if(mode !== $scope.transformer.getMode()) $scope.cancelPendingScale();
		$scope.transformer.setMode(mode);
		//$scope.transformerLabels.setMode(mode);
		//$scope.transformerLabels.update();
		$scope.render();
		$scope.$broadcast('$$rebind::' + 'mainBurp');		
	}
	
	//setta le trasparenze in base al pannello dei settings
	var settingsDimmingActive = false;
	$scope.toggleOpacities = function(settingsTarget){
		var drawingTarget = settingsTarget && $scope.getDrawingSettingsFamily(settingsTarget.geometry);
		if(drawingTarget && !settingsDimmingActive) return;
		settingsDimmingActive = !drawingTarget && $scope.activeContextualTool === "settings";
		_.each($scope.sceneObjects,function(obj){
			if($scope.getDrawingSettingsFamily(obj.geometry)) return;
			// Focus dimming must not overwrite the edited final mesh's material.
			if(obj === settingsTarget && !obj.geometry.parameters && !obj.geometry.textParams){
				return;
			}
			if(settingsDimmingActive){
				if(obj.name == $scope.settingsObject.name){
					if(obj.hole){
						obj.material.transparent = true;
						obj.material.opacity = 0.5;
					}else{
						obj.material.transparent = false;
						obj.material.opacity = 1;
					}
				}else{
					obj.material.transparent = true;
					obj.material.opacity = 0.3;
				}
			}else{
				if(obj.hole){
					obj.material.transparent = true;
					obj.material.opacity = 0.4;
				}else{
					obj.material.transparent = false;
					obj.material.opacity = 1;
				}
			}
		});
	}
	
	// The dimming around the solid open in the settings panel is only for the eyes. What is saved meanwhile, in
	// History, in the browser or in a file, has the usual opacities.
	var getMeshesForSave = $scope.getMeshesForSave;
	$scope.getMeshesForSave = function(){
		var dimmed = settingsDimmingActive ? $scope.sceneObjects.filter(function(object){
			return object !== $scope.settingsObject && object.material.opacity === 0.3 && !$scope.getDrawingSettingsFamily(object.geometry);
		}) : [];
		dimmed.forEach(function(object){
			object.material.transparent = !!object.hole;
			object.material.opacity = object.hole ? 0.4 : 1;
		});
		try{
			return getMeshesForSave.apply($scope, arguments);
		}finally{
			dimmed.forEach(function(object){
				object.material.transparent = true;
				object.material.opacity = 0.3;
			});
		}
	};

	//mostra / nascondi piano dell'ombra
	$scope.togglePlane = function(toggle){
		$scope.plane2.visible = toggle;
	}

	$scope.toggleRefreshAlert = function(toggle){
		if(toggle){
			window.addEventListener('beforeunload',$scope.toggleRefreshAlertFunction,false);	
		}else{
			window.removeEventListener('beforeunload',$scope.toggleRefreshAlertFunction);
		}
		
	}

	$scope.toggleRefreshAlertFunction = function(e) {
		var dialogText = '';
	  	e.returnValue = dialogText;
	  	return dialogText;
	}

	
	$scope.transformRequestForPost = function(obj) {
	    var str = [];
	    for(var p in obj){
	    	if(typeof obj[p] == "object"){
		    	str.push(encodeURIComponent(p) + "=" + encodeURIComponent(JSON.stringify(obj[p])));
	    	}else{
	    		str.push(encodeURIComponent(p) + "=" + encodeURIComponent(obj[p]));
	    	}
	    }
	    return str.join("&");
	}

	//scompongo un oggetto booleanizzato nelle due figure che lo hanno generato
	$scope.unBoolObjects = function(options){
		if(typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyOperation($scope.selectedObjects, 'Separate');
		}
		var unBoolOptions = options || {};
		var allowStaleIsometrieSeparation = !!unBoolOptions.allowStaleIsometrieSeparation;
		//presunto oggetto booleanizzato
		var booledObject = unBoolOptions.targetBooledObject || $scope.selectedObjects[0];
		var preserveWorld = !!(booledObject && booledObject._isometrieMerge);
		var isUserIsometrySeparation = preserveWorld && (!unBoolOptions.targetBooledObject || unBoolOptions.diagnosticUserInitiated === true);
		var isometrySeparationStartedAt = Date.now();
		var isometrySeparationDone = false;
		var isometrySeparationInputCount = booledObject && Array.isArray(booledObject._isometriePartsSerialized) && booledObject._isometriePartsSerialized.length ? booledObject._isometriePartsSerialized.length : (booledObject && Array.isArray(booledObject._isometrieParts) && booledObject._isometrieParts.length ? booledObject._isometrieParts.length : (booledObject && booledObject.children ? booledObject.children.length : 0));
		var isometrySeparationCountRange = function(count){ count = Math.max(0, Math.round(Number(count) || 0)); if(count === 0){ return "0"; } if(count === 1){ return "1"; } if(count === 2){ return "2"; } if(count <= 5){ return "3-5"; } if(count <= 10){ return "6-10"; } if(count <= 50){ return "11-50"; } return "51+"; };
		var finishIsometrySeparationDiagnostic = function(result, reasonCode, outputCount){
			if(isometrySeparationDone || !isUserIsometrySeparation){ return; }
			isometrySeparationDone = true;
			if(window.ScholastiCADDiagnostics && typeof window.ScholastiCADDiagnostics.recordDomainOperation === "function"){
				window.ScholastiCADDiagnostics.recordDomainOperation("isometry_separate", { result: result, durationMs: Date.now() - isometrySeparationStartedAt, inputCountRange: isometrySeparationCountRange(isometrySeparationInputCount), outputObjectCountRange: typeof outputCount === "number" ? isometrySeparationCountRange(outputCount) : undefined, axis: "unknown", reasonCode: reasonCode });
			}
			if(window.ScholastiCADDiagnostics && typeof window.ScholastiCADDiagnostics.captureIsometryCase === "function" && typeof window.ScholastiCADDiagnostics.describeIsometryPiece === "function"){
				var api = window.ScholastiCADDiagnostics;
				var sourcePieces = booledObject ? [api.describeIsometryPiece(booledObject, { pieceRef: "source-01" })] : [];
				var sourceGeometryKind = sourcePieces[0] && sourcePieces[0].geometryKind || "unknown";
				var generatedPieces = (separatedIsometrieParts || []).map(function(part, index){ return api.describeIsometryPiece(part, { pieceRef: "generated-" + String(index + 1).padStart(2, "0"), sourcePieceRef: "source-01", sourceGeometryKind: sourceGeometryKind, generatorIndex: index, generatorParameter: { index: index } }); });
				api.captureIsometryCase({ operation: { result: result, isometryKind: "unknown", axis: "unknown", requestedOutputMode: "separate", actualOutputMode: result === "success" ? "separate" : "unknown", requestedMemberCount: isometrySeparationInputCount, generatedMemberCount: typeof outputCount === "number" ? outputCount : 0, fallbackApplied: false, fallbackReasonCode: "unknown", durationMs: Date.now() - isometrySeparationStartedAt }, parameters: {}, sourcePieces: sourcePieces, generatedPieces: generatedPieces, sourceConstruction: typeof api.describeSourceConstruction === "function" ? api.describeSourceConstruction(booledObject) : undefined, mergeAttempt: { strategy: "unknown", steps: [], failedStep: null } });
			}
		};
		var targetWorld = null;
		var targetWorldSource = null;
		var currentWorld = null;
		var deltaWorld = null;
		var partsMap = null;
		var separatedIsometrieParts = [];
		var isometrieSeparateWorkflow = null;
		var captureMatrixElements = function(matrix){
			return matrix && matrix.elements ? matrix.elements.slice() : null;
		};
		var captureMatrixTranslation = function(matrix){
			if(!matrix || !matrix.elements){ return null; }
			return { x: matrix.elements[12], y: matrix.elements[13], z: matrix.elements[14] };
		};
		var captureVector = function(vector){
			if(!vector){ return null; }
			return { x: vector.x, y: vector.y, z: vector.z };
		};
		var initialUnBoolRuntimeFrame = null;
		if(preserveWorld && booledObject){
			var selectionGroupMatrixWorldBefore = null;
			var selectionGroupChildrenNamesBefore = [];
			if($scope.selectionGroup){
				$scope.selectionGroup.updateMatrixWorld(true);
				selectionGroupMatrixWorldBefore = $scope.selectionGroup.matrixWorld ? $scope.selectionGroup.matrixWorld.clone() : null;
				selectionGroupChildrenNamesBefore = $scope.selectionGroup.children
					? $scope.selectionGroup.children.map(function(child){ return child ? child.name : null; })
					: [];
			}
			booledObject.updateMatrixWorld(true);
			var dryRunWorldPosition = new THREE.Vector3();
			var dryRunWorldQuaternion = new THREE.Quaternion();
			var dryRunWorldScale = new THREE.Vector3();
			if(booledObject.matrixWorld){
				booledObject.matrixWorld.decompose(dryRunWorldPosition, dryRunWorldQuaternion, dryRunWorldScale);
			}
			initialUnBoolRuntimeFrame = {
				selectedObjectName: booledObject.name || null,
				parentType: booledObject.parent ? booledObject.parent.type : null,
				parentName: booledObject.parent ? booledObject.parent.name : null,
				parentIsSelectionGroup: !!(booledObject.parent && booledObject.parent.type === "SelectionGroup"),
				selectionGroupChildrenNames: selectionGroupChildrenNamesBefore,
				selectionGroupPosition: $scope.selectionGroup ? captureVector($scope.selectionGroup.position) : null,
				selectionGroupMatrixWorld: captureMatrixElements(selectionGroupMatrixWorldBefore),
				selectionGroupMatrixWorldTranslation: captureMatrixTranslation(selectionGroupMatrixWorldBefore),
				dryRunDetachPreserveWorld: {
					position: captureVector(dryRunWorldPosition),
					scale: captureVector(dryRunWorldScale)
				},
				positionBeforeUpdate: captureVector(booledObject.position),
				matrixBeforeUpdate: captureMatrixElements(booledObject.matrix),
				matrixBeforeUpdateTranslation: captureMatrixTranslation(booledObject.matrix),
				matrixWorldBeforeUpdate: captureMatrixElements(booledObject.matrixWorld),
				matrixWorldBeforeUpdateTranslation: captureMatrixTranslation(booledObject.matrixWorld),
				rawTransformTranslation: booledObject.rawTransform && booledObject.rawTransform.translation
					? captureVector(booledObject.rawTransform.translation)
					: null,
				isometrieWorldMatrix: booledObject._isometrieWorldMatrix ? booledObject._isometrieWorldMatrix.toArray() : null,
				isometrieWorldMatrixTranslation: captureMatrixTranslation(booledObject._isometrieWorldMatrix),
				isometrieSeparationBaseWorldMatrix: booledObject._isometrieSeparationBaseWorldMatrix ? booledObject._isometrieSeparationBaseWorldMatrix.toArray() : null,
				isometrieSeparationBaseWorldMatrixTranslation: captureMatrixTranslation(booledObject._isometrieSeparationBaseWorldMatrix)
			};
			initialUnBoolRuntimeFrame.positionAfterUpdate = captureVector(booledObject.position);
			initialUnBoolRuntimeFrame.matrixAfterUpdate = captureMatrixElements(booledObject.matrix);
			initialUnBoolRuntimeFrame.matrixAfterUpdateTranslation = captureMatrixTranslation(booledObject.matrix);
			initialUnBoolRuntimeFrame.matrixWorldAfterUpdate = captureMatrixElements(booledObject.matrixWorld);
			initialUnBoolRuntimeFrame.matrixWorldAfterUpdateTranslation = captureMatrixTranslation(booledObject.matrixWorld);
		}
		var isIsometrieDebugEnabled = function(){
			return typeof window !== "undefined" && window.SCHOLASTICAD_ISOMETRIE_DEBUG === true;
		};
		var isIsometrieTraceTransformsEnabled = function(){
			return typeof window !== "undefined" && window.SCHOLASTICAD_ISOMETRIE_TRACE_TRANSFORMS === true;
		};
		var pushIsometrieDebugEvent = function(eventName, payload){
			if(!isIsometrieDebugEnabled()){
				return null;
			}
			if(typeof window !== "undefined" && window.logScholastiCADIsometrieDebugEvent){
				return window.logScholastiCADIsometrieDebugEvent(eventName, payload || {});
			}
			window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG = window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG || [];
			var entry = {
				event: eventName,
				time: new Date().toISOString(),
				payload: payload || {}
			};
			window.SCHOLASTICAD_ISOMETRIE_DEBUG_LOG.push(entry);
			return entry;
		};
		var fmtVec = function(v){
			if(!v){ return "null"; }
			return "[" + v.x.toFixed(3) + ", " + v.y.toFixed(3) + ", " + v.z.toFixed(3) + "]";
		};
		var matTranslation = function(m){
			if(!m || !m.elements){ return "null"; }
			return "[" + m.elements[12].toFixed(3) + ", " + m.elements[13].toFixed(3) + ", " + m.elements[14].toFixed(3) + "]";
		};
		var vecDiagnostic = function(v){
			if(!v){ return null; }
			return { x: v.x, y: v.y, z: v.z };
		};
		var matrixDiagnostic = function(m){
			return m && m.elements ? m.elements.slice() : null;
		};
		var matrixTranslationDiagnostic = function(m){
			if(!m || !m.elements){ return null; }
			return { x: m.elements[12], y: m.elements[13], z: m.elements[14] };
		};
		var worldBoxDiagnostic = function(obj){
			if(!obj){
				return null;
			}
			obj.updateMatrixWorld(true);
			var box = null;
			if(obj.geometry){
				obj.geometry.computeBoundingBox();
				if(obj.geometry.boundingBox){
					box = obj.geometry.boundingBox.clone();
					box.applyMatrix4(obj.matrixWorld);
				}
			}
			if(!box){
				box = new THREE.Box3().setFromObject(obj);
			}
			if(!box || box.isEmpty()){
				return null;
			}
			var center = box.getCenter(new THREE.Vector3());
			var size = box.getSize(new THREE.Vector3());
			return {
				min: vecDiagnostic(box.min),
				max: vecDiagnostic(box.max),
				center: vecDiagnostic(center),
				size: vecDiagnostic(size)
			};
		};
		var boxDiagnosticFromBox = function(box){
			if(!box || box.isEmpty()){
				return null;
			}
			var center = box.getCenter(new THREE.Vector3());
			var size = box.getSize(new THREE.Vector3());
			return {
				min: vecDiagnostic(box.min),
				max: vecDiagnostic(box.max),
				center: vecDiagnostic(center),
				size: vecDiagnostic(size)
			};
		};
		var worldBoxForObject = function(obj){
			if(!obj){
				return null;
			}
			obj.updateMatrixWorld(true);
			var box = null;
			if(obj.geometry && typeof obj.geometry.computeBoundingBox === "function"){
				obj.geometry.computeBoundingBox();
				if(obj.geometry.boundingBox){
					box = obj.geometry.boundingBox.clone();
					box.applyMatrix4(obj.matrixWorld);
				}
			}
			if(!box){
				box = new THREE.Box3().setFromObject(obj);
			}
			if(!box || box.isEmpty()){
				return null;
			}
			return box;
		};
		var objectRuntimeStateDiagnostic = function(obj){
			if(!obj){
				return null;
			}
			var parent = obj.parent || null;
			var state = {
				name: obj.name || null,
				parentType: parent ? parent.type : null,
				parentName: parent ? parent.name : null,
				parentIsSelectionGroup: !!(parent && parent.type === "SelectionGroup"),
				position: vecDiagnostic(obj.position),
				matrix: matrixDiagnostic(obj.matrix),
				matrixTranslation: matrixTranslationDiagnostic(obj.matrix),
				matrixWorld: matrixDiagnostic(obj.matrixWorld),
				matrixWorldTranslation: matrixTranslationDiagnostic(obj.matrixWorld),
				rawTransformTranslation: obj.rawTransform && obj.rawTransform.translation
					? vecDiagnostic(obj.rawTransform.translation)
					: null,
				isometrieWorldMatrixTranslation: obj._isometrieWorldMatrix
					? matrixTranslationDiagnostic(obj._isometrieWorldMatrix)
					: null,
				isometrieSeparationBaseWorldMatrixTranslation: obj._isometrieSeparationBaseWorldMatrix
					? matrixTranslationDiagnostic(obj._isometrieSeparationBaseWorldMatrix)
					: null
			};
			if(obj.updateMatrixWorld){
				obj.updateMatrixWorld(true);
				state.afterUpdateMatrixWorldTranslation = matrixTranslationDiagnostic(obj.matrixWorld);
			}
			return state;
		};
		var selectionGroupRuntimeStateDiagnostic = function(){
			if(!$scope.selectionGroup){
				return null;
			}
			$scope.selectionGroup.updateMatrixWorld(true);
			return {
				position: vecDiagnostic($scope.selectionGroup.position),
				matrixWorldTranslation: matrixTranslationDiagnostic($scope.selectionGroup.matrixWorld),
				childrenNames: $scope.selectionGroup.children
					? $scope.selectionGroup.children.map(function(child){ return child ? child.name : null; })
					: []
			};
		};
		var aggregateWorldBoxForObjects = function(objects){
			if(!objects || objects.length === 0){
				return null;
			}
			var aggregate = new THREE.Box3();
			var hasBox = false;
			for(var ab = 0; ab < objects.length; ab++){
				var box = worldBoxForObject(objects[ab]);
				if(box){
					aggregate.union(box);
					hasBox = true;
				}
			}
			return hasBox ? aggregate : null;
		};
		var expectedPartCenterDiagnostic = function(partName){
			if(!partsMap || !partsMap[partName] || !deltaWorld){
				return null;
			}
			var expectedWorld = new THREE.Matrix4().multiplyMatrices(deltaWorld, partsMap[partName].clone());
			var expectedPos = new THREE.Vector3();
			var expectedQuat = new THREE.Quaternion();
			var expectedScale = new THREE.Vector3();
			expectedWorld.decompose(expectedPos, expectedQuat, expectedScale);
			return expectedPos;
		};
		var logSeparationDiagnostic = function(stage, extra){
			if(!preserveWorld){
				return;
			}
			var eventName = stage === "after-separate"
				? "isometrie-separate-after"
				: "isometrie-separate-before";
			pushIsometrieDebugEvent(eventName, _.extend({
				stage: stage,
				objectName: booledObject ? booledObject.name : null,
				objectParentType: booledObject && booledObject.parent ? booledObject.parent.type : null,
				objectParentName: booledObject && booledObject.parent ? booledObject.parent.name : null,
				objectPosition: booledObject ? vecDiagnostic(booledObject.position) : null,
				objectMatrix: booledObject ? matrixDiagnostic(booledObject.matrix) : null,
				objectMatrixTranslation: booledObject ? matrixTranslationDiagnostic(booledObject.matrix) : null,
				objectMatrixWorld: booledObject ? matrixDiagnostic(booledObject.matrixWorld) : null,
				objectMatrixWorldTranslation: booledObject ? matrixTranslationDiagnostic(booledObject.matrixWorld) : null,
				rawTransformTranslation: booledObject && booledObject.rawTransform && booledObject.rawTransform.translation
					? vecDiagnostic(booledObject.rawTransform.translation)
					: null,
				currentWorld: matrixDiagnostic(currentWorld),
				currentWorldTranslation: matrixTranslationDiagnostic(currentWorld),
				isometrieWorldMatrix: booledObject && booledObject._isometrieWorldMatrix ? booledObject._isometrieWorldMatrix.toArray() : null,
				isometrieWorldMatrixTranslation: booledObject && booledObject._isometrieWorldMatrix ? matrixTranslationDiagnostic(booledObject._isometrieWorldMatrix) : null,
				isometrieSeparationBaseWorldMatrix: booledObject && booledObject._isometrieSeparationBaseWorldMatrix ? booledObject._isometrieSeparationBaseWorldMatrix.toArray() : null,
				isometrieSeparationBaseWorldMatrixTranslation: booledObject && booledObject._isometrieSeparationBaseWorldMatrix ? matrixTranslationDiagnostic(booledObject._isometrieSeparationBaseWorldMatrix) : null,
				targetWorldSource: targetWorldSource,
				targetWorld: matrixDiagnostic(targetWorld),
				targetWorldTranslation: matrixTranslationDiagnostic(targetWorld),
				deltaWorld: matrixDiagnostic(deltaWorld),
				deltaWorldTranslation: matrixTranslationDiagnostic(deltaWorld),
				mergeWorldBoundingBox: worldBoxDiagnostic(booledObject)
			}, extra || {}));
		};
		var logPartSeparationDiagnostic = function(partName, partObj, sourceLabel){
			if(!preserveWorld || !partObj || !isIsometrieTraceTransformsEnabled()){
				return;
			}
			partObj.updateMatrixWorld(true);
			var expectedCenter = expectedPartCenterDiagnostic(partName);
			var actualBox = worldBoxDiagnostic(partObj);
			var actualCenter = actualBox && actualBox.center ? actualBox.center : vecDiagnostic(partObj.position);
			var delta = expectedCenter && actualCenter ? {
				x: actualCenter.x - expectedCenter.x,
				y: actualCenter.y - expectedCenter.y,
				z: actualCenter.z - expectedCenter.z
			} : null;
			pushIsometrieDebugEvent("isometrie-separate-part", {
				stage: "part-after-separate",
				objectName: booledObject ? booledObject.name : null,
				partName: partName,
				source: sourceLabel || null,
				targetWorldSource: targetWorldSource,
				expectedCenter: vecDiagnostic(expectedCenter),
				actualCenter: actualCenter,
				delta: delta,
				partPosition: vecDiagnostic(partObj.position),
				partMatrixWorld: partObj.matrixWorld ? partObj.matrixWorld.toArray() : null,
				partWorldBoundingBox: actualBox
			});
		};
		var moveToScenePreserveWorld = function(obj, label){
			if(!obj){
				return;
			}
			obj.updateMatrixWorld(true);
			var prevWorld = obj.matrixWorld.clone();
			if(obj.parent && obj.parent !== $scope.scene){
				obj.parent.remove(obj);
				$scope.scene.add(obj);
				var pos = new THREE.Vector3();
				var quat = new THREE.Quaternion();
				var scale = new THREE.Vector3();
				prevWorld.decompose(pos, quat, scale);
				obj.position.copy(pos);
				obj.quaternion.copy(quat);
				obj.scale.copy(scale);
				obj.rotation.setFromQuaternion(quat, "XYZ");
				if(obj.rawTransform){
					obj.rawTransform.translation.copy(obj.position);
					obj.rawTransform.rotation.copy(obj.rotation);
					obj.rawTransform.scale.copy(obj.scale);
				}
				obj.updateMatrixWorld(true);
				if(isIsometrieTraceTransformsEnabled()){
					console.log("separa: reparent preserve world", label || "", {
						before: matTranslation(prevWorld),
						after: matTranslation(obj.matrixWorld)
					});
				}
			}
		};
		var ensureDeltaWorld = function(label){
			if(!preserveWorld || !targetWorld || deltaWorld){
				return;
			}
			booledObject.updateMatrixWorld(true);
			currentWorld = booledObject.matrixWorld.clone();
			deltaWorld = new THREE.Matrix4().multiplyMatrices(currentWorld, new THREE.Matrix4().getInverse(targetWorld));
			if(isIsometrieTraceTransformsEnabled()){
				console.log("separa: deltaWorld calcolato", {
					label: label || "",
					parentType: booledObject.parent ? booledObject.parent.type : "null",
					targetWorldSource: targetWorldSource,
					targetWorldT: matTranslation(targetWorld),
					currentWorldT: matTranslation(currentWorld),
					deltaWorldT: matTranslation(deltaWorld)
				});
			}
		};
		var isRotationalIsometrieSeparation = function(parts){
			if(!preserveWorld || !parts || parts.length < 2){
				return false;
			}
			for(var rp = 0; rp < parts.length; rp++){
				var partName = typeof parts[rp] === "string"
					? parts[rp]
					: (parts[rp] && parts[rp].name ? parts[rp].name : null);
				if(partName && partName.indexOf("_rotated_") !== -1){
					return true;
				}
			}
			return false;
		};
		var describeSelectionAnchorParts = function(parts){
			var names = [];
			if(parts){
				for(var dp = 0; dp < parts.length; dp++){
					names.push(parts[dp] && parts[dp].name ? parts[dp].name : null);
				}
			}
			return names;
		};
		var worldCenterForSeparatedPart = function(partObj){
			if(!partObj){
				return null;
			}
			partObj.updateMatrixWorld(true);
			if(partObj.geometry && typeof partObj.geometry.computeBoundingBox === "function"){
				partObj.geometry.computeBoundingBox();
				if(partObj.geometry.boundingBox){
					var box = partObj.geometry.boundingBox.clone();
					box.applyMatrix4(partObj.matrixWorld);
					return box.getCenter(new THREE.Vector3());
				}
			}
			var pos = new THREE.Vector3();
			partObj.getWorldPosition(pos);
			return pos;
		};
		var restoreNestedIsometrieMetadataFromSerialized = function(obj, serializedJson){
			if(!obj || !serializedJson){
				return;
			}
			var source = serializedJson;
			var objectSource = serializedJson.object || {};
			var readRootOrObject = function(key){
				return source[key] !== undefined ? source[key] : objectSource[key];
			};
			var matrixFromSerialized = function(raw){
				if(!Array.isArray(raw) || raw.length !== 16){
					return null;
				}
				var matrix = new THREE.Matrix4();
				matrix.fromArray(raw);
				return matrix;
			};
			var rawIsometrieMerge = readRootOrObject("_isometrieMerge");
			if(rawIsometrieMerge){
				obj._isometrieMerge = true;
				obj._fromIsometrie = true;
			}
			var rawWorldMatrix = readRootOrObject("_isometrieWorldMatrix");
			var worldMatrix = matrixFromSerialized(rawWorldMatrix);
			if(worldMatrix){
				obj._isometrieWorldMatrix = worldMatrix;
			}
			var rawSeparationBase = readRootOrObject("_isometrieSeparationBaseWorldMatrix");
			var separationBase = matrixFromSerialized(rawSeparationBase);
			if(separationBase){
				obj._isometrieSeparationBaseWorldMatrix = separationBase;
			}else if(obj._isometrieMerge && obj._isometrieWorldMatrix){
				obj._isometrieSeparationBaseWorldMatrix = obj._isometrieWorldMatrix.clone();
			}
			var rawParts = readRootOrObject("_isometrieParts");
			if(Array.isArray(rawParts)){
				obj._isometrieParts = [];
				for(var rip = 0; rip < rawParts.length; rip++){
					var rawPart = rawParts[rip];
					var partMatrix = rawPart && rawPart.matrixWorld ? matrixFromSerialized(rawPart.matrixWorld) : null;
					if(rawPart && rawPart.name && partMatrix){
						obj._isometrieParts.push({
							name: rawPart.name,
							matrixWorld: partMatrix
						});
					}
				}
			}
			var rawSerializedParts = readRootOrObject("_isometriePartsSerialized");
			if(Array.isArray(rawSerializedParts)){
				obj._isometriePartsSerialized = superClone(rawSerializedParts);
			}
		};
		var selectSeparatedIsometriePartsWithSemanticAnchor = function(parts, branch){
			var gate = {
				preserveWorld: !!preserveWorld,
				hasSelectionGroup: !!$scope.selectionGroup,
				hasAnchoredSelectionMethod: !!($scope.selectionGroup && typeof $scope.selectionGroup.addObjectsWithWorldAnchor === "function"),
				partsCount: parts ? parts.length : 0,
				partNames: describeSelectionAnchorParts(parts),
				rotationalByName: isRotationalIsometrieSeparation(parts),
				applied: false,
				reason: null
			};
			if(!gate.rotationalByName){
				gate.reason = "not-rotational-by-name";
				pushIsometrieDebugEvent("isometrie-separate-selection-world-anchor-gate", gate);
				return null;
			}
			if(!$scope.selectionGroup){
				gate.reason = "missing-selection-group";
				pushIsometrieDebugEvent("isometrie-separate-selection-world-anchor-gate", gate);
				return null;
			}
			if(typeof $scope.selectionGroup.addObjectsWithWorldAnchor !== "function"){
				gate.reason = "missing-addObjectsWithWorldAnchor";
				pushIsometrieDebugEvent("isometrie-separate-selection-world-anchor-gate", gate);
				return null;
			}
			var sum = new THREE.Vector3();
			var count = 0;
			for(var ap = 0; ap < parts.length; ap++){
				var center = worldCenterForSeparatedPart(parts[ap]);
				if(center && isFinite(center.x) && isFinite(center.y) && isFinite(center.z)){
					sum.add(center);
					count++;
				}
			}
			if(count <= 0){
				gate.reason = "no-finite-part-centers";
				pushIsometrieDebugEvent("isometrie-separate-selection-world-anchor-gate", gate);
				return null;
			}
			var semanticAnchor = sum.divideScalar(count);
			$scope.transformer.detach();
			$scope.selectionGroup.flush();
			$scope.selectedObjects = parts.slice();
			$scope.selectionGroup.addObjectsWithWorldAnchor(parts, semanticAnchor);
			$scope.transformer.attach($scope.selectionGroup);
			if($scope.switchTransformerMode){
				$scope._suppressGroundClampOnce = true;
				try{
					$scope.switchTransformerMode("translate");
				}catch(error){
					$scope._suppressGroundClampOnce = false;
					throw error;
				}
			}
			if($scope.ruler && $scope.ruler.setObj){
				$scope.ruler.setObj($scope.selectionGroup);
			}
			gate.applied = true;
			gate.reason = "world-anchor-selection-applied";
			gate.branch = branch || null;
			gate.semanticAnchor = vecDiagnostic(semanticAnchor);
			gate.selectionGroupPosition = vecDiagnostic($scope.selectionGroup.position);
			gate.transformerTargetPosition = $scope.transformer && $scope.transformer.object
				? vecDiagnostic($scope.transformer.object.position)
				: null;
			pushIsometrieDebugEvent("isometrie-separate-selection-world-anchor-gate", gate);
			return semanticAnchor;
		};
		isometrieSeparateWorkflow = preserveWorld &&
			THREE.ScholastiCADIsometrieSeparateWorkflow &&
			typeof THREE.ScholastiCADIsometrieSeparateWorkflow.prepare === "function"
				? THREE.ScholastiCADIsometrieSeparateWorkflow.prepare(booledObject)
				: null;
		if(preserveWorld){
			pushIsometrieDebugEvent("isometrie-separate-runtime-frame", {
				stage: "entry",
				selectedObjectName: booledObject ? booledObject.name : null,
				selectedObjects: $scope.selectedObjects ? $scope.selectedObjects.map(function(obj){ return obj ? obj.name : null; }) : [],
				initialFrame: initialUnBoolRuntimeFrame,
				workflowPrepared: !!isometrieSeparateWorkflow,
				workflowReport: isometrieSeparateWorkflow ? isometrieSeparateWorkflow.report : null
			});
		}
		if(isometrieSeparateWorkflow){
			targetWorld = isometrieSeparateWorkflow.targetWorld;
			targetWorldSource = isometrieSeparateWorkflow.targetWorldSource;
			currentWorld = isometrieSeparateWorkflow.currentWorld;
			deltaWorld = isometrieSeparateWorkflow.deltaWorld;
			partsMap = isometrieSeparateWorkflow.partsMap;
		}else if(preserveWorld && booledObject && booledObject._isometrieSeparationBaseWorldMatrix) {
			targetWorld = booledObject._isometrieSeparationBaseWorldMatrix.clone();
			targetWorldSource = "separation-base";
		}else if(preserveWorld && booledObject && booledObject._isometrieWorldMatrix) {
			targetWorld = booledObject._isometrieWorldMatrix.clone();
			targetWorldSource = "isometrie-world-fallback";
		}
		if(!isometrieSeparateWorkflow && preserveWorld && booledObject && Array.isArray(booledObject._isometrieParts)) {
			partsMap = {};
			for(var p = 0; p < booledObject._isometrieParts.length; p++) {
				var part = booledObject._isometrieParts[p];
				if(part && part.name && part.matrixWorld) {
					partsMap[part.name] = part.matrixWorld.clone();
				}
			}
		}
		if(preserveWorld && booledObject){
			if(!currentWorld){
				booledObject.updateMatrixWorld(true);
				currentWorld = booledObject.matrixWorld.clone();
			}
			if(targetWorld && !deltaWorld){
				deltaWorld = new THREE.Matrix4().multiplyMatrices(currentWorld, new THREE.Matrix4().getInverse(targetWorld));
			}
			logSeparationDiagnostic("before-separate", {
				partNames: partsMap ? Object.keys(partsMap) : [],
				workflowReport: isometrieSeparateWorkflow ? isometrieSeparateWorkflow.report : null
			});
		}
		if($scope.dbgTransform) {
			$scope.dbgTransform("separa-before", booledObject);
		}

		if(!booledObject || !booledObject.geometry){
			finishIsometrySeparationDiagnostic("failure", "invalid-selection");
			pushIsometrieDebugEvent("isometrie-separate-invalid-target", {
				reason: "missing-booled-object-or-geometry",
				allowStaleIsometrieSeparation: allowStaleIsometrieSeparation,
				hasTargetOverride: !!unBoolOptions.targetBooledObject,
				selectedObjects: $scope.selectedObjects ? $scope.selectedObjects.map(function(obj){ return obj ? obj.name : null; }) : []
			});
			if(typeof console !== "undefined" && console.warn){
				console.warn("Separa Isometria bloccato: oggetto target non valido.", booledObject);
			}
			return;
		}

		if(booledObject.geometry.type == "BooledGeometry" && booledObject.children.length > 0){
			if(preserveWorld && Array.isArray(booledObject._isometriePartsSerialized) && booledObject._isometriePartsSerialized.length > 0){
				var mergeWorldBBoxBeforeSerializedSeparate = worldBoxForObject(booledObject);
				var isometrieSeparability = THREE.ScholastiCADIsometrieSeparationSafety &&
					typeof THREE.ScholastiCADIsometrieSeparationSafety.evaluateIsometrieSeparability === "function"
						? THREE.ScholastiCADIsometrieSeparationSafety.evaluateIsometrieSeparability(booledObject, {
							tolerance: 1e-5,
							staleThreshold: 1e-3
						})
						: {
							separable: false,
							invalidated: true,
							reason: "missing-isometrie-safety-helper",
							maxSizeDelta: null,
							tolerance: 1e-5,
							staleThreshold: 1e-3
						};
				pushIsometrieDebugEvent("isometrie-separate-safety-check", {
					branch: "serialized-parts",
					objectName: booledObject ? booledObject.name : null,
					result: isometrieSeparability,
					allowStaleIsometrieSeparation: allowStaleIsometrieSeparation
				});
				if(isometrieSeparability && isometrieSeparability.separable === false){
					if(allowStaleIsometrieSeparation && isometrieSeparability.reason === "post-merge-edit-stale-metadata"){
						pushIsometrieDebugEvent("isometrie-separate-safety-bypass", {
							branch: "serialized-parts",
							objectName: booledObject ? booledObject.name : null,
							reason: "user-confirmed-discard-post-merge-edit",
							result: isometrieSeparability
						});
					}else{
						var staleModalOpened = false;
						if(isometrieSeparability.reason === "post-merge-edit-stale-metadata" && typeof $ !== "undefined" && $.fn && typeof $.fn.remodal === "function"){
							var staleModalElement = $('[data-remodal-id=isometrie-separation-safety-modal]');
							var staleModal = staleModalElement.length ? staleModalElement.remodal() : null;
							if(staleModal && typeof staleModal.open === "function"){
								var staleDiscardButton = $("#isometrie-separation-confirm-discard");
								var capturedBooledObject = booledObject;
								staleDiscardButton.off("click.isometrieSafety").one("click.isometrieSafety", function(){
									var discardAndSeparate = function(){
									$scope.unBoolObjects({
										allowStaleIsometrieSeparation: true,
										diagnosticUserInitiated: true,
										targetBooledObject: capturedBooledObject
										});
									};
									if($scope.$root && $scope.$root.$$phase){
										discardAndSeparate();
									}else{
										$scope.$apply(discardAndSeparate);
									}
								});
								staleModal.open();
								staleModalOpened = true;
							}
						}
						if(!staleModalOpened && typeof console !== "undefined" && console.warn){
							console.warn("Separa Isometria bloccato dalla guardia di sicurezza.", isometrieSeparability);
						}
						return;
					}
				}
				// Evita duplicati: stacca l'oggetto unito dal gruppo selezione prima di ricostruire i pezzi
				pushIsometrieDebugEvent("isometrie-separate-selection-detach-stage", {
					stage: "before-detach-remove-reset",
					object: objectRuntimeStateDiagnostic(booledObject),
					selectionGroup: selectionGroupRuntimeStateDiagnostic(),
					mergeWorldBBoxBeforeSerializedSeparate: boxDiagnosticFromBox(mergeWorldBBoxBeforeSerializedSeparate),
					currentWorldTranslation: matrixTranslationDiagnostic(currentWorld),
					deltaWorldTranslation: matrixTranslationDiagnostic(deltaWorld)
				});
				$scope.transformer.detach();
				if($scope.selectionGroup && $scope.selectionGroup.hasObject && $scope.selectionGroup.hasObject(booledObject.name)){
					$scope.selectionGroup.remove(booledObject);
				}
				if($scope.selectionGroup && $scope.selectionGroup.reset){
					$scope.selectionGroup.reset();
				}
				$scope.selectedObjects = [];
				$scope.selectObjects();
				pushIsometrieDebugEvent("isometrie-separate-selection-detach-stage", {
					stage: "after-remove-reset-selectObjects",
					object: objectRuntimeStateDiagnostic(booledObject),
					selectionGroup: selectionGroupRuntimeStateDiagnostic(),
					currentWorldTranslation: matrixTranslationDiagnostic(currentWorld),
					deltaWorldTranslation: matrixTranslationDiagnostic(deltaWorld)
				});
				moveToScenePreserveWorld(booledObject, "serialized");
				pushIsometrieDebugEvent("isometrie-separate-selection-detach-stage", {
					stage: "after-moveToScenePreserveWorld",
					object: objectRuntimeStateDiagnostic(booledObject),
					selectionGroup: selectionGroupRuntimeStateDiagnostic(),
					currentWorldTranslation: matrixTranslationDiagnostic(currentWorld),
					deltaWorldTranslation: matrixTranslationDiagnostic(deltaWorld)
				});
				ensureDeltaWorld("serialized");

				// Copia riferimenti prima di eliminare il booledObject (evita collisioni di nome)
				var partsSerializedList = booledObject._isometriePartsSerialized.slice();
				var partsMapLocal = partsMap;
				var partsMapSerialized = isometrieSeparateWorkflow && isometrieSeparateWorkflow.serializedPartsMap
					? isometrieSeparateWorkflow.serializedPartsMap
					: {};
				partsSerializedList.forEach(function(part){
					if(part && part.name){
						partsMapSerialized[part.name] = part;
					}
				});
				var partsList = isometrieSeparateWorkflow && isometrieSeparateWorkflow.partsList && isometrieSeparateWorkflow.partsList.length > 0
					? isometrieSeparateWorkflow.partsList.slice()
					: partsMapLocal ? Object.keys(partsMapLocal) : Object.keys(partsMapSerialized);

				// Elimina subito l'oggetto unito per evitare che deleteObject rimuova i pezzi per collisione di nome
				$scope.deleteObject(booledObject);

				var loader = new THREE.ObjectLoader();
				var reconstructedSerializedParts = [];
				var serializedPartFrameDiagnostics = [];
				for(var ps = 0; ps < partsList.length; ps++){
					var partName = partsList[ps];
					var partData = partsMapSerialized[partName];
					if(!partData || !partData.json){
						continue;
					}
					var partObj = loader.parse(partData.json, {
						preserveGeometryLocalFrame: true
					});
					if(partObj && partObj.type !== "Mesh" && partObj.children && partObj.children.length > 0){
						partObj = partObj.children[0];
					}
					if(!partObj){
						continue;
					}
					hydrateBooledChildrenFromSerialized(partObj, partData.json);
					restoreNestedIsometrieMetadataFromSerialized(partObj, partData.json);
					partObj.name = partName;
					if(partData.originalHex){
						if(typeof partData.originalHex === "number"){
							partObj.originalHex = new THREE.Color().setHex(partData.originalHex);
						}else if(partData.originalHex.r !== undefined){
							partObj.originalHex = new THREE.Color(partData.originalHex.r, partData.originalHex.g, partData.originalHex.b);
						}
					}
					if(partData.hole !== undefined){
						partObj.hole = partData.hole;
					}
					if(partData.rawTransform){
						partObj.rawTransform = {
							rotation: new THREE.Euler(partData.rawTransform.rotation._x, partData.rawTransform.rotation._y, partData.rawTransform.rotation._z, "XYZ"),
							scale: new THREE.Vector3(partData.rawTransform.scale.x, partData.rawTransform.scale.y, partData.rawTransform.scale.z),
							translation: new THREE.Vector3(partData.rawTransform.translation.x, partData.rawTransform.translation.y, partData.rawTransform.translation.z)
						};
					}
					if(partsMapLocal && partsMapLocal[partName]){
						var serializedJsonMatrix = partData.json && partData.json.object && Array.isArray(partData.json.object.matrix)
							? new THREE.Matrix4().fromArray(partData.json.object.matrix)
							: null;
						var partWorld = isometrieSeparateWorkflow &&
							isometrieSeparateWorkflow.finalPartWorldMatrices &&
							isometrieSeparateWorkflow.finalPartWorldMatrices[partName]
								? isometrieSeparateWorkflow.finalPartWorldMatrices[partName].clone()
								: partsMapLocal[partName].clone();
						if(!isometrieSeparateWorkflow && deltaWorld){
							partWorld = new THREE.Matrix4().multiplyMatrices(deltaWorld, partWorld);
						}
						serializedPartFrameDiagnostics.push({
							partName: partName,
							partDataJsonMatrixTranslation: matrixTranslationDiagnostic(serializedJsonMatrix),
							partsMapMatrixTranslation: matrixTranslationDiagnostic(partsMapLocal[partName]),
							finalPartWorldMatrix: matrixDiagnostic(partWorld),
							finalPartWorldMatrixTranslation: matrixTranslationDiagnostic(partWorld),
							usedWorkflowFinalPartWorld: !!(isometrieSeparateWorkflow &&
								isometrieSeparateWorkflow.finalPartWorldMatrices &&
								isometrieSeparateWorkflow.finalPartWorldMatrices[partName]),
							deltaWorldTranslation: matrixTranslationDiagnostic(deltaWorld)
						});
					}
					syncRawTransformFromObject(partObj);
					if(partObj.hasOwnProperty("replicaOf")){
						delete partObj.replicaOf;
					}
					if(partObj.hasOwnProperty("replicaMaster")){
						delete partObj.replicaMaster;
					}
					reconstructedSerializedParts.push({
						name: partName,
						object: partObj
					});
				}
				var serializedBBoxWorkflowReport = null;
				if(!THREE.ScholastiCADIsometrieSerializedPartsBBoxWorkflow ||
					typeof THREE.ScholastiCADIsometrieSerializedPartsBBoxWorkflow.apply !== "function"){
					pushIsometrieDebugEvent("isometrie-serialized-bbox-workflow-missing", {
						branch: "serialized-parts",
						partsCount: reconstructedSerializedParts.length,
						targetWorldSource: targetWorldSource
					});
					throw new Error("ISOMETRIE_SERIALIZED_BBOX_WORKFLOW_MISSING");
				}
				serializedBBoxWorkflowReport = THREE.ScholastiCADIsometrieSerializedPartsBBoxWorkflow.apply({
					parts: reconstructedSerializedParts,
					finalPartWorldMatrices: isometrieSeparateWorkflow && isometrieSeparateWorkflow.finalPartWorldMatrices
						? isometrieSeparateWorkflow.finalPartWorldMatrices
						: null,
					partWorldMatrixSource: isometrieSeparateWorkflow && isometrieSeparateWorkflow.partWorldMatrixSource
						? isometrieSeparateWorkflow.partWorldMatrixSource
						: null,
					mergeWorldBBox: mergeWorldBBoxBeforeSerializedSeparate,
					rotational: isRotationalIsometrieSeparation(partsList),
					targetWorldSource: targetWorldSource,
					tolerance: 1e-5,
					syncRawTransform: syncRawTransformFromObject
				});
				pushIsometrieDebugEvent("isometrie-separate-serialized-part-worlds", {
					branch: "serialized-parts",
					targetWorldSource: targetWorldSource,
					currentWorldTranslation: matrixTranslationDiagnostic(currentWorld),
					targetWorldTranslation: matrixTranslationDiagnostic(targetWorld),
					deltaWorldTranslation: matrixTranslationDiagnostic(deltaWorld),
					parts: serializedPartFrameDiagnostics,
					serializedBBoxWorkflowReport: serializedBBoxWorkflowReport
				});

				if(serializedBBoxWorkflowReport && serializedBBoxWorkflowReport.correctionApplied){
					pushIsometrieDebugEvent("isometrie-separate-bbox-preserve-correction", {
						branch: "serialized-parts",
						serializedBBoxWorkflowReport: serializedBBoxWorkflowReport,
						partsAfterBboxDelta: reconstructedSerializedParts.map(function(entry){
							entry.object.updateMatrixWorld(true);
							return {
								name: entry.name,
								position: vecDiagnostic(entry.object.position),
								matrixWorldTranslation: matrixTranslationDiagnostic(entry.object.matrixWorld),
								rawTransformTranslation: entry.object.rawTransform && entry.object.rawTransform.translation
									? vecDiagnostic(entry.object.rawTransform.translation)
									: null
							};
						})
					});
				}
				if(serializedBBoxWorkflowReport){
					pushIsometrieDebugEvent("isometrie-separate-after-bbox-stage", {
						branch: "serialized-parts",
						serializedBBoxWorkflowReport: serializedBBoxWorkflowReport,
						parts: reconstructedSerializedParts.map(function(entry){
							entry.object.updateMatrixWorld(true);
							return {
								name: entry.name,
								position: vecDiagnostic(entry.object.position),
								matrixWorldTranslation: matrixTranslationDiagnostic(entry.object.matrixWorld),
								rawTransformTranslation: entry.object.rawTransform && entry.object.rawTransform.translation
									? vecDiagnostic(entry.object.rawTransform.translation)
									: null,
								worldBoundingBox: worldBoxDiagnostic(entry.object)
							};
						})
					});
				}

				for(var ap = 0; ap < reconstructedSerializedParts.length; ap++){
					var reconstructedPart = reconstructedSerializedParts[ap];
					var reconstructedPartObj = reconstructedPart.object;
					reconstructedPartObj._preserveSerializedLocalFrame = true;
					syncRawTransformFromObject(reconstructedPartObj);
					$scope.addObject(reconstructedPartObj, reconstructedPartObj.rawTransform);
					$scope.updateProjections(reconstructedPartObj);
					$scope.updateWireframes(reconstructedPartObj);
					separatedIsometrieParts.push(reconstructedPartObj);
					logPartSeparationDiagnostic(reconstructedPart.name, reconstructedPartObj, "serialized-parts");
				}
				logSeparationDiagnostic("after-separate", {
					branch: "serialized-parts",
					partsCount: partsList.length
				});
				if(separatedIsometrieParts.length > 0){
					var serializedSemanticAnchor = selectSeparatedIsometriePartsWithSemanticAnchor(separatedIsometrieParts, "serialized-parts");
					if(!serializedSemanticAnchor){
						$scope.selectedObjects = separatedIsometrieParts.slice();
						$scope.selectObjects();
					}
					if(serializedSemanticAnchor){
						pushIsometrieDebugEvent("isometrie-separate-selection-world-anchor", {
							branch: "serialized-parts",
							semanticAnchor: vecDiagnostic(serializedSemanticAnchor),
							partsCount: separatedIsometrieParts.length,
							selectionGroupPositionAfterSelectObjects: $scope.selectionGroup ? vecDiagnostic($scope.selectionGroup.position) : null,
							selectionGroupStillHasPendingAnchorAfterSelectObjects: !!($scope.selectionGroup && $scope.selectionGroup._selectionAnchorWorldCenter),
							selectionGroupHasActiveAnchorAfterSelectObjects: !!($scope.selectionGroup && $scope.selectionGroup._activeSelectionAnchorWorldCenter)
						});
					}
				}
				$scope.initHistory();
				$scope.render();
				finishIsometrySeparationDiagnostic("success", null, separatedIsometrieParts.length);
				return;
			}
			if(preserveWorld && partsMap){
				var existingNames = {};
				for(var ec = 0; ec < booledObject.children.length; ec++){
					if(booledObject.children[ec] && booledObject.children[ec].name){
						existingNames[booledObject.children[ec].name] = true;
					}
				}
				var refChild = booledObject.children[0] || null;
				for(var partName in partsMap){
					if(partsMap.hasOwnProperty(partName) && !existingNames[partName] && refChild){
						var cloned = refChild.clone();
						if(refChild.geometry){
							cloned.geometry = refChild.geometry.clone();
						}
						if(refChild.material){
							cloned.material = refChild.material.clone();
						}
						if(refChild.originalHex){
							cloned.originalHex = refChild.originalHex.clone();
						}
						cloned.name = partName;
						cloned.visible = true;
						booledObject.add(cloned);
					}
				}
			}
			//deseleziono (evita di applicare transform al merge isometrie)
			if(preserveWorld){
				if(!targetWorld) {
					console.warn("separa: targetWorld Isometrie mancante", booledObject.name, {
						targetWorldSource: targetWorldSource,
						hasSeparationBase: !!booledObject._isometrieSeparationBaseWorldMatrix,
						hasIsometrieWorldMatrix: !!booledObject._isometrieWorldMatrix
					});
				}
				$scope.transformer.detach();
				if($scope.selectionGroup && $scope.selectionGroup.hasObject && $scope.selectionGroup.hasObject(booledObject.name)){
					$scope.selectionGroup.remove(booledObject);
				}
				if($scope.selectionGroup && $scope.selectionGroup.reset){
					$scope.selectionGroup.reset();
				}
				$scope.selectedObjects = [];
				$scope.selectObjects();
				moveToScenePreserveWorld(booledObject, "children");
				ensureDeltaWorld("children");
			}else{
				$scope.selectionGroup.flush();
				$scope.selectedObjects = [];
				$scope.selectObjects();
			}
			
			// Se il nome dell'oggetto unito collide con un figlio, rinomina l'unione
			// per evitare che addObject/deleteObject eliminino il pezzo "originale".
			if(booledObject && booledObject.children && booledObject.children.length > 0){
				var childNameMap = {};
				for(var cn = 0; cn < booledObject.children.length; cn++){
					if(booledObject.children[cn] && booledObject.children[cn].name){
						childNameMap[booledObject.children[cn].name] = true;
					}
				}
				if(booledObject.name && childNameMap[booledObject.name]){
					if($scope.projections[booledObject.name]){
						$scope.scene.remove($scope.projections[booledObject.name]);
						delete($scope.projections[booledObject.name]);
					}
					if($scope.wireframes[booledObject.name]){
						$scope.scene.remove($scope.wireframes[booledObject.name]);
						delete($scope.wireframes[booledObject.name]);
					}
					removeObjectOutline(booledObject.name, booledObject);
					booledObject.name = booledObject.name + "_booled_" + (new Date().getTime());
				}
			}
			
			//riporto le mesh figlie nella scena
			var childrenCountBeforeSeparate = booledObject.children.length;
			if(isIsometrieTraceTransformsEnabled()){
				console.log("separa: booledObject.children.length =", booledObject.children.length, "children names:", booledObject.children.map(function(c){ return c.name; }));
			}

			// Calcola il delta di movimento del booledObject dalla creazione
			// Questo è necessario perché _preBoolWorldMatrix contiene le posizioni PRIMA dell'unione
			// ma se l'utente ha spostato il gruppo, i figli devono seguire lo spostamento
			var booledMovementDelta = new THREE.Vector3(0, 0, 0);
			if(booledObject._originalWorldPosition) {
				var booledWorldPos = new THREE.Vector3();
				booledObject.updateMatrixWorld(true);
				booledObject.getWorldPosition(booledWorldPos);
				booledMovementDelta.subVectors(booledWorldPos, booledObject._originalWorldPosition);
				if(isIsometrieTraceTransformsEnabled()){
					console.log("separa: booledObject ha _originalWorldPosition, delta =", fmtVec(booledMovementDelta));
				}
			} else {
				if(isIsometrieTraceTransformsEnabled()){
					console.log("separa: booledObject NON ha _originalWorldPosition, delta = 0");
				}
			}

			for(var c = booledObject.children.length-1; c >= 0;c--){
				var child = booledObject.children[c];
				child.visible = true;
				if($scope.dbgTransform) {
					$scope.dbgTransform("separa-child-before", child);
				}
				child.updateMatrixWorld(true);
				var currentChildWorldBeforeSeparate = child.matrixWorld ? child.matrixWorld.clone() : null;
				var childWorld = currentChildWorldBeforeSeparate ? currentChildWorldBeforeSeparate.clone() : child.matrixWorld.clone();
				var usedPreBoolMatrix = false;
				var usedCurrentChildWorldMatrix = false;

				// DEBUG: verifica se _preBoolWorldMatrix esiste
				if(isIsometrieTraceTransformsEnabled()){
					console.log("separa-child-preBoolCheck", {
						name: child.name,
						hasPreBoolMatrix: !!child._preBoolWorldMatrix,
						preBoolMatrix: child._preBoolWorldMatrix ? child._preBoolWorldMatrix.elements.slice() : null,
						currentMatrix: childWorld.elements.slice()
					});
				}

				// PRIORITÀ 1: Usa la matrice world salvata PRIMA del group (fix per spostamento post-center)
				// Questa matrice è stata salvata prima di geometry.center() e rappresenta
				// la posizione originale dell'oggetto nella scena
				if(preserveWorld && partsMap && partsMap[child.name]) {
					childWorld = partsMap[child.name].clone();
					if(deltaWorld){
						childWorld = new THREE.Matrix4().multiplyMatrices(deltaWorld, childWorld);
					}
				} else if(preserveWorld && deltaWorld) {
					childWorld = new THREE.Matrix4().multiplyMatrices(deltaWorld, childWorld);
				} else if(currentChildWorldBeforeSeparate) {
					childWorld = currentChildWorldBeforeSeparate.clone();
					usedCurrentChildWorldMatrix = true;
				} else if(child._preBoolWorldMatrix) {
					if(isIsometrieTraceTransformsEnabled()){
						console.log("separa: USANDO _preBoolWorldMatrix per", child.name);
					}
					childWorld = child._preBoolWorldMatrix.clone();
					usedPreBoolMatrix = true;
					// Pulisci la proprietà dopo l'uso
					delete child._preBoolWorldMatrix;
				}

				//rimuovo la mesh figlia dall'oggetto booleanizzato
				booledObject.remove(child);

				// Applica la posizione dalla matrice world - SEMPRE se abbiamo usato preBoolMatrix
				var worldPos = new THREE.Vector3();
				var worldQuat = new THREE.Quaternion();
				var worldScale = new THREE.Vector3();
				childWorld.decompose(worldPos, worldQuat, worldScale);
				if(isIsometrieTraceTransformsEnabled()){
					console.log("separa-child-world", child.name, {
						source: usedPreBoolMatrix ? "preBool" : usedCurrentChildWorldMatrix ? "current-child-world" : (preserveWorld && partsMap && partsMap[child.name]) ? "partsMap" : (preserveWorld && deltaWorld) ? "deltaWorld" : "current",
						worldPos: fmtVec(worldPos)
					});
				}

				// Se abbiamo usato _preBoolWorldMatrix, aggiungi il delta di movimento del booledObject
				// Questo fa sì che se l'utente sposta il gruppo, i figli seguono lo spostamento
				if(usedPreBoolMatrix && booledMovementDelta.lengthSq() > 0.0001) {
					if(isIsometrieTraceTransformsEnabled()){
						console.log("separa: applicando booledMovementDelta a", child.name, "pos prima:", fmtVec(worldPos));
					}
					worldPos.add(booledMovementDelta);
					if(isIsometrieTraceTransformsEnabled()){
						console.log("separa: pos dopo delta:", fmtVec(worldPos));
					}
				}

				child.position.copy(worldPos);
				child.quaternion.copy(worldQuat);
				child.scale.copy(worldScale);
				child.rotation.setFromQuaternion(worldQuat, "XYZ");
				child.updateMatrixWorld(true);

				// Reinserisci sempre usando il transform world effettivamente visibile.
				var worldTransform = {
					rotation: child.rotation.clone(),
					scale: child.scale.clone(),
					translation: child.position.clone()
				};
				$scope.addObject(child, worldTransform);
				
				// Riallinea il rawTransform al risultato effettivamente reinserito in scena
				if(!child.rawTransform) {
					child.rawTransform = {
						rotation: new THREE.Euler(0, 0, 0, "XYZ"),
						scale: new THREE.Vector3(1, 1, 1),
						translation: new THREE.Vector3()
					};
				}
				child.rawTransform.translation.copy(child.position);
				child.rawTransform.rotation.copy(child.rotation);
				child.rawTransform.scale.copy(child.scale);
				if($scope.dbgTransform) {
					$scope.dbgTransform("separa-child-after", child);
				}
				logPartSeparationDiagnostic(child.name, child, usedPreBoolMatrix ? "preBool" : usedCurrentChildWorldMatrix ? "current-child-world" : (preserveWorld && partsMap && partsMap[child.name]) ? "partsMap" : (preserveWorld && deltaWorld) ? "deltaWorld" : "current");

				if(child.replicaMaster){
					_.each($scope.replicas[child.name].replicas,function(replica){
						replica.visible = true;
					});
				}

				/*if(child.geometry.hasOwnProperty("roundSize") && child.geometry.hasOwnProperty("roundPrecision") && $scope.checkRoundable(child.geometry.type)){
					child = $scope.roundMesh(child,child.geometry.roundSize,child.geometry.roundPrecision);
				}*/
				
				$scope.updateProjections(child);
				$scope.updateWireframes(child);
				separatedIsometrieParts.push(child);
			}
			logSeparationDiagnostic("after-separate", {
				branch: "children",
				partsCount: childrenCountBeforeSeparate
			});
			
			//rimuovo l'oggetto booleanizzato
			$scope.deleteObject(booledObject);
			if(separatedIsometrieParts.length > 0){
				var childrenSemanticAnchor = selectSeparatedIsometriePartsWithSemanticAnchor(separatedIsometrieParts, "children");
				if(!childrenSemanticAnchor){
					$scope.selectedObjects = separatedIsometrieParts.slice();
					$scope._suppressGroundClampOnNextModeSwitch = true;
					try{
						$scope.selectObjects();
					}finally{
						$scope._suppressGroundClampOnNextModeSwitch = false;
					}
				}
				if(childrenSemanticAnchor){
					pushIsometrieDebugEvent("isometrie-separate-selection-world-anchor", {
						branch: "children",
						semanticAnchor: vecDiagnostic(childrenSemanticAnchor),
						partsCount: separatedIsometrieParts.length,
						selectionGroupPositionAfterSelectObjects: $scope.selectionGroup ? vecDiagnostic($scope.selectionGroup.position) : null,
						selectionGroupStillHasPendingAnchorAfterSelectObjects: !!($scope.selectionGroup && $scope.selectionGroup._selectionAnchorWorldCenter),
						selectionGroupHasActiveAnchorAfterSelectObjects: !!($scope.selectionGroup && $scope.selectionGroup._activeSelectionAnchorWorldCenter)
					});
				}
			}
			$scope.initHistory();
			$scope.render();
			finishIsometrySeparationDiagnostic("success", null, separatedIsometrieParts.length);
		}
	}
	
	//aggiorna le dimensioni dei modifiers per le geometrie hammered
	$scope.updateHammerModifiers = function(){

		_.each($scope.hammeredObjects,function(object){
			_.each(object,function(modifier){
				modifier.scale.x = (1/modifier.parent.scale.clone().x)/$scope.cameraZoom;
				modifier.scale.y = (1/modifier.parent.scale.clone().y)/$scope.cameraZoom;
				modifier.scale.z = (1/modifier.parent.scale.clone().z)/$scope.cameraZoom;	
					
			});
		});
	}
	
	//aggiorna le proiezioni a terra delle mesh
	$scope.updateProjections = function(object){
		if($scope.isDefined(object) && object.name && $scope.projections[object.name]){
			/*if($scope.isChildOfBooled(object)){
				$scope.projections[object.name].visible = false;
			}else{
				$scope.projections[object.name].visible = true;
			}*/
			$scope.projections[object.name].visible = false;
			$scope.projections[object.name].update();
		}else{
			_.each($scope.sceneObjects,function(object){
				if(object && object.name && $scope.projections[object.name]){
					$scope.projections[object.name].visible = false;
					if(object.replicaMaster){
						_.each($scope.replicas[object.name].replicas,function(replica){
							if(replica && replica.name && $scope.projections[replica.name]){
								$scope.projections[replica.name].visible = false;
							}
						});
					}
				}
			});
			_.each($scope.selectedObjects,function(object){
				if(!object || !object.name || !$scope.projections[object.name] || $scope.isModifier(object)){
					return;
				}
				
				if($scope.isChildOfBooled(object)){
					$scope.projections[object.name].visible = false;
					if(object.replicaMaster){
						_.each($scope.replicas[object.name].replicas,function(replica){
							if(replica && replica.name && $scope.projections[replica.name]){
								$scope.projections[replica.name].visible = false;
							}
						});
					}
					return;
				}else{
					$scope.projections[object.name].visible = true;
				}
				
				if(!$scope.isModifier(object)){
					$scope.projections[object.name].update();	
				}else{
					var hammeredMesh = $scope.getMeshFromModifier(object);
					$scope.projections[hammeredMesh.name].update();
				}
			});
		}
	}
	
	//aggiorna i wireframes delle mesh
	$scope.updateWireframes = function(object){
		if($scope.isDefined(object) && object.name && $scope.wireframes[object.name]){
			$scope.wireframes[object.name].update("scale");
			$scope.outlines[object.name]?.update("scale");
		}else{
			_.each($scope.selectedObjects,function(object){
				if(!object || !object.name || !$scope.wireframes[object.name]){
					return;
				}
				if(!$scope.isModifier(object)){
					$scope.wireframes[object.name].update($scope.transformer.getMode());
					$scope.outlines[object.name]?.update($scope.transformer.getMode());
				}else{
					var hammeredMesh = $scope.getMeshFromModifier(object);
					if(hammeredMesh && hammeredMesh.name && $scope.wireframes[hammeredMesh.name]){
						$scope.wireframes[hammeredMesh.name].update();
						$scope.outlines[hammeredMesh.name]?.update();
					}
				}
				
				if($scope.isChildOfBooled(object)){
					$scope.wireframes[object.name].visible = false;
					if($scope.outlines[object.name]) $scope.outlines[object.name].visible = false;
				}
				
			});
		}
	}

	//scorri i figli di una mesh per settare l'originalHex
	$scope.walkChildren = function(obj){
		if(obj.children.length > 0){
			for(var o=0;o<obj.children.length;o++){
				obj.children[o] = $scope.walkChildren(obj.children[o]);
			}
		}else{
			if($scope.isDefined(obj.originalHex)){
				obj.material.color.set(obj.originalHex.clone());		
			}
		}
		return obj;
	}
	
	//zooma / dezooma la griglia con i bottoni
	$scope.zoomGrid = function(dir){
		$scope.finishCameraMotion();
		$scope.startAnimation();
		$scope.orbit.zoomStep(dir);
	}
	
	/*
	*
	*	FUNZIONI PER I LISTENERS
	*
	*/
	
	//disabilita il tasto destro
	$scope.onContextMenu = function(event){
		event.preventDefault();
		event.stopPropagation();
		return false;
	}
	
	//pressione tasto
	function isEditableKeyboardTarget(target){
		var element = target && target.nodeType === 1 ? target : target && target.parentElement;

		if(!element){
			return false;
		}

		return element.isContentEditable ||
			!!element.closest("input, textarea, select, .ace_text-input, [contenteditable='true'], [contenteditable='']");
	}

	function shouldDeferModelerShortcutToEditable(event){
		var keyCode = event.keyCode;

		if(!isEditableKeyboardTarget(event.target)){
			return false;
		}

		if(keyCode === 13 || keyCode === 16 || keyCode === 17 || keyCode === 18 || keyCode === 91 || keyCode === 93){
			return false;
		}

		// The editor of a handle keeps Undo and Redo only while a number is being written in it.
		if(keyCode === 90 && (event.ctrlKey || event.metaKey) && $(event.target).closest(".transform-label").length){
			return $scope.transformer.isTyping(event.target);
		}

		return !(keyCode === 83 && (event.ctrlKey || event.metaKey));
	}

	var barCommands = ".navbar a, .navbar button, #sidebar .but";

	// The browser turns Enter into a click on the command that has the focus. The scene lets it through only for the
	// commands of the bars, and only where the mouse could press them: not when they are off or under an open window.
	// A key still held down may have just closed the panel of the command. With Shift, Ctrl or Alt, the window that
	// opens would hide their release from the scene.
	function pressesBarCommand(event){
		var command = event.target;
		if(event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !$(command).is(barCommands)){
			return false;
		}
		// Space may have scrolled it away.
		command.scrollIntoView({block: "nearest"});
		var box = command.getBoundingClientRect();
		var above = document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2);
		return command.contains(above.find(function(element){ return !element.closest("#toast-container"); }));
	}

	$scope.onKeyDown = function(event){
		if($scope.showArchPanelFlag || $scope.showLinePanelFlag) return;
		if($("#align-panel").hasClass("on") || $("#replica-panel").hasClass("on")){
			return;
		}

		if(event.altKey){
			$scope.modelerSettings.lockProportions = true;
		}
		
		if(event.shiftKey){
			$scope.shiftPressed = true;
		}

		if(event.ctrlKey){
			$scope.ctrlPressed = true;
		}
		
		$rootScope.$broadcast("keydown",{
			shift 	: event.shiftKey,
			alt		: event.altKey,
			keycode	: event.keyCode
		});

		if(shouldDeferModelerShortcutToEditable(event)){
			return;
		}

		switch ( event.keyCode ) {
			case 13 : // ENTER
				if(!$(event.target).hasClass("ace_text-input") && !pressesBarCommand(event)){
					event.preventDefault();
					event.stopPropagation();
				}
				break;
				
			case 8 	: //backspace
			case 46 : //canc
				
				if(!isEditableKeyboardTarget(event.target) &&
					!$(event.target).hasClass("input-number") &&
					$scope.activeContextualTool != "settings" &&
					$(event.target).closest(".userdefined-insertParameter").length <= 0
				){
					$scope.removeObjects();
				}
				break;
	
			case 17: // Ctrl
				if($scope.modelerSettings.translationSnap !== null && $scope.modelerSettings.translationSnap < $scope.gridStep){
					$scope.transformer.setTranslationSnap($scope.gridStep);	
				}
				if($scope.modelerSettings.scaleSnap !== null && $scope.modelerSettings.scaleSnap < $scope.gridStep){
					$scope.transformer.setScaleSnap($scope.gridStep);	
				}
				if($scope.modelerSettings.rotationSnap !== null && $scope.modelerSettings.rotationSnap < 1){
					$scope.transformer.setRotationSnap(THREE.Math.degToRad(1));	
				}
				
				break;
			
			case 37:
			case 38:
			case 39:
			case 40:
				$scope.moveWithArrows(event.keyCode);
				break;

			case 65: 
				if(event.metaKey || event.ctrlKey){
					if($scope.checkAlignable()){
						$scope.showAlignPanel();
					}
				}
				break;
			case 72: //H
				if(userInfos.level > 1){
					if(event.metaKey || event.ctrlKey){
						$rootScope.$broadcast("toggleHammer");
					}
				}
				break;
				
			case 73: //I
				if(event.metaKey || event.ctrlKey){
					$scope.openPreferencesModal();
				}
				break;

			case 74: //J
				if(event.metaKey || event.ctrlKey){
					if($scope.checkEnvelopable()){
						$scope.requestBoolean("envelope");
					}
				}
				break;	
				
			case 77: //M
				if(event.metaKey || event.ctrlKey){
					$scope.newProject();
					event.preventDefault();
					event.stopPropagation();
				}
				break;
				
			case 79: //O
				if(event.metaKey || event.ctrlKey){
					$rootScope.$broadcast("toggleSettings");
				}
				break;
			case 85: //U
				if(event.metaKey || event.ctrlKey){
					if($scope.selectedObjects.length == 2){
						$scope.requestBoolean("union");
					}
				}
				break;	
			case 73: //I
				if(event.metaKey || event.ctrlKey){
					if($scope.selectedObjects.length == 2){
						$scope.requestBoolean("intersect");
					}
				}
				break;
			case 66: //B
				if(event.metaKey || event.ctrlKey){
					$scope.holeObject();
				}
				break;
				
			case 83: //S
				if(event.metaKey || event.ctrlKey){
					event.preventDefault();
					$scope.saveToLocalStorage(true, true);
				}
				break;
	
			/*case 87: //W
				if($scope.isDefined($scope.transformer.object)){
					$scope.switchTransformerMode("translate");
				}
				
				break;*/
			case 68: //D
				if(event.metaKey || event.ctrlKey){
					$scope.duplicateObjects();
					event.preventDefault();
					event.stopPropagation();
				}
				break;
			/*case 69: //E
				if($scope.isDefined($scope.transformer.object)){
					if(!$scope.checkHammeredInSelected()){
						$scope.switchTransformerMode("rotate");
					}else{
						alert(ScholastiCADI18n.t("object.manualEdit.noRotation"));
					}
				}
				break;
	
			case 82: //R
				if(event.metaKey || event.ctrlKey){
					return;
				}else{
					if($scope.isDefined($scope.transformer.object)){
						if($scope.canScaleSelection()){
							$scope.switchTransformerMode("scale");
						}else if($scope.checkHammeredInSelected()){
							alert(ScholastiCADI18n.t("object.manualEdit.noScale"));
						}
					}
				}
				break;*/
			case 90: //Z
				if(event.metaKey || event.ctrlKey){
					event.preventDefault();
					$scope.transformer.hideEditableQuotas();
					if(!$scope.shiftPressed){
						$scope.recoverHistory("-");
					}else{
						$scope.recoverHistory("+");
					}
				}
				break;
	
			case 187:
			case 107: // +, =, num+
				$scope.transformer.setSize( $scope.transformer.size + 0.1 );
				break;
	
			case 189:
			case 109: // -, _, num-
				$scope.transformer.setSize( Math.max( $scope.transformer.size - 0.1, 0.1 ) );
				break;
		}
	}
	//rilascio tasto
	$scope.onKeyUp = function(event){
		if($scope.showLinePanelFlag) return;
		var key = event.key || event.keyIdentifier;
		
		if(key.toLowerCase() == "alt"){
			$scope.modelerSettings.lockProportions = false;
		}
		if(key.toLowerCase() == "shift"){
			$scope.shiftPressed = false;
		}
		if(key.toLowerCase() == "control"){
			$scope.ctrlPressed = false;
		}

		if($scope.arrowTransforming){
			$scope.onObjectTransformationEnd(null);
			$scope.arrowTransforming = false;
		}
		
		$rootScope.$broadcast("keyup",{
			shift 	: $scope.shiftPressed,
			alt		: $scope.modelerSettings.lockProportions,
			keycode	: event.keyCode
		});
	}
	
	//fine della selezione multipla
	$scope.onMarqueeEnd = function(event){
		$scope.selectedObjects = [];
		_.each(event.foundMeshes,function(objectName){
			$scope.selectedObjects.push($scope.scene.getObjectByName(objectName,true));	
		});
		$scope.selectObjects();
		$rootScope.$broadcast("marqueeFinished");
		$scope.render();
	}
	
	//inizio selezione multipla
	$scope.onMarqueeStart = function(event){
		if($scope.activeTool == "marquee" && !$scope.transforming){
			$scope.marqueeHelper.open(event,$scope.getIntersectablesForMarquee($scope.sceneObjects));
		}
	}
	
	$scope.selectionHasRegularPyramid = function(){
		return ($scope.selectedObjects || []).some(function(object){
			return object && object.geometry && object.geometry.type === "PyramidGeometry" && object.geometry.parameters && object.geometry.parameters.regularBase === true;
		});
	};

	$scope.constrainRegularPyramidScale = function(){
		if(!$scope._regularPyramidPreviousScale || !$scope.isDefined($scope.transformer.object)){
			return;
		}
		var currentScale = $scope.transformer.object.scale.clone();
		if($scope.selectionHasRegularPyramid()){
			currentScale = THREE.PyramidGeometry.constrainRegularScale(
				$scope._regularPyramidPreviousScale,
				currentScale,
				$scope._regularPyramidScaleAxisOverride || $scope.transformer.axis,
				$scope.modelerSettings.lockProportions === true
			);
			$scope.transformer.object.scale.copy(currentScale);
		}
		$scope._regularPyramidPreviousScale = currentScale.clone();
		$scope._regularPyramidScaleAxisOverride = null;
	};
	//transformer : attached 
	$scope.onObjectTransformationAttached = function(){
		$scope.lastShiftHammer = $scope.transformer.object.position.clone();
	}
	var pressedPose;
	function transformerPose(){
		var object = $scope.transformer.object;
		return [object.position.toArray(), object.quaternion.toArray(), object.scale.toArray()];
	}
	var stop = false;
	//transformer : fine trasformazione
	$scope.onObjectTransformationEnd = function(event){
		if(!$scope.transformer.object || ($scope.transformer.getMode() === "scale" && !$scope.canScaleSelection())) return;
		pendingScale = null;



		$scope.lastTransform = {
			scale : $scope.transformer.object.scale.clone(),
			rotation : {
				x : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"XZY").x,
				y : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"YXZ").y,
				z : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"ZXY").z,
			}
		};	
		$scope.orbit.setStateNone();
		//$scope.totalShiftHammer = new THREE.Vector3();
		
		//aggiorno il gruppo di selezione togliendo gli elementi selezionati e reinserendoli
		
		//aggiorna proiezioni e wireframes
		$scope.updateProjections();
		//$scope.updateWireframes();
		$scope.updateHammerModifiers();
		
		$scope.stopAnimation();
		
		$scope.render();
		
		// A click that moves nothing is not an Undo step. The arrow keys end here without an event.
		if(!event || !_.isEqual(transformerPose(), pressedPose)){
			$scope.initHistory();
		}

		$scope.transformer.toggleLockProportions($scope.modelerSettings.lockProportions);
		
		// Auto-save locale gestito da setupAutoSave() - non serve più salvare sul server qui
		// if($scope.modelerSettings.autosave){
		// 	$scope.saveScene(true);
		// }
			
	}
	
	//transformer : misura confermata in un editor delle maniglie
	$scope.onObjectMeasureTyped = function(){
		// At once: with Tab the next editor opens on the solid just recorded.
		$scope.safeApply(function(){
			$scope.initHistory(undefined, undefined, {commitImmediately: true});
		});
		pressedPose = transformerPose();
	}

	// The solids of the selection, without the wider box that a recorded turn leaves around them.
	function selectedSolidsBox(){
		var box = new THREE.Box3();
		$scope.selectionGroup.updateMatrixWorld(true);
		$scope.selectionGroup.children.forEach(function(object){
			var points = $scope.isModifier(object) ? [new THREE.Vector3()] : object.geometry.vertices;
			points.forEach(function(point){
				box.expandByPoint(point.clone().applyMatrix4(object.matrixWorld));
			});
		});
		return box;
	}

	//transformer : trasformazione in corso
	$scope.onObjectTransformationRunning = function(event){
		if($scope.transformer.getMode() === "scale" && !$scope.canScaleSelection()) return;
		var suppressGroundClamp = !!$scope._suppressGroundClampOnce;
		$scope._suppressGroundClampOnce = false;
		// Attaching a gizmo emits change before any user transformation.
		if(attachingDrawingSelection || (suppressGroundClamp && $scope.selectionGroup.children.some(function(object){
			return $scope.getDrawingSettingsFamily(object.geometry);
		}))) return;
		$scope.safeApply(function(){
			$scope.constrainRegularPyramidScale();
			//controllo che la mesh non scenda sotto al piano di lavoro
			if($scope.isDefined($scope.transformer.object)){

				//sposto il gruppo di selezione
				var meshSizes = $scope.computeMeshSizes($scope.transformer.object);
				var posClone = $scope.transformer.object.position.clone();
				// How far the selection reaches from its centre. A typed angle measures the solids themselves.
				var reachMin = meshSizes.clone().divideScalar(2), reachMax = reachMin;
				var solidsBox = event && event.typedAngle ? selectedSolidsBox() : null;
				if(solidsBox && !solidsBox.isEmpty()){
					reachMin = posClone.clone().sub(solidsBox.min);
					reachMax = solidsBox.max.clone().sub(posClone);
				}

				//controlla se rimanere sempre all'interno del piano				
				var boundsMin = new THREE.Vector3(
					- $scope.gridSize.w/2 + reachMin.x,
					reachMin.y,
					- $scope.gridSize.h/2 + reachMin.z
				);
				
				var boundsMax = new THREE.Vector3(
					$scope.gridSize.w/2 - reachMax.x,
					$scope.modelerSettings.maxPlaneHeight - reachMax.y,
					$scope.gridSize.h/2 - reachMax.z
				);

				//console.log(posClone.y,meshSizes.y,boundsMin.y,boundsMax.y);
			
				if($scope.transformer.planeBounds && !loadingObject){
					//console.log(posClone.clamp(boundsMin,boundsMax));
					var clampedPosition = posClone.clone().clamp(boundsMin,boundsMax);
					if(suppressGroundClamp){
						clampedPosition.y = Math.min(posClone.y, boundsMax.y);
					}
					$scope.transformer.object.position.copy(clampedPosition);
				}
				
				var yDiff = 0;
				if(!suppressGroundClamp && !loadingObject && ($scope.transformer.object.position.y - reachMin.y) <= 0){
					
					yDiff = -($scope.transformer.object.position.clone().y - reachMin.y);
					$scope.transformer.object.position.y = reachMin.y;
				}
				
				//salvo nel rawTransform
				$scope.selectionGroup.rawTransform.scale.copy($scope.transformer.object.scale.clone());
				//$scope.selectionGroup.rawTransform.rotation.copy($scope.transformer.object.rotation.clone());
				
				//se il gruppo contiene oggetti hammerizzati trattali a parte
				if($scope.selectionGroup.hasHammeredObjects()){
					
					//calcolo le posizioni dei vertici della geometria hammered
					var geomVertices = {};
					for(meshName in $scope.hammeredObjects){
						var diff = $scope.transformer.object.position.clone().sub($scope.lastShiftHammer.clone());
						var modifiers = $scope.hammeredObjects[meshName];
						
						_.each(modifiers,function(modifier){
							if(!geomVertices.hasOwnProperty(meshName)){
								geomVertices[meshName] = [];
							}
							
							if($scope.transformer.getMode() != "translate"){
								$scope.selectionGroup.updateMatrixWorld();
								var vector = new THREE.Vector3();
								vector.setFromMatrixPosition( modifier.matrixWorld );
								
								geomVertices[meshName].push(vector);
								
							}else{
								var targetVector = new THREE.Vector3();
								modifier.getWorldPosition(targetVector);
								geomVertices[meshName].push(targetVector);	
							}
						});

						var mesh = $scope.scene.getObjectByName(meshName,true);
						mesh.geometry.translate(-diff.x/2,-diff.y/2,-diff.z/2);
						mesh.position.add(diff.clone().divideScalar(2));

						var modifiers = $scope.hammeredObjects[meshName];
								
						_.each(modifiers,function(modifier){
							if(!$scope.selectionGroup.hasObject(modifier.name)){
								modifier.position.sub(diff.clone().divideScalar(2));
							}
						});
					}
					
					
					$scope.totalShiftHammer.add($scope.transformer.object.position.clone().sub($scope.lastShiftHammer.clone()));
					for(meshName in geomVertices){
						var hammeredObj = $scope.scene.getObjectByName(meshName,true);	
						var diff = $scope.transformer.object.position.clone().sub($scope.lastShiftHammer.clone());	
						var centroid = new THREE.Vector3();
					
						if(diff.x != 0 || diff.y != 0 || diff.z != 0 || ($scope.transformer.getMode() != "translate")){
							var objPosition = hammeredObj.position.clone();
							hammeredObj.geometry.computeBoundingBox();
							var oldCenter = new THREE.Vector3();
							hammeredObj.geometry.boundingBox.getCenter(oldCenter);

							var geom = new THREE.HammeredGeometry();
							_.each(geomVertices[meshName],function(vertex){
								geom.vertices.push(vertex.clone().sub(objPosition));
								centroid.add(vertex.clone().sub(objPosition));
							});
							
							_.each(hammeredObj.geometry.faces,function(face){
								var newFace = new THREE.Face3( face.a, face.b, face.c );
								newFace.materialIndex = face.materialIndex;
								geom.faces.push(newFace);
							});

							geom.computeFlatVertexNormals();
							hammeredObj.geometry.dispose();
							hammeredObj.geometry = geom;
							
							if($scope.replicas.hasOwnProperty(meshName)){
								_.each($scope.replicas[meshName].replicas,function(replica){
									replica.geometry.dispose();
									replica.geometry = $scope.cloneGeometry(hammeredObj.geometry);

									var model = $scope.replicas[meshName].model;

									var replicaHelper = new THREE.ReplicaHelper(
										superClone(model),
										hammeredObj,
										true
									);

									replica.position.add(diff.clone().divideScalar(2));

									if(model.selected == "circle" && model.types["circle"].params.keepRotation){

										var indexForRotation = parseInt(replica.replicaCoords.num);
										if(replica.replicaCoords.level > 0){
											indexForRotation--;
										}

										var num = model.types["circle"].params.num;
										var angle = model.types["circle"].params.arc / num;
										var rot = -(THREE.Math.degToRad((indexForRotation+1) * angle));

									

										replica.geometry.applyMatrix(
											new THREE.Matrix4().compose(
												new THREE.Vector3(0,0,0),
												new THREE.Quaternion().setFromAxisAngle(replicaHelper.basePlane.normal,rot),
												new THREE.Vector3(1,1,1)
											)
										);
										replica.updateMatrix();
									}
								});
							}

							
							
						}
					}


				}


				

				if($scope.selectionGroup.hasReplicaMasters()){
					
					var diff = $scope.transformer.object.position.clone().sub($scope.lastShiftHammer.clone());		
					
					var activeMasters = $scope.selectionGroup.getReplicaMasters();

					var objectRotation = {
						x : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"XZY").x,
						y : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"YXZ").y,
						z : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"ZXY").z,
					}

					var diffRotation = new THREE.Euler(
						objectRotation.x - $scope.lastTransform.rotation.x,
						objectRotation.y - $scope.lastTransform.rotation.y,
						objectRotation.z - $scope.lastTransform.rotation.z,
						"XYZ"	
					)
					
					_.each(activeMasters,function(uuid){

						var rotationMatrix = new THREE.Matrix4().compose(
							new THREE.Vector3(0,0,0),
							new THREE.Quaternion().setFromEuler(diffRotation),
							new THREE.Vector3(1,1,1)
						)

						var totRotationMatrix = new THREE.Matrix4().compose(
							new THREE.Vector3(0,0,0),
							$scope.transformer.object.quaternion.clone()
							/*new THREE.Quaternion().setFromEuler(
								new THREE.Euler(
									$scope.transformer.object.rotation.clone().x,
									$scope.transformer.object.rotation.clone().y,
									$scope.transformer.object.rotation.clone().z,
									"XYZ"
								)
							)*/,
							new THREE.Vector3(1,1,1)
						)
						var originalMaster = $scope.scene.getObjectByName(uuid,true);
						var master = $scope.cloneMesh(originalMaster);


						master.updateMatrix();
						master.geometry.applyMatrix(totRotationMatrix);
						master.rotation.set(0,0,0,"XYZ");
						master.scale.set(1,1,1);
						master.updateMatrix();

						var model = $scope.replicas[uuid].model;

						if(!rotationMatrix.equals(new THREE.Matrix4()) && model.follow){
							model.transformations.push(rotationMatrix.toArray());
							model.rotation.x += parseInt(THREE.Math.radToDeg(diffRotation.x));
							model.rotation.y += parseInt(THREE.Math.radToDeg(diffRotation.y));
							model.rotation.z += parseInt(THREE.Math.radToDeg(diffRotation.z));
						}

						
						var replicaHelper = new THREE.ReplicaHelper(
							superClone(model),
							master,
							true
						);
						var targetVector = new THREE.Vector3();
						originalMaster.getWorldPosition(targetVector);
						replicaHelper.position.copy(targetVector);

						var box = new THREE.BoxHelper( replicaHelper, 0xff0000 );


						var selectionGroupBB = new THREE.Box3().setFromObject(box);

						//console.log(selectionGroupBB);

						var hotPoints = replicaHelper.getHotPoints();

						_.each(hotPoints,function(points,level){
							_.each(points,function(point,num){
								var replica = $scope.getReplicaFromCoords(uuid,level,num);
								replica.geometry.dispose();
								replica.geometry = $scope.cloneGeometry(master.geometry);
								var targetVector = new THREE.Vector3();
								originalMaster.getWorldPosition(targetVector)
								replica.position.copy(point.add(targetVector));

								replica.geometry.applyMatrix(
									new THREE.Matrix4().compose(
										new THREE.Vector3(0,0,0),
										new THREE.Quaternion(),
										new THREE.Vector3(
											$scope.selectionGroup.scale.x,
											$scope.selectionGroup.scale.y,
											$scope.selectionGroup.scale.z
										)
									)
								);
								
								if(model.selected == "circle" && model.types["circle"].params.keepRotation){
									var indexForRotation = num;
									if(level > 0){
										indexForRotation--;
									}

									var num = model.types["circle"].params.num;
									var angle = model.types["circle"].params.arc / num;
									var rot = -(THREE.Math.degToRad((indexForRotation+1) * angle));

								

									replica.geometry.applyMatrix(
										new THREE.Matrix4().compose(
											new THREE.Vector3(0,0,0),
											new THREE.Quaternion().setFromAxisAngle(replicaHelper.basePlane.normal,rot),
											new THREE.Vector3(1,1,1)
										)
									);
									replica.updateMatrix();
								}
							});
						});


						var masterSizes = $scope.computeMeshSizes(master);

					
						selectionGroupBB.max.add(masterSizes.clone().divideScalar(2));
						selectionGroupBB.min.sub(masterSizes.clone().divideScalar(2));

						//var bbbox = new THREE.BoxHelper( selectionGroupBB, 0xff0000 );
						
						var replicasBox = selectionGroupBB;

						
						

						if($scope.modelerSettings.planeBounds){
							var boundsMax = new THREE.Vector3(
								$scope.gridSize.w/2,
								$scope.modelerSettings.maxPlaneHeight,
								$scope.gridSize.h/2
							);

							var boundsMin = new THREE.Vector3(
								- $scope.gridSize.w/2,
								0,
								- $scope.gridSize.h/2
							);
						}else{
							var boundsMax = new THREE.Vector3(
								5000,
								$scope.modelerSettings.maxPlaneHeight,
								5000
							);

							var boundsMin = new THREE.Vector3(
								- 5000,
								0,
								- 5000
							);
						}


						var offsets = new THREE.Vector3();
						//sposto eventualmente il gruppo di selezione
						if(replicasBox.max.x > boundsMax.x){
							offsets.x = boundsMax.x - replicasBox.max.x;
						}

						if(replicasBox.min.x < boundsMin.x){
							offsets.x = boundsMin.x - replicasBox.min.x;
						}

						if(replicasBox.max.y > boundsMax.y){
							offsets.y = boundsMax.y - replicasBox.max.y;
						}

						if(replicasBox.min.y < 0){
							offsets.y = boundsMin.y - replicasBox.min.y;
						}

						if(replicasBox.max.z > boundsMax.z){
							offsets.z = boundsMax.z - replicasBox.max.z;
						}

						if(replicasBox.min.z < boundsMin.z){
							offsets.z = boundsMin.z - replicasBox.min.z;
						}

						if(!$scope.isModifier($scope.transformer.object)){
							$scope.transformer.object.position.add(offsets.clone());
						}
						_.each($scope.replicas[uuid].replicas,function(replica){
							replica.position.add(offsets.clone());
							$scope.updateProjections(replica);
							$scope.updateWireframes(replica);
						});

						
					});
						
					
					$scope.lastTransform.scale = $scope.transformer.object.scale.clone();
					$scope.lastTransform.rotation = {
						x : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"XZY").x,
						y : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"YXZ").y,
						z : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"ZXY").z,
					};
					
					//}
				}
				$scope.lastShiftHammer = $scope.transformer.object.position.clone();
				
			}
			
			// Helpers read matrixWorld before render, after the ground clamp.
			$scope.selectionGroup.updateMatrixWorld();
			$scope.ruler.update(null,true);
			//$scope.transformerLabels.update();
			$scope.updateProjections();
			$scope.updateWireframes();
			$scope.updateHammerModifiers();
			
			$scope.render();
		});
	}

	//transformer : inizio trasformazione
	$scope.onObjectTransformationStart = function(event){
		if($scope.transformer.getMode() === "scale"){
			if(!$scope.canScaleSelection() || !$scope.transformer.object) return;
			var target = $scope.transformer.object;
			if(!pendingScale) pendingScale = {object: target, position: target.position.clone(), rotation: target.quaternion.clone(),
				scale: target.scale.clone(), rawScale: target.rawTransform.scale.clone()};
		}
		if($scope.isDefined($scope.transformer.object)){
			pressedPose = transformerPose();
			$scope.orbit.setStateNone();
			$scope.transforming = true;
			$scope.totalShiftHammer = new THREE.Vector3();
			$scope.lastShiftHammer = $scope.transformer.object.position.clone();
			$scope._regularPyramidPreviousScale = $scope.transformer.object.scale.clone();
			$scope.lastTransform.scale = $scope.transformer.object.scale.clone();
			$scope.lastTransform.rotation = {
				x : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"XZY").x,
				y : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"YXZ").y,
				z : new THREE.Euler().setFromQuaternion($scope.transformer.object.quaternion.clone(),"ZXY").z,
			};

			$scope.startAnimation();
		}
	}
	
	//transform labels: aggiornamento
	$scope.onObjectTransformLablesChanged = function(){
		
		$scope.transformer.update();
		$scope.ruler.update(null,true);
		$scope.updateProjections();
		$scope.updateWireframes();
		$scope.render();
	}
	
	//transform labels: fine 
	$scope.onObjectTransformLablesEnd = function(event){
		if($scope.transformer.getMode() === "scale" && !$scope.canScaleSelection()) return;
		var transformerMode = $scope.transformer.getMode();
		//fermo qualsiasi eventuale azione dell'orbit
		$scope.orbit.setStateNone();
		
		//aggiorno il gruppo di selezione togliendo gli elementi selezionati e reinserendoli
		
		//aggiorna proiezioni e wireframes
		$scope.updateProjections();
		$scope.updateWireframes();
		
		var meshSizes = $scope.computeMeshSizes($scope.selectionGroup);
		var posClone = $scope.selectionGroup.position.clone();
		
		if($scope.modelerSettings.planeBounds){
			var boundsMin = new THREE.Vector3(
				- $scope.modelerSettings.gridSize.w/2 + (meshSizes.x/2),
				(meshSizes.y/2),
				- $scope.modelerSettings.gridSize.h/2 + (meshSizes.z/2)
			);
			
			var boundsMax = new THREE.Vector3(
				$scope.modelerSettings.gridSize.w/2 - (meshSizes.x/2),
				$scope.modelerSettings.maxPlaneHeight - (meshSizes.y/2),
				$scope.modelerSettings.gridSize.h/2 - (meshSizes.z/2)
			);
			$scope.selectionGroup.position.copy(posClone.clamp(boundsMin,boundsMax));
		}
		
		$scope.stopAnimation();
		$scope.render();
		// Auto-save locale gestito da setupAutoSave() - non serve più salvare sul server qui
		// if($scope.modelerSettings.autosave){
		// 	$scope.saveScene(true);
		// }
		$scope.initHistory();
		
		if(!$scope.isDefined(event.refreshLabels) || event.refreshLabels ){		
			$timeout(function(){
				$scope.switchTransformerMode(transformerMode);
			});
		}
		/*event.preventDefault();
		event.stopPropagation();*/
	}
	
	//orbit : fine movimento	
	$scope.onOrbitEnd = function(event){
		
		var now = moment();
		var clickDiff = now.diff($scope.lastClick);

		//se sto ruotando o zoomando fermo la propagazione dell'evento
		if($scope.isDefined($scope.cameraPosStart)){
			if( !$scope.camera.position.equals($scope.cameraPosStart) && clickDiff > 50){
				$scope.orbit.setStateNone();
				$scope.preventDeselct = true;
				//event.preventDefault();
				//event.stopPropagation();
			}else{
				$scope.preventDeselct = false;
			}
		}else{
			$scope.orbit.setStateNone();
			$scope.preventDeselct = true;
		}
		
		$timeout(function(){
			if(!$scope.activeContextualTool == "settings"){
				$scope.stopAnimation();	
			}
		},200);
		
	}

	var cubeViewTween = null;
	var cubeViewTarget = null;
	var lastCubeFaceClick = null;

	function stopCubeViewTween(){
		if(cubeViewTween){
			cubeViewTween.stop();
			cubeViewTween = null;
			cubeViewTarget = null;
			$scope.cubeHelper.rotating = false;
		}
	}

	// The view goes to a solid, comes back from it or goes home, one movement at a time.
	var cameraMotion = null;
	$scope.moveCamera = function(position, center, delay, zoom){
		$scope.cancelLessonCameraMotion();
		$scope.cancelCameraMotion();
		var fromPosition = $scope.camera.position.clone(), fromCenter = $scope.orbit.center.clone(), fromZoom = $scope.camera.zoom;
		var motion = {
			position: position,
			keepLoop: $scope.animationframe !== undefined && !cubeViewTween, // Somebody else still needs the loop on arrival.
			place: function(part){
				var camera = $scope.camera;
				camera.position.lerpVectors(fromPosition, position, part);
				$scope.orbit.center.lerpVectors(fromCenter, center, part);
				if(zoom !== undefined && (part === 1 || camera.isOrthographicCamera)){
					camera.zoom = fromZoom + (zoom - fromZoom) * part;
					$scope.updateMainCameraProjection();
				}
				motion.placing = true;
				$scope.orbit.update();
				motion.placing = false;
			}
		};
		function end(){
			cameraMotion = null;
			if(!motion.keepLoop) $scope.stopAnimation();
		}
		motion.tween = new TWEEN.Tween({part: 0}).to({part: 1}, 800).delay(delay).easing(TWEEN.Easing.Cubic.Out)
			.onUpdate(function(){ motion.place(this.part); }).onComplete(end).onStop(end).start();
		stopCubeViewTween();
		$scope.startAnimation();
		cameraMotion = motion;
	};
	// For who is about to place the view.
	$scope.cancelCameraMotion = function(){
		if(cameraMotion) cameraMotion.tween.stop();
	};
	// For who takes the view in hand on the way: it is already there, not halfway.
	$scope.finishCameraMotion = function(){
		var motion = cameraMotion;
		if(!motion) return;
		motion.tween.stop();
		motion.place(1);
	};
	$scope.getCameraDestination = function(){
		return (cameraMotion || $scope.camera).position.clone();
	};

	var lessonCameraFrame;
	$scope.cancelLessonCameraMotion = function(){
		if(lessonCameraFrame !== undefined) cancelAnimationFrame(lessonCameraFrame);
		lessonCameraFrame = undefined;
	};
	$scope.frameLessonReference = function(reference,mesh,stillActive){
		var camera = $scope.camera, canvas = $scope.renderer.domElement;
		var pose = ScholastiCADLessonFraming.pose(reference,mesh,camera,canvas.clientWidth,canvas.clientHeight);
        $scope.moveLessonCamera(pose,stillActive);
    };
    $scope.moveLessonCamera = function(pose,stillActive){
        var camera = $scope.camera;
		$scope.cancelLessonCameraMotion();
		if(!pose) return;
		stopCubeViewTween();
		$scope.cancelCameraMotion();
		var target = $scope.orbit.target.clone(), zoom = camera.zoom;
		var from = camera.position.clone().sub(target), to = pose.position.clone().sub(pose.target);
		var startRadius = from.length(), endRadius = to.length();
		var arc = new THREE.Quaternion().setFromUnitVectors(from.normalize(),to.normalize());
		var rotation = new THREE.Quaternion();
		var start = performance.now();
		function advance(now){
			if(!stillActive()){
				lessonCameraFrame = undefined;
				return;
			}
			var t = Math.min(1,(now-start)/280);
			var eased = t*t*(3-2*t);
			$scope.orbit.target.copy(target).lerp(pose.target,eased);
			rotation.set(0,0,0,1).slerp(arc,eased);
			camera.position.copy(from).applyQuaternion(rotation).multiplyScalar(startRadius+(endRadius-startRadius)*eased)
				.add($scope.orbit.target);
			if(camera.isOrthographicCamera){
				camera.zoom = zoom+(pose.zoom-zoom)*eased;
				$scope.updateMainCameraProjection();
			}
			$scope.render();
			lessonCameraFrame = t<1 ? requestAnimationFrame(advance) : undefined;
		}
		lessonCameraFrame = requestAnimationFrame(advance);
	};

	//orbit cubo helper : fine movimento	
	$scope.onOrbitCubeEnd = function(event){
		var now = moment();
		var clickDiff = now.diff($scope.lastClick);
		var mouseEvent = event.mouseEvent;
		if($scope.isDefined($scope.cubeHelper)){
			$scope.cubeHelper.resetGuides();
		}

		//se sto ruotando o zoomando fermo la propagazione dell'evento
		var cubeMoved = mouseEvent ? event.mouseMoved : !$scope.cameraCube.position.equals($scope.cameraCubePosStart);
		if(cubeMoved && clickDiff > 50){
			
			$scope.orbitCube.setStateNone();
			$scope.orbit.setStateNone();
			$scope.preventDeselct = true;
			lastCubeFaceClick = null;
			stopCubeViewTween();
			$scope.cubeHelper.rotating = false;
			$scope.stopAnimation();
		}else{
			if($scope.isDefined($scope.cubeHelper)){
				if(mouseEvent){
					var bounds = $scope.rendererCube.domElement.getBoundingClientRect();
					$scope.mouseCube.set(
						2 * (mouseEvent.clientX - bounds.left) / bounds.width - 1,
						1 - 2 * (mouseEvent.clientY - bounds.top) / bounds.height
					);
					// The ViewCube can rotate under the pointer between the two clicks.
					if(mouseEvent.detail > 1 && lastCubeFaceClick &&
						mouseEvent.clientX === lastCubeFaceClick.x && mouseEvent.clientY === lastCubeFaceClick.y){
						if(!cubeViewTween) $scope.stopAnimation();
						return;
					}
				}
				lastCubeFaceClick = null;
				$scope.raycasterCube.setFromCamera( $scope.mouseCube, $scope.cameraCube );
				var intersectsCube = $scope.raycasterCube.intersectObjects( $scope.cubeHelper.intersectables,true);
				if(intersectsCube[0] && intersectsCube[0].object.hasOwnProperty("role")){
					var view = intersectsCube[0].object.name;
					var coords = view.split("-");
					var isFace = coords.filter(function(coord){ return coord !== "center"; }).length === 1;
					if(isFace){
						if(mouseEvent) lastCubeFaceClick = { x: mouseEvent.clientX, y: mouseEvent.clientY };
						if(cubeViewTarget === view) return;
					}
					var startingPosition = $scope.camera.position.clone();
					var endingPosition = new THREE.Vector3(0,0,0);

					switch(coords[0]){
						case "left" : 
							endingPosition.x = -( $scope.gridSize.w/2 + 100);
							break;

						case "center" : 
							endingPosition.x = 0;
							break;

						case "right" : 
							endingPosition.x = $scope.gridSize.w/2 + 100;
							break;
					}

					switch(coords[1]){
						case "top" : 
							endingPosition.y = 200;
							break;

						case "center" : 
							endingPosition.y = 0;
							break;

						case "bottom" : 
							endingPosition.y = -200;
							break;
					}

					switch(coords[2]){
						case "front" : 
							endingPosition.z =  $scope.gridSize.h/2 + 100;
							break;

						case "center" : 
							endingPosition.z = 0.01;
							break;

						case "back" : 
							endingPosition.z = -( $scope.gridSize.h/2 + 100);
							break;
					}

					if(isFace && !cubeViewTween && startingPosition.distanceToSquared(endingPosition) < 1e-12){
						$scope.stopAnimation();
						return;
					}

					stopCubeViewTween();
					var tweenCamera = new TWEEN.Tween(startingPosition).to(endingPosition, 800);	
					tweenCamera.easing(TWEEN.Easing.Cubic.Out);	
					tweenCamera.onUpdate(function(perc){
						$scope.camera.position.copy(this);
					});	
					
					tweenCamera.onComplete(function(){
						cubeViewTween = null;
						cubeViewTarget = null;
						$scope.cubeHelper.rotating = false;
						// A press made during the animation can still become a drag, drawn by this loop.
						if($scope.orbit.getState() === -1 && $scope.orbitCube.getState() === -1) $scope.stopAnimation();
					});
					$scope.startAnimation();
					$scope.cubeHelper.rotating = true;
					TWEEN.removeAll();
					cubeViewTween = tweenCamera.start();
					cubeViewTarget = view;
				}else if(!cubeViewTween){
					$scope.stopAnimation();
				}
			}else{
				$scope.cubeHelper.rotating = false;
				$scope.stopAnimation();
			}
		}
		
	}

	//orbit : movimento in corso
	$scope.onOrbitRunning = function(event){
		if(event.mouseEvent){
			stopCubeViewTween();
			lastCubeFaceClick = null;
		}
		// Not a step of the movement: the person has taken the view in hand, with the mouse, the wheel or a finger.
		if(cameraMotion && !cameraMotion.placing) $scope.finishCameraMotion();
		if(!$scope.transforming && !$scope.translateMode){
			$scope.safeApply(function(){
				$scope.ruler.computeObjGuides();
				$scope.transformer.update();
				if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
					$scope.cameraZoom = $scope.orbit.getZoomConstraint();
				}
				$scope.updateHammerModifiers();
				/*if($scope.transformer.getMode() != "translate"){
					$scope.transformerLabels.update();
				}*/

				var initialPosition = $scope.cameraCube.position.clone();

				var offset = new THREE.Vector3();

				var phi = $scope.orbit.getConstraint().getPolarAngle();
				var theta = $scope.orbit.getConstraint().getAzimuthalAngle();
				var radius = initialPosition.distanceTo(new THREE.Vector3());


				offset.x = radius * Math.sin( phi ) * Math.sin( theta );
				offset.y = radius * Math.cos( phi );
				offset.z = radius * Math.sin( phi ) * Math.cos( theta );

				initialPosition.copy( new THREE.Vector3() ).add( offset );
				//if(!$scope.cubeHelper.rotating){
					$scope.cameraCube.position.copy(initialPosition.copy( new THREE.Vector3() ).add( offset ));
				//}
			});
		}
	}

	//orbit cubo helper : movimento in corso
	$scope.onOrbitCubeRunning = function(event){
		if(event.mouseEvent){
			stopCubeViewTween();
			lastCubeFaceClick = null;
		}
		if(!$scope.transforming && !$scope.translateMode){

			$scope.safeApply(function(){
				//$scope.cubeHelper.rotating = true;
				$scope.ruler.computeObjGuides();
				$scope.transformer.update();
				if($scope.orbit && typeof $scope.orbit.getZoomConstraint === 'function'){
					$scope.cameraZoom = $scope.orbit.getZoomConstraint();
				}
				$scope.updateHammerModifiers();

				/*if($scope.transformer.getMode() != "translate"){
					$scope.transformerLabels.update();
				}*/

				var initialPosition = $scope.camera.position.clone();

				var offset = new THREE.Vector3();
				var position = $scope.orbit.object.position;
				offset.copy( position ).sub( $scope.orbit.target );
				var phi = $scope.orbitCube.getConstraint().getPolarAngle();
				var theta = $scope.orbitCube.getConstraint().getAzimuthalAngle();
				var radius = initialPosition.distanceTo($scope.orbit.target);


				offset.x = radius * Math.sin( phi ) * Math.sin( theta );
				offset.y = radius * Math.cos( phi );
				offset.z = radius * Math.sin( phi ) * Math.cos( theta );

				initialPosition.copy( $scope.orbit.target ).add( offset );
				var target = $scope.orbit.target;
				
				$scope.camera.position.copy(initialPosition.copy( $scope.orbit.target ).add( offset ));
			});
		}
	}
	
	//orbit : inizio movimento
	$scope.onOrbitStart = function(){
		$scope.cancelLessonCameraMotion();
		lastCubeFaceClick = null;
		$scope.lastClick = moment();
		$scope.cameraPosStart = $scope.camera.position.clone();
		$scope.startAnimation();
	}

	//orbit cubo helper : inizio movimento
	$scope.onOrbitCubeStart = function(){
		$scope.cancelLessonCameraMotion();
		$scope.finishCameraMotion();
		$scope.lastClick = moment();
		$scope.cameraCubePosStart = $scope.cameraCube.position.clone();
		$scope.startAnimation();
	}
	
	//funzione per zoomare sull'oggetto quando si apre il pannello per i settings
	$scope.onPointToMesh = function(actualObject){
		$scope.cancelLessonCameraMotion();
		if(!actualObject){
			return;
		}
		if(($scope.settingsObject == null) || ($scope.settingsObject.name != actualObject.name)){			
			//mi segno qual'è la mesh per cui ho aperto i settings
			
			var delay = 650;
			if($scope.settingsObject != null){
				var delay = 200;
			}
			$scope.settingsObject = actualObject;		
			
			//calcolo dove deve andare la camera (megia nera...)
			var actualPosClone = actualObject.position.clone();
			actualObject.position.copy(
				new THREE.Vector3(
					parseFloat(actualPosClone.x),
					parseFloat(actualPosClone.y),
					parseFloat(actualPosClone.z)
				)
			);
			
			if(actualObject.updateMatrixWorld){
				actualObject.updateMatrixWorld(true);
			}
			if(actualObject.geometry && typeof actualObject.geometry.computeBoundingBox === "function"){
				actualObject.geometry.computeBoundingBox();
			}
			if(actualObject.geometry && typeof actualObject.geometry.computeBoundingSphere === "function"){
				actualObject.geometry.computeBoundingSphere();
			}

			var bb = (actualObject.geometry && actualObject.geometry.boundingBox) ? actualObject.geometry.boundingBox.clone() : null;
			if(!bb){
				bb = new THREE.Box3().setFromObject(actualObject);
			}
			if(!bb || !isFinite(bb.min.x) || !isFinite(bb.max.x)){
				return;
			}
			
			var meshZdist = Math.abs((actualObject.position.z) - ((bb.max.z - bb.min.z)/2) + (bb.max.z - bb.min.z));
			var meshHeight = bb.max.y - bb.min.y;
			var meshWidth = bb.max.x - bb.min.x;
			
			var mainSize = meshHeight;
			var aspect = $("#draw-area").width()/$("#draw-area").height();
			
			if(meshWidth > meshHeight){
				mainSize = meshWidth / aspect;
			}
			
			var radius = 0;
			if(actualObject.geometry && actualObject.geometry.boundingSphere){
				radius = actualObject.geometry.boundingSphere.radius;
			}else{
				radius = bb.max.clone().sub(bb.min.clone()).length() / 2;
			}
			
			var height = radius * 2;
			var dist = radius * 2;
			if($scope.camera instanceof THREE.PerspectiveCamera){
				var vFOV = $scope.camera.fov * Math.PI / 180;
				dist = Math.abs( aspect * radius / Math.sin( vFOV/2 ));
				height = 2 * Math.tan( vFOV / 2 ) * dist;
			}
			
			var center = new THREE.Vector3(actualObject.position.x,0,actualObject.position.z);
			$scope.moveCamera(center.clone().add(new THREE.Vector3(0, actualObject.position.y + height + 20, meshZdist+dist+40)), center, delay);
		}
	}
	
	//righello : fine
	$scope.onRulerEnd = function(){
		$scope.stopAnimation();
		$scope.render();
	}
	
	//righello : movimento
	$scope.onRulerMove = function(){}
	
	//righello : quote aggiornate a mano
	$scope.onRulerUpdated = function(){
		$scope.transformer.update();
		$scope.updateProjections();
		$scope.updateWireframes();
		$scope.render();
	}

	//pressione del tasto sinistro del mouse / inizio tocco
	$scope.onWindowMouseDown = function(event){
		if($scope.showArchPanelFlag || $scope.showLinePanelFlag || $(event.target).closest("[data-open-arch], [data-open-line]").length) return;
		if($scope.rendererCube && event.target === $scope.rendererCube.domElement) return;
        if($scope.insertMode && !$scope.newMesh && window.ScholastiCADSetSquareWorker?.csgEnabled) return;
		if(
			$(event.target).closest(".btn").length > 0 ||
			$(event.target).hasClass("btn-group") || 
			$(event.target).is("input") || 
			$(event.target).closest("#mesh-properties-box, #print-check-panel").length > 0 ||
			$(event.target).closest(".overlay-panel").length > 0 ||
			$(event.target).closest("#tools-area").length > 0 ||
			$scope.activeContextualTool == "settings" || 
			$scope.activeContextualTool == "replica" ||
			$scope.isKidsFreehand() ||
			$scope.touchDown
		){
			return;
		}
		
		var isTouch = $scope.isDefined(event.touches);
		
		if(isTouch && event.touches){
			event.preventDefault();
			event.stopPropagation();
			var touch = event.touches[0] || event.changedTouches[0];
			$scope.mouse.x = ((touch.pageX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
			$scope.mouse.y = - ((touch.pageY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
			$scope.touchDown = true;
		}else{		
			$scope.mouse.x = ((event.clientX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
			$scope.mouse.y = - ((event.clientY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
		}
		$scope.intersectables = $scope.findIntersectables($scope.sceneObjects);
		$scope.raycaster.setFromCamera( $scope.mouse, $scope.camera );
		$scope.lastClick = moment();
		
		// Gestisci click per TapeMeasure (mutualmente esclusivo)
		// Blocca completamente la selezione quando tool tape è attivo
		if($scope.activeTool == "tape"){
			if($scope.tapeMeasure && $scope.tapeMeasure.visible){
				var handled = $scope.tapeMeasure.handleClick($scope.raycaster, $scope.intersectables, $scope.widePlane, $scope.maxHeightPlane);
				if(handled){
					$scope.render();
				}
			}
			return; // Non permettere selezione quando tool tape è attivo
		}
		
		if($scope.activeTool == "marquee"){
			return;
		}
		
		var intersects = $scope.raycaster.intersectObjects( $scope.intersectables );
		
		if($scope.shiftPressed){
			return;
		}
		
		if(intersects.length > 0){
			if(intersects[0]["object"]["geometry"]["type"] == "ModifierGeometry"){
				
				return;
			}

			if(intersects[0]["object"].replicaOf){
				return;
			}
			
			if(intersects[0]["object"]["name"] == "ruler-control"){
				$scope.ruler.active = true;
				$scope.orbit.disable();
			}else{
				if($scope.selectionGroup.hasObject(intersects[0]["object"].name)){
					_.each($scope.selectedObjects,function(obj){
						$scope.prevSelectedObjects.push(obj);
					});
				}else{
					$scope.prevSelectedObjects.push(intersects[0]["object"]);
				}
				
				// Se tool tape è attivo, non selezionare oggetti
				if($scope.activeTool == "tape"){
					return;
				}
				
				$scope.selectionGroup.flush();
				$scope.selectedObjects = [];
				$scope.selectObjects();
				$scope.translateMode = true;

				$scope.newMesh = intersects[0]["object"];
				$scope.replicaBoundsOffsets = {
					max : new THREE.Vector3(),
					min : new THREE.Vector3()
				};

				// Salva il punto di click originale sull'oggetto e la posizione originale dell'oggetto
				// Proietta il punto di click originale sul piano (mantenendo X e Z, usando Y dell'oggetto)
				// per avere un riferimento coerente con il punto di intersezione durante il movimento
				var clickPointOnObject = intersects[0].point.clone();
				
				// Proietta il punto di click originale sul piano mantenendo X e Z, usando Y dell'oggetto
				// Questo è il punto che corrisponde al punto di click quando proiettato sul piano
				$scope.dragClickPoint = new THREE.Vector3(
					clickPointOnObject.x,
					$scope.newMesh.position.y, // Usa la Y dell'oggetto (stessa del piano durante il drag)
					clickPointOnObject.z
				);
				
				$scope.dragObjectPosition = $scope.newMesh.position.clone();

				var point = $scope.newMesh.position.clone();

				if($scope.newMesh.replicaMaster){
					var uuid = $scope.newMesh.name
					var masterCoords = $scope.computeMeshBB($scope.newMesh);

					/*$scope.replicaBoundsOffsets.max.set(point.x,0,point.z);
					$scope.replicaBoundsOffsets.min.set(point.x,0,point.z);*/

					var replicaCoords = masterCoords.clone();

					if($scope.modelerSettings.planeBounds){
						_.each($scope.replicas[uuid].replicas,function(replica){
							var replicaSizes = $scope.computeMeshBB(replica);

							replicaCoords.max.x = Math.max(replicaSizes.max.x,replicaCoords.max.x);
							replicaCoords.max.z = Math.max(replicaSizes.max.z,replicaCoords.max.z);
							replicaCoords.min.x = Math.min(replicaSizes.min.x,replicaCoords.min.x);
							replicaCoords.min.z = Math.min(replicaSizes.min.z,replicaCoords.min.z);
						});
					}

					$scope.replicaBoundsOffsets.max = replicaCoords.max.clone().sub(masterCoords.max.clone());
					$scope.replicaBoundsOffsets.min = replicaCoords.min.clone().sub(masterCoords.min.clone());
				}

				$scope.orbit.setStateNone();
			}
		}
	}

	//movimento del mouse / tocco
	$scope.onWindowMouseMove = function(event){
		if($scope.showArchPanelFlag || $scope.showLinePanelFlag) return;
        if($scope.insertMode && !$scope.newMesh && window.ScholastiCADSetSquareWorker?.csgEnabled) return;

		if($scope.isKidsFreehand()){
			return;
		}

		var isTouch = $scope.isDefined(event.touches);
		var now = moment();
		var clickDiff = now.diff($scope.lastClick);

		
		if(isTouch && event.touches){
			
			if(event.touches.length > 1){
				return;
			}
			
			var touch = event.touches[0] || event.changedTouches[0];
			$scope.mouse.x = ((touch.pageX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
			$scope.mouse.y = - ((touch.pageY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
			$scope.mouseCube.x = ((touch.pageX-$("#cube-helper").offset().left) / $("#cube-helper").width() ) * 2 - 1;
			$scope.mouseCube.y = - ((touch.pageY-$("#cube-helper").offset().top) / $("#cube-helper").height() ) * 2 + 1;
		}else{		
			$scope.mouse.x = ((event.clientX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
			$scope.mouse.y = - ((event.clientY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
			$scope.mouseCube.x = ((event.clientX-$("#cube-helper").offset().left) / $("#cube-helper").width() ) * 2 - 1;
			$scope.mouseCube.y = - ((event.clientY-$("#cube-helper").offset().top) / $("#cube-helper").height() ) * 2 + 1;
		}

		if($scope.isDefined($scope.ruler) && $scope.ruler.active){
			$scope.raycaster.setFromCamera( $scope.mouse, $scope.camera );
			var intersects = $scope.raycaster.intersectObject($scope.widePlane);
			if(intersects.length > 0){
				$scope.ruler.update(intersects[0].point,false);	
				$scope.render();	
			}
		}
		
		// Gestisci movimento mouse per TapeMeasure (marker hover e anteprima misurazione)
		if($scope.activeTool == "tape" && $scope.tapeMeasure && $scope.tapeMeasure.visible){
			$scope.raycaster.setFromCamera( $scope.mouse, $scope.camera );
			$scope.intersectables = $scope.findIntersectables($scope.sceneObjects);
			$scope.tapeMeasure.handleMove($scope.raycaster, $scope.intersectables, $scope.widePlane, $scope.maxHeightPlane);
			$scope.render();
		}

		if($scope.placing){
			$scope.raycaster.setFromCamera( $scope.mouse, $scope.camera );
			var intersectablesForPlacing = $scope.findIntersectablesForPlacing($scope.sceneObjects);
			var intersects = $scope.raycaster.intersectObjects(intersectablesForPlacing);

			if(intersects.length > 0){
				//se interseco un oggetto trovo le facce complanari e le evidenzio
				var face = intersects[0].face;
				var obj = intersects[0].object;
				var faceTools = new faceUtils();

				_.each(obj.geometry.faces,function(face){
					//resetto le facce al colore originale
					face.color.setHex(0xffffff);
				});
				
				faceTools.onCoplanar = function(rfaces){
		        	for(var i in rfaces){
		        		//evidenzio le facce intersecate
		            	rfaces[i].color.setHex(0x969696);
		              	obj.geometry.colorsNeedUpdate = true;
		           	}
		        }
		        
		        faceTools.getCoplanar(1, obj.geometry, face);
			}else{
				//se non interseco nessun oggetto, riporto le facce al colore originale
				_.each($scope.sceneObjects,function(obj){
					_.each(obj.geometry.faces,function(face){
						face.color.setHex(0xffffff);
					});
					obj.geometry.colorsNeedUpdate = true;
				});
			}
			$scope.render();

			return;
		}

		if($scope.insertMode || $scope.translateMode){
			if($scope.translateMode){
				if(clickDiff > 80){
					var planePos = $scope.widePlane.position.clone();
					planePos.y = $scope.newMesh.position.y;
					$scope.widePlane.position.copy(planePos);
				}else{
					return;
				}
			}
			
			$scope.raycaster.setFromCamera( $scope.mouse, $scope.camera );
			var intersects = [];
			if($scope.insertMode){
				var placeTargets = $scope.findIntersectablesForPlacing($scope.sceneObjects);
				placeTargets = _.filter(placeTargets,function(obj){
					return $scope.newMesh && obj && obj.name !== $scope.newMesh.name;
				});
				placeTargets.push($scope.widePlane);
				intersects = $scope.raycaster.intersectObjects(placeTargets, true);
			}else{
				intersects = $scope.raycaster.intersectObject( $scope.widePlane );
			}
			if(intersects.length === 0) return;
			
			var mousePoint = intersects[0].point.clone();
			var point = intersects[0].point.clone();
			
			if ( intersects.length > 0 ) {
				if($scope.insertMode && $scope.newMesh){
					$scope.applyInsertPreview($scope.newMesh);
					var hit = intersects[0];
					var hitObject = hit.object;
					var isPlaneHit = (hitObject === $scope.widePlane);
					var normal = null;
					if(hit.face && hitObject && hitObject.matrixWorld){
						var normalMatrix = new THREE.Matrix3().getNormalMatrix(hitObject.matrixWorld);
						normal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();
					}
					if(!normal){
						normal = new THREE.Vector3(0,1,0);
					}
					if($scope.updateInsertBottomHighlight){
						$scope.updateInsertBottomHighlight($scope.newMesh, normal);
					}

					var sizes = $scope.computeMeshSizes($scope.newMesh);
					if(!sizes){
						return;
					}
					sizes = sizes.divideScalar(2);

					$scope.bounds = {
						min : $scope.boundsForInsert.min.clone(),
						max : $scope.boundsForInsert.max.clone(),
					}

					$scope.bounds.min.add(sizes);
					$scope.bounds.max.sub(sizes);

					if($scope.newMesh.replicaMaster){
						$scope.bounds.max.sub($scope.replicaBoundsOffsets.max);
						$scope.bounds.min.sub($scope.replicaBoundsOffsets.min);
					}

					if($scope.modelerSettings.planeBounds && isPlaneHit){
						point = point.clamp($scope.bounds.min,$scope.bounds.max);
					}
					
					
					if($scope.modelerSettings.snap && Math.abs(normal.y) > 0.95){
						mousePoint.x = Math.round( mousePoint.x / $scope.modelerSettings.translationSnap ) * $scope.modelerSettings.translationSnap;
						mousePoint.y = Math.round( mousePoint.y / $scope.modelerSettings.translationSnap ) * $scope.modelerSettings.translationSnap;
						mousePoint.z = Math.round( mousePoint.z / $scope.modelerSettings.translationSnap ) * $scope.modelerSettings.translationSnap;
					}
					
					var meshStartingPos = $scope.newMesh.position.clone();
					if(isPlaneHit){
						var planeBottomOffset = $scope.newMesh.geometry.type === "SimpleRulerGeometry" ?
							$scope.getInsertBottomOffset($scope.newMesh) : sizes.y;
						$scope.bounds.min.y = planeBottomOffset;
						$scope.bounds.max.y = planeBottomOffset;
						if(!$scope.modelerSettings.planeBounds){
							$scope.bounds.min.x = -5000 + sizes.x;
							$scope.bounds.max.x = 5000 - sizes.x;
							
							$scope.bounds.min.z = -5000 + sizes.z;
							$scope.bounds.max.z = 5000 - sizes.z;
						}
						$scope.newMesh.quaternion.set(0, 0, 0, 1);
						$scope.newMesh.rotation.set(0,0,0);
						$scope.newMesh.position.copy(mousePoint.clamp($scope.bounds.min,$scope.bounds.max));
					}else{
						var bottomOffset = $scope.getInsertBottomOffset($scope.newMesh);
						var targetQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), normal.clone());
						$scope.newMesh.quaternion.copy(targetQuat);
						$scope.newMesh.rotation.setFromQuaternion($scope.newMesh.quaternion,"XYZ");
						$scope.newMesh.position.copy(
							mousePoint.clone().add(normal.clone().multiplyScalar(bottomOffset))
						);
					}
					$scope.wireframes[$scope.newMesh.name].position.copy($scope.newMesh.position.clone());
					if($scope.newMesh.rawTransform){
						$scope.newMesh.rawTransform.translation.copy($scope.newMesh.position);
						$scope.newMesh.rawTransform.rotation.copy($scope.newMesh.rotation);
					}
					var diff = $scope.newMesh.position.clone().sub(meshStartingPos);

					$scope.translationOffset.add(diff);		
				}else if($scope.translateMode){
					// Calcola l'offset tra il punto di click originale proiettato sul piano e la posizione originale dell'oggetto
					// Questo offset viene applicato al punto di intersezione con il piano per mantenere il punto di click originale
					var clickOffset = null;
					if($scope.dragClickPoint && $scope.dragObjectPosition){
						clickOffset = $scope.dragClickPoint.clone().sub($scope.dragObjectPosition.clone());
						// Applica l'offset al punto di intersezione con il piano PRIMA di calcolare i bounds
						mousePoint.sub(clickOffset);
						point.sub(clickOffset);
					}
					
					var sizesAndBB = $scope.computeMeshSizes($scope.prevSelectedObjects,true);
					var sizes = sizesAndBB.sizes.divideScalar(2);
					var bb = sizesAndBB.bb;
					var distances = {
						min : bb.min.clone().sub($scope.newMesh.position.clone()),
						max : bb.max.clone().sub($scope.newMesh.position.clone())
					};

					$scope.bounds = {
						min : $scope.boundsForInsert.min.clone().sub(distances.min.clone()),
						max : $scope.boundsForInsert.max.clone().sub(distances.max.clone()),
					}

					/*if($scope.newMesh.replicaMaster){
						$scope.bounds.max.sub($scope.replicaBoundsOffsets.max);
						$scope.bounds.min.sub($scope.replicaBoundsOffsets.min);
					}*/

					if($scope.modelerSettings.planeBounds){
						point = point.clamp($scope.bounds.min,$scope.bounds.max);
					}
					
					
					if($scope.modelerSettings.snap){
						mousePoint.x = Math.round( mousePoint.x / $scope.modelerSettings.translationSnap ) * $scope.modelerSettings.translationSnap;
						mousePoint.y = Math.round( mousePoint.y / $scope.modelerSettings.translationSnap ) * $scope.modelerSettings.translationSnap;
						mousePoint.z = Math.round( mousePoint.z / $scope.modelerSettings.translationSnap ) * $scope.modelerSettings.translationSnap;
					}
					
					
					$scope.bounds.min.y = $scope.newMesh.position.clone().y;
					$scope.bounds.max.y = $scope.newMesh.position.clone().y;

					
					if(!$scope.modelerSettings.planeBounds){
						$scope.bounds.min.x = -5000 + sizes.x;
						$scope.bounds.max.x = 5000 - sizes.x;
						
						$scope.bounds.min.z = -5000 + sizes.z;
						$scope.bounds.max.z = 5000 - sizes.z;
					}
					
					
					var meshStartingPos = $scope.newMesh.position.clone();
					$scope.newMesh.position.copy(mousePoint
						.clamp(
							$scope.bounds.min.clone(),
							$scope.bounds.max.clone()
						)
					);

					$scope.wireframes[$scope.newMesh.name].position.copy($scope.newMesh.position.clone());
				//if(selectedMesh.name == $scope.newMesh.name){
					var diff = $scope.newMesh.position.clone().sub(meshStartingPos.clone());
					$scope.translationOffset.add(diff);	

					for(var ps = 0; ps < $scope.prevSelectedObjects.length;ps++){

						if($scope.prevSelectedObjects[ps].name != $scope.newMesh.name){
							$scope.prevSelectedObjects[ps].position.add(diff.clone());
							$scope.updateProjections($scope.prevSelectedObjects[ps]);
							$scope.updateWireframes($scope.prevSelectedObjects[ps]);
						}

						var uuid = $scope.prevSelectedObjects[ps].name;
						if($scope.replicas.hasOwnProperty(uuid)){
							_.each($scope.replicas[uuid].replicas,function(replica){
								replica.position.add(diff.clone());
								$scope.updateProjections(replica);
								$scope.updateWireframes(replica);
							});
						}
					}
					
					
					$scope.updateProjections($scope.newMesh);
					$scope.updateWireframes($scope.newMesh);

					if($scope.lockedPlane){
						$scope.render();
					}
				}

			}else{
				var sizes = $scope.computeMeshSizes($scope.newMesh).divideScalar(2);
				$scope.newMesh.position.copy(
					new THREE.Vector3(
						$scope.boundsForInsert.max.x - (sizes.x),
						sizes.y,
						$scope.boundsForInsert.min.z + (sizes.z)
					)
				);
			}
			$scope.updateProjections($scope.newMesh);
			//$scope.render();
		}else{
			if($scope.isDefined($scope.cubeHelper)){
				if(($scope.orbit.getState() == -1) && ($scope.orbitCube.getState() == -1)){
					
					$scope.raycasterCube.setFromCamera( $scope.mouseCube, $scope.cameraCube );
					var intersectsCube = $scope.raycasterCube.intersectObjects( $scope.cubeHelper.intersectables,true);
					
					if(intersectsCube[0]){
						$scope.cubeHelper.highlightGuide(intersectsCube[0].object);
						$scope.render();
					}else{
						$scope.cubeHelper.resetGuides();
						//$scope.render();
					}
				}
			}
		}
		
	}
	
	//rilascio del tasto sinistro del mouse / fine tocco
	$scope.onWindowMouseUp = function(event){
		if($scope.showArchPanelFlag || $scope.showLinePanelFlag || $(event.target).closest("[data-open-arch], [data-open-line]").length) return;
		if($scope.rendererCube && event.target === $scope.rendererCube.domElement) return;
        if($scope.insertMode && !$scope.newMesh && window.ScholastiCADSetSquareWorker?.csgEnabled) return;
		if($scope.isKidsFreehand()){
			return;
		}

		if(!$(event.target).hasClass("prname")){
			$(".prname").blur();
		}

		if($scope.placing){
			$scope.translateMode = false;
			$scope.dragClickPoint = null;
			$scope.dragObjectPosition = null;
			var isTouch = $scope.isDefined(event.touches);
			if(isTouch && event.touches){
				event.preventDefault();
				event.stopPropagation();
				var touch = event.touches[0] || event.changedTouches[0];
				$scope.mouse.x = ((touch.pageX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
				$scope.mouse.y = - ((touch.pageY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
			}else{		
				$scope.mouse.x = ((event.clientX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
				$scope.mouse.y = - ((event.clientY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
			}

			var intersectablesForPlacing = $scope.findIntersectablesForPlacing($scope.sceneObjects);
			$scope.raycaster.setFromCamera( $scope.mouse, $scope.camera );
			var intersects = $scope.raycaster.intersectObjects(intersectablesForPlacing);
			

			if(intersects.length > 0){
				
				var face = intersects[0].face;
				var obj = intersects[0].object;
				var normal = face.normal.clone();


				if($scope.hammeredObjects[obj.name]){
					//è una figura modificata manualmente, togli la modifica manuale
					_.each($scope.hammeredObjects[obj.name],function(child){
						$scope.deleteObject(child);
						$scope.deselectObject(child);
					});
					
					obj.children = [];
					
					delete($scope.hammeredObjects[obj.name]);
				}

				
				var v2 = new THREE.Vector3(0,-1,0);
				var quaternion = new THREE.Quaternion().setFromUnitVectors(normal,v2);

				obj.rotation.setFromQuaternion(quaternion);
				$scope.applyTransformation(obj);

				var meshSizes = $scope.computeMeshSizes(obj);
				var posClone = obj.position.clone();

				//controlla se rimanere sempre all'interno del piano				
				var boundsMin = new THREE.Vector3(
					- $scope.gridSize.w/2 + (meshSizes.x/2),
					(meshSizes.y/2),
					- $scope.gridSize.h/2 + (meshSizes.z/2)
				);
				
				var boundsMax = new THREE.Vector3(
					$scope.gridSize.w/2 - (meshSizes.x/2),
					$scope.modelerSettings.maxPlaneHeight - (meshSizes.y/2),
					$scope.gridSize.h/2 - (meshSizes.z/2)
				);
			
				if($scope.transformer.planeBounds){
					obj.position.copy(posClone.clamp(boundsMin,boundsMax));	
				}

				obj.geometry.center();
				obj.position.y = (meshSizes.y/2);
				
			}
			_.each($scope.sceneObjects,function(obj){
				_.each(obj.geometry.faces,function(face){
					face.color.setHex(0xffffff);
				});
				obj.geometry.colorsNeedUpdate = true;
			});
			$scope.placing = false;
			$scope.$broadcast("$$rebind::mainBurp");
			if($scope.isDefined(obj)){
				$scope.selectedObjects.push(obj);
			}
			$scope.selectObjects();
			$scope.selectedObjects = [];
			$scope.selectionGroup.flush();
			$scope.prevSelectedObjects = [];
			$scope.initHistory();
			$scope.selectObjects();
			$scope.render();

			return;
		}

		if($scope.cubeHelper && !$scope.cubeHelper.rotating){
			$scope.stopAnimation();
		}
		if($scope.translateMode){
            var placingCSG = $scope.insertMode && $scope.newMesh?.geometry.parameters?.setSquareGenerator === "csg-v1";
            if(!placingCSG && !$scope.translationOffset.equals(new THREE.Vector3())){
				$scope.initHistory();	
			}

			$scope.translationOffset.copy(new THREE.Vector3());
			$scope.translateMode = false;
			$scope.dragClickPoint = null;
			$scope.dragObjectPosition = null;
		}

		//se ho aperto il pannello di replica mi stoppo
		if($scope.activeContextualTool == "replica"){
			return;
		}
		
		//se stavo spostado il righello mi stoppo
		if($scope.ruler && $scope.ruler.active){
			$scope.ruler.update(null,true); //riattivo le tacche del righello
			$scope.ruler.active = false; 	//disattivo il righello
			if(!$scope.lockedPlane){
				$scope.orbit.enable(); 			//riattivo il sistema di orbit
			}
			$scope.render();				//refresh
			return;
		}
				
		if($scope.preventDeselct){
			return;
		}
		
		if($scope.disableRender){
			return;
		}
		
		if($(event.target).closest(".btn").length > 0 || $(event.target).hasClass("btn-group") || $(event.target).is("input") || $(event.target).closest("#mesh-properties-box, #print-check-panel").length > 0){
			return;
		}
		
		//se sto selezionado con la marquee mi stoppo
		if($scope.activeTool == "marquee" && !$scope.transforming && !$scope.insertMode){
			return;
		}


		//se sto trasformando (senza marquee) mi stoppo
		if($scope.transforming){

			$scope.transforming = false;
			event.preventDefault();
			event.stopPropagation();
			return;
		}
		
		if($scope.insertMode){
			// Se newMesh è null, non fare nulla (evita di creare frecce su oggetto vuoto)
			if(!$scope.newMesh){
				return;
			}
			
			$scope.insertMode = false;
			$scope.$broadcast("$$rebind::insertBurp");
			$scope.selectedObjects = [];
			$scope.selectionGroup.flush();
			var placedMesh = $scope.newMesh;
			$scope.clearInsertPreview(placedMesh);
			var outline = $scope.outlines[placedMesh.name];
			if(outline){
				if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(placedMesh)){
					outline.update();
				}else{
					// Legacy helpers expect placement rotation in the vertices, as
					// after a selection flush. Publish that geometry before rendering.
					if(!placedMesh.quaternion.equals(new THREE.Quaternion()) ||
						!placedMesh.scale.equals(new THREE.Vector3(1,1,1))){
						$scope.selectionGroup.applyTransformation(placedMesh);
						outline.rebuildGeometry();
					}else{
						outline.position.copy(placedMesh.position);
					}
				}
				outline.visible = true;
			}
			$scope.selectedObjects.push(placedMesh);
			
			// Insertion already records its movement; the next click starts a new gesture.
			$scope.translationOffset.set(0,0,0);
			$scope.initHistory();
			$scope.selectObjects();
			//$scope.stopAnimation();
			return;
		}

		var isTouch = $scope.isDefined(event.touches);
		if(isTouch && event.touches){
			event.preventDefault();
			event.stopPropagation();
			var touch = event.touches[0] || event.changedTouches[0];
			$scope.mouse.x = ((touch.pageX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
			$scope.mouse.y = - ((touch.pageY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
		}else{		
			$scope.mouse.x = ((event.clientX-$("#draw-area").offset().left) / $("#draw-area").width() ) * 2 - 1;
			$scope.mouse.y = - ((event.clientY-$("#draw-area").offset().top) / $("#draw-area").height() ) * 2 + 1;
		}
		$scope.intersectables = $scope.findIntersectables($scope.sceneObjects);
		$scope.raycaster.setFromCamera( $scope.mouse, $scope.camera );
		
		var intersects = $scope.raycaster.intersectObjects( $scope.intersectables );
		
		if(intersects.length > 0){
			var hitObject = $scope.resolveSelectableObject(intersects[0]["object"]);
			if(!hitObject){
				return;
			}

			//console.log(intersects[0]);
			if($scope.activeContextualTool == "settings"){
				$rootScope.$broadcast("pointToMesh",{mesh:hitObject.name});
				return;
			}
			
			if(!$scope.shiftPressed){
				//selezione singola : inserisci l'oggetto fra i selezionati
				$scope.selectedObjects = [];
				if(hitObject.replicaOf){
					$scope.selectedObjects.push($scope.scene.getObjectByName(hitObject.replicaOf,true));
				}else{
					$scope.selectedObjects.push(hitObject);
				}
			}else{
				//selezione multipla
				if(!$scope.checkIfSelected(hitObject.name)){
					$scope.selectedObjects.push(hitObject);
				}
			}
		}else{
			if(!$scope.shiftPressed){
				$scope.selectedObjects = [];
			}
		}

		if($scope.prevSelectedObjects.length > 0){
			$scope.selectedObjects = [];
			$scope.selectionGroup.flush();
			
			_.each($scope.prevSelectedObjects,function(obj){
				$scope.selectedObjects.push(obj);
			});

			//$scope.initHistory();
			$scope.prevSelectedObjects = [];
			$scope.newMesh = null;
			$scope.preventDeselect = false;
		}
		$scope.touchDown = false;
		$scope.selectObjects();
		$scope.widePlane.position.copy(new THREE.Vector3());
		$scope.transformer.hideEditableQuotas();
		$scope.render();
	}
	
	$scope.getCameraTarget = function(){
		if($scope.orbit && $scope.orbit.target){
			return $scope.orbit.target.clone();
		}
		if($scope.orbit && $scope.orbit.center){
			return $scope.orbit.center.clone();
		}
		return new THREE.Vector3();
	};

	$scope.createMainCamera = function(type, sourceCamera){
		var aspect = Math.max($("#draw-area").width() / Math.max($("#draw-area").height(), 1), 0.0001);
		var target = $scope.getCameraTarget();
		var position = sourceCamera ? sourceCamera.position.clone() : new THREE.Vector3(0, 200, ($scope.gridSize.h/2 + 100));
		var up = sourceCamera ? sourceCamera.up.clone() : new THREE.Vector3(0, 1, 0);
		var near = 1;
		var far = 100000;

		if(type === "orthographic"){
			var distance = Math.max(position.distanceTo(target), 100);
			var perspectiveFov = (sourceCamera && sourceCamera instanceof THREE.PerspectiveCamera && sourceCamera.fov) ? sourceCamera.fov : 45;
			var frustumHeight = 2 * distance * Math.tan(THREE.Math.degToRad(perspectiveFov) / 2);
			var camera = new THREE.OrthographicCamera(
				-frustumHeight * aspect / 2,
				frustumHeight * aspect / 2,
				frustumHeight / 2,
				-frustumHeight / 2,
				near,
				far
			);
			camera.isOrthographicCamera = true;
			camera.position.copy(position);
			camera.up.copy(up);
			camera.lookAt(target);
			camera.updateProjectionMatrix();
			return camera;
		}

		var perspectiveCamera = new THREE.PerspectiveCamera(45, aspect, near, far);
		perspectiveCamera.isPerspectiveCamera = true;
		perspectiveCamera.position.copy(position);
		perspectiveCamera.up.copy(up);
		perspectiveCamera.lookAt(target);
		perspectiveCamera.updateProjectionMatrix();
		return perspectiveCamera;
	};

	$scope.updateCameraConsumers = function(){
		if($scope.orbit){
			$scope.orbit.object = $scope.camera;
			$scope.orbit.update();
		}
		if($scope.transformer && typeof $scope.transformer.setCamera === "function"){
			$scope.transformer.setCamera($scope.camera);
		}
		if($scope.ruler && typeof $scope.ruler.setCamera === "function"){
			$scope.ruler.setCamera($scope.camera);
		}
		if($scope.tapeMeasure && typeof $scope.tapeMeasure.setCamera === "function"){
			$scope.tapeMeasure.setCamera($scope.camera);
		}
		if($scope.marqueeHelper && typeof $scope.marqueeHelper.setCamera === "function"){
			$scope.marqueeHelper.setCamera($scope.camera);
		}
		if($scope.overlapBadges && typeof $scope.overlapBadges.setCamera === "function"){
			$scope.overlapBadges.setCamera($scope.camera);
		}
		if($scope.renderPass){
			$scope.renderPass.camera = $scope.camera;
		}
		if($scope.outlinePass){
			$scope.outlinePass.renderCamera = $scope.camera;
			$scope.outlinePass.camera = $scope.camera;
		}
		if($scope.selectionBloomScenePass){
			$scope.selectionBloomScenePass.camera = $scope.camera;
		}
		if($scope.selectionBloomFinalScenePass){
			$scope.selectionBloomFinalScenePass.camera = $scope.camera;
		}
	};

	$scope.updateMainCameraProjection = function(){
		if(!$scope.camera){
			return;
		}
		var aspect = Math.max($("#draw-area").width() / Math.max($("#draw-area").height(), 1), 0.0001);
		if($scope.camera instanceof THREE.OrthographicCamera){
			var target = $scope.getCameraTarget();
			var distance = Math.max($scope.camera.position.distanceTo(target), 100);
			var frustumHeight = 2 * distance * Math.tan(THREE.Math.degToRad(45) / 2);
			$scope.camera.left = -frustumHeight * aspect / 2;
			$scope.camera.right = frustumHeight * aspect / 2;
			$scope.camera.top = frustumHeight / 2;
			$scope.camera.bottom = -frustumHeight / 2;
		}else{
			$scope.camera.aspect = aspect;
		}
		$scope.camera.updateProjectionMatrix();
	};

	$scope.refreshCameraProjectionRender = function(){
		if(!$scope.renderer || !$scope.scene || !$scope.camera){
			return;
		}

		$scope.camera.updateMatrixWorld(true);
		$scope.scene.updateMatrixWorld(true);
		$scope.updatePostProcessingSize();
		if($scope.updateSelectionBloomTargets){
			$scope.updateSelectionBloomTargets();
		}

		if($scope.renderer.setRenderTarget){
			$scope.renderer.setRenderTarget(null);
		}
		if(typeof $scope.renderer.clear === "function"){
			$scope.renderer.clear(true, true, true);
		}
		$scope.renderer.render($scope.scene, $scope.camera);

		window.requestAnimationFrame(function(){
			if(!$scope.renderer || !$scope.scene || !$scope.camera){
				return;
			}
			$scope.camera.updateMatrixWorld(true);
			$scope.scene.updateMatrixWorld(true);
			$scope.render();
		});
	};

	$scope.getCameraProjectionLabel = function(type){
		return type === "orthographic"
			? ScholastiCADI18n.t("camera.projection.orthographic")
			: ScholastiCADI18n.t("camera.projection.perspective");
	};

	$scope.getCameraProjectionTooltipKey = function(){
		return $scope.cameraProjection === "orthographic"
			? "camera.projection.switchToPerspective"
			: "camera.projection.switchToOrthographic";
	};

	$scope.getCameraProjectionTooltip = function(){
		return ScholastiCADI18n.t($scope.getCameraProjectionTooltipKey());
	};

	$scope.showCameraProjectionNotice = function(type){
		if($scope.cameraProjectionNoticeTimeout){
			$timeout.cancel($scope.cameraProjectionNoticeTimeout);
			$scope.cameraProjectionNoticeTimeout = null;
		}

		$scope.cameraProjectionNotice.key = type === "orthographic"
			? "camera.projection.orthographic"
			: "camera.projection.perspective";
		$scope.cameraProjectionNotice.visible = true;
		$scope.cameraProjectionNoticeTimeout = $timeout(function(){
			$scope.cameraProjectionNotice.visible = false;
			$scope.cameraProjectionNoticeTimeout = null;
		}, 2000);
	};

	$scope.toggleCameraProjection = function(){
		$scope.setCameraProjection($scope.cameraProjection === "orthographic" ? "perspective" : "orthographic");
	};

	$scope.setCameraProjection = function(type){
		if(!$scope.camera || (type !== "perspective" && type !== "orthographic") || $scope.cameraProjection === type){
			return;
		}

		$scope.cancelLessonCameraMotion();
		$scope.finishCameraMotion();
		var target = $scope.getCameraTarget();
		$scope.cameraProjection = type;
		$scope.camera = $scope.createMainCamera(type, $scope.camera);
		if($scope.orbit && $scope.orbit.target){
			$scope.orbit.target.copy(target);
		}
		if($scope.orbit && $scope.orbit.center){
			$scope.orbit.center.copy(target);
		}
		$scope.updateCameraConsumers();
		$scope.updateMainCameraProjection();
		$scope.refreshCameraProjectionRender();
		$scope.showCameraProjectionNotice(type);
		$rootScope.$broadcast("$$rebind::mainBurp");
	};
	
		//aggiornamento dimensioni scena
	$scope.onWindowResize = function(event) {
		if($scope.camera){
		// Footer rimosso: ora sottraiamo solo 48px per la navbar invece di 120px (48 navbar + 60 footer)
		$(".cad-stuff").height($(window).height() - 48);
		$("#mesh-properties-box").height($(window).height() - 48);
			$scope.updateMainCameraProjection();
			$scope.renderer.setSize( $("#draw-area").width(), $("#draw-area").height() );
			var drawWidth = $("#draw-area").width();
			var drawHeight = $("#draw-area").height();
			_.each($scope.outlines, function(outline){
				if(outline && outline.material && outline.material.resolution && typeof outline.material.resolution.set === "function"){
					outline.material.resolution.set(drawWidth, drawHeight);
				}
			});
			_.each($scope.wireframes, function(wireframe){
				if(wireframe && wireframe.material && wireframe.material.resolution && typeof wireframe.material.resolution.set === "function"){
					wireframe.material.resolution.set(drawWidth, drawHeight);
				}
			});
			$scope.updatePostProcessingSize();
			$scope.orbit.update();
			$scope.render();
		}
	}

	
	
	/*
	*
	*	LISTENERS
	*
	*/

	$scope.$on("addObject",function(event,args){
		$scope.addObject(args.object,args.transform,args.preserveGeometryNormals);
	});

	$scope.$on("applyToReplicas",function(event,args){
		$scope.lastTransform = {
			scale : new THREE.Vector3(1,1,1),
			rotation : {x:0,y:0,z:0}
		};
	});
	
	$scope.$on("cfpLoadingBar:started",function(){
		$(".sugar-bar-container").addClass("visible");
	});
	$scope.$on("cfpLoadingBar:completed",function(){
		$(".sugar-bar-container").removeClass("visible");
		$rootScope.$broadcast("$$rebind::mainBurp");
	});
	
	$scope.$on("init",function(){
		$scope.init();
		$scope.initBooleanEngine();
		$scope.isReachable(["172.24.1.1","192.168.50.10"]);
	});
	
	$scope.$on("networkChange",function(){ 
		$scope.isReachable(["172.24.1.1","192.168.50.10"]);
	});
	
	$scope.$on("pointToMesh",function(event,args){
		var mesh = $scope.getSceneObjectByName(args.mesh);
		$scope.onPointToMesh(mesh);
		$scope.toggleOpacities(mesh);
	});
	
	$timeout(function(){ if(window.ScholastiCADSetSquareWorker) window.ScholastiCADSetSquareWorker.bindController($scope); if(window.ScholastiCADSetSquareDraft) window.ScholastiCADSetSquareDraft.bindController($scope); },0,false);

	$scope.$on("meshPropertiesUpdated",function(event,args){	
		$scope.projections[args.mesh].update();
		$scope.safeApply();
		$scope.render();
	});

	$scope.$on("objectsSelected",function(event,args){
		$scope.$broadcast('$$rebind::' + 'mainBurp');
	});
	
	$scope.$on("reactivateMain",function(event,args){
		$scope.disableRender = false;
		$scope.blockling = false;
		$scope.generating = false;
		var select = true;
		
		if($scope.isDefined(args.select) && !args.select){
			select = false;
		}

		if(select){
			// Flush commits the selection transform once and keeps Boolean operands in their parent's frame.
			$scope.selectionGroup.flush();
			$scope.selectionGroup.addObjects($scope.selectedObjects);
			$scope.transformer.attach($scope.selectionGroup);
			$scope.lastShiftHammer = $scope.transformer.object.position.clone();
		}
		
		if(!$scope.lockedPlane){
			$scope.orbit.enable();	
		}
		
		$scope.updateProjections();
		$scope.updateWireframes();
		$scope.showAlignPanelFlag = false;
		$scope.showFreehandPanelFlag = false;
		$scope.showRotationPanelFlag = false;
		$scope.showLathePanelFlag = false;
		$scope.showSplinePanelFlag = false;
		$scope.showBlocklyPanelFlag = false;
		$scope.showUserdefinedPanelFlag = false;
		$scope.showSplitPanelFlag = false;
		
		$rootScope.$broadcast("$$rebind::mainBurp");
		$rootScope.$broadcast("$$rebind::overlaysBurp");

		$scope.render();
	});
	
	$scope.$on("refreshScope",function(event,args){
		$scope.safeApply(function() {});
	});
	
	$scope.$on("startAnimation",function(){
		$scope.stopAnimation();
		$scope.startAnimation();
	});
	
	$scope.$on("stopAnimation",function(){
		$scope.stopAnimation();
	});
	
	
	/*
	*
	*	WORKPLANE GUIDES
	*
	*/

	$scope.clearWorkplaneGuides = function(){
		if(!$scope.workplaneGuides || !$scope.scene){
			return;
		}

		$scope.scene.remove($scope.workplaneGuides);

		$scope.workplaneGuides.traverse(function(child){
			if(child.geometry && typeof child.geometry.dispose === 'function'){
				child.geometry.dispose();
			}
			if(child.material){
				if(child.material.map && typeof child.material.map.dispose === 'function'){
					child.material.map.dispose();
				}
				if(typeof child.material.dispose === 'function'){
					child.material.dispose();
				}
			}
		});

		$scope.workplaneGuides = null;
	};

	$scope.createAxisLabelSprite = function(text, color){
		var canvas = document.createElement('canvas');
		var size = 128;
		canvas.width = size;
		canvas.height = size;

		var context = canvas.getContext('2d');
		context.clearRect(0, 0, size, size);
		context.font = 'bold 78px Arial';
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		context.lineWidth = 10;
		context.strokeStyle = 'rgba(255,255,255,0.95)';
		context.fillStyle = color;
		context.strokeText(text, size/2, size/2 + 2);
		context.fillText(text, size/2, size/2 + 2);

		var texture = new THREE.Texture(canvas);
		texture.needsUpdate = true;

		var material = new THREE.SpriteMaterial({
			map: texture,
			transparent: true,
			depthTest: false,
			depthWrite: false
		});
		var sprite = new THREE.Sprite(material);
		sprite.scale.set(13, 13, 1);
		sprite.renderOrder = 999;
		sprite.name = 'workplane-axis-label-' + text;
		return sprite;
	};

	$scope.updateWorkplaneGuides = function(){
		if(!$scope.scene || !$scope.gridSize){
			return;
		}

		$scope.clearWorkplaneGuides();

		var width = parseFloat($scope.gridSize.w) || 250;
		var depth = parseFloat($scope.gridSize.h) || 190;
		var maxPlaneHeight = parseFloat(($scope.modelerSettings && $scope.modelerSettings.maxPlaneHeight) || $scope.maxPlaneHeight) || 200;
		var guideGroup = new THREE.Group();
		guideGroup.name = 'workplane-guides';

		var yOffset = 0.35;
		var borderThickness = 0.55;
		var borderMaterial = new THREE.MeshBasicMaterial({
			color: 0xaeb8bd,
			transparent: true,
			opacity: 0.42,
			depthTest: true
		});

		var borderNorth = new THREE.Mesh(new THREE.BoxGeometry(width + borderThickness, 0.04, borderThickness), borderMaterial.clone());
		borderNorth.position.set(0, yOffset, -depth/2);
		borderNorth.name = 'workplane-border-north';
		guideGroup.add(borderNorth);

		var borderSouth = new THREE.Mesh(new THREE.BoxGeometry(width + borderThickness, 0.04, borderThickness), borderMaterial.clone());
		borderSouth.position.set(0, yOffset, depth/2);
		borderSouth.name = 'workplane-border-south';
		guideGroup.add(borderSouth);

		var borderWest = new THREE.Mesh(new THREE.BoxGeometry(borderThickness, 0.04, depth + borderThickness), borderMaterial.clone());
		borderWest.position.set(-width/2, yOffset, 0);
		borderWest.name = 'workplane-border-west';
		guideGroup.add(borderWest);

		var borderEast = new THREE.Mesh(new THREE.BoxGeometry(borderThickness, 0.04, depth + borderThickness), borderMaterial.clone());
		borderEast.position.set(width/2, yOffset, 0);
		borderEast.name = 'workplane-border-east';
		guideGroup.add(borderEast);
		borderMaterial.dispose();

		var arrowLength = Math.max(18, Math.min(34, Math.min(width, depth) * 0.13));
		var arrowHeadLength = Math.max(4.5, arrowLength * 0.18);
		var arrowHeadWidth = Math.max(3.2, arrowLength * 0.1);
		var verticalArrowLength = Math.max(24, Math.min(42, maxPlaneHeight * 0.18));
		var verticalHeadLength = Math.max(5, verticalArrowLength * 0.18);
		var verticalHeadWidth = Math.max(3.5, verticalArrowLength * 0.1);
		var origin = new THREE.Vector3(-width/2, yOffset + 0.08, -depth/2);

		var axes = [
			{
				label: 'X',
				color: 0x166F2E,
				colorCss: '#166F2E',
				origin: origin.clone(),
				direction: new THREE.Vector3(1, 0, 0),
				length: arrowLength,
				headLength: arrowHeadLength,
				headWidth: arrowHeadWidth
			},
			{
				label: 'Y',
				color: 0xE67E22,
				colorCss: '#E67E22',
				origin: origin.clone(),
				direction: new THREE.Vector3(0, 0, 1),
				length: arrowLength,
				headLength: arrowHeadLength,
				headWidth: arrowHeadWidth
			},
			{
				label: 'Z',
				color: 0x00a5b6,
				colorCss: '#00a5b6',
				origin: origin.clone(),
				direction: new THREE.Vector3(0, 1, 0),
				length: verticalArrowLength,
				headLength: verticalHeadLength,
				headWidth: verticalHeadWidth
			}
		];

		for(var i = 0; i < axes.length; i++){
			var axis = axes[i];
			var arrow = new THREE.ArrowHelper(axis.direction, axis.origin, axis.length, axis.color, axis.headLength, axis.headWidth);
			arrow.name = 'workplane-axis-arrow-' + axis.label;
			if(arrow.line && arrow.line.material){
				arrow.line.material.transparent = true;
				arrow.line.material.opacity = 0.62;
			}
			if(arrow.cone && arrow.cone.material){
				arrow.cone.material.transparent = true;
				arrow.cone.material.opacity = 0.62;
			}
			guideGroup.add(arrow);

			var label = $scope.createAxisLabelSprite(axis.label, axis.colorCss);
			label.position.copy(axis.origin.clone().add(axis.direction.clone().multiplyScalar(axis.length + 8)));
			if(axis.label === 'Z'){
				label.position.y += 5;
			}
			guideGroup.add(label);
		}

		$scope.workplaneGuides = guideGroup;
		$scope.scene.add($scope.workplaneGuides);
	};

	/*
	*
	*	WATCHERS
	*
	*/

	$scope.$watch('modelerSettings.lockProportions', function() {
		if($scope.isDefined($scope.transformer)){
			$scope.transformer.toggleLockProportions($scope.modelerSettings.lockProportions);	
			//$scope.transformerLabels.setModelerSettings($scope.modelerSettings);	
		}
    });
    
    $scope.$watch('modelerSettings.selected_preset', function() {;
		$scope.gridSize.w = $scope.modelerSettings.selected_preset.x;
		$scope.modelerSettings.gridSize.w = $scope.modelerSettings.selected_preset.x;
		$scope.maxPlaneHeight = $scope.modelerSettings.selected_preset.y;
		$scope.modelerSettings.maxPlaneHeight = $scope.modelerSettings.selected_preset.y;
		$scope.gridSize.h = $scope.modelerSettings.selected_preset.z;
		$scope.modelerSettings.gridSize.h = $scope.modelerSettings.selected_preset.z;

		// Se grid e maxHeightPlane sono già inizializzati, aggiornali e riapplica le immagini di sfondo
		if($scope.grid && $scope.maxHeightPlane){
			$scope.grid.setSize($scope.gridSize);
			$scope.maxHeightPlane.setSize({
				w : $scope.gridSize.w,
				h : $scope.maxPlaneHeight
			});
			$scope.maxHeightPlane.position.copy(new THREE.Vector3(
				0,
				$scope.modelerSettings.maxPlaneHeight/2,
				-$scope.modelerSettings.gridSize.h/2
			));

			// Riapplica le immagini di sfondo se esistono
			if($scope.backgroundImages && (($scope.backgroundImages.horizontal && $scope.plane2) || ($scope.backgroundImages.vertical && $scope.maxHeightPlane))){
				var imageSettings = $scope.imageSettings || {};

				if($scope.backgroundImages.horizontal && $scope.plane2){
					var horizontalSettings = imageSettings.horizontal || {maintainAspectRatio: true};
					if(typeof window.applyTextureToHorizontalPlane === 'function'){
						window.applyTextureToHorizontalPlane($scope.plane2, $scope.backgroundImages.horizontal, $scope.gridSize, $scope, horizontalSettings);
					}
				}

				if($scope.backgroundImages.vertical && $scope.maxHeightPlane){
					var verticalSettings = imageSettings.vertical || {maintainAspectRatio: true};
					if(typeof window.applyTextureToVerticalPlane === 'function'){
						window.applyTextureToVerticalPlane($scope.maxHeightPlane, $scope.backgroundImages.vertical, $scope, verticalSettings);
					}
				}

				$scope.render();
			}

			// Aggiorna la geometria del piano orizzontale (plane2) per le ombre
			if($scope.plane2){
				$scope.plane2.geometry.dispose();
				$scope.plane2.geometry = new THREE.PlaneBufferGeometry($scope.gridSize.w, $scope.gridSize.h, 1, 1);
			}
			$scope.updateWorkplaneGuides();

			// Aggiorna la shadow camera per riflettere le nuove dimensioni del piano
			if($scope.lights && $scope.lights.length > 0){
				var shadowLight = $scope.lights[0]; // La prima luce è quella che proietta le ombre
				if(shadowLight && shadowLight.shadow && shadowLight.shadow.camera){
					shadowLight.shadow.camera.left = -$scope.gridSize.w/2;
					shadowLight.shadow.camera.right = $scope.gridSize.w/2;
					shadowLight.shadow.camera.top = $scope.gridSize.h/2;
					shadowLight.shadow.camera.bottom = -$scope.gridSize.h/2;
					shadowLight.shadow.camera.updateProjectionMatrix();
				}
			}

			// Triggera autosave debounced per salvare le nuove dimensioni del piano
			if(typeof $scope.debouncedAutoSave === 'function'){
				$scope.debouncedAutoSave();
			}
		}
    });
	
	/*$scope.$watch('modelerSettings.rotationSnap', function() {
		if($scope.isDefined($scope.transformerLabels)){
			$scope.transformerLabels.setModelerSettings($scope.modelerSettings);		
		}
    });*/
    
    /*$scope.$watch('modelerSettings.translationSnap', function() {
		if($scope.isDefined($scope.transformerLabels)){
			$scope.transformerLabels.setModelerSettings($scope.modelerSettings);		
		}
    });*/
    
    $scope.$watch('ruler.visible', function() {
		if($scope.isDefined($scope.ruler)){
			$scope.ruler.computeObjGuides();
		}
    });
    
    $scope.$watch("cameraZoom",function(oldValue,newValue){
	    $rootScope.$broadcast("setCameraZoom",{zoom:$scope.cameraZoom}); 
    });
    
    $scope.$watch('gridSize',function(){
		$scope.boundsForInsert.min = new THREE.Vector3(
			-$scope.gridSize.w/2,
			0,
			-$scope.gridSize.h/2 
		);
		
		$scope.boundsForInsert.max = new THREE.Vector3(
			$scope.gridSize.w/2,
			0,
			$scope.gridSize.h/2 
		);
    },true);
    
    //listeners standard js
    window.addEventListener( 'marqueeEnd',$scope.onMarqueeEnd,false);
	window.addEventListener( 'resize', $scope.onWindowResize, false );
	window.addEventListener( 'keydown', $scope.onKeyDown, false );
	window.addEventListener( 'keyup', $scope.onKeyUp, false );
	// The scene cancels the press of the mouse, so the last command pressed would keep the focus and Enter would repeat it.
	window.addEventListener( 'pointerdown', function(event){
		var focused = document.activeElement;
		if($(focused).is(barCommands) && !focused.contains(event.target)){
			focused.blur();
		}
	}, true );

	window.addEventListener( 'touchstart', $scope.onWindowMouseDown, false );
	window.addEventListener( 'touchend', $scope.onWindowMouseUp, false );
	window.addEventListener( 'touchmove', $scope.onWindowMouseMove, false);
    window.addEventListener( 'mousedown', $scope.onWindowMouseDown, false );	
    window.addEventListener( 'mouseup', $scope.onWindowMouseUp, false );
    window.addEventListener( 'mousemove', $scope.onWindowMouseMove, false );
    window.addEventListener( 'dragover', $scope.onWindowMouseMove, false );
    window.addEventListener( 'contextmenu', $scope.onContextMenu, false );
    window.addEventListener( 'dragend', $scope.onWindowMouseUp, false );
    $scope.toggleRefreshAlert(true);

    
	
	
	
	//inizializzazione cad : è l'ultima funzione così non c'è pericolo che non trovi altre funzioni
	$scope.init = function(){
		//carico il font di default, solo dopo carico tutto il resto
		var fontDir = "lato";
		var fontName = fontDir+"-regular";
		var loader = new THREE.FontLoader();
		loader.load( $scope.fontFolder+fontDir+"/"+fontName+'.json', function ( font ) {
			$scope.loadScene();
			$scope.loadedFonts[fontName] = font;
			window.loadedFonts[fontName] = font;
			
			$scope.camera = new THREE.PerspectiveCamera(45, $("#draw-area").width()/$("#draw-area").height(), 1, 100000);
			$scope.cameraCube = new THREE.PerspectiveCamera(45, 1, 1, 100000);
			$scope.camera.isPerspectiveCamera = true;
			$scope.cameraCube.isPerspectiveCamera = true;
			$scope.camera.position.copy(homePosition($scope.gridSize));
			$scope.cameraCube.position.set( 0, 20, 50 );
			$scope.camera.lookAt( new THREE.Vector3());
			$scope.cameraCube.lookAt( new THREE.Vector3());

			if($scope.isKidsFreehand()){
				$scope.camera.position.set( 0, 200, 400 );				
			}

			
			//$rootScp.$broadcast("loadScene");
			$scope.scene = new THREE.Scene(); //creo la scena
			$scope.sceneCube = new THREE.Scene(); //creo la scena per il cubo helper
			
			//aggiungo le luci alla scena
			_.each($scope.lightPositions,function(position,index){
				var light = new THREE.DirectionalLight( 0xffffff,0.5-(index*0.02));
				var lightCube = new THREE.DirectionalLight( 0xcccccc,0.05);
				
				if(index == 0){
					light.castShadow = true;
				}else{
					light.castShadow = false;
				}

				light.shadow.camera.visible = true;		
				light.shadow.camera.left = -$scope.gridSize.w/2;
				light.shadow.camera.right = $scope.gridSize.w/2;
				light.shadow.camera.top = $scope.gridSize.h/2;
				light.shadow.camera.bottom = -$scope.gridSize.h/2;
				light.shadow.soft = true;
				light.position.set( position[0], position[1], position[2] );
				light.shadow.bias = 0.0001;
				light.shadow.camera.near = 200;
				light.shadow.camera.far = $scope.camera.far;
				light.shadow.camera.fov = 50;
				light.shadow.bias = 0;
				light.shadow.mapSize.width = 2048;
				light.shadow.mapSize.height = 2048;

				$scope.lights.push(light);
				$scope.scene.add(light);
				//$scope.sceneCube.add(lightCube);
			}); 
			
			//aggiungo la luce mobile 
			$scope.steadyLight = new THREE.DirectionalLight(0xffffff,0.3);
			$scope.steadyLight.position.copy($scope.camera.position);
			$scope.lights.push($scope.steadyLight);
			$scope.scene.add($scope.steadyLight);

			//aggiungo la luce mobile al cubo helper
			$scope.steadyLightCube = new THREE.DirectionalLight(0xcccccc,0.2);
			$scope.steadyLightCube.position.copy($scope.cameraCube.position);
			$scope.sceneCube.add($scope.steadyLightCube);
			
			//aggiungo la luce ambientale
			$scope.ambientLight = new THREE.AmbientLight(0x5A5A5A,1);
			$scope.lights.push($scope.ambientLight);
			$scope.scene.add($scope.ambientLight);

			//aggiungo la luce ambientale al cubo helper
			$scope.ambientLightCube = new THREE.AmbientLight(0xcccccc,1);
			$scope.sceneCube.add($scope.ambientLightCube);
			
			//creo la griglia del piano di lavoro
			$scope.grid = new THREE.Workplane( $scope.gridSize, $scope.gridStep, $scope.loadedFonts["lato-regular"],undefined,undefined,undefined,$scope.getUserLevel() );
			$scope.grid.position.y = 0;
			$scope.scene.add($scope.grid);
			$scope.grid.setDecimals($scope.modelerSettings.decimals);
			$scope.grid.setSize($scope.gridSize);
			
			//aggiungo i piani alla scena
			$scope.plane = new THREE.Mesh(
				new THREE.PlaneBufferGeometry( window.innerWidth, window.innerHeight, 8, 8 ),
				new THREE.MeshBasicMaterial({visible: false})
			);
			
			$scope.plane2 = new THREE.Mesh(
				new THREE.PlaneBufferGeometry(  $scope.gridSize.w, $scope.gridSize.h, 1, 1 ),
				new THREE.MeshLambertMaterial( { visible: true,color:0xffffff, side: THREE.FrontSide,transparent: true, opacity: 0.1 } )
			);
			$scope.plane2.name = "secondPlane";
			$scope.plane2.receiveShadow = true;
			$scope.plane2.rotation.x = 270 * Math.PI / 180; //1.5708 - 90° in radianti
			
			// Assicurati che maxPlaneHeight sia definito prima di creare il piano verticale
			if(!$scope.modelerSettings.maxPlaneHeight || isNaN($scope.modelerSettings.maxPlaneHeight)){
				$scope.modelerSettings.maxPlaneHeight = $scope.maxPlaneHeight || 200;
			}
			
			// Assicurati che gridSize sia un oggetto con w e h
			var gridW = ($scope.gridSize && typeof $scope.gridSize.w !== 'undefined') ? $scope.gridSize.w : 250;
			var gridH = ($scope.gridSize && typeof $scope.gridSize.h !== 'undefined') ? $scope.gridSize.h : 200;
			
			$scope.maxHeightPlane = new THREE.MaxHeightPlane(
				{w: gridW, h: $scope.modelerSettings.maxPlaneHeight},
				$scope.loadedFonts["lato-regular"]
			);
			$scope.maxHeightPlane.position.copy(new THREE.Vector3(
				0,
				$scope.modelerSettings.maxPlaneHeight/2,
				-gridH/2
			));
			$scope.maxHeightPlane.visible = $scope.modelerSettings.maxPlaneVisible;
			
			// Aggiorna la visibilità dei figli
			if(typeof $scope.maxHeightPlane.updateChildrenVisibility === 'function'){
				$scope.maxHeightPlane.updateChildrenVisibility();
			}
			
			$scope.scene.add($scope.plane);
			$scope.scene.add($scope.plane2);
			$scope.scene.add($scope.maxHeightPlane);
			$scope.updateWorkplaneGuides();
			
			//setto l'antialias
			$scope.antialias = $scope.checkAntialias();
			
			//creo il renderer di threejs
			$scope.renderer = new THREE.WebGLRenderer( { antialias: $scope.antialias,preserveDrawingBuffer:true,alpha: true } );
			$scope.renderer.setClearColor( 0xffffff,1.0 );
			/*$scope.renderer.gammaInput = true;
			$scope.renderer.gammaOutput = true;*/
			

			//creo il renderer di threejs per il cubo helper
			$scope.rendererCube = new THREE.WebGLRenderer( { antialias: $scope.antialias,preserveDrawingBuffer:false,alpha: true } );
			//$scope.rendererCube.setClearColor( 0xfafafa );

			if(sniff.mobile != null){
				$scope.renderer.setPixelRatio( 1 );
				$scope.rendererCube.setPixelRatio( 1 );
			}else{
				$scope.renderer.setPixelRatio( window.devicePixelRatio );
				$scope.rendererCube.setPixelRatio( window.devicePixelRatio );
			}
			
			
			$scope.renderer.setSize( $("#draw-area").width(), $("#draw-area").height() );
			$scope.renderer.sortObjects = false;
			$scope.renderer.shadowMap.enabled = true;
			//$scope.renderer.shadowMap.type = THREE.PCFShadowMap;
			
			$scope.rendererCube.setSize( $("#cube-helper").width(), $("#cube-helper").height() );
			$scope.rendererCube.sortObjects = false;
			$scope.rendererCube.shadowMap.enabled = false;

			if(THREE.EffectComposer && THREE.RenderPass && THREE.OutlinePass){
				var drawingBufferSize = $scope.renderer.getDrawingBufferSize();
				var outlineResolution = new THREE.Vector2(drawingBufferSize.width, drawingBufferSize.height);

				// Nuovo sistema di evidenziazione selezione: outline rosa via post-processing (no tint materiale).
				$scope.composer = new THREE.EffectComposer($scope.renderer);
				$scope.renderPass = new THREE.RenderPass($scope.scene, $scope.camera);
				$scope.outlinePass = new THREE.OutlinePass(outlineResolution, $scope.scene, $scope.camera, []);

				$scope.outlinePass.edgeStrength = 12.0;
				$scope.outlinePass.edgeThickness = 2.0;
				$scope.outlinePass.edgeGlow = 0.0;
				$scope.outlinePass.pulsePeriod = 0;
				$scope.outlinePass.visibleEdgeColor.set("#ff00ff");
				$scope.outlinePass.hiddenEdgeColor.set("#ff00ff");
				$scope.outlinePass.renderToScreen = true;

				$scope.composer.addPass($scope.renderPass);
				$scope.composer.addPass($scope.outlinePass);
				$scope.updatePostProcessingSize();
				$scope.updateSelectionOutline();
				console.log("[SelectionOutline] Composer inizializzato", {
					resolution: [outlineResolution.x, outlineResolution.y],
					edgeStrength: $scope.outlinePass.edgeStrength,
					edgeThickness: $scope.outlinePass.edgeThickness
				});
			}else{
				console.warn("Post-processing outline non inizializzato: EffectComposer/OutlinePass non disponibili.");
			}

			if($scope.initSelectionBloom){
				$scope.initSelectionBloom();
			}
			
			$("#draw-area").append($scope.renderer.domElement);
			$("#cube-helper").append($scope.rendererCube.domElement);
			$scope.initOverlapBadges();
			
			//creo il sistema di orbit
			$scope.orbit = new THREE.OrbitControls( $scope.camera, $scope.renderer.domElement );
			$scope.orbit.enableDamping = false;
			$scope.orbit.dampingFactor = 1;
			$scope.orbit.enableZoom = true;
			$scope.orbit.enableKeys = false;

			//creo il sistema di orbit per il cubo
			$scope.orbitCube = new THREE.OrbitControls( $scope.cameraCube, $scope.rendererCube.domElement );
			$scope.orbitCube.enableDamping = false;
			$scope.orbitCube.enablePan = false;
			$scope.orbitCube.rotateSpeed = 0.15;
			$scope.orbitCube.dampingFactor = 1;
			$scope.orbitCube.enableZoom = false;
			$scope.orbitCube.enableKeys = false;
	/*
				$scope.orbit.addEventListener("start",$scope.onOrbitStart,false);
				$scope.orbit.addEventListener("end",$scope.onOrbitEnd,false);
				$scope.orbit.addEventListener("change",$scope.onOrbitRunning,false);
	*/
			
			//creo l'helper per le trasformazioni
			//$scope.transformer = new THREE.TransformControls( $scope.camera, $scope.renderer.domElement );
			$scope.transformer = new THREE.TransformControlsCombined( $scope.camera, $scope.renderer.domElement, $scope.scene,$scope.modelerSettings );
			//cad-stuff
			$scope.transformer.underground = false;
			$scope.transformer.setTranslationSnap($scope.modelerSettings.translationSnap);
			$scope.transformer.setScaleSnap($scope.modelerSettings.scaleSnap);
			$scope.transformer.setRotationSnap(THREE.Math.degToRad($scope.modelerSettings.rotationSnap));
			$scope.transformer.planeBounds = true;
			$scope.transformer.planeSizes.x = $scope.gridSize.w;
			$scope.transformer.planeSizes.y = $scope.maxPlaneHeight;
			$scope.transformer.planeSizes.z = $scope.gridSize.h;
			
			/*if(isTouch){
				$scope.transformer.addEventListener("mouseDown",$scope.onObjectTransformationStart,false);
				$scope.transformer.addEventListener("touchend",$scope.onObjectTransformationEnd,false);
			}else{*/
				$scope.transformer.addEventListener("mouseDown",$scope.onObjectTransformationStart,false);	
				$scope.transformer.addEventListener("mouseUp",$scope.onObjectTransformationEnd,false);
			//}
			
/*
			$scope.transformer.addEventListener("mouseDown",$scope.onObjectTransformationStart,false);
			$scope.transformer.addEventListener("touchstart",$scope.onObjectTransformationStart,false);
			$scope.transformer.addEventListener("mouseUp",$scope.onObjectTransformationEnd,false);
			$scope.transformer.addEventListener("touchend",$scope.onObjectTransformationEnd,false);
*/
			$scope.transformer.addEventListener("change",$scope.onObjectTransformationRunning,false);
			$scope.transformer.addEventListener("attached",$scope.onObjectTransformationAttached,false);
			$scope.transformer.addEventListener("objectChangedLabel",$scope.onObjectMeasureTyped,false);
			
			$scope.scene.add($scope.transformer);
			
			$scope.orbit.addEventListener("start",$scope.onOrbitStart,false);
			$scope.orbit.addEventListener("end",$scope.onOrbitEnd,false);
			$scope.orbit.addEventListener("change",$scope.onOrbitRunning,false);

			$scope.orbitCube.addEventListener("start",$scope.onOrbitCubeStart,false);
			$scope.orbitCube.addEventListener("end",$scope.onOrbitCubeEnd,false);
			$scope.orbitCube.addEventListener("change",$scope.onOrbitCubeRunning,false);
			
			//aggiungo l'helper per le dimensioni di trasformazione
			/*$scope.transformerLabels = new THREE.TransformLabels($scope.camera,$scope.orbit,$scope.transformer,$scope.renderer.domElement,$scope.modelerSettings);
			$scope.transformerLabels.setModelerSettings($scope.modelerSettings);
			$scope.transformerLabels.addEventListener("change",$scope.onObjectTransformLablesChanged,false);
			$scope.transformerLabels.addEventListener("end",$scope.onObjectTransformLablesEnd,false);
			
			$scope.scene.add($scope.transformerLabels);*/
			
			//aggiungo il gruppo per la selezione
			$scope.scene.add($scope.selectionGroup);
			
			//helper per la selezione multipla
			$scope.marqueeHelper = new THREE.SelectionHelper($scope.camera,$scope.scene);
			
			//aggiungo il righello
			$scope.ruler = new THREE.Ruler($scope.gridSize.w,$scope.gridSize.h,$scope.gridStep,$scope.renderer.domElement,$scope.orbit,$scope.transformer,$scope.scene,$scope.camera,$scope.modelerSettings, undefined, undefined, function(){
				return $scope.sceneObjects;
			});
			$scope.ruler.addEventListener("rulerMove",$scope.onRulerMove,false);
			$scope.ruler.addEventListener("rulerEnd",$scope.onRulerEnd,false);
			$scope.ruler.addEventListener("rulerUpdated",$scope.onRulerUpdated,false);
			$scope.scene.add($scope.ruler);
			
			// Inizializza TapeMeasure con callback per disattivare dopo misurazione
			$scope.tapeMeasure = new THREE.TapeMeasure($scope.renderer.domElement, $scope.scene, $scope.camera, $scope.orbit, function(){
				// Callback: disattiva tool e torna a pointer dopo aver completato la misurazione
				$scope.activeTool = "pointer";
				$scope.tapeMeasure.deactivate();
				$scope.render();
				$scope.$broadcast('$$rebind::' + 'mainBurp');
			});		
			
			//aggiungo un piano enorme che si estende oltre la griglia, serve per il righello
			$scope.widePlane = new THREE.Mesh(
				new THREE.PlaneBufferGeometry(  10000, 10000, 1, 1 ),
				new THREE.MeshLambertMaterial( { color:0xffffff, visible:false,side: THREE.FrontSide,transparent: true, opacity: 0 } )
			);
			$scope.widePlane.name = "wide-plane";
			$scope.widePlane.receiveShadow = true;
			$scope.widePlane.rotation.x = THREE.Math.degToRad(270);
			
			$scope.scene.add($scope.widePlane);
			
			
			$scope.drawAreaRatio = $("#draw-area").width()/$("#draw-area").height();
			
		
			$scope.renderer.domElement.addEventListener('mousedown',$scope.onMarqueeStart,false);	
			$scope.renderer.domElement.addEventListener('touchstart',$scope.onMarqueeStart,false);

			$scope.cubeHelper = new THREE.RotationCube($scope.loadedFonts["lato-regular"]);

			$scope.sceneCube.rotation.x = THREE.Math.degToRad(0);
			$scope.sceneCube.add($scope.cubeHelper);

			$scope.rendererCube.domElement.addEventListener('mouseleave',function(){
    			$scope.cubeHelper.resetGuides();
    			$scope.render();
    		},false);
			
			$scope.onWindowResize();
			
			var checkOpenInSugarcad = localStorage.getItem("openInSugracad");
			
			if(checkOpenInSugarcad == null){
				$scope.loadProject();
			}

			
			//controllo periodico per sincronizzare le forme (disabilitato per uso locale)
			// In ambiente locale, questa sincronizzazione non è necessaria
			/*
			$interval(function(){
				$scope.checkShapesForSync();
			},60000);
			*/

			
			$scope.render();
			recordDiagnostic("app_ready", { result: "success", sourceArea: "startup" });

			//controlla aggiornamenti (disabilitato per uso locale)
			// In ambiente locale, questa chiamata non è necessaria
			/*
			$http({
			 	method: "post",
				url: root+"ajax.php",
				headers: {'Content-Type': 'application/x-www-form-urlencoded'},
				transformRequest: $scope.transformRequestForPost,
				timeout : 1800000,
				data: {
					"act" : "checkUpdates4SaSugarCAD"
				},
				dataType : "json",
				ignoreLoadingBar	: true
			})
			.success(function (data, status, headers, config) {
				if(data.resp == "ok"){
					$scope.updatesAvailable = data.updates;
					$scope.updateNewVersion = data.data;
					$scope.updateOldVersion = version;
					$scope.$broadcast('$$rebind::' + 'updatesBurp');					
				}
			})
			.error(function(data, status, headers, config) {
				console.log(data);
			});
			*/

			if($scope.isKidsFreehand()){
				$scope.orbit.disable();
				$rootScope.$broadcast("initKidsFreehand");
			}

			$scope.$broadcast('$$rebind::' + 'bootstrapBurp');
			$scope.$broadcast('$$rebind::' + 'mainBurp');
			
			// ============================================
			// SETUP AUTO-SAVE E CARICAMENTO LOCALE
			// ============================================
			
			// Carica lavoro salvato all'avvio (dopo un breve delay per permettere l'inizializzazione completa)
			$timeout(function() {
				$scope.loadFromLocalStorage(true);
			}, 500);
			
			// Setup auto-save periodico
			$scope.setupAutoSave();
			
			// Auto-save su eventi critici (solo se abilitato)
			$scope.$on('addObject', function() {
				if($scope.autoSaveEnabled) {
					$scope.debouncedAutoSave();
				}
			});
			
			$scope.$on('objectLoaded', function() {
				if($scope.autoSaveEnabled) {
					$scope.debouncedAutoSave();
				}
			});
			
			// Listener per trasformazioni oggetti (dopo che transformer è inizializzato)
			$timeout(function() {
				if($scope.transformer && typeof $scope.transformer.addEventListener === 'function') {
					$scope.transformer.addEventListener('change', function() {
						if($scope.autoSaveEnabled) {
							$scope.debouncedAutoSave();
						}
					});
					// Listener per fine trasformazione
					if(typeof $scope.transformer.addEventListener === 'function') {
						$scope.transformer.addEventListener('objectChange', function() {
							if($scope.autoSaveEnabled) {
								$scope.debouncedAutoSave();
							}
						});
					}
				}
			}, 1000);
			
			// Auto-save quando cambiano gli sfondi (solo se abilitato)
			$rootScope.$on('backgroundImagesUpdated', function() {
				if($scope.autoSaveEnabled) {
					$scope.debouncedAutoSave();
				}
			});
			
			// Auto-save prima di chiudere la pagina (sempre, anche se disabilitato - è un salvataggio di sicurezza)
			window.addEventListener('beforeunload', function(e) {
				// Forza il salvataggio prima di chiudere (solo se auto-save è abilitato)
				autoSave(true);
			});
			
			// Auto-save quando la pagina diventa nascosta (solo se abilitato)
			document.addEventListener('visibilitychange', function() {
				// Forza il salvataggio quando la pagina diventa nascosta
				if(document.hidden) autoSave(true);
			});
			
			// Cleanup quando il controller viene distrutto
			$scope.$on('$destroy', function() {
				if(window.ScholastiCADDiagnostics){ window.ScholastiCADDiagnostics.teardown(); }
				if(journalHandoffContinuation){ discardJournalHandoff(false); }
				clearCollaborationTimer();
				detachCollaborationVisibilityListener();
				collaborationModalInteractionCleanups.slice().forEach(function(cleanup){ cleanup(); });
				clearCollaborationPointerRestoredFocus();
				collaborationModalOpen = 0;
				restoreModelerKeyboardAfterCollaboration();
				onJournalReminderPageHide();
				document.removeEventListener("visibilitychange", onJournalReminderVisibilityChange, false);
				window.removeEventListener("pagehide", onJournalReminderPageHide, false);
				resetJournalReaderState(false);
				cleanupJournalPrint(false);
				window.removeEventListener("afterprint", onJournalAfterPrint, false);
				if(journalPrintMediaQuery){
					if(journalPrintMediaQuery.removeEventListener){
						journalPrintMediaQuery.removeEventListener("change", onJournalPrintMediaChange);
					}else if(journalPrintMediaQuery.removeListener){
						journalPrintMediaQuery.removeListener(onJournalPrintMediaChange);
					}
				}
				removeJournalCaptureKeydown();
				$scope.cleanupAutoSave();
			});
			
			var checkOpenInSugarcad = localStorage.getItem("openInSugracad");
			if(checkOpenInSugarcad != null){
				var explodedFile = checkOpenInSugarcad.split(".");
				var projectName = "";
				for(var i=0;i<explodedFile.length-1;i++){
					projectName += explodedFile[i];
				}
				var projectNameExploded = projectName.split("/");
				
				var file = {
					format : (explodedFile[explodedFile.length-1]).toLowerCase(),
					file : checkOpenInSugarcad
				};

				if(file.format !== "spj"){
					$scope.modelerSettings.projectName = projectNameExploded[projectNameExploded.length-1];
				}
				
				
				$timeout(function(){
	      			switch(file.format){
	      				case "stl":
	      					$scope.importing = true;
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");
	      					$timeout(function(){
	      						var loader = new THREE.STLLoader();
					  			loader.load(file.file, function (geom) {
					  				try{
										var geometry = new THREE.ImportedGeometry().fromBufferGeometry(geom);
									
									
										if(geometry.faces.length > 100000){
											$scope.importing = false;
											$rootScope.$broadcast("$$rebind::overlaysBurp");
											$timeout(function(){
												if(confirm(ScholastiCADI18n.t("import.complexShapeConfirm", { faces: geometry.faces.length }))){
													$scope.importing = true;
													$rootScope.$broadcast("$$rebind::overlaysBurp");
													$timeout(function(){
														$scope.doImportSTL(geometry);
														$scope.importing = false; 
														$rootScope.$broadcast("$$rebind::overlaysBurp");
													}, 100);
												} else {
													$scope.importing = false;
													$rootScope.$broadcast("$$rebind::overlaysBurp");
												}
											}, 100);
										}else{
											$scope.doImportSTL(geometry);
											$scope.importing = false; 
											$rootScope.$broadcast("$$rebind::overlaysBurp");
										}
								}catch(err){
									$scope.importing = false;
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.render();
									$timeout(function(){
										alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix")+err+ScholastiCADI18n.t("file.error.importErrorSuffix"));
									},1);
								}
					    	});
	      						}, 100);
	      					break;

	      				case "obj":
	      					$scope.importingOBJ = true;
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");

	      					$timeout(function(){
		      					var loader = new THREE.OBJLoader();

		      					// Funzione per processare la geometria OBJ (condivisa tra parse e load)
		      					var processOBJGeometry = function(geom) {
		      						try{
									var geometry = new THREE.ImportedGeometry();

									geom.traverse(function(child){
										if(child.geometry){
											if(child.geometry.type == "BufferGeometry"){
												var childGeometry = new THREE.ImportedGeometry().fromBufferGeometry(child.geometry);
											}else{
												var childGeometry = child.geometry;
											}
											geometry.merge(childGeometry);
										}
									});
										
									if(geometry.faces.length > 100000){
										if(confirm(ScholastiCADI18n.t("import.complexShapeConfirm", { faces: geometry.faces.length }))){
											$scope.doImportOBJ(geometry);
										}
									}else{
										$scope.doImportOBJ(geometry);
									}
									
									$scope.importingOBJ = false; 
									$rootScope.$broadcast("$$rebind::overlaysBurp");
								}catch(err){
									$scope.importingOBJ = false;
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.render();
									$timeout(function(){
										alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix")+err+ScholastiCADI18n.t("file.error.importErrorSuffix"));
									},1);
								}
		      					};

		      					// Fix: gestisci tutti i tipi di file.file
		      					console.log('[OBJLoader] file.file type:', typeof file.file, 'instanceof:', file.file.constructor.name);

		      					if(file.file instanceof ArrayBuffer || file.file instanceof Uint8Array){
		      						// File binario: converti in stringa e usa parse
		      						var decoder = new TextDecoder('utf-8');
		      						var objText = decoder.decode(file.file);
		      						var geom = loader.parse(objText);
		      						processOBJGeometry(geom);
		      					}else if(typeof file.file === 'string'){
		      						// Distingui tra contenuto OBJ e URL
		      						var isOBJContent = file.file.indexOf('\nv ') !== -1 ||
		      						                   file.file.indexOf('\nf ') !== -1 ||
		      						                   file.file.indexOf('v ') === 0 ||
		      						                   file.file.indexOf('# ') === 0;
		      						if(isOBJContent){
		      							// Contenuto OBJ: usa parse
		      							var geom = loader.parse(file.file);
		      							processOBJGeometry(geom);
		      						}else{
		      							// URL: usa load
		      							loader.load(file.file, processOBJGeometry);
		      						}
		      					}else{
		      						// Tipo sconosciuto: prova load come fallback
		      						console.warn('[OBJLoader] Tipo file.file non riconosciuto, provo load()');
		      						loader.load(file.file, processOBJGeometry);
		      					}
	      					}, 100);
	      					break;

	      				case "spj":
	      					$scope.importingSPJ = true; 
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");
	      					
	      					// Funzione per processare il testo JSON
	      					var processSPJ2 = function(text) {
	      						try{
									// Pulisci eventuali valori "undefined" come stringa nel testo prima del parsing
									if(typeof text === 'string'){
										// Rimuovi eventuali occorrenze di "undefined" come valore (non come stringa)
										text = text.replace(/:\s*undefined\s*([,}\]])/g, ': null$1');
									}
									var parsedData = JSON.parse(text);
									var importedJournalEntries = window.ScholastiCADProjectJournal.prepareImportedEntries(parsedData);

									// Gestisci sia il formato vecchio (array) che il nuovo formato (oggetto con objects e backgrounds)
									var objects = null;
									var backgrounds = null;
									var fileGridSize = null;
									var fileMaxPlaneHeight = null;

									if(Array.isArray(parsedData)){
										// Formato vecchio: array diretto di oggetti
										objects = parsedData;
									} else if(parsedData && typeof parsedData === 'object' && Array.isArray(parsedData.objects)){
										// Formato nuovo: oggetto con objects e backgrounds
										objects = parsedData.objects;
										backgrounds = parsedData.backgrounds || null;
										fileGridSize = parsedData.gridSize || null;
										fileMaxPlaneHeight = parsedData.maxPlaneHeight || null;
									} else {
										throw new Error("Formato file SPJ non valido");
									}
									var preparedProject = prepareSPJObjects(objects);
									$scope.modelerSettings.projectName = projectNameExploded[projectNameExploded.length-1];
									var journalImportSucceeded = true;

									// Gestisci le dimensioni del piano di lavoro
									if(fileGridSize && fileGridSize.w && fileGridSize.h){
										var currentW = $scope.gridSize ? $scope.gridSize.w : 250;
										var currentH = $scope.gridSize ? $scope.gridSize.h : 190;
										var currentMaxH = $scope.maxPlaneHeight || 200;
										var newMaxH = fileMaxPlaneHeight || currentMaxH;

										// Controlla se il piano del file è più grande di quello attuale
										if(fileGridSize.w > currentW || fileGridSize.h > currentH || newMaxH > currentMaxH){
											var msg = ScholastiCADI18n.t("import.workplaneAdjust.confirm", { currentWidth: currentW, currentDepth: currentH, currentHeight: currentMaxH, projectWidth: fileGridSize.w, projectDepth: fileGridSize.h, projectHeight: newMaxH });

											if(confirm(msg)){
												// Aggiorna tramite selected_preset che attiva il watcher
												$scope.modelerSettings.selected_preset = {
													x: fileGridSize.w,
													y: newMaxH,
													z: fileGridSize.h
												};
												// Aggiorna anche il preset "Personalizzate" per consistenza
												if($scope.presets && $scope.presets[0]) {
													$scope.presets[0].x = fileGridSize.w;
													$scope.presets[0].y = newMaxH;
													$scope.presets[0].z = fileGridSize.h;
												}
												showLargerPlane(fileGridSize);
												toastr.success(ScholastiCADI18n.t("import.workplaneAdjust.updated", { width: fileGridSize.w, depth: fileGridSize.h }));
											} else {
												toastr.warning(ScholastiCADI18n.t("import.workplaneAdjust.notUpdated"));
											}
										}
									}

									publishSPJProject(preparedProject);
									$scope.projectJournalEntries = importedJournalEntries;

									publishBackgrounds(backgrounds);
									markOpenedProject();
									
									if(journalImportSucceeded){
										resetRuntimeForProjectBoundary();
									}
									$scope.importingSPJ = false;
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.render();
								}catch(err){
									$scope.importingSPJ = false;
									$rootScope.$broadcast("$$rebind::overlaysBurp");
									$scope.render();
									$timeout(function(){
										alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix")+err+ScholastiCADI18n.t("file.error.importErrorSuffix"));
									},1);
								}
	      					};
	      					
	      					// Se il file è già testo (caricato localmente), processalo direttamente
	      					// Controlla se è testo oppure se file.file è una stringa che sembra JSON (non un URL)
	      					if(file.isText && typeof file.file === 'string'){
	      						// È testo JSON caricato localmente
	      						processSPJ2(file.file);
	      					} else if(file.file instanceof File || file.file instanceof Blob){
	      						// Se è un oggetto File o Blob, leggilo come testo
	      						var reader = new FileReader();
	      						reader.onload = function(e) {
	      							processSPJ2(e.target.result);
	      						};
	      						reader.onerror = function(e) {
	      							$scope.importingSPJ = false;
	      							$rootScope.$broadcast("$$rebind::overlaysBurp");
	      							$scope.render();
	      							$timeout(function(){
									alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix") + ScholastiCADI18n.t("file.error.importReadFailure") + ScholastiCADI18n.t("file.error.importErrorSuffix"));
	      							},1);
	      						};
	      						reader.readAsText(file.file);
	      					} else if(typeof file.file === 'string'){
	      						// Se è una stringa, controlla se sembra JSON o un URL
	      						var trimmed = file.file.trim();
	      						// Se inizia con [ o { è probabilmente JSON, altrimenti è un URL/path
	      						if(trimmed.indexOf('[') === 0 || trimmed.indexOf('{') === 0){
	      							// È JSON diretto
	      							processSPJ2(file.file);
	      						} else {
	      							// Altrimenti è un URL/path, usa FileLoader
	      							var loader = new THREE.FileLoader( THREE.DefaultLoadingManager );
									loader.load( file.file, processSPJ2);
	      						}
	      					} else {
	      						// Se non è una stringa né un File, mostra errore
	      						$scope.importingSPJ = false;
	      						$rootScope.$broadcast("$$rebind::overlaysBurp");
	      						$scope.render();
	      						$timeout(function(){
								alert(ScholastiCADI18n.t("file.error.importCorruptedPrefix") + ScholastiCADI18n.t("file.error.importUnsupportedType") + ScholastiCADI18n.t("file.error.importErrorSuffix"));
	      						},1);
	      					}
	      					break;

	      				case "svg":
	      					$scope.importingSVG = true;
	      					$rootScope.$broadcast("$$rebind::overlaysBurp");
	      					
	      					$timeout(function(){
	      						var loader = new THREE.SVGLoader();
	      						var blobUrlToCleanup = null;
	      						
	      						// Se è un blob URL creato localmente, ricordalo per pulirlo dopo
	      						if(file.isBlobUrl){
	      							blobUrlToCleanup = file.file;
	      						}

	      						loader.load( file.file, function ( text ) {
	      							var svgElement = text;
	      							if(typeof svgElement === "string"){
	      								var parser = new DOMParser();
	      								var doc = parser.parseFromString(svgElement, 'image/svg+xml');
	      								svgElement = doc.documentElement;
	      							}

	      							if($scope.importSvgElement){
	      								var svgOptions = file.svgOptions || {};
	      								var svgMeta = file.svgMeta || null;
	      								var scaleX = 1;
	      								var scaleY = 1;
	      								if(svgOptions.scaleMode === "percent" && svgOptions.scalePercent){
	      									scaleX = parseFloat(svgOptions.scalePercent) / 100;
	      									scaleY = scaleX;
	      								}else if(svgOptions.scaleMode === "width" && svgMeta && svgMeta.width){
	      									scaleX = parseFloat(svgOptions.targetWidth) / svgMeta.width;
	      									scaleY = svgOptions.maintainAspectRatio ? scaleX : 1;
	      								}else if(svgOptions.scaleMode === "height" && svgMeta && svgMeta.height){
	      									scaleY = parseFloat(svgOptions.targetHeight) / svgMeta.height;
	      									scaleX = svgOptions.maintainAspectRatio ? scaleY : 1;
	      								}
	      								if(!isFinite(scaleX) || scaleX <= 0){
	      									scaleX = 1;
	      								}
	      								if(!isFinite(scaleY) || scaleY <= 0){
	      									scaleY = 1;
	      								}
	      								$scope.importSvgElement(svgElement, {
	      									scale: 8,
	      									scaleX: scaleX,
	      									scaleY: scaleY,
	      									simplify: 0.01,
	      									amount: svgOptions.extrude || 10,
	      									stencil: !!svgOptions.stencil,
	      									minLoopArea: svgOptions.minLoopArea
	      								});
	      							}

									// Pulisci il blob URL se è stato creato localmente
									if(blobUrlToCleanup){
										URL.revokeObjectURL(blobUrlToCleanup);
									}

									$scope.importingSVG = false;
									$timeout(function(){

									},2000);
									$rootScope.$broadcast("$$rebind::overlaysBurp");
								});
	      					}, 100);
	      					break;
	      			}
	      			localStorage.removeItem("openInSugracad");
		  		},10);	
			}
		});

	}
});

//controller per i pulsanti in basso
sugarcadApp.controller('contextualToolsController',function($scope, $rootScope,localStorageService,$http,$timeout) {
	$scope.cameraZoom = 1;
	// Keep the normal command binding; authority guards also remain on the model API.
	$scope.unBoolObjects = function(){
		if($scope.$parent.isGeometryToolAllowed()){
			return $scope.$parent.unBoolObjects.apply($scope.$parent,arguments);
		}
	};

	var contextualPrimitiveKeys = {
		"BoxGeometry": "sidebar.item.cube",
		"CylinderGeometry": "sidebar.item.cylinder",
		"SphereGeometry": "sidebar.item.sphere",
		"HalfsphereGeometry": "sidebar.item.hemisphere",
		"PyramidGeometry": "sidebar.item.pyramid",
		"RoofGeometry": "sidebar.item.roof",
		"RoundedroofGeometry": "sidebar.item.roundedRoof",
		"ConeGeometry": "sidebar.item.cone",
		"TorusGeometry": "sidebar.item.torus",
		"TubesegmentGeometry": "sidebar.item.tube",
		"PrismapoligonaleGeometry": "sidebar.item.polygonalPrism",
		"ImportedGeometry": "context.imported",
		"BlocklyGeometry": "sidebar.item.generateWithCode",
		"LatheGeometry": "sidebar.item.solidOfRevolution",
		"ArchGeometry": "arch.title",
		"LineSolidGeometry": "line.title",
		"FreehandGeometry": "sidebar.item.freehand",
		"TextGeometry": "meshProperties.parameter.text",
		"HeartGeometry": "sidebar.item.heart",
		"StarGeometry": "sidebar.item.star",
		"ScholafabraLogoGeometry": "sidebar.item.scholafabraLogo",
		"SimpleRulerGeometry": "sidebar.item.ruler",
		"SimpleSetSquareGeometry": "sidebar.item.setSquare"
	};

	$scope.getContextualPrimitiveLabel = function(){
		var selected = $scope.$parent.selectedObjects;
		if(selected.length !== 1 || !selected[0] || !selected[0].geometry){
			return "";
		}
		return $scope.$parent.getPrimitiveLabel(selected[0]);
	};

	$scope.$parent.getPrimitiveLabel = function(object, unknown){
		if(object.geometry.type === "ImportedGeometry" && object.userData?.depthRelief){
            return ScholastiCADI18n.t("import.srelief.title");
        }
        if(typeof reliefGeometry === 'function' && object.geometry.type === "ImportedGeometry" && object.userData?.vectorRelief){
			return ScholastiCADI18n.t("relief.title");
		}
		var key = contextualPrimitiveKeys[object.geometry.type];
		if(object._isometrieMerge === true){
			key = "sidebar.item.isometries";
		}else if(object.geometry.type === "BooledGeometry"){
			if(object.geometry.mode === "intersect"){
				key = "context.intersection";
			}else if(object.geometry.mode === "union"){
				key = "context.union";
			}
		}
		return ScholastiCADI18n.t(key || unknown || "tools.selection");
	};

	$scope.getContextualDimensions = function(){
		var selected = $scope.$parent.selectedObjects;
		if(selected.length !== 1 || !selected[0]){
			return "";
		}
		var dimensions = $scope.$parent.computeMeshSizes(selected[0]);
		if(!dimensions || !isFinite(dimensions.x) || !isFinite(dimensions.y) || !isFinite(dimensions.z)){
			return "";
		}
		return [dimensions.x, dimensions.y, dimensions.z].map(function(value){
			return $scope.$parent.round(value, 1);
		}).join(" × ") + " mm";
	};
	
	//funzione per attivare / deattivare il pulsante di hammer
	$scope.checkHammerable = function(){
		if($scope.$parent.selectedObjects.some(THREE.MeasurementCalibration.protects, THREE.MeasurementCalibration)) return false;
		if(ScholastiCADGeometryAuthority.containsExact($scope.$parent.selectedObjects))return false;
		//vero se c'è una sola mesh selezionata o se fra quelle selezionate ci sono dei modifiers e se la forma selezionata non è booleanizzata
		return ( ( ($scope.$parent.selectionGroup.children.length == 1) && ($scope.$parent.selectionGroup.children[0].geometry.type != "BooledGeometry") ) || $scope.$parent.selectionGroup.hasHammeredObjects()); 
	}  
	
	//funzione per attivare / deattivare il pulsante di settings
	$scope.checkSettable = function(){
		if(ScholastiCADGeometryAuthority.containsExact($scope.$parent.selectedObjects))return false;
		//vero se c'è una sola mesh selezionata e non è hammerizzata oppure se è aperto il pannello dei settings
		//$scope.$broadcast('$$rebind::' + 'mainBurp');
		return (($scope.$parent.selectionGroup.children.length == 1 && !$scope.isHammered()) || $scope.$parent.activeContextualTool == "settings"); 
	}
	
	//funzione per controllare se la mesh selezionata è modificata a mano oppure no
	$scope.isHammered = function(){
		var toReturn = false;
		var hammeredMeshes = [];
		
		//controllo ogni mesh selezionata e mi segno se è hammerizzata oppure no
		_.each($scope.$parent.selectedObjects,function(selected){
			if(selected.geometry.type == "ModifierGeometry"){
				//se la mesh che sto analizzando è un modifier allora aggiungo il nome del parent alle mesh hammerizzate
				hammeredMeshes.push(selected.parent.name);
			}else{
				//se è una mesh normale controllo che abbia filgi (modifiers): se si allora la aggiungo alle mesh hammerizzate
				var children = _.filter(selected.children,function(obj){
					return obj.geometry.type == "ModifierGeometry";
				});
				
				if(children.length > 0){
					hammeredMeshes.push(selected.name);	
				}
			}
		});
		
		return hammeredMeshes.length > 0;
	}

	$scope.isPlacing = function(){
		return $scope.$parent.placing;
	}
	
	//selezione strumenti
	$scope.$on("fireSwitchTool",function(event,args){
		$scope.switchTool(args.tool);
	});

	$scope.switchTool = function(tool){
		if(tool === "settings") $scope.$parent.cancelPendingScale();
		if(['settings','hammer'].indexOf(tool)!==-1 && !$scope.$parent.isGeometryToolAllowed())return;
		
		// Mutua esclusività: se si cambia tool, disattiva TapeMeasure
		if($scope.$parent.activeTool == "tape" && tool != "tape"){
			if($scope.$parent.tapeMeasure){
				$scope.$parent.tapeMeasure.deactivate();
			}
			$scope.$parent.activeTool = tool;
		}
		
		// Se si attiva tool tape, deseleziona tutti gli oggetti
		if(tool == "tape" && $scope.$parent.activeTool != "tape"){
			$scope.$parent.flushSelectionGroup();
		}
		
		switch(tool){
			case "settings":
				$scope.$parent.widePlane.position.y = 0;
				if($scope.$parent.activeContextualTool == "settings"){
					var settingsTarget = $scope.$parent.settingsObject;
					// Undo may have taken the solid away: closing the panel does not bring it back.
					var inScene = $scope.$parent.sceneObjects.includes(settingsTarget);
					var rotation = settingsTarget.quaternion.clone();
					var scale = settingsTarget.scale.clone();

					$scope.$parent.activeContextualTool = "";
					$scope.$parent.scene.remove($scope.$parent.scene.getObjectByName("twistNormal"));
					$scope.$parent.scene.remove($scope.$parent.scene.getObjectByName("bendNormal"));
					$scope.$parent.scene.remove($scope.$parent.scene.getObjectByName("taperNormal"));
					
					if(inScene) $scope.$parent.selectedObjects.push(settingsTarget);
					$scope.$parent.selectObjects();
					
					$scope.$parent.settingsObject = null;
					
					if(inScene && $scope.$parent.selectedObjects[0].children.length > 0){
						$scope.selectionGroup.propagateTransformation(
							$scope.$parent.selectedObjects[0],
							scale,
							rotation
						);
					}
					
					$scope.$parent.moveCamera($scope.$parent.prevCameraPos.clone(), new THREE.Vector3(), 650);
					$rootScope.$broadcast("closeSettings");
				}else{
					var settingsTarget = $scope.$parent.selectedObjects[0] || $scope.$parent.selectionGroup.children[0];
					var meshName = settingsTarget.name;

					$scope.$parent.prevCameraPos.copy($scope.$parent.getCameraDestination());
					$scope.$parent.activeContextualTool = "settings";
					$scope.$parent.transformer.hideEditableQuotas();
					
					$scope.selectionGroup.flush();
					//deseleziono tutti gli elementi
					$scope.$parent.selectedObjects = [];		
					$scope.$parent.selectObjects();
					//$rootScope.$broadcast("$$rebind::"+"mainBurp");
					$rootScope.$broadcast("pointToMesh",{mesh:meshName});
				}
				$scope.$parent.toggleOpacities(settingsTarget);
				
				break;
			case "replica":
				
				if($scope.$parent.activeContextualTool == "replica"){
					$scope.replicaSource.material.color.set($scope.replicaSource.originalHex.clone());
					$scope.replicaSource = null;
					$rootScp.$broadcast("placeReplica");
					$rootScp.$broadcast("closeReplicaPanel");
					$scope.$parent.activeContextualTool = "";
					$scope.initHistory();
					$scope.render();
				}else{
					$scope.$parent.activeContextualTool = "replica";
					$scope.activeTool = "pointer";
					$scope.replicaSource = $scope.selectedObjects[0];

					var replicaCode = $scope.replicaSource.name;
					var replicaModel = null;
					if($scope.replicas.hasOwnProperty(replicaCode)){
						replicaModel = $scope.replicas[replicaCode];
					}

					$scope.deselectAll();
			
					$rootScp.$broadcast("initReplica",{object : $scope.replicaSource,model : replicaModel});
				}

				

				break;
		}
		$scope.$broadcast('$$rebind::' + 'mainBurp');		
	}
	
	$scope.setTransformerMode = function(mode){
		$scope.$parent.switchTransformerMode(mode);
	}
	
	$scope.$on("setCameraZoom",function(event,args){
		$scope.cameraZoom = args.zoom;
	});
	
	$scope.$on("toggleHammer",function(){
		if($scope.checkHammerable()){
			$scope.toggleHammer();
		}
	});
	
	$scope.$on("toggleSettings",function(){
		if($scope.checkSettable()){
			$scope.switchTool("settings");
		}
	});
	
	$scope.toggleHammer = function(){
		if($scope.$parent.selectedObjects.some(THREE.MeasurementCalibration.protects, THREE.MeasurementCalibration)) return;
		
		var targetObject = $scope.$parent.selectedObjects[0];
		
		$scope.$parent.selectionGroup.flush();
		$scope.$parent.selectedObjects = [];
		$scope.$parent.selectObjects();

		if($scope.$parent.isModifier(targetObject)){
			var parentName = targetObject.name.split("-");
			targetObject = $scope.$parent.getMeshFromModifier(targetObject);
		}
		
		for(meshName in $scope.$parent.hammeredObjects){
			if(meshName != targetObject.name){
				
				var hammeredMesh = $scope.$parent.scene.getObjectByName(meshName,true);
				
				_.each($scope.$parent.hammeredObjects[meshName],function(child){
					$scope.$parent.deleteObject(child);
					$scope.$parent.deselectObject(child);
				});
				hammeredMesh.children = [];
				
				delete($scope.$parent.hammeredObjects[meshName]);
			}
		}
		
		if(!$scope.$parent.hammeredObjects.hasOwnProperty(targetObject.name)){	
			//inserisco i modificatori per la geometria
			if(targetObject.geometry.vertices.length <= 50000){
				$scope.$parent.hammering = true;
				$rootScope.$broadcast("$$rebind::overlaysBurp");
				$timeout(function(){
					_.each(targetObject.geometry.vertices,function(vertex,index){
						var geometry = new THREE.ModifierGeometry( 2.5, 10, 10 );
						var cpPoint = new THREE.Mesh( geometry, new THREE.MeshBasicMaterial( {color:new THREE.Color("rgb(130,96,98)"),side: THREE.FrontSide} ));
						cpPoint.name = targetObject.name+"-modifier"+index;
						cpPoint.originalHex = new THREE.Color("rgb(130,96,98)");
						cpPoint.position.x = vertex.x;
						cpPoint.position.y = vertex.y;
						cpPoint.position.z = vertex.z;
						cpPoint.scale.x = (1/targetObject.scale.x)/$scope.cameraZoom;
						cpPoint.scale.y = (1/targetObject.scale.y)/$scope.cameraZoom;
						cpPoint.scale.z = (1/targetObject.scale.z)/$scope.cameraZoom;
						
						if(!$scope.$parent.hammeredObjects.hasOwnProperty(targetObject.name)){
							$scope.$parent.hammeredObjects[targetObject.name] = [];
						}
						
						$scope.$parent.hammeredObjects[targetObject.name].push(cpPoint);
						targetObject.add(cpPoint);
					});
					$scope.$parent.hammering = false;	
					$rootScope.$broadcast("$$rebind::overlaysBurp");
					$scope.$parent.render();
				},100);
				
			}else{
				alert(ScholastiCADI18n.t("object.manualEdit.tooComplex"));
			}
		}else{
			
			_.each($scope.$parent.hammeredObjects[targetObject.name],function(child){
				$scope.$parent.deleteObject(child);
				$scope.$parent.deselectObject(child);
			});
			
			targetObject.children = [];
			
			delete($scope.$parent.hammeredObjects[targetObject.name]);
			
			$scope.$parent.deselectObject(targetObject);
			$scope.$parent.transformer.detach();
			$scope.$parent.selectionGroup.erase();
			
			$scope.$parent.selectedObjects.push(targetObject);
			
			$scope.$parent.selectObjects();
		}
		$scope.$parent.render();
	}

	$scope.togglePlacing = function(flag){
		if(flag && typeof ScholastiCADGeometryAuthority !== 'undefined'){
			ScholastiCADGeometryAuthority.assertLegacyOperation($scope.$parent.selectedObjects, 'Place on face');
		}
		$scope.$parent.flushSelectionGroup();
		$scope.$parent.placing = flag;
		$rootScope.$broadcast("$$rebind::mainBurp");
		$scope.$parent.render();
	}
});

//controller per l'importazione
sugarcadApp.controller('importProjectModalController', function ($scope, $uibModalInstance, $http, FileUploader) {
	var ownerId = userInfos.id;
	$scope.formatSelected = null;
	$scope.supportedFormats = ["stl","obj","spj","svg","srelief"];

    // Read the local Blob directly so the size limit is enforced before allocating the archive.
    function inspectRelief(item) {
        const draft = $scope.reliefImport = {loading:true, light:false};
        import(versionedUrl("./helpers/srelief-cad.mjs")).then(async function(api){
            const source = await api.inspect(item._file);
            // Keep the grid outside the Angular model and out of the digest cycle.
            return {source, api};
        }).then(function({source, api}){
            $scope.$evalAsync(function(){
                if ($scope.reliefImport !== draft) return;
                draft.loading = false;
                draft.width = source.mesh.width;
                draft.depth = source.mesh.depth;
                draft.height = source.height;
                draft.reducedHeight = source.reducedHeight;
                draft.faces = source.faces;
                draft.build = () => api.createObject(THREE, source, draft.light);
            });
        }).catch(function(){
            $scope.$evalAsync(function(){
                if ($scope.reliefImport !== draft) return;
                draft.loading = false;
                draft.invalid = true;
                // Let the user pick another local file without reopening the modal.
                item.remove();
                $scope.burp();
            });
        });
    }
	$scope.gridSize = $scope.gridSize || (($scope.$parent && $scope.$parent.gridSize) ? $scope.$parent.gridSize : null);
	if(!$scope.gridSize && $scope.$parent && $scope.$parent.modelerSettings && $scope.$parent.modelerSettings.gridSize){
		$scope.gridSize = $scope.$parent.modelerSettings.gridSize;
	}
	$scope.svgMeta = null;
	$scope.svgWarning = null;
	$scope.svgPreviewUrl = null;
	$scope.svgOptions = {
		scaleMode: "percent",
		scalePercent: 100,
		targetWidth: null,
		targetHeight: null,
		maintainAspectRatio: true,
		extrude: 10,
		stencil: false,
		minLoopArea: null
	};

	
	if(userInfos.global_id.length > 0){
		ownerId = userInfos.global_id;
	}
	
	//informazioni sul file da mostrare a schermo
	$scope.fileInfo = {
		name : null,
		size : null
	};
	
	//lunnghezza della barra di upload
	$scope.uploadBarStyle = {
		"width" : "0%"
	};

	
	//file uploader (con drag & drop)
	$scope.uploader = new FileUploader({
	    url: 'ajax.php?act=upload',
	    queueLimit : 1,
	    maxNumberOfFiles : 1,
	    formData : [{
		    "owner" : ownerId.toString()
	    }]
    });

    $scope.burp = function(){
    	$scope.$broadcast("$$rebind::importBurp");
    }

	$scope.parseSvgLength = function(value){
		if(!value) return null;
		var match = value.toString().trim().match(/^([0-9.+-eE]+)\s*([a-z%]*)$/);
		if(!match) return null;
		return {
			value: parseFloat(match[1]),
			unit: match[2] || "px"
		};
	};

	$scope.parseSvgMeta = function(text){
		try{
			var parser = new DOMParser();
			var doc = parser.parseFromString(text, 'image/svg+xml');
			var svg = doc.documentElement;
			if(!svg) return null;
			var viewBox = svg.getAttribute('viewBox');
			if(viewBox){
				var parts = viewBox.split(/[,\s]+/);
				if(parts.length >= 4){
					return {
						width: parseFloat(parts[2]),
						height: parseFloat(parts[3]),
						unit: "viewBox",
						viewBox: viewBox
					};
				}
			}
			var widthAttr = $scope.parseSvgLength(svg.getAttribute('width'));
			var heightAttr = $scope.parseSvgLength(svg.getAttribute('height'));
			if((!widthAttr || !heightAttr) && svg.getAttribute('style')){
				var style = svg.getAttribute('style');
				var styleWidth = style.match(/width\\s*:\\s*([^;]+)/i);
				var styleHeight = style.match(/height\\s*:\\s*([^;]+)/i);
				if(!widthAttr && styleWidth){
					widthAttr = $scope.parseSvgLength(styleWidth[1]);
				}
				if(!heightAttr && styleHeight){
					heightAttr = $scope.parseSvgLength(styleHeight[1]);
				}
			}
			if(widthAttr && heightAttr){
				return {
					width: widthAttr.value,
					height: heightAttr.value,
					unit: widthAttr.unit || "px"
				};
			}
		}catch(e){
			// fallthrough to regex fallback
		}
		return null;
	};


	$scope.updateSvgWarning = function(){
		if(!$scope.svgMeta || !$scope.gridSize){
			$scope.svgWarning = null;
			return;
		}
		var scaled = $scope.getSvgScaledSize();
		var w = scaled ? scaled.width : $scope.svgMeta.width;
		var h = scaled ? scaled.height : $scope.svgMeta.height;
		if(!w || !h){
			$scope.svgWarning = null;
			return;
		}
		if(w > $scope.gridSize.w || h > $scope.gridSize.h){
			$scope.svgWarning = "Attenzione: l'SVG potrebbe essere più grande del piano attuale.";
		}else{
			$scope.svgWarning = null;
		}
	};

	$scope.getSvgScaleFactors = function(){
		var scaleX = 1;
		var scaleY = 1;
		if(!$scope.svgOptions){
			return { x: scaleX, y: scaleY };
		}
		if($scope.svgOptions.scaleMode === "percent" && $scope.svgOptions.scalePercent){
			scaleX = parseFloat($scope.svgOptions.scalePercent) / 100;
			scaleY = scaleX;
		}else if($scope.svgOptions.scaleMode === "width" && $scope.svgMeta && $scope.svgMeta.width){
			scaleX = parseFloat($scope.svgOptions.targetWidth) / $scope.svgMeta.width;
			scaleY = $scope.svgOptions.maintainAspectRatio ? scaleX : 1;
		}else if($scope.svgOptions.scaleMode === "height" && $scope.svgMeta && $scope.svgMeta.height){
			scaleY = parseFloat($scope.svgOptions.targetHeight) / $scope.svgMeta.height;
			scaleX = $scope.svgOptions.maintainAspectRatio ? scaleY : 1;
		}
		if(!isFinite(scaleX) || scaleX <= 0){
			scaleX = 1;
		}
		if(!isFinite(scaleY) || scaleY <= 0){
			scaleY = 1;
		}
		return { x: scaleX, y: scaleY };
	};

	$scope.getSvgScaledSize = function(){
		if(!$scope.svgMeta){
			return null;
		}
		var factors = $scope.getSvgScaleFactors();
		return {
			width: $scope.svgMeta.width * factors.x,
			height: $scope.svgMeta.height * factors.y
		};
	};

	$scope.updateSvgPreview = function(){
		$scope.svgScaledSize = $scope.getSvgScaledSize();
		$scope.updateSvgWarning();
		$scope.burp();
	};
    
    //chiudi la modale
    $scope.cancel = function () {
    	$scope.formatSelected = null;
    	$uibModalInstance.dismiss('cancel');
  	};

    //un progetto prende il posto di quello aperto: gli altri formati si aggiungono
    $scope.openingLosesWork = function(){
	return $scope.formatSelected === "spj" && ($scope.hasWorkNotOnFile() || $scope.journalHasMeaningfulDraft());
    };

    //salva il progetto aperto e passa al comando che apre, perché l'avviso con il suo pulsante sparisce
    $scope.saveOpenProject = function(){
	$scope.exportSPJ(false);
	document.getElementById("importConfirm").focus();
    };
  	
  	//funzione per rendere leggibile la dimensione del file in termini di bytes, KB, MB o GB
    $scope.formatBytes = function(bytes) {
	    if(bytes < 1024) return bytes + " Bytes";
	    else if(bytes < 1048576) return(bytes / 1024).toFixed(2) + " KB";
	    else if(bytes < 1073741824) return(bytes / 1048576).toFixed(2) + " MB";
	    else return(bytes / 1073741824).toFixed(2) + " GB";
	}
	
	//simula il click dell'input file per aprire la finestra di seleziona file
    $scope.openFileWindow = function(){
	    $("#importInput").click();
    }
    
    //callback chiamata dopo l'aggiunta di un file alla coda
	$scope.uploader.onAfterAddingFile = function(data){
	    var ext = data.file.name.split(".");
	    $scope.reliefImport = null;
	    $scope.formatSelected = null;

	    //se ha un'estensione diversa da quelle supportate mostra un avviso e rimuovi il file dalla coda
	    if($scope.supportedFormats.indexOf(ext[ext.length-1].toLowerCase()) < 0){
		    $scope.fileInfo = {
				name : null,
				size : null
			};
			$scope.uploader.queue[0].remove();
		    alert(ScholastiCADI18n.t("file.error.unsupportedImportType"));
	    }else{
		    //aggiorna le informazioni sul file da mostrare a video
		    $scope.$apply(function(){
				$scope.fileInfo.name = data.file.name;
				$scope.fileInfo.size = data.file.size; 
		    });
		    $scope.formatSelected = ext[ext.length-1].toLowerCase();
            if ($scope.formatSelected === "srelief") inspectRelief(data);
		    if($scope.formatSelected === "svg"){
		    	try{
		    		if($scope.svgPreviewUrl){
		    			try{ URL.revokeObjectURL($scope.svgPreviewUrl); }catch(e){}
		    		}
		    		$scope.svgPreviewUrl = URL.createObjectURL(data._file);
		    		var reader = new FileReader();
		    		reader.onload = function(e){
		    			$scope.$apply(function(){
		    				$scope.svgMeta = $scope.parseSvgMeta(e.target.result);
		    				// debug rimosso
		    				$scope.updateSvgPreview();
		    			});
		    		};
		    		reader.readAsText(data._file);
		    	}catch(e){
		    		$scope.svgMeta = null;
		    		$scope.svgWarning = null;
		    		$scope.svgPreviewUrl = null;
		    	}
		    }else{
		    	$scope.svgMeta = null;
		    	$scope.svgWarning = null;
		    	$scope.svgPreviewUrl = null;
		    }
	    }
	    $scope.burp();
    }

    
    //callback per aggiornare la lunghezza della barra di caricamento
    $scope.uploader.onProgressAll = function(a,b){
	    $scope.uploadBarStyle = {
			"width" : a+"%"
		};
    }
    
    //callback lanciata al termin dell'upload vero e proprio del file
    $scope.uploader.onSuccessItem = function(fileItem, response, status, headers) {
    	if(response.resp == "ok"){
	    	$uibModalInstance.close({file: response.data,format:$scope.formatSelected});
	    	$scope.formatSelected = null;
    	}else{
	    	alert(response.resp);
    	}
    }
    
    //parte l'upload del file o legge direttamente dal browser per uso locale
    $scope.upload = function(){
    	// Se c'è un file nella coda, leggilo direttamente dal browser invece di caricarlo sul server
    	if($scope.uploader.queue.length > 0){
    		var fileItem = $scope.uploader.queue[0];
    		var file = fileItem._file;
            if ($scope.formatSelected === "srelief") {
                const draft = $scope.reliefImport;
                if (!draft?.build) return;
                if (!draft.light && draft.reducedHeight &&
                    !confirm(ScholastiCADI18n.t("import.complexShapeConfirm", {faces:draft.faces}))) return;
                $uibModalInstance.close({format:"srelief", build:draft.build});
                return;
            }
    		var reader = new FileReader();
    		
    		// Aggiorna la barra di progresso durante la lettura
    		reader.onprogress = function(e) {
    			if(e.lengthComputable){
    				var percentLoaded = Math.round((e.loaded / e.total) * 100);
    				$scope.$apply(function(){
    					$scope.uploadBarStyle = {
    						"width" : percentLoaded + "%"
    					};
    				});
    			}
    		};
    		
    		reader.onload = function(e) {
    			// Completa la barra di progresso
    			$scope.$apply(function(){
    				$scope.uploadBarStyle = {
    					"width" : "100%"
    				};
    			});
    			
    			// Per SVG e SPJ, leggi come testo
    			// Per altri formati, usa ArrayBuffer
    			if($scope.formatSelected === "svg"){
    				// Crea un blob URL temporaneo dal contenuto del file
    				var blob = new Blob([e.target.result], {type: "image/svg+xml"});
    				var blobUrl = URL.createObjectURL(blob);
    				
    				$scope.$apply(function(){
    					$uibModalInstance.close({
    						file: blobUrl, 
    						format: $scope.formatSelected,
    						fileName: file.name,
    						isBlobUrl: true,
    						svgOptions: $scope.svgOptions,
    						svgMeta: $scope.svgMeta
    					});
    					$scope.formatSelected = null;
    				});
    			} else if($scope.formatSelected === "spj"){
    				// Per file SPJ, passa il testo direttamente (non serve blob URL)
    				$scope.$apply(function(){
    					$uibModalInstance.close({
    						file: e.target.result, 
    						format: $scope.formatSelected,
    						fileName: file.name,
    						isText: true
    					});
    					$scope.formatSelected = null;
    				});
    			} else {
    				// Passa l'ArrayBuffer direttamente al modal result
    				$scope.$apply(function(){
    					$uibModalInstance.close({
    						file: e.target.result, 
    						format: $scope.formatSelected,
    						fileName: file.name
    					});
    					$scope.formatSelected = null;
    				});
    			}
    		};
    		
    		reader.onerror = function(e) {
    			$scope.$apply(function(){
				alert(ScholastiCADI18n.t("file.error.readFailure"));
    				$scope.uploadBarStyle = {
    					"width" : "0%"
    				};
    			});
    		};
    		
    			// Per SVG e SPJ leggi come testo, per altri formati come ArrayBuffer
    		if($scope.formatSelected === "svg" || $scope.formatSelected === "spj"){
    			reader.readAsText(file);
    		} else {
    			reader.readAsArrayBuffer(file);
    		}
    	} else {
    		// Fallback: prova l'upload tradizionale
	    	$scope.uploader.uploadAll();
    	}
    }

    $scope.$watchGroup([
    	"svgOptions.scaleMode",
    	"svgOptions.scalePercent",
    	"svgOptions.targetWidth",
    	"svgOptions.targetHeight",
    	"svgOptions.maintainAspectRatio",
    	"svgMeta"
    ], function(){
    	$scope.updateSvgPreview();
    });

    $scope.burp();
});


//opzioni di stampa e materiali cartacei del Diario
sugarcadApp.controller('journalPrintOptionsModalController', function ($scope, $uibModalInstance, canPrintJournal, hasSavedEntries) {
	var materialAvailability = window.journalPrintMaterialsAvailability || {};

	function materialLocale(locale){
		return String(locale || "it").toLowerCase();
	}

	function currentLocale(){
		return materialLocale(window.ScholastiCADI18n && window.ScholastiCADI18n.getLocale());
	}

	function languageName(locale){
		var normalized = materialLocale(locale);
		if(typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"){
			try {
				return new Intl.DisplayNames([currentLocale()], { type: "language" }).of(normalized);
			} catch(error) {}
		}
		return currentLocale() === "it"
			? ({ it: "italiano", en: "inglese", fr: "francese" }[normalized] || normalized)
			: currentLocale() === "fr"
				? ({ it: "italien", en: "anglais", fr: "français" }[normalized] || normalized)
				: ({ it: "Italian", en: "English", fr: "French" }[normalized] || normalized);
	}

	function resolvePaperMaterial(material){
		var requestedLocale = currentLocale();
		var candidates = [requestedLocale, "en", "it"];
		for(var index = 0; index < candidates.length; index++){
			var locale = candidates[index];
			if(materialAvailability[locale] && materialAvailability[locale][material]){
				return {
					href: materialAvailability[locale][material],
					requestedLocale: requestedLocale,
					locale: locale,
					fallback: locale !== requestedLocale
				};
			}
		}
		return null;
	}

	$scope.canPrintJournal = canPrintJournal;
	$scope.hasSavedEntries = hasSavedEntries;
	$scope.hasPaperMaterial = function(material){ return !!resolvePaperMaterial(material); };
	$scope.paperMaterialHref = function(material){
		var resolved = resolvePaperMaterial(material);
		return resolved ? resolved.href : "";
	};
	$scope.paperFallbackMessage = function(material){
		var resolved = resolvePaperMaterial(material);
		if(!resolved || !resolved.fallback){ return ""; }
		return ScholastiCADI18n.t("journal.printOptions.paperFallback", {
			language: languageName(resolved.requestedLocale),
			fallbackLanguage: languageName(resolved.locale)
		});
	};
	$scope.printJournal = function(){
		if(!$scope.canPrintJournal()){ return; }
		$uibModalInstance.close("print");
	};
	$scope.close = function(){ $uibModalInstance.dismiss("close"); };
});

//conferma eliminazione dell'ultima voce mutabile del Diario
sugarcadApp.controller('journalDeleteEntryModalController', function ($scope, $uibModalInstance) {
	$scope.confirm = function(){ $uibModalInstance.close(true); };
	$scope.cancel = function(){ $uibModalInstance.dismiss("cancel"); };
});

//controller per il pannello dei settings
//controller per la modale delle preferenze
sugarcadApp.controller('preferencesModalController', function ($scope, $uibModalInstance, preferences, presets, shareAccess, journalRecoverableCopiesEnabled, journalReminderIntervalMinutes, journalReminderIntervalOptions, onJournalRecoverableCopiesDisabled) {
	$scope.preferences = preferences;
	$scope.scaleStepDraft = {value: preferences.scaleSnap || 1};
	$scope.presets = presets;
	$scope.interfaceLocales = ScholastiCADI18n.localeRegistry.map(function(locale){
		return { code: locale.code, label: locale.autonym };
	});
	$scope.interfaceLocale = ScholastiCADI18n.getLocale();
	$scope.setInterfaceLocale = function(){
		return ScholastiCADI18n.setLocale($scope.interfaceLocale).then(function(locale){
			$scope.interfaceLocale = locale;
		});
	};
	var unsubscribeInterfaceLocale = ScholastiCADI18n.onLocaleChanged(function(locale){
		$scope.interfaceLocale = locale;
	});
	$scope.$on("$destroy", unsubscribeInterfaceLocale);
	$scope.shareAccess = shareAccess || {};
	$scope.journalRecoverableCopiesEnabled = journalRecoverableCopiesEnabled === true;
	$scope.journalReminderIntervalMinutes = window.ScholastiCADProjectJournalPreferences.normalizeReminderIntervalMinutes(
		journalReminderIntervalMinutes
	);
	$scope.journalReminderIntervalOptions = journalReminderIntervalOptions;
	$scope.onJournalRecoverableCopiesToggle = function(){
		if(!$scope.journalRecoverableCopiesEnabled && typeof onJournalRecoverableCopiesDisabled === "function"){
			onJournalRecoverableCopiesDisabled();
		}
	};
	if($scope.shareAccess.enabled === undefined || $scope.shareAccess.enabled === null){
		$scope.shareAccess.enabled = false;
	}
	if($scope.shareAccess.unlocked === undefined || $scope.shareAccess.unlocked === null){
		$scope.shareAccess.unlocked = false;
	}
	if(!$scope.shareAccess.sessionPassword){
		$scope.shareAccess.sessionPassword = "";
	}
	$scope.shareAccessUi = {
		password: "",
		showPassword: false
	};
	$scope.shareAccessUnlocking = false;
	$scope.shareAccessError = null;
	$scope.shareAccessErrorKey = null;
	
	// Inizializza autoSaveInterval se non presente (default 30 secondi)
	if($scope.preferences.autoSaveInterval === undefined || $scope.preferences.autoSaveInterval === null) {
		$scope.preferences.autoSaveInterval = 30;
	}
	
	// Inizializza autosave se non presente (default true)
	if($scope.preferences.autosave === undefined || $scope.preferences.autosave === null) {
		$scope.preferences.autosave = true;
	}
	if($scope.preferences.decimals === undefined || $scope.preferences.decimals === null) {
		$scope.preferences.decimals = true;
	}
	
	// Funzione per verificare se l'utente è anonimo
	$scope.isAnonymous = function() {
		return userInfos.id == -1;
	};
	
	// Valida e normalizza l'intervallo di auto-save
	$scope.validateAutoSaveInterval = function() {
		if($scope.preferences.autoSaveInterval === undefined || $scope.preferences.autoSaveInterval === null) {
			$scope.preferences.autoSaveInterval = 30;
			return;
		}
		
		// Converti a numero (gestisce anche stringhe con virgole)
		var interval = parseFloat($scope.preferences.autoSaveInterval.toString().replace(',', '.'));
		
		// Arrotonda se ci sono decimali
		interval = Math.round(interval);
		
		// Minimo 5 secondi
		if(interval < 5) {
			interval = 5;
		}
		
		$scope.preferences.autoSaveInterval = interval;
	};
	
	// Valida all'inizio
	$scope.validateAutoSaveInterval();
	
	/*$scope.isGlobalApp = function(){
		return (window.location.hostname == globalServerName);
	}*/

	$scope.burp = function(){
		$scope.$broadcast("$$rebind::preferencesModalBurp");	
	}

	$scope.onShareAccessToggle = function(){
		$scope.shareAccessError = null;
		$scope.shareAccessErrorKey = null;
		if(!$scope.shareAccess.enabled){
			$scope.shareAccess.unlocked = false;
			$scope.shareAccess.sessionPassword = "";
			$scope.shareAccessUi.password = "";
			$scope.shareAccessUi.showPassword = false;
		}
		$scope.burp();
	};

	$scope.toggleShareAccessPasswordVisibility = function(){
		$scope.shareAccessUi.showPassword = !$scope.shareAccessUi.showPassword;
		$scope.burp();
	};

	$scope.unlockShareAccess = function(){
		$scope.shareAccessError = null;
		$scope.shareAccessErrorKey = null;
		if(!$scope.shareAccess.enabled){
			$scope.shareAccess.unlocked = false;
			$scope.shareAccess.sessionPassword = "";
			$scope.shareAccessUi.password = "";
			$scope.shareAccessUi.showPassword = false;
			$scope.burp();
			return;
		}

		var pwd = ($scope.shareAccessUi && $scope.shareAccessUi.password ? $scope.shareAccessUi.password : "").trim();
		if(pwd.length <= 0){
			$scope.shareAccess.unlocked = false;
			$scope.shareAccess.sessionPassword = "";
			$scope.shareAccessErrorKey = "preferences.share.error.passwordRequired";
			$scope.burp();
			return;
		}

		if(typeof window.verifyShareAccessPassword !== "function"){
			$scope.shareAccessErrorKey = "preferences.share.error.verifierUnavailable";
			$scope.burp();
			return;
		}

		$scope.shareAccessUnlocking = true;
		window.verifyShareAccessPassword(pwd)
			.then(function(){
				$scope.$applyAsync(function(){
					$scope.shareAccess.unlocked = true;
					$scope.shareAccess.sessionPassword = pwd;
					$scope.shareAccessError = null;
					$scope.shareAccessErrorKey = null;
					$scope.shareAccessUi.password = "";
					$scope.shareAccessUi.showPassword = false;
					$scope.shareAccessUnlocking = false;
					$scope.burp();
				});
			})
			.catch(function(error){
				$scope.$applyAsync(function(){
					$scope.shareAccess.unlocked = false;
					$scope.shareAccess.sessionPassword = "";
					$scope.shareAccessError = (error && error.message) ? error.message : "Password non valida.";
					$scope.shareAccessErrorKey = null;
					$scope.shareAccessUi.showPassword = false;
					$scope.shareAccessUnlocking = false;
					$scope.burp();
				});
			});
	};
	
	$scope.burp();


	$scope.ok = function () {
		if ($scope.preferences.snap && !$scope.scaleStepDraft.value) return;
		$scope.preferences.scaleSnap = $scope.scaleStepDraft.value || $scope.preferences.scaleSnap || 1;
		// Valida prima di chiudere
		$scope.validateAutoSaveInterval();
    	$uibModalInstance.close({
    		preferences: $scope.preferences,
			shareAccess: $scope.shareAccess,
			journalRecoverableCopiesEnabled: $scope.journalRecoverableCopiesEnabled,
			reminderIntervalMinutes: $scope.journalReminderIntervalMinutes
    	});
  	};

  	$scope.cancel = function () {
    	$uibModalInstance.dismiss('cancel');
  	};
});

//controller per i pulsanti sulla sinistra
sugarcadApp.controller('toolsController',function($scope, $rootScope,localStorageService,$http,$timeout) {
	
	$scope.lockPlane = function(toggle){
		$scope.$parent.lockedPlane = !$scope.$parent.lockedPlane;
		$scope.orbit.enabled = !$scope.$parent.lockedPlane;
		$scope.$broadcast('$$rebind::' + 'mainBurp');
	}

	$scope.lockProportions = function(toggle){
		$(".tools-button.lock").blur();
		if(typeof(toggle) == "undefined"){
			$scope.$parent.transformer.toggleLockProportions();	
			$scope.$parent.modelerSettings.lockProportions = !$scope.$parent.modelerSettings.lockProportions;
		}else{
			$scope.$parent.modelerSettings.lockProportions = toggle;
			$scope.transformer.toggleLockProportions(toggle);	
			//modelerSettings.lockProportions = toggle;
		}	
		$scope.$parent.settingsEdits++;
		$scope.$broadcast('$$rebind::' + 'mainBurp');
	}
	
	//selezione strumenti
	$scope.switchTool = function(tool){
		$scope.$parent.activeTool = tool;
		switch($scope.$parent.activeTool){
			case "pointer":
				if(!$scope.lockedPlane){
					$scope.$parent.orbit.enable();
				}
				$scope.$broadcast('$$rebind::' + 'mainBurp');
				break;
				
			case "marquee":
				$scope.$parent.orbit.disable();
				$scope.$broadcast('$$rebind::' + 'mainBurp');
				break;
		}
	}
	//listeners
	
	/*$scope.$on("keydown",function(event,args){
		$scope.$apply(function() {});
	});
	
	$scope.$on("keyup",function(event,args){
		$scope.$apply(function() {});
	});*/

	$scope.$on("marqueeFinished",function(event,args){
		$timeout(function(){
			$scope.switchTool("pointer");	
		},0);
	});
	
	$scope.toggleSelectMultiple = function(toggle){
		$(".tools-button.selectMultiple").blur();
		if(typeof(toggle) == "undefined"){
			$scope.multiple = !$scope.multiple;
			$scope.$parent.shiftPressed = !$scope.$parent.shiftPressed;
		}else{
			$scope.multiple = toggle;
			$scope.$parent.shiftPressed = toggle;
		}
		$scope.$broadcast('$$rebind::' + 'mainBurp');
	}
	
	
	$scope.toggleRuler = function(){
		$(".tools-button.ruler").blur();	
		
		$scope.$parent.ruler.toggle();	
		$scope.$parent.render();
		$scope.$broadcast('$$rebind::' + 'mainBurp');
	}
	
	$scope.toggleTapeMeasure = function(){
		$(".tools-button.tape").blur();
		
		// Se già attivo, resetta e disattiva (mutua esclusività)
		if($scope.$parent.activeTool == "tape"){
			$scope.$parent.tapeMeasure.clearAll(); // Cancella tutte le misurazioni
			$scope.$parent.activeTool = "pointer"; // Torna al pointer
			$scope.$parent.tapeMeasure.deactivate();
		} else {
			// Disattiva altri tool (mutua esclusività)
			// Se marquee è attivo, disattivalo
			if($scope.$parent.activeTool == "marquee"){
				$scope.$parent.activeTool = "pointer";
			}
			// Deseleziona tutti gli oggetti e nascondi transform controls
			$scope.$parent.flushSelectionGroup();
			// Attiva tape
			$scope.$parent.activeTool = "tape";
			
			// Cancella misurazioni esistenti e attiva
			$scope.$parent.tapeMeasure.clearAll();
			$scope.$parent.tapeMeasure.activate();
			
			// Inizializza il marker hover nella posizione corrente del mouse
			// (così appare subito anche se non ci sono misurazioni precedenti)
			$scope.$parent.intersectables = $scope.$parent.findIntersectables($scope.$parent.sceneObjects);
			$scope.$parent.raycaster.setFromCamera( $scope.$parent.mouse, $scope.$parent.camera );
			$scope.$parent.tapeMeasure.initializeHoverMarker($scope.$parent.raycaster, $scope.$parent.intersectables, $scope.$parent.widePlane, $scope.$parent.maxHeightPlane);
		}
		
		$scope.$parent.render();
		$scope.$broadcast('$$rebind::' + 'mainBurp');
	}
	
	$scope.selectedObjectsNum = function(){
		return selectedObjects.length;
	}
	
	$scope.$on("selectTool",function(event,tool){
		$scope.activeTool = tool.tool;
		$scope.doSwitch($scope.activeTool);
	});
});




function getWatchers(root) {
  root = angular.element(root || document.documentElement);
  var watcherCount = 0;
 
  function getElemWatchers(element) {
    var isolateWatchers = getWatchersFromScope(element.data().$isolateScope);
    var scopeWatchers = getWatchersFromScope(element.data().$scope);
    var watchers = scopeWatchers.concat(isolateWatchers);
    angular.forEach(element.children(), function (childElement) {
      watchers = watchers.concat(getElemWatchers(angular.element(childElement)));
    });
    return watchers;
  }
  
  function getWatchersFromScope(scope) {
    if (scope) {
      return scope.$$watchers || [];
    } else {
      return [];
    }
  }
 
  return getElemWatchers(root);
}

faceUtils = function(){};
faceUtils.vertexHash = function(geometry){
  geometry.vertexHash = [];
  var faces = geometry.faces;
  var vLen = geometry.vertices.length;
  for(var i=0;i<vLen;i++){
    geometry.vertexHash[i] = [];
    for(var f in faces){
         if(faces[f].a == i || faces[f].b == i || faces[f].c == i){
            geometry.vertexHash[i].push(faces[f]);
       }
     }
   }
}

faceUtils.prototype.getCoplanar = function(maxAngle, geometry, face, clamp, out, originFace){
  if(clamp == undefined){
      clamp = true;
  }
  if(this.originFace == undefined){
    this.originFace = face;
  }
  if(this.pendingRecursive == undefined){
    this.pendingRecursive = 0;
  }
    this.result = out;
  if(out == undefined){
       this.result = {count:0};
  }
  if(geometry.vertexHash == undefined){
    faceUtils.vertexHash(geometry);
  }
  this.pendingRecursive++;
  var vertexes = ["a","b","c"];
  for (var i in vertexes){
    var vertexIndex = face[vertexes[i]];
    var adjacentFaces = geometry.vertexHash[vertexIndex];
    for(var a in adjacentFaces){
        var newface = adjacentFaces[a];
        var testF = this.originFace;
        if(clamp == false){
          testF = face
        }
        if(testF.normal.angleTo(newface.normal) * (180/ Math.PI) <= maxAngle){
          if(this.result["f"+newface.a+newface.b+newface.c] == undefined){
            this.result["f"+newface.a+newface.b+newface.c] = newface;
            this.result.count++;
            this.getCoplanar(maxAngle, geometry, newface, clamp, this.result, this.originFace);
          }
        }
    }
  }
  this.pendingRecursive--;

  if(this.pendingRecursive == 0 && this.onCoplanar != undefined){
    delete this.result.count;
    this.onCoplanar(this.result);
  }
}

// Funzioni globali per applicare texture ai piani di sfondo
// Queste funzioni devono essere accessibili sia dal controller che dal contesto principale

// Toglie dalla scena l'immagine di uno dei due piani. Quella che sta ancora arrivando non serve più.
window.removeBackgroundImagePlane = function(scope, name) {
	var imagePlane = scope[name];
	scope[name] = null;
	scope[name + 'Load'] = null;
	if(!imagePlane) return;
	scope.scene.remove(imagePlane);
	if(imagePlane.material.map) imagePlane.material.map.dispose();
	imagePlane.material.dispose();
	imagePlane.geometry.dispose();
};

window.applyTextureToHorizontalPlane = function(planeMesh, imageData, gridSize, parentScope, settings) {
	if(!planeMesh || !imageData) {
		console.log('applyTextureToHorizontalPlane: parametri mancanti', planeMesh, imageData);
		return;
	}
	
	settings = settings || {maintainAspectRatio: true};
	
	// Salva le dimensioni originali del piano orizzontale nelle impostazioni (solo per la prima applicazione)
	if(parentScope && parentScope.imageSettings) {
		if(!parentScope.imageSettings.horizontal) {
			parentScope.imageSettings.horizontal = {};
		}
		if(!parentScope.imageSettings.horizontal.originalGridSize && gridSize) {
			// Salva le dimensioni originali quando viene applicata l'immagine per la prima volta
			parentScope.imageSettings.horizontal.originalGridSize = {
				w: gridSize.w || 250,
				h: gridSize.h || 200
			};
		}
	}
	
	// Rimuovi il piano immagine precedente se esiste
	window.removeBackgroundImagePlane(parentScope, 'imagePlane');
	var load = parentScope.imagePlaneLoad = {};
	
	var loader = new THREE.TextureLoader();
	loader.load(
		imageData,
		function(texture) {
			if(parentScope.imagePlaneLoad !== load) return texture.dispose();
			console.log('Texture caricata con successo per piano orizzontale');
			
			// Disabilita il ridimensionamento interno di Three.js
			texture.generateMipmaps = false;
			texture.minFilter = THREE.LinearFilter;
			texture.magFilter = THREE.LinearFilter;
			texture.wrapS = THREE.ClampToEdgeWrapping;
			texture.wrapT = THREE.ClampToEdgeWrapping;
			
			// Conserva la scala del riferimento in millimetri quando cambia il piano.
			var referenceSize = parentScope.imageSettings?.horizontal?.originalGridSize || gridSize || {w: 250, h: 200};
			var planeWidth = referenceSize.w;
			var planeHeight = referenceSize.h;
			
			// Dimensioni dell'immagine (in pixel)
			var imgWidth = texture.image ? texture.image.width : planeWidth;
			var imgHeight = texture.image ? texture.image.height : planeHeight;
			
			// Calcola le dimensioni del piano immagine
			var imagePlaneWidth, imagePlaneHeight;
			
			if(settings.maintainAspectRatio){
				// Mantieni le proporzioni: calcola quale lato deve riempire il piano
				var imgAspect = imgWidth / imgHeight;
				var planeAspect = planeWidth / planeHeight;
				
				if(imgAspect >= planeAspect){
					// L'immagine è più larga o ha la stessa proporzione -> la larghezza riempie
					imagePlaneWidth = planeWidth;
					imagePlaneHeight = planeWidth / imgAspect;
				} else {
					// L'immagine è più alta -> l'altezza riempie
					imagePlaneHeight = planeHeight;
					imagePlaneWidth = planeHeight * imgAspect;
				}
			} else {
				// Non mantenere le proporzioni: l'immagine riempie completamente il piano
				imagePlaneWidth = planeWidth;
				imagePlaneHeight = planeHeight;
			}
			
			// Applica la scala (default 100%)
			var scale = (settings.scale !== undefined && settings.scale !== null) ? settings.scale : 100;
			imagePlaneWidth = imagePlaneWidth * (scale / 100);
			imagePlaneHeight = imagePlaneHeight * (scale / 100);
			
			// Applica l'opacità (converti da 0-100 a 0-1, default 100%)
			var opacity = (settings.opacity !== undefined ? settings.opacity : 50) / 100;
			
			// Crea un nuovo piano con le dimensioni corrette dell'immagine
			var imagePlaneGeometry = new THREE.PlaneBufferGeometry(imagePlaneWidth, imagePlaneHeight, 1, 1);
			var imagePlaneMaterial = new THREE.MeshLambertMaterial({
				map: texture,
				side: THREE.FrontSide,
				transparent: true,
				opacity: opacity,
				color: 0xffffff
			});
			
			var imagePlane = new THREE.Mesh(imagePlaneGeometry, imagePlaneMaterial);
			imagePlane.name = "backgroundImagePlane";
			
			// Posiziona il piano sopra il piano di lavoro (stessa rotazione e posizione)
			imagePlane.rotation.x = planeMesh.rotation.x;
			imagePlane.rotation.y = planeMesh.rotation.y;
			imagePlane.rotation.z = planeMesh.rotation.z;
			imagePlane.position.copy(planeMesh.position);
			
			// Applica l'allineamento
			var anchor = settings.anchor || 'center';
			var offsetX = 0;
			var offsetY = 0;
			
			// Corretto: left = offset negativo (verso sinistra), right = offset positivo (verso destra)
			if(anchor.includes('left')){
				offsetX = -(planeWidth - imagePlaneWidth) / 2;
			} else if(anchor.includes('right')){
				offsetX = (planeWidth - imagePlaneWidth) / 2;
			}
			
			if(anchor.includes('top')){
				offsetY = -(planeHeight - imagePlaneHeight) / 2;
			} else if(anchor.includes('bottom')){
				offsetY = (planeHeight - imagePlaneHeight) / 2;
			}
			
			// Applica l'offset (per il piano orizzontale, X è larghezza, Y è altezza)
			imagePlane.position.x += offsetX;
			imagePlane.position.z += offsetY; // Per il piano orizzontale ruotato, Y diventa Z
			
			// Solleva leggermente il piano immagine sopra il piano di lavoro (0.1mm)
			// Per il piano orizzontale, la rotazione è 270° (ruotato verso il basso)
			// quindi dobbiamo spostare lungo l'asse Y locale
			imagePlane.position.y += 0.1;
			
			// Aggiungi il piano alla scena (ma NON a sceneObjects, così non viene esportato)
			parentScope.scene.add(imagePlane);
			parentScope.imagePlane = imagePlane;
			
			console.log('=== IMAGE PLANE CREATED ===');
			console.log('Piano di lavoro:', planeWidth, 'x', planeHeight);
			console.log('Immagine originale:', imgWidth, 'x', imgHeight);
			console.log('Piano immagine:', imagePlaneWidth.toFixed(2), 'x', imagePlaneHeight.toFixed(2));
			console.log('Mantieni proporzioni:', settings.maintainAspectRatio);
			console.log('============================');
			
			// Forza il render dopo il caricamento
			if(parentScope && parentScope.render){
				parentScope.render();
			}
		},
		function(xhr) {
			console.log('Caricamento texture: ' + (xhr.loaded / xhr.total * 100) + '%');
		},
		function(error) {
			console.error('Errore nel caricamento della texture:', error);
		}
	);
}

window.applyTextureToVerticalPlane = function(maxHeightPlane, imageData, parentScope, settings) {
	if(!maxHeightPlane || !imageData) {
		console.log('applyTextureToVerticalPlane: parametri mancanti', maxHeightPlane, imageData);
		return;
	}
	
	settings = settings || {maintainAspectRatio: true};
	
	// Trova il piano interno (primo Mesh figlio) per ottenere posizione e rotazione
	var planeMesh = null;
	for(var i = 0; i < maxHeightPlane.children.length; i++){
		if(maxHeightPlane.children[i].type === 'Mesh' && maxHeightPlane.children[i].geometry.type === 'PlaneBufferGeometry'){
			planeMesh = maxHeightPlane.children[i];
			break;
		}
	}
	
	if(!planeMesh) {
		console.log('applyTextureToVerticalPlane: piano interno non trovato');
		return;
	}
	
	// Rimuovi il piano immagine verticale precedente se esiste
	window.removeBackgroundImagePlane(parentScope, 'verticalImagePlane');
	var load = parentScope.verticalImagePlaneLoad = {};
	
	var loader = new THREE.TextureLoader();
	loader.load(
		imageData,
		function(texture) {
			if(parentScope.verticalImagePlaneLoad !== load) return texture.dispose();
			console.log('Texture caricata con successo per piano verticale');
			
			// Disabilita il ridimensionamento interno di Three.js
			texture.generateMipmaps = false;
			texture.minFilter = THREE.LinearFilter;
			texture.magFilter = THREE.LinearFilter;
			texture.wrapS = THREE.ClampToEdgeWrapping;
			texture.wrapT = THREE.ClampToEdgeWrapping;
			
			var referenceSize = settings.originalGridSize || maxHeightPlane.size || {w: 250, h: 200};
			if(!settings.originalGridSize) settings.originalGridSize = {w: referenceSize.w, h: referenceSize.h};
			var planeWidth = referenceSize.w;
			var planeHeight = referenceSize.h;
			
			// Dimensioni dell'immagine (in pixel)
			var imgWidth = texture.image ? texture.image.width : planeWidth;
			var imgHeight = texture.image ? texture.image.height : planeHeight;
			
			// Calcola le dimensioni del piano immagine
			// Per il piano verticale: X dell'immagine -> X del piano, Y dell'immagine -> Z del piano (profondità)
			var imagePlaneWidth, imagePlaneHeight;
			
			if(settings.maintainAspectRatio){
				// Mantieni le proporzioni: calcola quale lato deve riempire il piano
				var imgAspect = imgWidth / imgHeight;
				var planeAspect = planeWidth / planeHeight;
				
				if(imgAspect >= planeAspect){
					// L'immagine è più larga o ha la stessa proporzione -> la larghezza riempie
					imagePlaneWidth = planeWidth;
					imagePlaneHeight = planeWidth / imgAspect;
				} else {
					// L'immagine è più alta -> l'altezza riempie
					imagePlaneHeight = planeHeight;
					imagePlaneWidth = planeHeight * imgAspect;
				}
			} else {
				// Non mantenere le proporzioni: l'immagine riempie completamente il piano
				imagePlaneWidth = planeWidth;
				imagePlaneHeight = planeHeight;
			}
			
			// Applica la scala (default 100%)
			var scale = (settings.scale !== undefined && settings.scale !== null) ? settings.scale : 100;
			imagePlaneWidth = imagePlaneWidth * (scale / 100);
			imagePlaneHeight = imagePlaneHeight * (scale / 100);
			
			// Applica l'opacità (converti da 0-100 a 0-1, default 100%)
			var opacity = (settings.opacity !== undefined ? settings.opacity : 50) / 100;
			
			// Crea un nuovo piano con le dimensioni corrette dell'immagine
			var imagePlaneGeometry = new THREE.PlaneBufferGeometry(imagePlaneWidth, imagePlaneHeight, 1, 1);
			var imagePlaneMaterial = new THREE.MeshLambertMaterial({
				map: texture,
				side: THREE.DoubleSide,
				transparent: true,
				opacity: opacity,
				color: 0xffffff
			});
			
			var imagePlane = new THREE.Mesh(imagePlaneGeometry, imagePlaneMaterial);
			imagePlane.name = "backgroundImagePlaneVertical";
			
			// Posiziona il piano sopra il piano verticale (stessa rotazione e posizione)
			// Il piano verticale è già posizionato correttamente nel maxHeightPlane
			imagePlane.rotation.x = planeMesh.rotation.x;
			imagePlane.rotation.y = planeMesh.rotation.y;
			imagePlane.rotation.z = planeMesh.rotation.z;
			
			// Usa la posizione del maxHeightPlane come riferimento
			imagePlane.position.copy(maxHeightPlane.position);
			
			// Applica l'allineamento
			var anchor = settings.anchor || 'center';
			var offsetX = 0;
			var offsetY = 0;
			
			// Per il piano verticale: X è larghezza, Y è altezza (verticale)
			if(anchor.includes('left')){
				offsetX = -(planeWidth - imagePlaneWidth) / 2;
			} else if(anchor.includes('right')){
				offsetX = (planeWidth - imagePlaneWidth) / 2;
			}
			
			if(anchor.includes('top')){
				offsetY = (planeHeight - imagePlaneHeight) / 2;
			} else if(anchor.includes('bottom')){
				offsetY = -(planeHeight - imagePlaneHeight) / 2;
			}
			
			// Applica l'offset (per il piano verticale, X è larghezza, Y è altezza)
			imagePlane.position.x += offsetX;
			imagePlane.position.y += offsetY;
			
			// Sposta leggermente il piano immagine davanti al piano verticale (0.1mm lungo l'asse Z locale)
			// Per il piano verticale, l'asse Z è la profondità
			imagePlane.position.z += 0.1;
			
			// Aggiungi il piano alla scena (ma NON a sceneObjects, così non viene esportato)
			parentScope.scene.add(imagePlane);
			parentScope.verticalImagePlane = imagePlane;
			
			console.log('=== VERTICAL IMAGE PLANE CREATED ===');
			console.log('Piano di lavoro:', planeWidth, 'x', planeHeight);
			console.log('Immagine originale:', imgWidth, 'x', imgHeight);
			console.log('Piano immagine:', imagePlaneWidth.toFixed(2), 'x', imagePlaneHeight.toFixed(2));
			console.log('Mantieni proporzioni:', settings.maintainAspectRatio);
			console.log('===================================');
			
			// Forza il render dopo il caricamento
			if(parentScope && parentScope.render){
				parentScope.render();
			}
		},
		function(xhr) {
			console.log('Caricamento texture: ' + (xhr.loaded / xhr.total * 100) + '%');
		},
		function(error) {
			console.error('Errore nel caricamento della texture:', error);
		}
	);
}

//controller per la modale delle immagini di sfondo
sugarcadApp.controller('backgroundImageModalController', function ($scope, $uibModalInstance, $rootScope) {
	// Inizializza le variabili per le immagini
	$scope.backgroundImages = {
		horizontal: null,
		vertical: null
	};
	
	$scope.imagePreviews = {
		horizontal: null,
		vertical: null
	};
	
	// Inizializza le impostazioni delle immagini
	$scope.imageSettings = {
		horizontal: {
			maintainAspectRatio: true,
			anchor: 'center',
			opacity: 50,
			scale: 100
		},
		vertical: {
			maintainAspectRatio: true,
			anchor: 'center',
			opacity: 50,
			scale: 100
		}
	};
	
	// Inizializza le dimensioni correnti
	var parentScope = $scope.$parent || $rootScope;
	var gridSize = parentScope.gridSize || {w: 250, h: 200};
	var maxPlaneHeight = parentScope.maxPlaneHeight;
	if(!maxPlaneHeight && parentScope.modelerSettings) {
		maxPlaneHeight = parentScope.modelerSettings.maxPlaneHeight;
	}
	$scope.currentWidth = gridSize.w || 250;
	$scope.currentDepth = gridSize.h || 200;
	$scope.currentHeight = maxPlaneHeight || 200;
	
	// Carica le immagini esistenti se presenti
	if($scope.$parent.backgroundImages){
		$scope.backgroundImages = angular.copy($scope.$parent.backgroundImages);
		$scope.imagePreviews = angular.copy($scope.$parent.imagePreviews) || {horizontal: null, vertical: null};
	}
	
	// Carica le impostazioni esistenti se presenti
	if($scope.$parent.imageSettings){
		$scope.imageSettings = angular.copy($scope.$parent.imageSettings);
		// Assicurati che le impostazioni di default siano presenti
		if(!$scope.imageSettings.horizontal){
			$scope.imageSettings.horizontal = {maintainAspectRatio: true, anchor: 'center', opacity: 50, scale: 100};
		}
		if(!$scope.imageSettings.vertical){
			$scope.imageSettings.vertical = {maintainAspectRatio: true, anchor: 'center', opacity: 50, scale: 100};
		}
		// Assicurati che i valori di default siano presenti
		if($scope.imageSettings.horizontal.maintainAspectRatio === undefined){
			$scope.imageSettings.horizontal.maintainAspectRatio = true;
		}
		if(!$scope.imageSettings.horizontal.anchor){
			$scope.imageSettings.horizontal.anchor = 'center';
		}
		if($scope.imageSettings.horizontal.opacity == null){
			$scope.imageSettings.horizontal.opacity = 50;
		}
		if($scope.imageSettings.horizontal.scale === undefined || $scope.imageSettings.horizontal.scale === null){
			$scope.imageSettings.horizontal.scale = 100;
		}
		if($scope.imageSettings.vertical.maintainAspectRatio === undefined){
			$scope.imageSettings.vertical.maintainAspectRatio = true;
		}
		if(!$scope.imageSettings.vertical.anchor){
			$scope.imageSettings.vertical.anchor = 'center';
		}
		if($scope.imageSettings.vertical.opacity == null){
			$scope.imageSettings.vertical.opacity = 50;
		}
		if($scope.imageSettings.vertical.scale === undefined || $scope.imageSettings.vertical.scale === null){
			$scope.imageSettings.vertical.scale = 100;
		}
		if($scope.imageSettings.vertical.maintainAspectRatio === undefined){
			$scope.imageSettings.vertical.maintainAspectRatio = true;
		}
		if(!$scope.imageSettings.vertical.anchor){
			$scope.imageSettings.vertical.anchor = 'center';
		}
	}
	
	function setupBackgroundScale(plane, current) {
		var control = {};
		var scaleFactor = 1;
		$scope.$watchGroup(['backgroundImages.' + plane, 'imageSettings.' + plane + '.maintainAspectRatio'], function(values) {
			var source = values[0];
			var settings = $scope.imageSettings[plane];
			var reference = source === parentScope.backgroundImages?.[plane] && settings.originalGridSize;
			function setFactor(factor) {
				scaleFactor = factor;
				control.value = Number((Number(settings.scale ?? 100) * factor).toFixed(2));
				control.min = Math.min(10, control.value);
				control.max = Math.max(200, control.value);
				control.ready = true;
			}
			control.ready = false;
			if(!reference || !current || (reference.w === current.w && reference.h === current.h)){
				setFactor(1);
			}else if(!values[1]){
				setFactor(Math.max(reference.w / current.w, reference.h / current.h));
			}else{
				var image = new Image();
				image.onload = function(){
					if(source !== $scope.backgroundImages[plane] || !$scope.imageSettings[plane].maintainAspectRatio) return;
					var aspect = image.naturalWidth / image.naturalHeight;
					$scope.$evalAsync(function(){
						setFactor(Math.min(reference.w / aspect, reference.h) / Math.min(current.w / aspect, current.h));
					});
				};
				image.src = source;
			}
		});
		control.update = function(){
			if(Number.isFinite(control.value) && control.value > 0) $scope.imageSettings[plane].scale = control.value / scaleFactor;
		};
		return control;
	}
	$scope.horizontalScaleControl = setupBackgroundScale('horizontal', parentScope.gridSize);
	var verticalSize = parentScope.maxHeightPlane?.size || {w: $scope.currentWidth, h: $scope.currentHeight};
	$scope.verticalScaleControl = setupBackgroundScale('vertical', verticalSize);

	// Gestisce la selezione del file
	$scope.handleFileSelect = function(event, plane) {
		// Assicurati che backgroundImages e imagePreviews siano inizializzati
		if(!$scope.backgroundImages) {
			$scope.backgroundImages = {
				horizontal: null,
				vertical: null
			};
		}
		if(!$scope.imagePreviews) {
			$scope.imagePreviews = {
				horizontal: null,
				vertical: null
			};
		}
		
		var target = event ? (event.target || event.currentTarget) : null;
		
		// Se non c'è target nell'evento, prova a trovare l'input direttamente
		if(!target) {
			var inputId = plane === 'horizontal' ? 'background-image-horizontal' : 'background-image-vertical';
			target = document.getElementById(inputId);
		}
		
		if(!target || !target.files || target.files.length === 0) {
			console.warn('handleFileSelect: nessun file selezionato per il piano', plane);
			return;
		}
		
		var file = target.files[0];
		if(!file) {
			console.warn('handleFileSelect: file non valido per il piano', plane);
			return;
		}
		
		if(!file.type || !file.type.match('image.*')) {
			console.warn('handleFileSelect: file non è un\'immagine', file.type);
			alert(ScholastiCADI18n.t("file.error.invalidImage"));
			// Reset dell'input per permettere di selezionare lo stesso file di nuovo
			target.value = '';
			return;
		}
		
		console.log('handleFileSelect: caricamento immagine per piano', plane, 'tipo:', file.type, 'dimensione:', file.size);
		
		var reader = new FileReader();
		reader.onload = function(e) {
			if(!e || !e.target || !e.target.result) {
				console.error('handleFileSelect: errore nel caricamento del file - risultato vuoto');
				target.value = '';
				return;
			}
			
			var dataUrl = e.target.result;
			console.log('handleFileSelect: FileReader completato, data URL length:', dataUrl.length);
			
			try {
				if(!$scope.$$phase && !$scope.$root.$$phase) {
					$scope.$apply(function() {
						$scope.backgroundImages[plane] = dataUrl;
						$scope.imagePreviews[plane] = dataUrl;
						console.log('handleFileSelect: immagine caricata con successo per il piano', plane);
					});
				} else {
					// Già in un digest cycle
					$scope.backgroundImages[plane] = dataUrl;
					$scope.imagePreviews[plane] = dataUrl;
					console.log('handleFileSelect: immagine caricata con successo per il piano (senza $apply)', plane);
				}
			} catch(err) {
				console.error('handleFileSelect: errore durante $apply:', err);
				target.value = '';
			}
		};
		
		reader.onerror = function(e) {
			console.error('handleFileSelect: errore durante la lettura del file:', e);
			alert(ScholastiCADI18n.t("file.error.imageLoadFailure"));
			target.value = '';
		};
		
		reader.onabort = function(e) {
			console.warn('handleFileSelect: caricamento file annullato');
			target.value = '';
		};
		
		try {
			reader.readAsDataURL(file);
		} catch(err) {
			console.error('handleFileSelect: errore durante readAsDataURL:', err);
			alert(ScholastiCADI18n.t("file.error.imageReadFailure"));
			target.value = '';
		}
	};
	
	// Verifica se esiste un'immagine per un piano
	$scope.hasBackgroundImage = function(plane) {
		return $scope.backgroundImages && $scope.backgroundImages[plane] !== null && $scope.backgroundImages[plane] !== undefined && $scope.backgroundImages[plane] !== '';
	};
	
	// Ottiene il preview dell'immagine
	$scope.getBackgroundImagePreview = function(plane) {
		return $scope.imagePreviews[plane];
	};
	
	// Funzioni helper per ottenere le dimensioni correnti (aggiornano le variabili nello scope)
	$scope.getCurrentWidth = function() {
		var parentScope = $scope.$parent || $rootScope;
		var gridSize = parentScope.gridSize || {w: 250, h: 200};
		$scope.currentWidth = gridSize.w || 250;
		return $scope.currentWidth;
	};
	
	$scope.getCurrentDepth = function() {
		var parentScope = $scope.$parent || $rootScope;
		var gridSize = parentScope.gridSize || {w: 250, h: 200};
		$scope.currentDepth = gridSize.h || 200;
		return $scope.currentDepth;
	};
	
	$scope.getCurrentHeight = function() {
		var parentScope = $scope.$parent || $rootScope;
		var maxPlaneHeight = parentScope.maxPlaneHeight;
		if(!maxPlaneHeight && parentScope.modelerSettings) {
			maxPlaneHeight = parentScope.modelerSettings.maxPlaneHeight;
		}
		$scope.currentHeight = maxPlaneHeight || 200;
		return $scope.currentHeight;
	};
	
	// Apre il modal delle impostazioni
	$scope.openPreferences = function() {
		// Chiudi il modal corrente
		$uibModalInstance.close();
		// Apri il modal delle preferenze dopo un breve delay per permettere la chiusura del modal corrente
		var parentScope = $scope.$parent || $rootScope;
		setTimeout(function() {
			if(parentScope && typeof parentScope.openPreferencesModal === 'function') {
				parentScope.openPreferencesModal();
			}
		}, 100);
		return false; // Previeni il comportamento di default del link
	};
	
	// Ottiene lo stile per il preview dell'immagine
	$scope.getPreviewStyle = function(plane) {
		if($scope.imagePreviews[plane]) {
			return {
				'background-image': 'url(' + $scope.imagePreviews[plane] + ')',
				'width': '100%',
				'height': '200px',
				'background-size': 'contain',
				'background-repeat': 'no-repeat',
				'background-position': 'center',
				'border': '1px solid #ddd',
				'padding': '5px'
			};
		}
		return {};
	};
	
	// Ottiene l'opacità per un piano (con fallback a 100)
	$scope.getOpacity = function(plane) {
		if($scope.imageSettings && $scope.imageSettings[plane] && $scope.imageSettings[plane].opacity !== undefined) {
			return $scope.imageSettings[plane].opacity;
		}
		return 100;
	};
	
	// Funzioni helper per ottenere l'opacità direttamente (per evitare problemi con le espressioni nel template)
	$scope.getHorizontalOpacity = function() {
		return ($scope.imageSettings && $scope.imageSettings.horizontal && $scope.imageSettings.horizontal.opacity !== undefined) ? $scope.imageSettings.horizontal.opacity : 50;
	};
	
	$scope.getVerticalOpacity = function() {
		return ($scope.imageSettings && $scope.imageSettings.vertical && $scope.imageSettings.vertical.opacity !== undefined) ? $scope.imageSettings.vertical.opacity : 50;
	};
	
	// Rimuove un'immagine di sfondo
	$scope.removeBackgroundImage = function(plane) {
		$scope.backgroundImages[plane] = null;
		$scope.imagePreviews[plane] = null;
		// Reset dell'input file
		var inputId = 'background-image-' + plane;
		var input = document.getElementById(inputId);
		if(input) {
			input.value = '';
		}
	};
	
	// Applica le immagini di sfondo ai piani
	$scope.applyBackgroundImages = function() {
		var parentScope = $scope.$parent;
		
		// Salva le immagini e le impostazioni nel parent scope
		if($scope.backgroundImages.horizontal && $scope.backgroundImages.horizontal !== parentScope.backgroundImages?.horizontal) {
			delete $scope.imageSettings.horizontal.originalGridSize;
		}
		if($scope.backgroundImages.vertical && $scope.backgroundImages.vertical !== parentScope.backgroundImages?.vertical) {
			$scope.imageSettings.vertical.originalGridSize = {w: verticalSize.w, h: verticalSize.h};
		}
		parentScope.backgroundImages = $scope.backgroundImages;
		parentScope.imagePreviews = $scope.imagePreviews;
		parentScope.imageSettings = $scope.imageSettings;
		
		console.log('Applicazione immagini di sfondo:', $scope.backgroundImages);
		console.log('Impostazioni immagini:', $scope.imageSettings);
		
		// Applica le texture ai piani
		if($scope.backgroundImages.horizontal && parentScope.plane2){
			console.log('Applico texture al piano orizzontale');
			var horizontalSettings = $scope.imageSettings && $scope.imageSettings.horizontal ? $scope.imageSettings.horizontal : {maintainAspectRatio: true};
			if(typeof window.applyTextureToHorizontalPlane === 'function'){
				window.applyTextureToHorizontalPlane(parentScope.plane2, $scope.backgroundImages.horizontal, parentScope.gridSize, parentScope, horizontalSettings);
			}
		} else if(!$scope.backgroundImages.horizontal && parentScope.plane2){
			// Rimuovi texture se non c'è immagine
			console.log('Rimuovo texture dal piano orizzontale');
			removeTextureFromPlane(parentScope.plane2);
			
			// Rimuovi anche il piano immagine se esiste
			window.removeBackgroundImagePlane(parentScope, 'imagePlane');
			
			// Ripristina opacità originale
			if(parentScope.plane2.material && parentScope.plane2.material._originalOpacity !== undefined){
				parentScope.plane2.material.opacity = parentScope.plane2.material._originalOpacity;
			} else {
				parentScope.plane2.material.opacity = 0.1;
			}
		}
		
		if($scope.backgroundImages.vertical && parentScope.maxHeightPlane){
			console.log('Applico texture al piano verticale');
			var verticalSettings = $scope.imageSettings && $scope.imageSettings.vertical ? $scope.imageSettings.vertical : {maintainAspectRatio: true};
			if(typeof window.applyTextureToVerticalPlane === 'function'){
				window.applyTextureToVerticalPlane(parentScope.maxHeightPlane, $scope.backgroundImages.vertical, parentScope, verticalSettings);
			}
		} else if(!$scope.backgroundImages.vertical && parentScope.maxHeightPlane){
			// Rimuovi texture se non c'è immagine
			console.log('Rimuovo texture dal piano verticale');
			removeTextureFromMaxHeightPlane(parentScope.maxHeightPlane);
			
			// Rimuovi anche il piano immagine verticale se esiste
			window.removeBackgroundImagePlane(parentScope, 'verticalImagePlane');
		}
		
		parentScope.render();
		
		// Notifica tutti i controller delle preview per aggiornare le immagini di sfondo
		$rootScope.$broadcast('backgroundImagesUpdated', {
			backgroundImages: $scope.backgroundImages,
			imageSettings: $scope.imageSettings
		});
		
		$uibModalInstance.close();
	};
	
	// Le funzioni applyTextureToHorizontalPlane e applyTextureToVerticalPlane 
	// sono ora definite globalmente fuori dal controller per essere accessibili ovunque
	
	// Funzione helper per rimuovere texture dal piano orizzontale
	function removeTextureFromPlane(planeMesh) {
		if(!planeMesh || !planeMesh.material) return;
		if(planeMesh.material.map){
			planeMesh.material.map.dispose();
			planeMesh.material.map = null;
			planeMesh.material.needsUpdate = true;
		}
	}
	
	// Funzione helper per rimuovere texture dal piano verticale
	function removeTextureFromMaxHeightPlane(maxHeightPlane) {
		if(!maxHeightPlane) return;
		for(var i = 0; i < maxHeightPlane.children.length; i++){
			if(maxHeightPlane.children[i].type === 'Mesh' && maxHeightPlane.children[i].geometry.type === 'PlaneBufferGeometry'){
				var planeMesh = maxHeightPlane.children[i];
				if(planeMesh.material && planeMesh.material.map){
					planeMesh.material.map.dispose();
					planeMesh.material.map = null;
					planeMesh.material.needsUpdate = true;
				}
				break;
			}
		}
	}
	
	$scope.cancel = function () {
    	$uibModalInstance.dismiss('cancel');
  	};
});

// Funzione helper globale per aggiungere immagini di sfondo alle preview 3D degli strumenti
// Può essere chiamata da qualsiasi controller dopo l'inizializzazione della scena 3D
window.applyBackgroundImagesToPreview = function(scope, gridHelper, maxHeightPlane, gridSize) {
	if(!scope || !scope.scene || !gridHelper) {
		console.log('applyBackgroundImagesToPreview: parametri mancanti');
			return;
		}
		
	// Ottieni le immagini di sfondo dal parent scope
	var parentScope = scope.$parent || scope.$root;
	if(!parentScope || !parentScope.backgroundImages) {
		return; // Nessuna immagine di sfondo configurata
	}
	
	var backgroundImages = parentScope.backgroundImages;
	var imageSettings = parentScope.imageSettings || {};
	
	// Rimuovi eventuali piani immagine esistenti
	if(scope.horizontalImagePlane) {
		scope.scene.remove(scope.horizontalImagePlane);
		if(scope.horizontalImagePlane.material && scope.horizontalImagePlane.material.map) {
			scope.horizontalImagePlane.material.map.dispose();
		}
		if(scope.horizontalImagePlane.geometry) {
			scope.horizontalImagePlane.geometry.dispose();
		}
		if(scope.horizontalImagePlane.material) {
			scope.horizontalImagePlane.material.dispose();
		}
		scope.horizontalImagePlane = null;
	}
	
	if(scope.verticalImagePlane) {
		scope.scene.remove(scope.verticalImagePlane);
		if(scope.verticalImagePlane.material && scope.verticalImagePlane.material.map) {
			scope.verticalImagePlane.material.map.dispose();
		}
		if(scope.verticalImagePlane.geometry) {
			scope.verticalImagePlane.geometry.dispose();
		}
		if(scope.verticalImagePlane.material) {
			scope.verticalImagePlane.material.dispose();
		}
		scope.verticalImagePlane = null;
	}
	
	// Applica immagine di sfondo orizzontale
	if(backgroundImages.horizontal) {
		var horizontalSettings = imageSettings.horizontal || {maintainAspectRatio: true};
		var horizontalPlaneSize = horizontalSettings.originalGridSize || parentScope.gridSize || gridSize || {w: 250, h: 200};
		var planeWidth = horizontalPlaneSize.w;
		var planeHeight = horizontalPlaneSize.h;
		
		var loader = new THREE.TextureLoader();
		loader.load(
			backgroundImages.horizontal,
			function(texture) {
				if (scope.previewIsActive && !scope.previewIsActive()) { texture.dispose(); return; }
				texture.generateMipmaps = false;
				texture.minFilter = THREE.LinearFilter;
				texture.magFilter = THREE.LinearFilter;
				texture.wrapS = THREE.ClampToEdgeWrapping;
				texture.wrapT = THREE.ClampToEdgeWrapping;
				
				var imgWidth = texture.image ? texture.image.width : planeWidth;
				var imgHeight = texture.image ? texture.image.height : planeHeight;
				
				var imagePlaneWidth, imagePlaneHeight;
				
				if(horizontalSettings.maintainAspectRatio) {
					var imgAspect = imgWidth / imgHeight;
					var planeAspect = planeWidth / planeHeight;
					
					if(imgAspect >= planeAspect) {
						imagePlaneWidth = planeWidth;
						imagePlaneHeight = planeWidth / imgAspect;
					} else {
						imagePlaneHeight = planeHeight;
						imagePlaneWidth = planeHeight * imgAspect;
					}
				} else {
					imagePlaneWidth = planeWidth;
					imagePlaneHeight = planeHeight;
				}
				
				// Applica la scala (default 100%)
				var scale = (horizontalSettings.scale !== undefined && horizontalSettings.scale !== null) ? horizontalSettings.scale : 100;
				imagePlaneWidth = imagePlaneWidth * (scale / 100);
				imagePlaneHeight = imagePlaneHeight * (scale / 100);
				
				var opacity = (horizontalSettings.opacity !== undefined ? horizontalSettings.opacity : 50) / 100;
				
				var imagePlaneGeometry = new THREE.PlaneBufferGeometry(imagePlaneWidth, imagePlaneHeight, 1, 1);
				var imagePlaneMaterial = new THREE.MeshLambertMaterial({
					map: texture,
					side: THREE.FrontSide,
					transparent: true,
					opacity: opacity,
					color: 0xffffff
				});
				
				var imagePlane = new THREE.Mesh(imagePlaneGeometry, imagePlaneMaterial);
				imagePlane.name = "backgroundImagePlanePreview";
				
				// Posiziona il piano sopra il gridHelper (piano orizzontale ruotato di 270°)
				imagePlane.rotation.x = -Math.PI / 2; // 270° = -90°
				imagePlane.rotation.y = 0;
				imagePlane.rotation.z = 0;
				imagePlane.position.set(0, 0.1, 0); // Solleva leggermente sopra il piano di lavoro
				
				// Applica allineamento
				var anchor = horizontalSettings.anchor || 'center';
				var offsetX = 0;
				var offsetZ = 0;
				
				if(anchor.includes('left')) {
					offsetX = -(planeWidth - imagePlaneWidth) / 2;
				} else if(anchor.includes('right')) {
					offsetX = (planeWidth - imagePlaneWidth) / 2;
				}
				
				if(anchor.includes('top')) {
					offsetZ = -(planeHeight - imagePlaneHeight) / 2;
				} else if(anchor.includes('bottom')) {
					offsetZ = (planeHeight - imagePlaneHeight) / 2;
				}
				
				imagePlane.position.x += offsetX;
				imagePlane.position.z += offsetZ;
				
				scope.scene.add(imagePlane);
				scope.horizontalImagePlane = imagePlane;
				// Salva l'opacità originale per poterla ripristinare
				if(!scope.horizontalImagePlane._originalOpacity) {
					scope.horizontalImagePlane._originalOpacity = opacity;
				}
				
				// Assicurati che il piano sia nella scena (potrebbe essere stato rimosso da removeAllMeshes)
				var isInScene = false;
				if(scope.scene) {
					for(var i = 0; i < scope.scene.children.length; i++) {
						if(scope.scene.children[i] === imagePlane) {
							isInScene = true;
							break;
						}
					}
					if(!isInScene) {
						scope.scene.add(imagePlane);
					}
				}
				
				if(scope.render) {
					scope.render();
				}
			},
			function(xhr) {
				console.log('Caricamento texture orizzontale:', (xhr.loaded / xhr.total * 100) + '%');
			},
			function(error) {
				console.error('Errore nel caricamento della texture orizzontale:', error);
			}
		);
	}
	
	// Applica immagine di sfondo verticale
	if(backgroundImages.vertical && maxHeightPlane) {
		var verticalSettings = imageSettings.vertical || {maintainAspectRatio: true};
		
		// Trova il piano interno del maxHeightPlane
		var planeMesh = null;
		for(var i = 0; i < maxHeightPlane.children.length; i++) {
			if(maxHeightPlane.children[i].type === 'Mesh' && maxHeightPlane.children[i].geometry.type === 'PlaneBufferGeometry') {
				planeMesh = maxHeightPlane.children[i];
				break;
			}
		}
		
		if(planeMesh) {
			var referenceSize = verticalSettings.originalGridSize || maxHeightPlane.size || {w: 250, h: 200};
			var planeWidth = referenceSize.w;
			var planeHeight = referenceSize.h;
		
		var loader = new THREE.TextureLoader();
		loader.load(
				backgroundImages.vertical,
			function(texture) {
				if (scope.previewIsActive && !scope.previewIsActive()) { texture.dispose(); return; }
				texture.generateMipmaps = false;
				texture.minFilter = THREE.LinearFilter;
				texture.magFilter = THREE.LinearFilter;
				texture.wrapS = THREE.ClampToEdgeWrapping;
				texture.wrapT = THREE.ClampToEdgeWrapping;
				
				var imgWidth = texture.image ? texture.image.width : planeWidth;
				var imgHeight = texture.image ? texture.image.height : planeHeight;
				
				var imagePlaneWidth, imagePlaneHeight;
				
					if(verticalSettings.maintainAspectRatio) {
					var imgAspect = imgWidth / imgHeight;
					var planeAspect = planeWidth / planeHeight;
					
						if(imgAspect >= planeAspect) {
						imagePlaneWidth = planeWidth;
						imagePlaneHeight = planeWidth / imgAspect;
					} else {
						imagePlaneHeight = planeHeight;
						imagePlaneWidth = planeHeight * imgAspect;
					}
				} else {
					imagePlaneWidth = planeWidth;
					imagePlaneHeight = planeHeight;
				}
				
				// Applica la scala (default 100%)
				var scale = (verticalSettings.scale !== undefined && verticalSettings.scale !== null) ? verticalSettings.scale : 100;
				imagePlaneWidth = imagePlaneWidth * (scale / 100);
				imagePlaneHeight = imagePlaneHeight * (scale / 100);
				
					var opacity = (verticalSettings.opacity !== undefined ? verticalSettings.opacity : 50) / 100;
				
				var imagePlaneGeometry = new THREE.PlaneBufferGeometry(imagePlaneWidth, imagePlaneHeight, 1, 1);
				var imagePlaneMaterial = new THREE.MeshLambertMaterial({
					map: texture,
					side: THREE.DoubleSide,
					transparent: true,
					opacity: opacity,
					color: 0xffffff
				});
				
				var imagePlane = new THREE.Mesh(imagePlaneGeometry, imagePlaneMaterial);
					imagePlane.name = "backgroundImagePlaneVerticalPreview";
				
					// Posiziona il piano davanti al maxHeightPlane
				imagePlane.rotation.x = planeMesh.rotation.x;
				imagePlane.rotation.y = planeMesh.rotation.y;
				imagePlane.rotation.z = planeMesh.rotation.z;
				imagePlane.position.copy(maxHeightPlane.position);
				
					// Applica allineamento
					var anchor = verticalSettings.anchor || 'center';
				var offsetX = 0;
				var offsetY = 0;
				
					if(anchor.includes('left')) {
					offsetX = -(planeWidth - imagePlaneWidth) / 2;
					} else if(anchor.includes('right')) {
					offsetX = (planeWidth - imagePlaneWidth) / 2;
				}
				
					if(anchor.includes('top')) {
					offsetY = (planeHeight - imagePlaneHeight) / 2;
					} else if(anchor.includes('bottom')) {
					offsetY = -(planeHeight - imagePlaneHeight) / 2;
				}
				
				imagePlane.position.x += offsetX;
				imagePlane.position.y += offsetY;
					imagePlane.position.z += 0.1; // Sposta leggermente davanti
					
					scope.scene.add(imagePlane);
					scope.verticalImagePlane = imagePlane;
					// Salva l'opacità originale per poterla ripristinare
					if(!scope.verticalImagePlane._originalOpacity) {
						scope.verticalImagePlane._originalOpacity = opacity;
					}
					
					// Assicurati che il piano sia nella scena (potrebbe essere stato rimosso da removeAllMeshes)
					var isInScene = false;
					if(scope.scene) {
						for(var i = 0; i < scope.scene.children.length; i++) {
							if(scope.scene.children[i] === imagePlane) {
								isInScene = true;
								break;
							}
						}
						if(!isInScene) {
							scope.scene.add(imagePlane);
						}
					}
					
					if(scope.render) {
						scope.render();
				}
			},
			function(xhr) {
					console.log('Caricamento texture verticale:', (xhr.loaded / xhr.total * 100) + '%');
			},
			function(error) {
					console.error('Errore nel caricamento della texture verticale:', error);
				}
			);
		}
	}
};

// Cache per le immagini caricate (evita ricaricamenti multipli)
window._backgroundImageCache = window._backgroundImageCache || {};

// Funzione helper per disegnare l'immagine di sfondo orizzontale nel canvas 2D
// Usata in freehand e spline per mostrare l'immagine di sfondo nell'area di disegno
window.drawBackgroundImageOnCanvas2D = function(context, helpers, parentScope, gridSize, backgroundVisible, redrawCallback) {
	if(!context || !helpers || !parentScope) return;
	
	// Se il background è nascosto, non disegnare
	if(backgroundVisible === false) return;
	
	// Controlla se c'è un'immagine di sfondo orizzontale
	if(!parentScope.backgroundImages || !parentScope.backgroundImages.horizontal) {
		return;
	}
	
	var imageSettings = parentScope.imageSettings || {};
	var horizontalSettings = imageSettings.horizontal || {maintainAspectRatio: true};
	var referenceSize = horizontalSettings.originalGridSize || gridSize || {w: 250, h: 200};
	var planeWidth = referenceSize.w;
	var planeHeight = referenceSize.h;
	
	// Converti da mm a cm per le coordinate mondo
	var planeWidth_cm = planeWidth / 10;
	var planeHeight_cm = planeHeight / 10;
	
	// Carica l'immagine (usa cache se disponibile)
	var imageUrl = parentScope.backgroundImages.horizontal;
	var img = window._backgroundImageCache[imageUrl];
	
	var drawImage = function(img) {
		// Calcola le dimensioni dell'immagine nel piano di lavoro (in cm)
		var imgWidth = img.width;
		var imgHeight = img.height;
		var imgAspect = imgWidth / imgHeight;
		var planeAspect = planeWidth / planeHeight;
		
		var imagePlaneWidth_cm, imagePlaneHeight_cm;
		
		if(horizontalSettings.maintainAspectRatio) {
			if(imgAspect >= planeAspect) {
				// L'immagine è più larga -> la larghezza riempie
				imagePlaneWidth_cm = planeWidth_cm;
				imagePlaneHeight_cm = planeWidth_cm / imgAspect;
			} else {
				// L'immagine è più alta -> l'altezza riempie
				imagePlaneHeight_cm = planeHeight_cm;
				imagePlaneWidth_cm = planeHeight_cm * imgAspect;
			}
		} else {
			// Non mantenere le proporzioni: l'immagine riempie completamente il piano
			imagePlaneWidth_cm = planeWidth_cm;
			imagePlaneHeight_cm = planeHeight_cm;
		}
		
		// Applica la scala (default 100%)
		var scale = (horizontalSettings.scale !== undefined && horizontalSettings.scale !== null) ? horizontalSettings.scale : 100;
		imagePlaneWidth_cm = imagePlaneWidth_cm * (scale / 100);
		imagePlaneHeight_cm = imagePlaneHeight_cm * (scale / 100);
		
		// Calcola la posizione dell'immagine in coordinate mondo (cm)
		// Il piano di lavoro va da -planeWidth_cm/2 a +planeWidth_cm/2 su X
		// e da -planeHeight_cm/2 (alto) a +planeHeight_cm/2 (basso) su Y
		// NOTA: Nel sistema mondo, Y negativo = alto, Y positivo = basso
		var anchor = horizontalSettings.anchor || 'center';
		var offsetX_cm = 0;
		var offsetY_cm = 0;
		
		if(anchor.includes('left')) {
			offsetX_cm = -(planeWidth_cm - imagePlaneWidth_cm) / 2;
		} else if(anchor.includes('right')) {
			offsetX_cm = (planeWidth_cm - imagePlaneWidth_cm) / 2;
		}
		
		if(anchor.includes('top')) {
			// Top = Y negativo (verso l'alto nel canvas)
			offsetY_cm = -(planeHeight_cm - imagePlaneHeight_cm) / 2;
		} else if(anchor.includes('bottom')) {
			// Bottom = Y positivo (verso il basso nel canvas)
			offsetY_cm = (planeHeight_cm - imagePlaneHeight_cm) / 2;
		}
		
		// Converti le coordinate mondo in coordinate schermo
		// topLeft: angolo superiore sinistro (Y negativo = alto)
		var topLeft = helpers.worldToScreen(offsetX_cm - imagePlaneWidth_cm/2, offsetY_cm - imagePlaneHeight_cm/2);
		var topRight = helpers.worldToScreen(offsetX_cm + imagePlaneWidth_cm/2, offsetY_cm - imagePlaneHeight_cm/2);
		// bottomLeft: angolo inferiore sinistro (Y positivo = basso)
		var bottomLeft = helpers.worldToScreen(offsetX_cm - imagePlaneWidth_cm/2, offsetY_cm + imagePlaneHeight_cm/2);
		
		// Salva il contesto PRIMA di modificare l'opacità
		context.save();
		
		// Applica opacità solo all'immagine di sfondo
		var opacity = (horizontalSettings.opacity !== undefined ? horizontalSettings.opacity : 50) / 100;
		context.globalAlpha = opacity;
		
		// Disegna l'immagine usando drawImage
		// Calcola la posizione e le dimensioni in pixel
		var screenWidth = Math.abs(topRight.x - topLeft.x);
		var screenHeight = Math.abs(bottomLeft.y - topLeft.y);
		var screenX = topLeft.x;
		var screenY = topLeft.y;
		
		context.drawImage(img, screenX, screenY, screenWidth, screenHeight);
		
		// Ripristina il contesto (ripristina anche globalAlpha a 1.0)
		context.restore();
	};
	
	if(img && img.complete && img.naturalWidth > 0) {
		// Immagine già caricata, disegna immediatamente
		drawImage(img);
	} else {
		// Carica l'immagine
		img = new Image();
		img.onload = function() {
			// Salva in cache
			window._backgroundImageCache[imageUrl] = img;
			drawImage(img);
			// Richiama il redraw se disponibile
			if(redrawCallback && typeof redrawCallback === 'function') {
				redrawCallback();
			}
		};
		img.onerror = function() {
			console.error('Errore nel caricamento dell\'immagine di sfondo per il canvas 2D');
		};
		img.src = imageUrl;
	}
};

// Funzione per disegnare l'immagine di sfondo verticale sul canvas 2D
// Per il piano verticale (xz): X mondo -> X schermo, Z mondo -> Y schermo
window.drawVerticalBackgroundImageOnCanvas2D = function(context, helpers, parentScope, gridSize, backgroundVisible, redrawCallback) {
	if(!context || !helpers || !parentScope) return;
	
	// Se il background è nascosto, non disegnare
	if(backgroundVisible === false) return;
	
	// Controlla se c'è un'immagine di sfondo verticale
	if(!parentScope.backgroundImages || !parentScope.backgroundImages.vertical) {
		return;
	}
	
	var imageSettings = parentScope.imageSettings || {};
	var verticalSettings = imageSettings.vertical || {maintainAspectRatio: true};
	// Per il piano verticale: w = larghezza (X), h = altezza verticale (Z)
	var referenceSize = verticalSettings.originalGridSize || gridSize || {w: 250, h: 200};
	var planeWidth = referenceSize.w;
	var planeHeight = referenceSize.h;
	
	// Converti da mm a cm per le coordinate mondo
	var planeWidth_cm = planeWidth / 10;
	var planeHeight_cm = planeHeight / 10;
	
	// Carica l'immagine (usa cache se disponibile)
	var imageUrl = parentScope.backgroundImages.vertical;
	if(!window._backgroundImageCache) {
		window._backgroundImageCache = {};
	}
	var img = window._backgroundImageCache[imageUrl];
	
	var drawImage = function(img) {
		// Calcola le dimensioni dell'immagine nel piano di lavoro (in cm)
		var imgWidth = img.width;
		var imgHeight = img.height;
		var imgAspect = imgWidth / imgHeight;
		var planeAspect = planeWidth / planeHeight;
		
		var imagePlaneWidth_cm, imagePlaneHeight_cm;
		
		if(verticalSettings.maintainAspectRatio) {
			if(imgAspect >= planeAspect) {
				// L'immagine è più larga -> la larghezza riempie
				imagePlaneWidth_cm = planeWidth_cm;
				imagePlaneHeight_cm = planeWidth_cm / imgAspect;
			} else {
				// L'immagine è più alta -> l'altezza riempie
				imagePlaneHeight_cm = planeHeight_cm;
				imagePlaneWidth_cm = planeHeight_cm * imgAspect;
			}
		} else {
			// Non mantenere le proporzioni: l'immagine riempie completamente il piano
			imagePlaneWidth_cm = planeWidth_cm;
			imagePlaneHeight_cm = planeHeight_cm;
		}
		
		// Applica la scala (default 100%)
		var scale = (verticalSettings.scale !== undefined && verticalSettings.scale !== null) ? verticalSettings.scale : 100;
		imagePlaneWidth_cm = imagePlaneWidth_cm * (scale / 100);
		imagePlaneHeight_cm = imagePlaneHeight_cm * (scale / 100);
		
		// Calcola la posizione dell'immagine in coordinate mondo (cm)
		// Per il piano verticale: X = larghezza, Y (schermo) = Z (mondo) = altezza verticale
		// Il piano va da -planeWidth_cm/2 a +planeWidth_cm/2 su X
		// e da -planeHeight_cm/2 (alto) a +planeHeight_cm/2 (basso) su Z (che diventa Y nello schermo)
		var anchor = verticalSettings.anchor || 'center';
		var offsetX_cm = 0;
		var offsetZ_cm = 0; // Z nel mondo, diventa Y nello schermo
		
		if(anchor.includes('left')) {
			offsetX_cm = -(planeWidth_cm - imagePlaneWidth_cm) / 2;
		} else if(anchor.includes('right')) {
			offsetX_cm = (planeWidth_cm - imagePlaneWidth_cm) / 2;
		}
		
		if(anchor.includes('top')) {
			// Top = Z negativo (verso l'alto nel canvas)
			offsetZ_cm = -(planeHeight_cm - imagePlaneHeight_cm) / 2;
		} else if(anchor.includes('bottom')) {
			// Bottom = Z positivo (verso il basso nel canvas)
			offsetZ_cm = (planeHeight_cm - imagePlaneHeight_cm) / 2;
		}
		
		// Converti le coordinate mondo in coordinate schermo
		// Per il piano verticale: X mondo -> X schermo, Z mondo -> Y schermo
		// topLeft: angolo superiore sinistro (Z negativo = alto)
		var topLeft = helpers.worldToScreen(offsetX_cm - imagePlaneWidth_cm/2, offsetZ_cm - imagePlaneHeight_cm/2);
		var topRight = helpers.worldToScreen(offsetX_cm + imagePlaneWidth_cm/2, offsetZ_cm - imagePlaneHeight_cm/2);
		// bottomLeft: angolo inferiore sinistro (Z positivo = basso)
		var bottomLeft = helpers.worldToScreen(offsetX_cm - imagePlaneWidth_cm/2, offsetZ_cm + imagePlaneHeight_cm/2);
		
		// Salva il contesto PRIMA di modificare l'opacità
		context.save();
		
		// Applica opacità solo all'immagine di sfondo
		var opacity = (verticalSettings.opacity !== undefined ? verticalSettings.opacity : 50) / 100;
		context.globalAlpha = opacity;
		
		// Disegna l'immagine usando drawImage
		// Calcola la posizione e le dimensioni in pixel
		var screenWidth = Math.abs(topRight.x - topLeft.x);
		var screenHeight = Math.abs(bottomLeft.y - topLeft.y);
		var screenX = topLeft.x;
		var screenY = topLeft.y;
		
		context.drawImage(img, screenX, screenY, screenWidth, screenHeight);
		
		// Ripristina il contesto (ripristina anche globalAlpha a 1.0)
		context.restore();
	};
	
	if(img && img.complete && img.naturalWidth > 0) {
		// Immagine già caricata, disegna immediatamente
		drawImage(img);
	} else {
		// Carica l'immagine
		img = new Image();
		img.onload = function() {
			// Salva in cache
			window._backgroundImageCache[imageUrl] = img;
			drawImage(img);
			// Richiama il redraw se disponibile
			if(redrawCallback && typeof redrawCallback === 'function') {
				redrawCallback();
			}
		};
		img.onerror = function() {
			console.error('Errore nel caricamento dell\'immagine di sfondo verticale per il canvas 2D');
		};
		img.src = imageUrl;
	}
};

// Controller modale Condividi URL
sugarcadApp.controller('shareUrlModalController', function ($scope, $uibModalInstance, $timeout) {
	'use strict';
	
	// Stato modale
	$scope.shareUrl = null;
	$scope.shareUrlLoading = false;
	$scope.shareUrlGenerating = false;
	$scope.shareUrlError = null;
	var shareExpiryKeys = {
		'1month': 'share.expiry.oneMonth',
		'1week': 'share.expiry.oneWeek',
		'1day': 'share.expiry.oneDay',
		'1hour': 'share.expiry.oneHour'
	};
	var shareErrorKeys = {
		SHARE_SYSTEM_UNAVAILABLE: 'share.error.systemUnavailable',
		SHARE_NOT_UNLOCKED: 'share.error.notUnlocked'
	};
	function refreshShareExpiryOptions(){
		$scope.shareExpiryOptions = [
			{ value: '1month', label: ScholastiCADI18n.t('share.expiry.oneMonthMax') },
			{ value: '1week', label: ScholastiCADI18n.t('share.expiry.oneWeek') },
			{ value: '1day', label: ScholastiCADI18n.t('share.expiry.oneDay') },
			{ value: '1hour', label: ScholastiCADI18n.t('share.expiry.oneHour') }
		];
	}
	function shareApplicationError(code){
		var error = new Error(code);
		error.code = code;
		return error;
	}
	function shareErrorMessage(error){
		if(error && error.code && shareErrorKeys[error.code]){
			return ScholastiCADI18n.t(shareErrorKeys[error.code]);
		}
		return (error && error.message) || ScholastiCADI18n.t('share.error.generationFailed');
	}
	refreshShareExpiryOptions();
	$scope.shareExpiry = '1month';
	$scope.generatedShareExpiry = null;

	$scope.getShareExpiryLabel = function(value){
		return ScholastiCADI18n.t(shareExpiryKeys[value] || shareExpiryKeys['1month']);
	};
	var unsubscribeShareLocale = ScholastiCADI18n.onLocaleChanged(refreshShareExpiryOptions);
	$scope.$on('$destroy', unsubscribeShareLocale);
	
	/**
	 * Genera link condivisibile
	 */
	$scope.generateShareUrl = function() {
		$scope.shareUrlGenerating = true;
		$scope.shareUrlLoading = true;
		$scope.shareUrlError = null;
		
		// Usa $timeout per evitare problemi con $apply già in corso
		$timeout(function() {
			(async function() {
				try {
					// Verifica che le funzioni siano disponibili
					if (typeof window.exportAsShareableLink !== 'function') {
						throw shareApplicationError('SHARE_SYSTEM_UNAVAILABLE');
					}
					
					// Genera link
					var shareSessionPassword = ($scope.shareAccess && $scope.shareAccess.sessionPassword)
						? $scope.shareAccess.sessionPassword
						: '';
					if(!shareSessionPassword){
						throw shareApplicationError('SHARE_NOT_UNLOCKED');
					}
					var url = await window.exportAsShareableLink(
						$scope,
						$scope.getMeshesForSave ? $scope.getMeshesForSave.bind($scope) : function() { return []; },
						$scope.backgroundImages || null,
						$scope.imageSettings || null,
						$scope.shareExpiry,
						shareSessionPassword
					);
					
					// Aggiorna scope in modo sicuro
					$timeout(function() {
						$scope.shareUrl = url;
						$scope.generatedShareExpiry = $scope.shareExpiry;
						$scope.shareUrlLoading = false;
						$scope.shareUrlGenerating = false;
						
						// Copia automaticamente negli appunti
						$timeout(function() {
							$scope.copyShareUrl();
						}, 100);
					}, 0);
					
				} catch (error) {
					console.error('Errore generazione link:', error);
					if(
						error &&
						typeof error.message === "string" &&
						error.message.toLowerCase().indexOf("password non valida") !== -1 &&
						$scope.shareAccess
					){
						$scope.shareAccess.unlocked = false;
						$scope.shareAccess.sessionPassword = "";
						$scope.$broadcast("$$rebind::"+"mainBurp");
					}
					$timeout(function() {
						$scope.shareUrlError = shareErrorMessage(error);
						$scope.shareUrlLoading = false;
						$scope.shareUrlGenerating = false;
					}, 0);
				}
			})();
		}, 0);
	};
	
	/**
	 * Copia link negli appunti
	 */
	$scope.copyShareUrl = function() {
		if (!$scope.shareUrl) {
			return;
		}
		
		var input = document.getElementById('shareUrlInput');
		if (input) {
			input.select();
			input.setSelectionRange(0, 99999); // Per mobile
			
			try {
				document.execCommand('copy');
				if (typeof toastr !== 'undefined') {
					toastr.success(ScholastiCADI18n.t("share.copySuccess"), ScholastiCADI18n.t("share.copySuccessTitle"));
				}
			} catch (err) {
				// Fallback: usa clipboard API
				if (navigator.clipboard && navigator.clipboard.writeText) {
					navigator.clipboard.writeText($scope.shareUrl).then(function() {
						if (typeof toastr !== 'undefined') {
							toastr.success(ScholastiCADI18n.t("share.copySuccess"), ScholastiCADI18n.t("share.copySuccessTitle"));
						}
					}).catch(function() {
						console.error('Errore copia link');
					});
				}
			}
		}
	};
	
	/**
	 * Chiudi modale
	 */
	$scope.cancel = function() {
		$uibModalInstance.dismiss('cancel');
	};
});
