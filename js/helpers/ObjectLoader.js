/**
 * @author mrdoob / http://mrdoob.com/
 */

THREE.ObjectLoader = function ( manager ) {

	this.manager = ( manager !== undefined ) ? manager : THREE.DefaultLoadingManager;
	this.texturePath = '';

};

var scholastiCADFinalLoadedGeometries = new WeakSet();

function hasSerializedMeshData( data ) {
	return data && Array.isArray( data.vertices ) && data.vertices.length > 0 &&
		Array.isArray( data.faces ) && data.faces.length > 0;
}

// A union keeps the mesh it was computed with in two forms, with the same numbers: customGeometryAttributes
// and the compact one of three.js. Either is enough. With neither, an empty solid would take the place of the lost one.
function savedUnionMesh( record, geometryLoader ) {
	if ( record.customGeometryAttributes ) return record.customGeometryAttributes;
	if ( ! record.data ) throw new Error( 'A union without its mesh: ' + record.uuid );
	return geometryLoader.parse( record.data, undefined, true ).geometry;
}

THREE.ObjectLoader.isFinalLoadedGeometry = function ( geometry ) {
	return scholastiCADFinalLoadedGeometries.has( geometry );
};

THREE.ObjectLoader.isDrawingMesh = function ( geometry ) {
	return geometry && ( geometry.type === 'LatheGeometry' || geometry.type === 'FreehandGeometry' ||
		( geometry.type === 'Geometry' && geometry.latheRecipe ) );
};

THREE.ObjectLoader.isFinalDrawingRecord = function ( record ) {
	return THREE.ObjectLoader.isDrawingMesh( record ) &&
		record.modifierGeometryRepresentation === 'final' && hasSerializedMeshData( record.data );
};

THREE.ObjectLoader.isFinalLoadedDrawingMesh = function ( geometry ) {
	return THREE.ObjectLoader.isDrawingMesh( geometry ) && THREE.ObjectLoader.isFinalLoadedGeometry( geometry );
};

THREE.ObjectLoader.writeFinalDrawingMesh = function ( record, geometry ) {
	if ( !record || !THREE.ObjectLoader.isDrawingMesh( geometry ) ) return;
	// Geometry.toJSON normally emits the recipe when parameters exist.
	// Serialize a neutral copy through the same indexed mesh codec.
	record.data = THREE.Geometry.prototype.toJSON.call( new THREE.Geometry().copy( geometry ) ).data;
	record.modifierGeometryRepresentation = 'final';
	if ( geometry.latheRecipe ) record.latheRecipe = geometry.latheRecipe;
	if ( geometry.latheSource ) record.latheSource = JSON.parse( JSON.stringify( geometry.latheSource ) );
	if ( geometry.freehandRecipe ) record.freehandRecipe = JSON.parse( JSON.stringify( geometry.freehandRecipe ) );
};

function restoreFinalDrawingMesh( geometry, record ) {
	Object.setPrototypeOf( geometry, THREE[ record.type ].prototype );
	geometry.type = record.type;
	if ( record.latheSource ) geometry.latheSource = JSON.parse( JSON.stringify( record.latheSource ) );
	if ( record.type === 'LatheGeometry' ) {
		geometry.parameters = {
			points: record.points.map( function ( point ) { return new THREE.Vector2( point.x, point.y ); } ),
			segments: record.segments, phiStart: record.phiStart, phiLength: record.phiLength
		};
		geometry.slicesSources = record.slicesSources;
	} else if ( record.type === 'FreehandGeometry' ) {
		if ( record.freehandRecipe ) geometry.freehandRecipe = JSON.parse( JSON.stringify( record.freehandRecipe ) );
		geometry.curvePoints = JSON.parse( record.curvePoints );
		geometry.curvePoints.forEach( function ( curve ) {
			curve.points = curve.points.map( function ( point ) { return new THREE.Vector3( point.x, point.y, point.z ); } );
		} );
		var path = new THREE.CatmullRomCurve3();
		if ( record.path && Array.isArray( record.path.points ) ) {
			// SPJ cleaning can emit Vector3 objects instead of Curve.toJSON arrays.
			path.fromJSON( Object.assign( {}, record.path, {
				points: record.path.points.map( function ( point ) {
					return Array.isArray( point ) ? point : [ point.x, point.y, point.z ];
				} )
			} ) );
		}
		geometry.parameters = {
			path: path,
			segments: record.segments, radius: record.radius, radialSegments: record.radialSegments,
			closed: record.closed, taper: record.taper
		};
	} else {
		geometry.latheRecipe = JSON.parse( JSON.stringify( record.latheRecipe ) );
		geometry._handDrawnLathe = true;
	}
	return geometry;
}

THREE.ObjectLoader.hasSerializedVertexGeometry = function ( geometry ) {
	return geometry && ( geometry.type === 'Geometry' || geometry.type === 'ImportedGeometry' ||
		geometry.type === 'BlocklyGeometry' ) && hasSerializedMeshData( geometry.data );
};

// Legacy spline records contain baked vertices even without a final marker.
THREE.ObjectLoader.isSerializedSplineMesh = function ( geometry, points ) {
	return geometry && geometry.type === 'Geometry' &&
		Array.isArray( points ) && points.length >= 2 && hasSerializedMeshData( geometry.data );
};

THREE.ObjectLoader.findFinalSplineGeometry = function ( json ) {
	var node = json.object;
	if ( !node || !Array.isArray( json.geometries ) ) return;
	var points = json.splineVertices || node.splineVertices;
	return json.geometries.find( function ( geometry ) {
		return geometry.uuid === node.geometry && THREE.ObjectLoader.isSerializedSplineMesh( geometry, points );
	} );
};

Object.assign( THREE.ObjectLoader.prototype, {
	
	computeExtrudeParams : function(shapeSources,directionSources,drawAreaSizes,curveType){
	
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
			
			// Controlla che path[0] e path[1] esistano e siano array con abbastanza elementi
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
		
		// Se pathPoints è vuoto, crea un path di default con un punto
		if(pathPoints.length === 0){
			pathPoints.push(new THREE.Vector2(0, 0));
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
			steps			: 100,
			extrudePath		: curve,
			bevelEnabled	: false,
			curveSegments : 50
		};
		
		return {
			shape : shape,
			extrudeSettings : extrudeSettings
		}
	},
	
	load: function ( url, onLoad, onProgress, onError ) {

		if ( this.texturePath === '' ) {

			this.texturePath = url.substring( 0, url.lastIndexOf( '/' ) + 1 );

		}

		var scope = this;

		var loader = new THREE.XHRLoader( scope.manager );
		loader.load( url, function ( text ) {

			scope.parse( JSON.parse( text ), onLoad );

		}, onProgress, onError );

	},

	setTexturePath: function ( value ) {

		this.texturePath = value;

	},

	setCrossOrigin: function ( value ) {

		this.crossOrigin = value;

	},

	parse: function ( json, options, onLoad ) {
		if(typeof options === "function"){
			onLoad = options;
			options = {};
		}else{
			options = options || {};
		}
		if(typeof onLoad !== "function"){
			onLoad = undefined;
		}

		var splineGeometryIds = new Set();
		function collectSplineGeometryIds( node ) {
			if ( Array.isArray( node.splineVertices ) && node.splineVertices.length >= 2 ) {
				splineGeometryIds.add( node.geometry );
			}
			( node.children || [] ).forEach( collectSplineGeometryIds );
		}
		if ( json.object ) collectSplineGeometryIds( json.object );
		var finalSpline = THREE.ObjectLoader.findFinalSplineGeometry( json );
		if ( finalSpline ) splineGeometryIds.add( finalSpline.uuid );
		options = Object.assign( {}, options, { splineGeometryIds: splineGeometryIds } );
		var geometries = this.parseGeometries( json.geometries, options );

		var images = this.parseImages( json.images, function () {

			if ( onLoad !== undefined ) onLoad( object );

		} );

		var textures  = this.parseTextures( json.textures, images );
		var materials = this.parseMaterials( json.materials, textures );

		var object = this.parseObject( json.object, geometries, materials );

		if ( json.animations ) {

			object.animations = this.parseAnimations( json.animations );

		}

		if ( json.images === undefined || json.images.length === 0 ) {

			if ( onLoad !== undefined ) onLoad( object );

		}
		
		return object;

	},

	parseGeometries: function ( json, options ) {
		options = options || {};

		var geometries = {};

		if ( json !== undefined ) {

			var geometryLoader = new THREE.JSONLoader();
			var bufferGeometryLoader = new THREE.BufferGeometryLoader();

			for ( var i = 0, l = json.length; i < l; i ++ ) {
				
				// Empty again at every record: one that makes no solid would take the one before.
				var geometry = undefined;
				var finalGeometry = false;
				var data = json[ i ];
				if (THREE.SimpleSetSquareGeometry && THREE.ScholastiCADDecodeSetSquareRecipe) {
					data = THREE.ScholastiCADDecodeSetSquareRecipe(data);
				}
				// Validate before constructing a preview; never demote an exact record.
				var exactAuthority = null;
				if(Object.prototype.hasOwnProperty.call(data, 'exactAuthority') || Object.prototype.hasOwnProperty.call(data, 'exactRenderProxy')){
					if(typeof ScholastiCADGeometryAuthority === 'undefined'){
						var authorityError = new Error('Exact authority support is unavailable.');
						authorityError.code = 'EXACT_AUTHORITY_UNAVAILABLE';
						throw authorityError;
					}
					exactAuthority = ScholastiCADGeometryAuthority.readRecord(data);
				}
				

				var historyGeometry = !exactAuthority && options.restoreHistoryGeometry && options.restoreHistoryGeometry(data.uuid);
				if(historyGeometry){
					geometry = historyGeometry;
					finalGeometry = true;
				}else if(!exactAuthority && THREE.ObjectLoader.isFinalDrawingRecord(data)){
					geometry = restoreFinalDrawingMesh(geometryLoader.parse(data.data, this.texturePath).geometry, data);
					finalGeometry = true;
				}else if(exactAuthority && data.exactRenderProxy === 1){
					if(!THREE.ScholastiCADExactGeometryProxy){
						var proxyError = new Error('Exact render adapter unavailable.');proxyError.code='EXACT_RENDER_UNAVAILABLE';throw proxyError;
					}
					geometry = THREE.ScholastiCADExactGeometryProxy.createGeometry(exactAuthority);
				}else switch ( data.type ) {

					case 'PlaneGeometry':
					case 'PlaneBufferGeometry':

						geometry = new THREE[ data.type ](
							data.width,
							data.height,
							data.widthSegments,
							data.heightSegments
						);

						break;

					case 'BoxGeometry':
					case 'BoxBufferGeometry':
					case 'RoofGeometry':
					case 'CubeGeometry': // backwards compatible
						geometry = new THREE[ data.type ](
							data.width,
							data.height,
							data.depth,
							data.widthSegments,
							data.heightSegments,
							data.depthSegments
						);
						
						break;

					case 'ArchGeometry':
						geometry = new THREE.ArchGeometry(data.version, data.family, data.span, data.rise, data.thickness, data.depth, data.mode, data.leg, data.count, data.sector, data.junction);
						if(data.archFrame !== undefined){
							geometry.applyArchFrame(data.archFrame);
							finalGeometry = true;
						}
						break;

					case 'LineSolidGeometry':
						geometry = new THREE.LineSolidGeometry(data, data.linePivot);
						geometry.applyLineFrame(data.lineFrame);
						finalGeometry = true;
						break;

					case 'PyramidGeometry':
						geometry = new THREE.PyramidGeometry(
							data.width,
							data.height,
							data.depth,
							data.widthSegments,
							data.heightSegments,
							data.depthSegments,
							data.baseSides,
							data.regularBase === true
						);

						break;

					case 'CircleGeometry':
					case 'CircleBufferGeometry':

						geometry = new THREE[ data.type ](
							data.radius,
							data.segments,
							data.thetaStart,
							data.thetaLength
						);

						break;
					
					case 'RoundedroofGeometry':

						geometry = new THREE[ data.type ](
							data.width,
							data.depth,
							data.widthSegments,
							data.radialSegments,
							data.depthSegments
						);

						break;
						
					case 'TubesegmentGeometry':
						
						geometry = new THREE[ data.type ](
							data.innerRadius,
							data.outerRadius,
							data.height,
							data.segments,
							data.bevelEnabled,
							data.bevelThickness,
							data.bevelSize,
							data.bevelSegments,
							data.heightSegments
						);

						break;
					
					case 'HeartGeometry':
						
						geometry = new THREE[ data.type ](
							data.size,
							data.height,
							data.segments,
							data.bevelEnabled,
							data.bevelThickness,
							data.bevelSize,
							data.bevelSegments,
							data.heightSegments
						);

						break;
						
					case 'StarGeometry':
						
						geometry = new THREE[ data.type ](
							data.peaks,
							data.size,
							data.height,
							data.bevelEnabled,
							data.bevelThickness,
							data.bevelSize,
							data.bevelSegments,
							data.heightSegments
						);

						break;

					case 'SimpleRulerGeometry':
						if(data.parameters){
							geometry = new THREE.SimpleRulerGeometry(
								data.parameters.length,
								data.parameters.width,
								data.parameters.height,
								data.parameters.units,
								data.parameters.showNumbers,
								data.parameters.reversed,
								data.parameters.roundCorners,
								{
									negativeMarks: data.parameters.negativeMarks || false,
									tickWidth: data.parameters.tickWidth || 0.4,
									enableChamfer: data.parameters.enableChamfer || false,
									chamferDepth: data.parameters.chamferDepth || 3,
									negativeDepth: data.parameters.negativeDepth || 0.8,
									mmTickExtra: data.parameters.mmTickExtra || 0,
									baseWall: data.parameters.baseWall || 1
								}
							);
						}else{
							geometry = geometryLoader.parse( data.data, this.texturePath ).geometry;
							geometry.type = "SimpleRulerGeometry";
						}
						break;

					case 'SimpleSetSquareGeometry':
						if(data.parameters){
							geometry = new THREE.SimpleSetSquareGeometry(
								data.parameters.legA,
								data.parameters.legB,
								data.parameters.thickness,
								data.parameters.type,
								data.parameters.withWindow,
								data.parameters.showNumbers,
								data.parameters.negativeMarks,
								{
									border: data.parameters.border || 15,
									tickWidth: data.parameters.tickWidth || 0.4,
									markDepth: data.parameters.markDepth || 0.6,
									markSide: data.parameters.markSide || 'A+B',
									roundCorners: data.parameters.roundCorners || 0,
									mmTickExtra: data.parameters.mmTickExtra || 0,
									enableChamfer: data.parameters.enableChamfer || false,
									chamferDepth: data.parameters.chamferDepth || 3,
									baseWall: data.parameters.baseWall || 1,
                                    canonicalDirectBeta: data.parameters.canonicalDirectBeta === true
								}
							);
						}else{
							geometry = geometryLoader.parse( data.data, this.texturePath ).geometry;
							geometry.type = "SimpleSetSquareGeometry";
						}
						break;

					case 'RulerGeometry':
						if(data.parameters){
							geometry = new THREE.RulerGeometry(data.parameters);
						}else{
							geometry = geometryLoader.parse( data.data, this.texturePath ).geometry;
							geometry.type = "RulerGeometry";
						}
						break;
					
					case 'CylinderGeometry':
					case 'CylinderBufferGeometry':

						geometry = new THREE[ data.type ](
							data.radiusTop,
							data.radiusBottom,
							data.height,
							data.radialSegments,
							data.heightSegments,
							data.openEnded,
							data.thetaStart,
							data.thetaLength
						);

						break;

					case 'ConeGeometry':
					case 'ConeBufferGeometry':

						geometry = new THREE [ data.type ](
							data.radius,
							data.height,
							data.radialSegments,
							data.heightSegments,
							data.openEnded,
							data.thetaStart,
							data.thetaLength
						);

						break;

					case 'SphereGeometry':
					case 'SphereBufferGeometry':

						geometry = new THREE[ data.type ](
							data.radius,
							data.widthSegments,
							data.heightSegments,
							data.phiStart,
							data.phiLength,
							data.thetaStart,
							data.thetaLength
						);

						break;
						
					case 'HalfsphereGeometry':

						geometry = new THREE[ data.type ](
							data.radius,
							data.widthSegments,
							data.heightSegments
						);

						break;

					case 'DodecahedronGeometry':
					case 'IcosahedronGeometry':
					case 'OctahedronGeometry':
					case 'TetrahedronGeometry':

						geometry = new THREE[ data.type ](
							data.radius,
							data.detail
						);

						break;

					case 'RingGeometry':
					case 'RingBufferGeometry':

						geometry = new THREE[ data.type ](
							data.innerRadius,
							data.outerRadius,
							data.thetaSegments,
							data.phiSegments,
							data.thetaStart,
							data.thetaLength
						);

						break;

					case 'TorusGeometry':
					case 'TorusBufferGeometry':

						geometry = new THREE[ data.type ](
							data.radius,
							data.tube,
							data.radialSegments,
							data.tubularSegments,
							data.arc
						);
						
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

						break;

					case 'TorusKnotGeometry':
					case 'TorusKnotBufferGeometry':

						geometry = new THREE[ data.type ](
							data.radius,
							data.tube,
							data.tubularSegments,
							data.radialSegments,
							data.p,
							data.q
						);

						break;

					case 'LatheGeometry':
					case 'LatheBufferGeometry':

						geometry = new THREE[ data.type ](
							data.points,
							data.segments,
							data.phiStart,
							data.phiLength
						);
						geometry.slicesSources = data.slicesSources;
						geometry.scale( - 1, 1, 1 );
						geometry.center();
						break;
						
					case 'ExtrudeGeometry':
					case 'ExtrudeBufferGeometry':
						// Controlla che shapeSources e directionSources non siano null (caso delle spline)
						if(data.shapeSources && data.directionSources){
							var shapeSources = JSON.parse(data.shapeSources);
							var directionSources = JSON.parse(data.directionSources);
							var drawAreaSizes = data.drawAreaSizes;

							var geometryParams = this.computeExtrudeParams(shapeSources,directionSources,drawAreaSizes,data.curveType);
							geometryParams.extrudeSettings.steps = parseInt(data.options.steps);
							
							geometry = new THREE.ExtrudeGeometry( geometryParams.shape, geometryParams.extrudeSettings );
							
							geometry.slicesSources = data.slicesSources;
							geometry.directionSources = data.directionSources;
							geometry.extrudeSettings = data.extrudeSettings;
							geometry.shapeSources = data.shapeSources;
							geometry.drawAreaSizes = data.drawAreaSizes;
							geometry.curveType = data.curveType;
							
							geometry.center();
						} else {
							// Se shapeSources o directionSources sono null (caso delle spline),
							// crea la geometria usando shapes e options dal JSON
							if(data.shapes && data.options){
								// Crea la geometria ExtrudeGeometry usando shapes e options
								var shape = null;
								
								// data.shapes può essere un oggetto Shape o un array di shapes
								if(data.shapes.curves && Array.isArray(data.shapes.curves)){
									// È un oggetto Shape con curves
									shape = new THREE.Shape();
									for(var c = 0; c < data.shapes.curves.length; c++){
										var curveData = data.shapes.curves[c];
										if(curveData.type === 'LineCurve' && curveData.v1 && curveData.v2){
											var v1x = (curveData.v1.x !== undefined) ? curveData.v1.x : (Array.isArray(curveData.v1) ? curveData.v1[0] : 0);
											var v1y = (curveData.v1.y !== undefined) ? curveData.v1.y : (Array.isArray(curveData.v1) ? curveData.v1[1] : 0);
											var v2x = (curveData.v2.x !== undefined) ? curveData.v2.x : (Array.isArray(curveData.v2) ? curveData.v2[0] : 0);
											var v2y = (curveData.v2.y !== undefined) ? curveData.v2.y : (Array.isArray(curveData.v2) ? curveData.v2[1] : 0);
											
											var v1 = new THREE.Vector2(v1x, v1y);
											var v2 = new THREE.Vector2(v2x, v2y);
											
											if(c === 0){
												shape.moveTo(v1.x, v1.y);
											}
											shape.lineTo(v2.x, v2.y);
										}
									}
									if(data.shapes.autoClose){
										shape.autoClose = true;
									}
								} else if(Array.isArray(data.shapes) && data.shapes.length > 0){
									// È un array di shapes, usa la prima
									var shapeData = data.shapes[0];
									if(shapeData && shapeData.curves){
										shape = new THREE.Shape();
										for(var c = 0; c < shapeData.curves.length; c++){
											var curveData = shapeData.curves[c];
											if(curveData.type === 'LineCurve' && curveData.v1 && curveData.v2){
												var v1x = (curveData.v1.x !== undefined) ? curveData.v1.x : (Array.isArray(curveData.v1) ? curveData.v1[0] : 0);
												var v1y = (curveData.v1.y !== undefined) ? curveData.v1.y : (Array.isArray(curveData.v1) ? curveData.v1[1] : 0);
												var v2x = (curveData.v2.x !== undefined) ? curveData.v2.x : (Array.isArray(curveData.v2) ? curveData.v2[0] : 0);
												var v2y = (curveData.v2.y !== undefined) ? curveData.v2.y : (Array.isArray(curveData.v2) ? curveData.v2[1] : 0);
												
												var v1 = new THREE.Vector2(v1x, v1y);
												var v2 = new THREE.Vector2(v2x, v2y);
												
												if(c === 0){
													shape.moveTo(v1.x, v1.y);
												}
												shape.lineTo(v2.x, v2.y);
											}
										}
										if(shapeData.autoClose){
											shape.autoClose = true;
										}
									}
								}
								
								if(shape){
									var extrudeSettings = {
										depth: data.options.depth || 10,
										bevelEnabled: data.options.bevelEnabled || false,
										bevelThickness: data.options.bevelThickness || 0,
										bevelSize: data.options.bevelSize || 0,
										bevelSegments: data.options.bevelSegments || 1,
										steps: data.options.steps || 1
									};
									
									geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
									
									// Per le spline, applica la rotazione di -90 gradi attorno all'asse X
									// (come viene fatto quando viene creata una spline)
									var rotationMatrix = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
									geometry.applyMatrix(rotationMatrix);
									
									// Assegna le proprietà se non sono null
									if(data.slicesSources !== null && data.slicesSources !== undefined){
										geometry.slicesSources = data.slicesSources;
									}
									if(data.directionSources !== null && data.directionSources !== undefined){
										geometry.directionSources = data.directionSources;
									}
									if(data.extrudeSettings !== null && data.extrudeSettings !== undefined){
										geometry.extrudeSettings = data.extrudeSettings;
									}
									if(data.shapeSources !== null && data.shapeSources !== undefined){
										geometry.shapeSources = data.shapeSources;
									}
									if(data.drawAreaSizes !== null && data.drawAreaSizes !== undefined){
										geometry.drawAreaSizes = data.drawAreaSizes;
									}
									if(data.curveType !== null && data.curveType !== undefined){
										geometry.curveType = data.curveType;
									}
									
									geometry.center();
								} else {
									// Fallback: crea una geometria di default
									geometry = new THREE.ExtrudeGeometry(
										new THREE.Shape(),
										{depth: data.options.depth || 10, bevelEnabled: false}
									);
								}
							} else {
								// Se non ci sono shapes, crea una geometria di default
								geometry = new THREE.ExtrudeGeometry(
									new THREE.Shape(),
									{depth: 10, bevelEnabled: false}
								);
							}
						}
						
						break;
						
					case 'FreehandGeometry':
						
						var curvePoints = JSON.parse(data.curvePoints);
						var drawGeom = null;

						
						for(var p=0;p<curvePoints.length;p++){
							//var curves.push(curvePoints[p]);
							
							// Not i: that one counts the records, and the pieces after the drawing would be lost.
							for(var n = 0;n<curvePoints[p].points.length;n++){
								var point = curvePoints[p].points[n];
								curvePoints[p].points[n] = new THREE.Vector3(
									point.x,
									point.y,
									point.z
								);
							}
							
							var simplifiedCurvePoints = curvePoints[p].points;
							
							if(!curvePoints[p].hasOwnProperty("role")){
								if(curvePoints[p].smoothness > 0){
									var simplifiedCurvePoints = simplify(curvePoints[p].points,curvePoints[p].smoothness/10,false);
								}
							}

							
							
							var path = new THREE.CatmullRomCurve3(simplifiedCurvePoints);
							var tube = new THREE.FreehandGeometry(path, curvePoints[p].precision, curvePoints[p].width, curvePoints[p].height);
							
							
							if(curvePoints[p].hasOwnProperty("role")){
								
								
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
							}
							
							
							if(p==0){
								geometry = tube;
								drawGeom = tube.clone();
							}else{
								geometry.merge(tube);
							}
							
						}
						
						
						geometry.curvePoints = curvePoints;
						geometry.center();
						geometry.applyMatrix(new THREE.Matrix4().makeRotationX(Math.PI/2));
						
						break;

						
					case 'TextGeometry':
						data = Object.assign({}, data, {textParams: ScholastiCADLegacyTextFonts.recipe(data.textParams)});
						var fontLoader = new THREE.FontLoader();

						var font = null;
						var textDefaults = {
							size: data.textParams.size,
							height: data.textParams.height,
							curveSegments: data.textParams.curveSegments,
							bevelEnabled: data.textParams.bevelEnabled,
							bevelThickness: data.textParams.bevelThickness,
							bevelSize: data.textParams.bevelSize,
							bevelSegments: data.textParams.bevelSegments,
							steps: data.textParams.steps
						};
						
						var fontExploded = data.textParams.font.split("-");
						
						// Mappatura per gestire nomi di file diversi
						var fontFileName = data.textParams.font;
						if(fontExploded[0] === "notosansbengali"){
							// Mappa i nomi per Noto Sans Bengali
							if(data.textParams.font === "notosansbengali-thin"){
								fontFileName = "NotoSansBengali_Thin_Regular";
							}else if(data.textParams.font === "notosansbengali-light"){
								fontFileName = "NotoSansBengali_Light_Regular";
							}else if(data.textParams.font === "notosansbengali-regular"){
								fontFileName = "NotoSansBengali_Regular";
							}else if(data.textParams.font === "notosansbengali-semibold"){
								fontFileName = "NotoSansBengali_SemiBold_Regular";
							}else if(data.textParams.font === "notosansbengali-bold"){
								fontFileName = "NotoSansBengali_Bold";
							}else if(data.textParams.font === "notosansbengali-extrabold"){
								fontFileName = "NotoSansBengali_ExtraBold_Regular";
							}
						}else if(fontExploded[0] === "notoserifbengali"){
							// Mappa i nomi per Noto Serif Bengali
							if(data.textParams.font === "notoserifbengali-thin"){
								fontFileName = "NotoSerifBengali_Thin_Regular";
							}else if(data.textParams.font === "notoserifbengali-light"){
								fontFileName = "NotoSerifBengali_Light_Regular";
							}else if(data.textParams.font === "notoserifbengali-regular"){
								fontFileName = "NotoSerifBengali_Regular";
							}else if(data.textParams.font === "notoserifbengali-semibold"){
								fontFileName = "NotoSerifBengali_SemiBold_Regular";
							}else if(data.textParams.font === "notoserifbengali-bold"){
								fontFileName = "NotoSerifBengali_Bold";
							}else if(data.textParams.font === "notoserifbengali-extrabold"){
								fontFileName = "NotoSerifBengali_ExtraBold_Regular";
							}
						}else if(fontExploded[0] === "notosansarabic"){
							// Mappa i nomi per Noto Sans Arabic
							if(data.textParams.font === "notosansarabic-thin"){
								fontFileName = "NotoSansArabicThin_Regular";
							}else if(data.textParams.font === "notosansarabic-light"){
								fontFileName = "NotoSansArabicLight_Regular";
							}else if(data.textParams.font === "notosansarabic-regular"){
								fontFileName = "NotoSansArabic_Regular";
							}else if(data.textParams.font === "notosansarabic-semibold"){
								fontFileName = "NotoSansArabicSemiBold_Regular";
							}else if(data.textParams.font === "notosansarabic-bold"){
								fontFileName = "NotoSansArabic_Bold";
							}else if(data.textParams.font === "notosansarabic-extrabold"){
								fontFileName = "NotoSansArabicExtraBold_Regular";
							}else if(data.textParams.font === "notosansarabic-black"){
								fontFileName = "NotoSansArabicBlack_Regular";
							}
						}else if(fontExploded[0] === "notosanssimpchinese"){
							// Mappa i nomi per Noto Sans SC
							if(data.textParams.font === "notosanssimpchinese-regular"){
								fontFileName = "NotoSansSC_Regular";
							}else if(data.textParams.font === "notosanssimpchinese-bold"){
								fontFileName = "NotoSansSC_Bold";
							}else if(data.textParams.font === "notosanssimpchinese-black"){
								fontFileName = "NotoSansSCBlack_Regular";
							}
						}
						
						var geom = data;
						$.ajax({
							url :  "fonts/modeler/"+fontExploded[0]+"/"+fontFileName+'.json',
							async : false,
							success : function(data){
								font = new THREE.Font(data);
								textDefaults.font = font;
							}
						});

						geometry = new THREE[ data.type ](
							data.textParams.text,
							textDefaults
						);
						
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
						geometry.textParams = data.textParams;
						// Preserve old/mismatching witnesses; loading is NOT a refresh.
						ScholastiCADTextReconstruction.track(geometry,font);
						break;

					case 'BufferGeometry':

						geometry = bufferGeometryLoader.parse( data );

						break;

					case 'Geometry':
						var startingColor = new THREE.Color("rgb(138,210,230)");
						
						if(typeof(data.booled) != "undefined"){
							var unionMesh = savedUnionMesh( data, geometryLoader );
							geometry = new THREE.Geometry();
							//aggiungo i vertici
							for(var v=0;v<unionMesh.vertices.length;v++){
								var vertex = unionMesh.vertices[v];
								geometry.vertices.push(
									new THREE.Vector3(
										vertex.x,
										vertex.y,
										vertex.z
									)
								)
							}
							
							//aggiungo le facce
							for(var f=0;f<unionMesh.faces.length;f++){
								var face = unionMesh.faces[f];
								var color = startingColor;
								var normal = new THREE.Vector3(
									face.normal.x,
									face.normal.y,
									face.normal.z
								);
								
								var newFace = new THREE.Face3(
									face.a,
									face.b,
									face.c,
									normal,
									color,
									face.materialIndex
								);
								
								for(var vn=0;vn<face.vertexNormals.length;vn++){
									newFace.vertexNormals[vn] = new THREE.Vector3(
										face.vertexNormals[vn].x,
										face.vertexNormals[vn].y,
										face.vertexNormals[vn].z
									);
								}
								
								geometry.booled = true;
								geometry.mode = data.mode;
								geometry.faces.push(newFace);
							}
						}else if(typeof(data.hammered) != "undefined"){
							
							var geometry = new THREE.Geometry();
							
							
							
							for(var v=0;v<data.hammeredVertices.length;v++){
								geometry.vertices.push(new THREE.Vector3(
									data.hammeredVertices[v].x,
									data.hammeredVertices[v].y,
									data.hammeredVertices[v].z
								));
							}
							
							//aggiungo le facce
							for(var f=0;f<data.hammeredFaces.length;f++){
								var face = data.hammeredFaces[f];
								var newFace = new THREE.Face3();
								
								newFace.a = data.hammeredFaces[f].a;
								newFace.b = data.hammeredFaces[f].b;
								newFace.c = data.hammeredFaces[f].c;
								newFace.color = startingColor;
								newFace.normal = new THREE.Vector3(
									data.hammeredFaces[f].normal.x,
									data.hammeredFaces[f].normal.y,
									data.hammeredFaces[f].normal.z
								);
								
								geometry.faces.push(newFace);
								geometry.hammered = true;
							}
						}else{
							if(data.data){
								geometry = geometryLoader.parse( data.data, this.texturePath ).geometry;
								finalGeometry = hasSerializedMeshData( data.data ) &&
									( data.modifierGeometryRepresentation === 'final' ||
										( options.splineGeometryIds && options.splineGeometryIds.has( data.uuid ) ) );
							}else if(data.vertices || data.faces){
								geometry = geometryLoader.parse({
									vertices: data.vertices || [],
									faces: data.faces || [],
									normals: data.normals || [],
									colors: data.colors || [],
									uvs: data.uvs || [],
									scale: data.scale
								}, this.texturePath ).geometry;
							}else{
								geometry = new THREE.Geometry();
							}
						}
						if(!finalGeometry && options.preserveGeometryLocalFrame !== true &&
							data.modifierGeometryRepresentation !== "final" &&
							options.preserveModifierGeometryFrame !== data.uuid){
							geometry.center();
						}

						break;
						
					case 'BooledGeometry':
						var startingColor = new THREE.Color("rgb(138,210,230)");
						// Native Boolean records store the current vertices.
						var unionMesh = savedUnionMesh( data, geometryLoader );
						finalGeometry = hasSerializedMeshData( unionMesh );

						var mode = (data.mode)?data.mode:"none";
						
						geometry = new THREE.BooledGeometry(data.mode);
						//aggiungo i vertici
						
						//console.log(data);
						
						for(var v=0;v<unionMesh.vertices.length;v++){
							var vertex = unionMesh.vertices[v];
							geometry.vertices.push(
								new THREE.Vector3(
									vertex.x,
									vertex.y,
									vertex.z
								)
							)
						}
						
						//aggiungo le facce
						for(var f=0;f<unionMesh.faces.length;f++){
							var face = unionMesh.faces[f];
							var color = startingColor;
							var normal = new THREE.Vector3(
								face.normal.x,
								face.normal.y,
								face.normal.z
							);
							
							var newFace = new THREE.Face3(
								face.a,
								face.b,
								face.c,
								normal,
								color,
								face.materialIndex
							);
							
							for(var vn=0;vn<face.vertexNormals.length;vn++){
								newFace.vertexNormals[vn] = new THREE.Vector3(
									face.vertexNormals[vn].x,
									face.vertexNormals[vn].y,
									face.vertexNormals[vn].z
								);
							}
							
							geometry.booled = true;
							geometry.faces.push(newFace);
						}
						
						//geometry.center();

						break;
					
					case 'HammeredGeometry':
						if(data.hammeredVertices){
							var startingColor = new THREE.Color("rgb(138,210,230)");
							var geometry = new THREE.HammeredGeometry();
							
							for(var v=0;v<data.hammeredVertices.length;v++){
								geometry.vertices.push(new THREE.Vector3(
									data.hammeredVertices[v].x,
									data.hammeredVertices[v].y,
									data.hammeredVertices[v].z
								));
							}
							
							//aggiungo le facce
							for(var f=0;f<data.hammeredFaces.length;f++){
								var face = data.hammeredFaces[f];
								var newFace = new THREE.Face3();
								
								newFace.a = data.hammeredFaces[f].a;
								newFace.b = data.hammeredFaces[f].b;
								newFace.c = data.hammeredFaces[f].c;
								newFace.color = startingColor;
								newFace.normal = new THREE.Vector3(
									data.hammeredFaces[f].normal.x,
									data.hammeredFaces[f].normal.y,
									data.hammeredFaces[f].normal.z
								);
								
								geometry.faces.push(newFace);
								geometry.hammered = true;
							}
							geometry.computeBoundingBox();
							finalGeometry = data.modifierGeometryRepresentation === 'final' &&
								Array.isArray( data.hammeredFaces ) && data.hammeredFaces.length > 0 &&
								Array.isArray( data.hammeredVertices ) && data.hammeredVertices.length > 0;
							if(data.modifierGeometryRepresentation !== "final" &&
								(!options || options.preserveModifierGeometryFrame !== data.uuid)) geometry.center();
						}else{
							// The pieces of a union have their points only in the compact form of three.js, as they were when saved.
							if(!hasSerializedMeshData( data.data )) throw new Error( 'A solid modified by hand without its points: ' + data.uuid );
							geometry = new THREE.HammeredGeometry();
							geometry.importFromGeometry( geometryLoader.parse( data.data, this.texturePath ).geometry );
							finalGeometry = true;
						}

						break;
					
					case 'ImportedGeometry':
						geometry = geometryLoader.parse( data.data, this.texturePath ).geometry;
						finalGeometry = data.modifierGeometryRepresentation === 'final' && hasSerializedMeshData( data.data );
						if(data.modifierGeometryRepresentation !== "final" &&
							(!options || options.preserveModifierGeometryFrame !== data.uuid)) geometry.center();
						geometry.type = "ImportedGeometry";
						break;
						
					// The points shown to modify a solid by hand are not solids.
					case "ModifierGeometry":
						continue;
						
					case "UserdefinedGeometry":
						console.warn('[Security/P0] THREE.ObjectLoader: UserdefinedGeometry temporaneamente disabilitata, oggetto ignorato.', data.uuid || data.geometryName || data.name);
						continue;

					case "BlocklyGeometry":
						geom = geometryLoader.parse( data.data );
						finalGeometry = data.modifierGeometryRepresentation === 'final' && hasSerializedMeshData( data.data );
						var geometry = new THREE.BlocklyGeometry(
							geom.geometry,
							{
								geometryId      : data.geometryId,
								geometryColor   : data.geometryColor,
								geometryName    : data.geometryName,
								center_on_plane : data.center_on_plane,
								blocks          : data.blocks
							}
						);

						geometry.computeBoundingBox();
						geometry.computeBoundingSphere();

						if(data.center_on_plane && data.modifierGeometryRepresentation !== "final" &&
							options.preserveModifierGeometryFrame !== data.uuid){
							geometry.center();
						}
						
						break;

					default:

						console.warn( 'THREE.ObjectLoader: Unsupported geometry type "' + data.type + '"' );

						continue;

				}
				if(finalGeometry) scholastiCADFinalLoadedGeometries.add( geometry );
				geometry.uuid = data.uuid;
				if(exactAuthority){
					ScholastiCADGeometryAuthority.restoreRecord(geometry, exactAuthority);
				}

				if ( data.name !== undefined ) geometry.name = data.name;
				
				if(!data.hasOwnProperty("modifier")){
					geometries[ data.uuid ] = geometry;
				}

			}

		}

		return geometries;

	},

	parseMaterials: function ( json, textures ) {

		var materials = {};

		if ( json !== undefined ) {

			var loader = new THREE.MaterialLoader();
			loader.setTextures( textures );

			for ( var i = 0, l = json.length; i < l; i ++ ) {

				var material = loader.parse( json[ i ] );
				materials[ material.uuid ] = material;

			}

		}

		return materials;

	},

	parseAnimations: function ( json ) {

		var animations = [];

		for ( var i = 0; i < json.length; i ++ ) {

			var clip = THREE.AnimationClip.parse( json[ i ] );

			animations.push( clip );

		}

		return animations;

	},

	parseImages: function ( json, onLoad ) {

		var scope = this;
		var images = {};

		function loadImage( url ) {

			scope.manager.itemStart( url );

			return loader.load( url, function () {

				scope.manager.itemEnd( url );

			} );

		}

		if ( json !== undefined && json.length > 0 ) {

			var manager = new THREE.LoadingManager( onLoad );

			var loader = new THREE.ImageLoader( manager );
			loader.setCrossOrigin( this.crossOrigin );

			for ( var i = 0, l = json.length; i < l; i ++ ) {

				var image = json[ i ];
				var path = /^(\/\/)|([a-z]+:(\/\/)?)/i.test( image.url ) ? image.url : scope.texturePath + image.url;

				images[ image.uuid ] = loadImage( path );

			}

		}

		return images;

	},

	parseTextures: function ( json, images ) {

		function parseConstant( value ) {

			if ( typeof( value ) === 'number' ) return value;

			console.warn( 'THREE.ObjectLoader.parseTexture: Constant should be in numeric form.', value );

			return THREE[ value ];

		}

		var textures = {};

		if ( json !== undefined ) {

			for ( var i = 0, l = json.length; i < l; i ++ ) {

				var data = json[ i ];

				if ( data.image === undefined ) {

					console.warn( 'THREE.ObjectLoader: No "image" specified for', data.uuid );

				}

				if ( images[ data.image ] === undefined ) {

					console.warn( 'THREE.ObjectLoader: Undefined image', data.image );

				}

				var texture = new THREE.Texture( images[ data.image ] );
				texture.needsUpdate = true;

				texture.uuid = data.uuid;

				if ( data.name !== undefined ) texture.name = data.name;
				if ( data.mapping !== undefined ) texture.mapping = parseConstant( data.mapping );
				if ( data.offset !== undefined ) texture.offset = new THREE.Vector2( data.offset[ 0 ], data.offset[ 1 ] );
				if ( data.repeat !== undefined ) texture.repeat = new THREE.Vector2( data.repeat[ 0 ], data.repeat[ 1 ] );
				if ( data.minFilter !== undefined ) texture.minFilter = parseConstant( data.minFilter );
				if ( data.magFilter !== undefined ) texture.magFilter = parseConstant( data.magFilter );
				if ( data.anisotropy !== undefined ) texture.anisotropy = data.anisotropy;
				if ( Array.isArray( data.wrap ) ) {

					texture.wrapS = parseConstant( data.wrap[ 0 ] );
					texture.wrapT = parseConstant( data.wrap[ 1 ] );

				}

				textures[ data.uuid ] = texture;

			}

		}

		return textures;

	},

	parseObject: function () {

		var matrix = new THREE.Matrix4();

		return function parseObject( data, geometries, materials ) {

			var object;

			function getGeometry( name ) {

				if ( geometries[ name ] === undefined ) {

					console.warn( 'THREE.ObjectLoader: Undefined geometry', name );

				}

				return geometries[ name ];

			}

			function getMaterial( name ) {

				if ( name === undefined ) return undefined;

				if ( materials[ name ] === undefined ) {

					console.warn( 'THREE.ObjectLoader: Undefined material', name );

				}

				return materials[ name ];

			}

			switch ( data.type ) {

				case 'Scene':

					object = new THREE.Scene();

					break;

				case 'PerspectiveCamera':

					object = new THREE.PerspectiveCamera( data.fov, data.aspect, data.near, data.far );

					if ( data.focus !== undefined ) object.focus = data.focus;
					if ( data.zoom !== undefined ) object.zoom = data.zoom;
					if ( data.filmGauge !== undefined ) object.filmGauge = data.filmGauge;
					if ( data.filmOffset !== undefined ) object.filmOffset = data.filmOffset;
					if ( data.view !== undefined ) object.view = Object.assign( {}, data.view );

					break;

				case 'OrthographicCamera':

					object = new THREE.OrthographicCamera( data.left, data.right, data.top, data.bottom, data.near, data.far );

					break;

				case 'AmbientLight':

					object = new THREE.AmbientLight( data.color, data.intensity );

					break;

				case 'DirectionalLight':

					object = new THREE.DirectionalLight( data.color, data.intensity );

					break;

				case 'PointLight':

					object = new THREE.PointLight( data.color, data.intensity, data.distance, data.decay );

					break;

				case 'SpotLight':

					object = new THREE.SpotLight( data.color, data.intensity, data.distance, data.angle, data.penumbra, data.decay );

					break;

				case 'HemisphereLight':

					object = new THREE.HemisphereLight( data.color, data.groundColor, data.intensity );

					break;

				case 'Mesh':

					var geometry = getGeometry( data.geometry );
					var material = getMaterial( data.material );

					if ( geometry.bones && geometry.bones.length > 0 ) {

						object = new THREE.SkinnedMesh( geometry, material );

					} else {

						object = new THREE.Mesh( geometry, material );

					}

					break;

				case 'LOD':

					object = new THREE.LOD();

					break;

				case 'Line':

					object = new THREE.Line( getGeometry( data.geometry ), getMaterial( data.material ), data.mode );

					break;

				case 'PointCloud':
				case 'Points':

					object = new THREE.Points( getGeometry( data.geometry ), getMaterial( data.material ) );

					break;

				case 'Sprite':

					object = new THREE.Sprite( getMaterial( data.material ) );

					break;

				case 'Group':

					object = new THREE.Group();

					break;

				default:

					object = new THREE.Object3D();

			}

			object.uuid = data.uuid;

			if ( data.name !== undefined ) object.name = data.name;
			if ( data.matrix !== undefined ) {

				matrix.fromArray( data.matrix );
				matrix.decompose( object.position, object.quaternion, object.scale );

			} else {

				if ( data.position !== undefined ) object.position.fromArray( data.position );
				if ( data.rotation !== undefined ) object.rotation.fromArray( data.rotation );
				if ( data.scale !== undefined ) object.scale.fromArray( data.scale );

			}

			if ( data.castShadow !== undefined ) object.castShadow = data.castShadow;
			if ( data.receiveShadow !== undefined ) object.receiveShadow = data.receiveShadow;

			if ( data.visible !== undefined ) object.visible = data.visible;
			if ( data.userData !== undefined ) object.userData = data.userData;

			if ( data.children !== undefined ) {
				
				for ( var child in data.children ) {
					
					if(geometries.hasOwnProperty(data.children[ child ].geometry)){
						object.add( this.parseObject( data.children[ child ], geometries, materials ) );
					}

				}

			}

			if ( data.type === 'LOD' ) {

				var levels = data.levels;

				for ( var l = 0; l < levels.length; l ++ ) {

					var level = levels[ l ];
					var child = object.getObjectByProperty( 'uuid', level.object );

					if ( child !== undefined ) {

						object.addLevel( child, level.distance );

					}

				}

			}

			if(typeof ScholastiCADGeometryAuthority !== 'undefined' && ScholastiCADGeometryAuthority.isActive(object.geometry)){
				ScholastiCADGeometryAuthority.bindObject(object);
			}
			return object;

		};

	}()

} );
