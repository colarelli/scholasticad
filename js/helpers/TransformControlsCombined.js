/**
 * @author arodic / https://github.com/arodic
 */
 /*jshint sub:true*/

//0x00ff00
//22,111,46




( function () {

	'use strict';
	
	var drawAreaSizes = {
		w : 0,
		h : 0
	}
	
	var GizmoMaterial = function ( parameters ) {

		THREE.MeshBasicMaterial.call( this );

		this.depthTest = false;
		this.depthWrite = false;
		this.side = THREE.FrontSide;
		this.transparent = true;

		this.setValues( parameters );

		this.oldColor = this.color.clone();
		this.oldOpacity = this.opacity;

		this.highlight = function( highlighted ) {

			if ( highlighted ) {
				this.color.setHex(0xF8448F);
				this.opacity = 1;

			} else {

				this.color.copy( this.oldColor );
				this.opacity = this.oldOpacity;

			}

		};

	};

	GizmoMaterial.prototype = Object.create( THREE.MeshBasicMaterial.prototype );
	GizmoMaterial.prototype.constructor = GizmoMaterial;


	var GizmoLineMaterial = function ( parameters ) {

		THREE.LineMaterial.call( this );

		this.depthTest = false;
		this.depthWrite = false;
		this.transparent = true;


		this.setValues( parameters );

		this.oldColor = this.color.clone();
		this.oldOpacity = this.opacity;

		this.highlight = function( highlighted ) {

			if ( highlighted ) {

				this.color.setHex(0xF8448F);
				this.opacity = 1;

			} else {

				this.color.copy( this.oldColor );
				this.opacity = this.oldOpacity;

			}

		};

	};

	GizmoLineMaterial.prototype = Object.create( THREE.LineMaterial.prototype );
	GizmoLineMaterial.prototype.constructor = GizmoLineMaterial;


	var pickerMaterial = new GizmoMaterial( { visible: false, transparent: false } );


	THREE.TransformGizmo = function () {

		var scope = this;
		this.font = null;

		this.init = function () {

			THREE.Object3D.call( this );

			this.handles = new THREE.Object3D();
			this.pickers = new THREE.Object3D();
			this.planes = new THREE.Object3D();
			this.guideLines = new THREE.Object3D();
			this.guideCircles = new THREE.Object3D();
			this.quotas = new THREE.Object3D();
			this.mode = null;
			this.vectorUnit = new THREE.Vector3(1,1,1);

			this.add( this.handles );
			this.add( this.pickers );
			this.add( this.planes );
			this.add( this.guideLines );
			this.add( this.guideCircles );
			this.add( this.quotas);

			var CircleGeometry = function ( radius, facing, start, arc ) {

				var geometry = new THREE.BufferGeometry();
				var vertices = [];
				arc = arc ? arc : 1;

				for ( var i = 64 * start; i <= 64 * arc; ++ i ) {
				
					if ( facing === 'x' ) vertices.push( 0, Math.cos( i / 64 * Math.PI ) * radius, Math.sin( i / 64 * Math.PI ) * radius );
					if ( facing === 'y' ) vertices.push( Math.cos( i / 64 * Math.PI ) * radius, 0, Math.sin( i / 64 * Math.PI ) * radius );
					if ( facing === 'z' ) vertices.push( Math.sin( i / 64 * Math.PI ) * radius,  Math.cos( i / 64 * Math.PI ) * radius, 0 );
				}

				geometry.addAttribute( 'position', new THREE.Float32BufferAttribute( vertices, 3 ) );
				return geometry;

			};

			//// PLANES

			var planeGeometry = new THREE.PlaneBufferGeometry( 50, 50, 2, 2 );
			var planeMaterial = new THREE.MeshBasicMaterial( { visible: false, side: THREE.DoubleSide } );

			var planes = {
				"XY":   new THREE.Mesh( planeGeometry, planeMaterial ),
				"YZ":   new THREE.Mesh( planeGeometry, planeMaterial ),
				"XZ":   new THREE.Mesh( planeGeometry, planeMaterial ),
				"XYZE": new THREE.Mesh( planeGeometry, planeMaterial )
			};

			this.activePlane = planes[ "XYZE" ];

			planes[ "YZ" ].rotation.set( 0, Math.PI / 2, 0 );
			planes[ "XZ" ].rotation.set( - Math.PI / 2, 0, 0 );

			for ( var i in planes ) {

				planes[ i ].name = i;
				this.planes.add( planes[ i ] );
				this.planes[ i ] = planes[ i ];

			}

			//// GUIDELINES
			//linea X
			var lineXGeometry = new THREE.BufferGeometry();
			lineXGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 
				-20, 0, 0,  
				0, 0, 0 ,
				20, 0, 0
			], 3 ) );
			lineXGeometry.addAttribute( 'color', new THREE.Float32BufferAttribute( [
				255/255,255/255,255/255,
				211/255,84/255,0/255,
				255/255,255/255,255/255
			], 3 ) )
			var lineX = new THREE.Line( lineXGeometry, new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } ) );
			lineX.name = "guideLineX";
			lineX.guideAxis = "X";
			lineX.guideType = "line";
			lineX.visible = false;
			this.guideLines.add(lineX);

			//linea Y
			var lineYGeometry = new THREE.BufferGeometry();
			lineYGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 
				0, -20, 0,  
				0, 0, 0 ,
				0, 20, 0
			], 3 ) );
			lineYGeometry.addAttribute( 'color', new THREE.Float32BufferAttribute( [
				255/255,255/255,255/255,
				211/255,84/255,0/255,
				255/255,255/255,255/255
			], 3 ) )
			var lineY = new THREE.Line( lineYGeometry, new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } ) );
			lineY.name = "guideLineY";
			lineY.guideAxis = "Y";
			lineY.guideType = "line";
			lineY.visible = false;
			this.guideLines.add(lineY);

			//linea Z
			var lineZGeometry = new THREE.BufferGeometry();
			lineZGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 
				0, 0, -20,  
				0, 0, 0 ,
				0, 0, 20
			], 3 ) );
			lineZGeometry.addAttribute( 'color', new THREE.Float32BufferAttribute( [
				255/255,255/255,255/255,
				211/255,84/255,0/255,
				255/255,255/255,255/255
			], 3 ) )
			var lineZ = new THREE.Line( lineZGeometry, new THREE.LineBasicMaterial( { vertexColors: THREE.VertexColors } ) );
			lineZ.name = "guideLineZ";
			lineZ.guideAxis = "Z";
			lineZ.guideType = "line";
			lineZ.visible = false;
			this.guideLines.add(lineZ);

			//// GUIDECIRCLES
			//cerchio X
			var lineX = new THREE.Line( new CircleGeometry( 0.45, 'x', 0, 2 ), new THREE.LineBasicMaterial( { color: 0xF8448F } ) );
			lineX.name = "guideCircleX";
			lineX.guideAxis = "X";
			lineX.guideType = "circle";
			lineX.visible = false;
			this.guideCircles.add(lineX);

			//cerchio Y
			var lineY = new THREE.Line( new CircleGeometry( 0.45, 'y', 0, 2 ), new THREE.LineBasicMaterial( { color: 0xF8448F } ) );
			lineY.name = "guideCircleY";
			lineY.guideAxis = "Y";
			lineY.guideType = "circle";
			lineY.visible = false;
			this.guideCircles.add(lineY);

			//cerchio Z
			var lineZ = new THREE.Line( new CircleGeometry( 0.45, 'z', 0, 2 ), new THREE.LineBasicMaterial( { color: 0xF8448F } ) );
			lineZ.name = "guideCircleZ";
			lineZ.guideAxis = "Z";
			lineZ.guideType = "circle";
			lineZ.visible = false;
			this.guideCircles.add(lineZ);


			//// HANDLES AND PICKERS

			var setupGizmos = function( gizmoMap, parent, type ) {

				for ( var name in gizmoMap ) {
					for ( i = gizmoMap[ name ].length; i --; ) {
						
						var object = gizmoMap[ name ][ i ][ 0 ];
						var position = gizmoMap[ name ][ i ][ 1 ];
						var rotation = gizmoMap[ name ][ i ][ 2 ];

						object.name = name;
						object.axis = name;
						object.gizmoType = type;

						if ( position ) object.position.set( position[ 0 ], position[ 1 ], position[ 2 ] );
						if ( rotation ) object.rotation.set( rotation[ 0 ], rotation[ 1 ], rotation[ 2 ] );

						if(type == "quota"){
							object.visible = false;
						}
						
						parent.add( object );

					}

				}

			};

			if(this.quotasGizmos){
				setupGizmos( this.quotasGizmos, this.quotas, "quota" );	
			}
			
			setupGizmos( this.handleGizmos, this.handles, "handle" );
			setupGizmos( this.pickerGizmos, this.pickers, "picker" );

			//quotas lines
			if(this.quotasLinesGizmos && this.scene){
				
				for(var axis in this.quotasLinesGizmos){
					var quotaLine = this.quotasLinesGizmos[axis];
					quotaLine.name = "quota-line-"+axis;
					
					this.scene.add(quotaLine);
				}
			}



			// reset Transformations

			this.traverse( function ( child ) {

				if ( child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
					
					child.updateMatrix();
					if(child instanceof THREE.Sprite){
						var tempGeometry = child.clone().geometry;
					}else{
						var tempGeometry = child.geometry.clone();	
					}
					//var tempGeometry = child.geometry.clone() || child.geometry;
					tempGeometry.applyMatrix( child.matrix );
					child.geometry = tempGeometry;

					child.position.set( 0, 0, 0 );
					child.rotation.set( 0, 0, 0 );
					child.scale.set( 1, 1, 1 );

				}

			} );

		};

		this.highlight = function ( axis,mode ) {
			this.traverse( function( child ) {
				if(child.gizmoType == "quota"){
					if ( (child.name === axis || axis == "XYZ") && mode === scope.mode) {
						child.material.opacity = 1;
					} else {
						child.material.opacity = 0;
					}
				}else{

					if ( child.material && child.material.highlight && child.type != "Line2" ) {

						if ( child.name === axis || axis === "XYZ") {

							child.material.highlight( true );
							
						} else {

							child.material.highlight( false );

						}

					}
				}

			} );

		};

		this.highlightLines = function ( axis ) {

			this.traverse( function( child ) {

				if ( child.material && child.material.highlight && child.type == "Line2" ) {
					child.material.highlight( false );
					if ( child.name === axis || axis === "XYZ") {

						child.material.highlight( true );

					} else {

						child.material.highlight( false );

					}

				}

			} );

		};

		this.resetGuides = function(){
			this.traverse( function( child ) {
				if(child.guideAxis){
					child.visible = false;
				}
			});
		}

	};

	THREE.TransformGizmo.prototype = Object.create( THREE.Object3D.prototype );
	THREE.TransformGizmo.prototype.constructor = THREE.TransformGizmo;

	THREE.TransformGizmo.prototype.update = function ( rotation, eye ) {};

	THREE.TransformGizmo.prototype.makeTextSprite = function(message) {
		
	    var fontface = "Arial";
	    var fontsize = 32;
	    var canvas = document.createElement('canvas');
	    canvas.width = 256;
		canvas.height = 256;
	    var context = canvas.getContext('2d');
	    context.textAlign = "center";
	    context.textBaseline = "middle";
	    var backgroundColor = {
	        r: 255,
	        g: 255,
	        b: 255,
	        a: 1.0
	    };

	    context.font = "Normal " + fontsize + "px " + fontface;
	    context.fillStyle = "rgba(0,0,0,1)";

	    context.fillText(message, 256, 256);

	    // canvas contents will be used for a texture
	    var texture = new THREE.Texture(canvas);
	    //texture.minFilter = THREE.LinearFilter
	    texture.needsUpdate = true;

	    var spriteMaterial = new THREE.SpriteMaterial({
	        map: texture,
	        color: 0x000000,
	        transparent : true,
	        opacity:0
	    });

	    spriteMaterial.depthTest = false;
	    spriteMaterial.depthWrite = false;
	    var sprite = new THREE.Sprite(spriteMaterial);
	    sprite.scale.set(1, 1, 1);
	    sprite.position.set(0,0,0);
	    
	    return sprite;
	}

	THREE.TransformGizmo.prototype.updateText = function(obj, text) {

	    var fontface = "Arial";
	    var fontsize = 32;
	    var canvas = document.createElement('canvas');
	    canvas.width = 512;
		canvas.height = 512;
	    var context = canvas.getContext('2d');
	    context.textAlign = "center";
	    context.textBaseline = "middle";
	    var backgroundColor = {
	        r: 255,
	        g: 255,
	        b: 255,
	        a: 1.0
	    };

	    context.font = "Normal " + fontsize + "px " + fontface;
		context.fillStyle = "rgba(0,0,0,1)";

	    context.fillText(text, 256, 256);

	    // canvas contents will be used for a texture
	    var texture = new THREE.Texture(canvas);
	    //texture.minFilter = THREE.LinearFilter
	    texture.needsUpdate = true;

	    var spriteMaterial = new THREE.SpriteMaterial({
	        map: texture,
	        color: 0x000000,
	        transparent : true,
	        opacity:1
	    });
	    spriteMaterial.depthTest = false;
	    spriteMaterial.depthWrite = false;
	    obj.material.dispose();
	    obj.material = spriteMaterial;
	    obj.visible = false;
	}

	THREE.TransformGizmo.prototype.updateQuotas = function () {};

	THREE.TransformGizmo.prototype.formatNumber = function(number,decimals){
		var decimals = (decimals === undefined)?0:decimals;
		return parseFloat(Math.round(number * 100) / 100).toFixed(decimals);
	}

	THREE.TransformGizmo.prototype.toggle = function ( flag, axis ) {

		if(!flag){
			this.traverse( function ( child ) {
				child.visible = false;
			});
		}else{
			this.traverse( function ( child ) {
				if(axis){
					if(!child.guideAxis){
						if(child.axis){
							if((child.axis == axis) && ((child.gizmoType == "handle") || (child.gizmoType == "quota")) && child.type != "Line2"){
								child.visible = true;
							}else{
								child.visible = false;
							}
						}
					}
				}else{
					if(!child.guideAxis){
						child.visible = true;
					}

					if(child.gizmoType == "quota"){
						child.visible = false;
					}
				}
			});
		}
	}

	THREE.TransformGizmoTranslate = function () {

		THREE.TransformGizmo.call( this );

		var arrowGeometry = new THREE.Geometry();
		var mesh = new THREE.Mesh( new THREE.CylinderGeometry( 0, 0.02, 0.075, 24, 1, false ) );
		mesh.position.y = 1;
		mesh.updateMatrix();

		arrowGeometry.merge( mesh.geometry, mesh.matrix );

		//linea X
		var lineXGeometry = new THREE.BufferGeometry();
		lineXGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 0.09, 0, 0,  0.5, 0, 0  ], 3 ) );
		var lineX = new THREE.Line( lineXGeometry, new GizmoLineMaterial( { color: 0x166F2E } ) );
		var fatLineXGeometry = new THREE.LineGeometry().fromLine(lineX);
		var fatLineX = new THREE.Line2( fatLineXGeometry, new GizmoLineMaterial( { color: 0x166F2E, linewidth : 0.001, opacity: 0.62 } ) );

		//linea Y
		var lineYGeometry = new THREE.BufferGeometry();
		lineYGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 0, 0.09, 0,  0, 0.5, 0 ], 3 ) );
		var lineY = new THREE.Line( lineYGeometry, new GizmoLineMaterial( { color: 0x00a5b6 } ) )
		var fatLineYGeometry = new THREE.LineGeometry().fromLine(lineY);
		var fatLineY = new THREE.Line2( fatLineYGeometry, new GizmoLineMaterial( { color: 0x00a5b6, linewidth : 0.001, opacity: 0.62 } ) );

		//linea Z
		var lineZGeometry = new THREE.BufferGeometry();
		lineZGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 0, 0, 0.09,  0, 0, 0.5 ], 3 ) );
		var lineZ = new THREE.Line( lineZGeometry, new GizmoLineMaterial( { color: 0xE67E22 } ) )
		var fatLineZGeometry = new THREE.LineGeometry().fromLine(lineZ);
		var fatLineZ = new THREE.Line2( fatLineZGeometry, new GizmoLineMaterial( { color: 0xE67E22, linewidth : 0.001, opacity: 0.62 } ) );

		this.handleGizmos = {
			//0xff0000
			X: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0x166F2E, opacity: 0.62 } ) ), [ -0.2, 0, 0 ], [ 0, 0, - Math.PI / 2 ] ],
				[ fatLineX ]
			],
			//0x00ff00
			Y: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0x00a5b6, opacity: 0.62 } ) ), [ 0, -0.2, 0 ] ],
				[ fatLineY ]
			],
			//0x0000ff
			Z: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0xE67E22, opacity: 0.62 } ) ), [ 0, 0, -0.2 ], [ Math.PI / 2, 0, 0 ] ],
				[ fatLineZ ]
			]

			

		};

		this.pickerGizmos = {

			X: [
				[ new THREE.Mesh( new THREE.CylinderGeometry( 0, 0.06, 0.12, 40, 1, false ), pickerMaterial ), [ 0.8, 0, 0 ], [ 0, 0, - Math.PI / 2 ] ]
			],

			Y: [
				[ new THREE.Mesh( new THREE.CylinderGeometry( 0, 0.06, 0.12, 40, 1, false ), pickerMaterial ), [ 0, 0.8, 0 ] ]
			],

			Z: [
				[ new THREE.Mesh( new THREE.CylinderGeometry( 0, 0.06, 0.12, 40, 1, false ), pickerMaterial ), [ 0, 0, 0.8 ], [ Math.PI / 2, 0, 0 ] ]
			]

		};

		this.setActivePlane = function ( axis, eye ) {

			var tempMatrix = new THREE.Matrix4();
			eye.applyMatrix4( tempMatrix.getInverse( tempMatrix.extractRotation( this.planes[ "XY" ].matrixWorld ) ) );

			if ( axis === "X" ) {

				this.activePlane = this.planes[ "XY" ];

				if ( Math.abs( eye.y ) > Math.abs( eye.z ) ) this.activePlane = this.planes[ "XZ" ];

			}

			if ( axis === "Y" ) {

				this.activePlane = this.planes[ "XY" ];

				if ( Math.abs( eye.x ) > Math.abs( eye.z ) ) this.activePlane = this.planes[ "YZ" ];

			}

			if ( axis === "Z" ) {

				this.activePlane = this.planes[ "XZ" ];

				if ( Math.abs( eye.x ) > Math.abs( eye.y ) ) this.activePlane = this.planes[ "YZ" ];

			}

		};

		this.highligtGuide = function(axis){
			this.traverse( function( child ) {
				if(child.guideAxis){
					if(child.guideAxis == axis && child.guideType == "line"){
						child.visible = true;
					}else{
						child.visible = false;
					}
				}
			});
		}
		this.init();
		this.mode = "translate";
	};

	THREE.TransformGizmoTranslate.prototype = Object.create( THREE.TransformGizmo.prototype );
	THREE.TransformGizmoTranslate.prototype.constructor = THREE.TransformGizmoTranslate;
	
	
	THREE.TransformGizmoRotate = function () {

		THREE.TransformGizmo.call( this );

		var scope = this;

		var CircleGeometry = function ( radius, facing, start, arc ) {

			var geometry = new THREE.BufferGeometry();
			var vertices = [];
			arc = arc ? arc : 1;

			for ( var i = 64 * start; i <= 64 * arc; ++ i ) {
				if ( facing === 'x' ) vertices.push( 0, Math.cos( i / 64 * Math.PI ) * radius, Math.sin( i / 64 * Math.PI ) * radius );
				if ( facing === 'y' ) vertices.push( Math.cos( i / 64 * Math.PI ) * radius, 0, Math.sin( i / 64 * Math.PI ) * radius );
				if ( facing === 'z' ) vertices.push( Math.sin( i / 64 * Math.PI ) * radius,  Math.cos( i / 64 * Math.PI ) * radius, 0 );
			}

			geometry.addAttribute( 'position', new THREE.Float32BufferAttribute( vertices, 3 ) );
			return geometry;

		};

		var arrowGeometry = new THREE.Geometry();
		var mesh = new THREE.Mesh( new THREE.SphereGeometry( 0.035, 24, 24 ) );
		mesh.updateMatrix();

		arrowGeometry.merge( mesh.geometry, mesh.matrix );


		//linea X
		var lineX = new THREE.Line( new CircleGeometry( 0.45, 'x', 0.03, 0.21 ), new GizmoLineMaterial( { color: 0x166F2E } ) );
		var fatLineXGeometry = new THREE.LineGeometry().fromLine(lineX);
		var fatLineX1 = new THREE.Line2( fatLineXGeometry, new GizmoLineMaterial( { color: 0x166F2E, linewidth : 0.001, opacity: 0.62 } ) );

		var lineX = new THREE.Line( new CircleGeometry( 0.45, 'x', 0.295, 0.48 ), new GizmoLineMaterial( { color: 0x166F2E } ) );
		var fatLineXGeometry = new THREE.LineGeometry().fromLine(lineX);
		var fatLineX2 = new THREE.Line2( fatLineXGeometry, new GizmoLineMaterial( { color: 0x166F2E, linewidth : 0.001, opacity: 0.62 } ) );

		//linea Y
		var lineY = new THREE.Line( new CircleGeometry( 0.45, 'y', 0.03, 0.21 ), new GizmoLineMaterial( { color: 0x00a5b6 } ) )
		var fatLineYGeometry = new THREE.LineGeometry().fromLine(lineY);
		var fatLineY1 = new THREE.Line2( fatLineYGeometry, new GizmoLineMaterial( { color: 0x00a5b6, linewidth : 0.001, opacity: 0.62 } ) );

		var lineY = new THREE.Line( new CircleGeometry( 0.45, 'y', 0.295, 0.48 ), new GizmoLineMaterial( { color: 0x00a5b6 } ) )
		var fatLineYGeometry = new THREE.LineGeometry().fromLine(lineY);
		var fatLineY2 = new THREE.Line2( fatLineYGeometry, new GizmoLineMaterial( { color: 0x00a5b6, linewidth : 0.001, opacity: 0.62 } ) );

		//linea Z
		var lineZ = new THREE.Line( new CircleGeometry( 0.45, 'z', 0.03, 0.21 ), new GizmoLineMaterial( { color: 0xE67E22 } ) )
		var fatLineZGeometry = new THREE.LineGeometry().fromLine(lineZ);
		var fatLineZ1 = new THREE.Line2( fatLineZGeometry, new GizmoLineMaterial( { color: 0xE67E22, linewidth : 0.001, opacity: 0.62 } ) );

		var lineZ = new THREE.Line( new CircleGeometry( 0.45, 'z', 0.295, 0.48 ), new GizmoLineMaterial( { color: 0xE67E22 } ) )
		var fatLineZGeometry = new THREE.LineGeometry().fromLine(lineZ);
		var fatLineZ2 = new THREE.Line2( fatLineZGeometry, new GizmoLineMaterial( { color: 0xE67E22, linewidth : 0.001, opacity: 0.62 } ) );



		//quote
		this.quotasGizmos = {
			X : [
				[this.makeTextSprite("0°"), [ 0,0,0 ], [ 0, 0, 0 ] ]
			],
			Y : [
				[this.makeTextSprite("0°"), [ 0,0,0 ], [0,0,0]]
			],
			Z : [
				[this.makeTextSprite("0°"), [ 0,0,0 ], [0,0,0]]
			]
		}

		this.handleGizmos = {

			X: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0x166F2E, opacity: 0.62 } ) ), [ 0, 0.45 * Math.cos(Math.PI / 4), 0.45 * Math.sin(Math.PI / 4) ], [ 0, 0, - Math.PI / 2 ] ],
				[ fatLineX1 ],
				[ fatLineX2 ]
			],

			Y: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0x00a5b6, opacity: 0.62 } ) ), [ 0.45 * Math.cos(Math.PI / 4), 0,  0.45 * Math.sin(Math.PI / 4) ], [ 0, 0, - Math.PI / 2 ] ],
				[ fatLineY1 ],
				[ fatLineY2 ]
			],

			Z: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0xE67E22, opacity: 0.62 } ) ), [ 0.45 * Math.cos(Math.PI / 4), 0.45 * Math.sin(Math.PI / 4), 0  ], [ 0, 0, - Math.PI / 2 ] ],
				[ fatLineZ1 ],
				[ fatLineZ2 ]
			]

		};

		this.pickerGizmos = {

			X: [
				[ new THREE.Mesh( arrowGeometry, pickerMaterial ), [ 0, 0.45 * Math.cos(Math.PI / 4), 0.45 * Math.sin(Math.PI / 4) ], [ 0, 0, - Math.PI / 2 ] ]
			],

			Y: [
				[ new THREE.Mesh( arrowGeometry, pickerMaterial ), [ 0.45 * Math.cos(Math.PI / 4), 0,  0.45 * Math.sin(Math.PI / 4) ], [ 0, 0, - Math.PI / 2 ] ]
			],

			Z: [
				[ new THREE.Mesh( arrowGeometry, pickerMaterial ), [ 0.45 * Math.cos(Math.PI / 4), 0.45 * Math.sin(Math.PI / 4), 0  ], [ 0, 0, - Math.PI / 2 ] ]
			]

		};

		this.setActivePlane = function ( axis ) {

			//if ( axis === "E" ) this.activePlane = this.planes[ "XYZE" ];

			if ( axis === "X" ) this.activePlane = this.planes[ "YZ" ];

			if ( axis === "Y" ) this.activePlane = this.planes[ "XZ" ];

			if ( axis === "Z" ) this.activePlane = this.planes[ "XY" ];

		};

		this.update = function ( rotation ) {
			this.rotation.copy(rotation);

			this.updateMatrix();
		};

		this.updateQuotas = function (object,axis,mode) {
			
			if(mode == this.mode){
				if(axis != null){
					//$(".transform-label").removeClass("show").removeClass("active");
				}
				var positions = {
					"X" : new THREE.Vector3(-0.1, 0.45 * Math.cos(Math.PI / 4), 0.45 * Math.sin(Math.PI / 4)),
					"Y" : new THREE.Vector3(0.45 * Math.cos(Math.PI / 4) + 0.1, 0,  0.45 * Math.sin(Math.PI / 4)),
					"Z" : new THREE.Vector3(0.45 * Math.cos(Math.PI / 4) + 0.1, 0.45 * Math.sin(Math.PI / 4), 0),
				}
				this.traverse( function( child ) {
					if(child.gizmoType == "quota"){
					child.visible = false;
					if(child.axis == axis && object.children && object.children[0] && object.children[0].rawTransform){
						var newValue = scope.formatNumber(THREE.Math.radToDeg(object.children[0].rawTransform["rotation"][axis.toLowerCase()] + scope.rotation[axis.toLowerCase()],1));
						scope.updateText(child,newValue+"°");
						$("#rotate-label-"+axis+" .input-number").val(newValue);
						child.visible = true;
						}
						child.position.copy(positions[child.name]);
					}
				});	
			}
		};

		this.highligtGuide = function(axis){
			this.traverse( function( child ) {
				if(child.guideAxis){
					if(child.guideAxis == axis){
						child.visible = true;
					}else{
						child.visible = false;
					}
				}
			});
		}

		this.init();
		this.mode = "rotate";
	};

	THREE.TransformGizmoRotate.prototype = Object.create( THREE.TransformGizmo.prototype );
	THREE.TransformGizmoRotate.prototype.constructor = THREE.TransformGizmoRotate;

	THREE.TransformGizmoScale = function (scene) {

		THREE.TransformGizmo.call( this );
		var scope = this;
		this.scene = scene;
		var _lockQuota = false;
		var arrowGeometry = new THREE.Geometry();
		var mesh = new THREE.Mesh( new THREE.BoxGeometry( 0.05, 0.05, 0.05 ) );
		mesh.position.y = 0.2;
		mesh.updateMatrix();

		arrowGeometry.merge( mesh.geometry, mesh.matrix );

		//linea X
		var lineXGeometry = new THREE.BufferGeometry();
		lineXGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 0.657, 0, 0,  0.715, 0, 0  ], 3 ) );
		var lineX = new THREE.Line( lineXGeometry, new GizmoLineMaterial( { color: 0x00a5b6 } ) );
		var fatLineXGeometry = new THREE.LineGeometry().fromLine(lineX);
		var fatLineX = new THREE.Line2( fatLineXGeometry, new GizmoLineMaterial( { color: 0x166F2E, linewidth : 0.001, opacity: 0.62 } ) );

		//linea Y
		var lineYGeometry = new THREE.BufferGeometry();
		lineYGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 0, 0.657, 0,  0, 0.715, 0 ], 3 ) );
		var lineY = new THREE.Line( lineYGeometry, new GizmoLineMaterial( { color: 0x00a5b6 } ) )
		var fatLineYGeometry = new THREE.LineGeometry().fromLine(lineY);
		var fatLineY = new THREE.Line2( fatLineYGeometry, new GizmoLineMaterial( { color: 0x00a5b6, linewidth : 0.001, opacity: 0.62 } ) );

		//linea Z
		var lineZGeometry = new THREE.BufferGeometry();
		lineZGeometry.addAttribute( 'position', new THREE.Float32BufferAttribute( [ 0, 0, 0.657,  0, 0, 0.715 ], 3 ) );
		var lineZ = new THREE.Line( lineZGeometry, new GizmoLineMaterial( { color: 0xE67E22 } ) )
		var fatLineZGeometry = new THREE.LineGeometry().fromLine(lineZ);
		var fatLineZ = new THREE.Line2( fatLineZGeometry, new GizmoLineMaterial( { color: 0xE67E22, linewidth : 0.001, opacity: 0.62 } ) );

		this.handleGizmos = {

			X: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0x166F2E, opacity: 0.62 } ) ), [ 0.38, 0, 0 ], [ 0, 0, - Math.PI / 2 ] ],
				[ fatLineX ]
			],

			Y: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0x00a5b6, opacity: 0.62 } ) ), [ 0, 0.38, 0 ] ],
				[ fatLineY ]
			],

			Z: [
				[ new THREE.Mesh( arrowGeometry, new GizmoMaterial( { color: 0xE67E22, opacity: 0.62 } ) ), [ 0, 0, 0.38 ], [ Math.PI / 2, 0, 0 ] ],
				[ fatLineZ ]
			],

			XYZ: [
				[ new THREE.Mesh( new THREE.BoxGeometry( 0.075, 0.075, 0.075 ), new GizmoMaterial( { color: 0xffffff, opacity: 0.18 } ) ) ]
			]

		};

		this.pickerGizmos = {

			X: [
				[ new THREE.Mesh( new THREE.BoxGeometry( 0.1, 0.1, 0.1 ), pickerMaterial ), [ 0.58, 0, 0 ], [ 0, 0, - Math.PI / 2 ] ]
			],

			Y: [
				[ new THREE.Mesh( new THREE.BoxGeometry( 0.1, 0.1, 0.1 ), pickerMaterial ), [ 0, 0.58, 0 ] ]
			],

			Z: [
				[ new THREE.Mesh( new THREE.BoxGeometry( 0.1, 0.1, 0.1 ), pickerMaterial ), [ 0, 0, 0.58 ], [ Math.PI / 2, 0, 0 ] ]
			],

			XYZ: [
				[ new THREE.Mesh( new THREE.BoxGeometry( 0.1, 0.1, 0.1 ), pickerMaterial ) ]
			]

		};

		//quote
		//linee per le dimensioni delle quote
		var geometryX = new THREE.Geometry();
		geometryX.vertices.push(new THREE.Vector3( 0,0,0 ),new THREE.Vector3( 0,0,0 ));
		var materialX = new THREE.LineBasicMaterial({color: 0x000000, opacity:1, depthFunc: THREE.AlwaysDepth});
		var quotaDimX = new THREE.LineSegments( geometryX, materialX );

		var geometryY = new THREE.Geometry();
		geometryY.vertices.push(new THREE.Vector3( 0,0,0 ),new THREE.Vector3( 0,0,0 ));
		var materialY = new THREE.LineBasicMaterial({color: 0x000000, opacity:1, depthFunc: THREE.AlwaysDepth});
		var quotaDimY = new THREE.LineSegments( geometryY, materialY );

		var geometryZ = new THREE.Geometry();
		geometryZ.vertices.push(new THREE.Vector3( 0,0,0 ),new THREE.Vector3( 0,0,0 ));
		var materialZ = new THREE.LineBasicMaterial({color: 0x000000, opacity:1, depthFunc: THREE.AlwaysDepth});
		var quotaDimZ = new THREE.LineSegments( geometryZ, materialZ );

		this.quotasGizmos = {
			X : [
				[this.makeTextSprite("0mm"), [ 0,0,0 ], [0,0,0]]
			],
			Y : [
				[this.makeTextSprite("0mm"), [ 0,0,0 ], [0,0,0]]
			],
			Z : [
				[this.makeTextSprite("0mm"), [ 0,0,0 ], [0,0,0]]
			]
		}

		this.quotasLinesGizmos = {
			X : quotaDimX,
			Y : quotaDimY,
			Z : quotaDimZ
		}

		this.lockQuota = function(flag){
			_lockQuota = flag;
		}

		this.setActivePlane = function ( axis, eye ) {

			var tempMatrix = new THREE.Matrix4();
			eye.applyMatrix4( tempMatrix.getInverse( tempMatrix.extractRotation( this.planes[ "XY" ].matrixWorld ) ) );

			if ( axis === "X" ) {

				this.activePlane = this.planes[ "XY" ];
				if ( Math.abs( eye.y ) > Math.abs( eye.z ) ) this.activePlane = this.planes[ "XZ" ];

			}

			if ( axis === "Y" ) {

				this.activePlane = this.planes[ "XY" ];
				if ( Math.abs( eye.x ) > Math.abs( eye.z ) ) this.activePlane = this.planes[ "YZ" ];

			}

			if ( axis === "Z" ) {

				this.activePlane = this.planes[ "XZ" ];
				if ( Math.abs( eye.x ) > Math.abs( eye.y ) ) this.activePlane = this.planes[ "YZ" ];

			}

			if ( axis === "XYZ" ) this.activePlane = this.planes[ "XYZE" ];

		};

		//calcola il boundingbox della mesh
		this.computeMeshBB = function(mesh){
			var realMesh = mesh;
			
			realMesh.geometry.computeBoundingBox();
			var workableBox = realMesh.geometry.boundingBox.clone();
		    workableBox.applyMatrix4(mesh.matrixWorld);
		    
		    return workableBox;
		}
		
		//calcola le dimensioni del boundingbox della mesh
		this.computeMeshSizes = function(mesh){
			var workableBox = scope.computeMeshBB(mesh);
			
		    return workableBox.max.sub(workableBox.min);
		}

		this.highligtGuide = function(axis){
			this.traverse( function( child ) {
				if(child.guideAxis && child.guideType == "line"){
					if(child.guideAxis == axis || axis == "XYZ"){
						child.visible = true;
					}else{
						child.visible = false;
					}
				}
			});
		}

		this.updateQuotas = function (object,axes,mode) {
			
			var lockedAxis = null;
			var quotaLineX = this.scene.getObjectByName("quota-line-X");
			var quotaLineY = this.scene.getObjectByName("quota-line-Y");
			var quotaLineZ = this.scene.getObjectByName("quota-line-Z");

			if(quotaLineX){quotaLineX.material.opacity = 0;quotaLineX.visible = false;}
			if(quotaLineY){quotaLineY.material.opacity = 0;quotaLineY.visible = false;}
			if(quotaLineZ){quotaLineZ.material.opacity = 0;quotaLineZ.visible = false;}

			if($(".axis-label.show.active").length > 0){
				lockedAxis = $(".axis-label.show.active").data("axis");

				if(!axes || axes == null){
					axes = lockedAxis;
				}else{
					axes += lockedAxis;
				}
			}


			if(!axes || axes == null){
				return;
			}

			var axesExploded = axes.split("");
			
			if((mode == this.mode)){
				
				var positions = {
					"X" : new THREE.Vector3(0.6, 0.15, 0),
					"Y" : new THREE.Vector3(0.22, 0.58, 0),
					"Z" : new THREE.Vector3(-0.22, 0, 0.58)
				}

				
				for(var a=0 ; a<axesExploded.length; a++){
					var axis = axesExploded[a];

					var bb = this.computeMeshBB(object);

					var objWorldPosition = new THREE.Vector3();
					object.getWorldPosition(objWorldPosition);

					var objectDimensions = scope.computeMeshSizes(object);
					
					this.traverse( function( child ) {
						if(child.gizmoType == "quota"){
							child.visible = false;

							if((child.axis == axis) || axes == "XYZ"){
								
								var newValue = scope.formatNumber(objectDimensions[axis.toLowerCase()],1);
								if($("#scale-label-"+axis+" .input-number").val() == 0){
									$("#scale-label-"+axis+" .input-number").val(newValue);
								}

								//console.log(newValue);
								scope.updateText(child,newValue+"mm");
								if(_lockQuota){
									$("#scale-label-"+axis+" .input-number").val(newValue);
								}

								if($("#scale-label-"+axis+".show.active").length > 0){
									child.visible = false;
								}else{
									child.visible = true;	
								}
								

								
								child.position.copy(positions[child.name]);
							}else{
								if(lockedAxis == axis){
									child.visible = true;
								}else{
									child.visible = false;	
								}
								
							}
						}
					});
				}
			
			}

			//aggiornamento linee
			if(object){
				for(var a=0 ; a<axesExploded.length; a++){
					var axis = axesExploded[a];

					var bb = this.computeMeshBB(object);

					var objWorldPosition = new THREE.Vector3();
					object.getWorldPosition(objWorldPosition);

					var objectDimensions = scope.computeMeshSizes(object);
					
					var axes2 = [axis,lockedAxis]; 
					
					for(var a2=0; a2<axes2.length;a2++){
						var ax = axes2[a2];

						if((mode != this.mode && lockedAxis != ax) || ax == null){
							continue;
						}

						var child = this.scene.getObjectByName("quota-line-"+ax);
						var geometry = new THREE.Geometry();

						child.visible = true;
						child.material.opacity = 1;
						switch(ax){
							case "X":
								geometry.vertices.push(
									//linea verticale sx
									new THREE.Vector3( 
										- objectDimensions.x / 2,
										0,
										-2
									),
									new THREE.Vector3( 
										- objectDimensions.x / 2,
										0,
										2
									),

									//linea orizzontale
									new THREE.Vector3( 
										- objectDimensions.x / 2,
										0,
										0
									),
									new THREE.Vector3(
										objectDimensions.x / 2,
										0,
										0
									),

									//linea verticale dx
									new THREE.Vector3( 
										objectDimensions.x / 2,
										0,
										- 2
									),
									new THREE.Vector3( 
										objectDimensions.x / 2,
										0,
										2
									)
								);

								child.geometry = geometry;
								child.position.copy(new THREE.Vector3(
									objWorldPosition.x,
									0,
									objWorldPosition.z + objectDimensions.z / 2 + 4
								));
								
								
							break;

							case "Y":
								geometry.vertices.push(
									//linea orizzontale bassa
									new THREE.Vector3( 
										-2,
										-objectDimensions.y/2,
										0 
									),
									new THREE.Vector3( 
										2,
										-objectDimensions.y/2,
										0
									),

									//linea verticale
									new THREE.Vector3( 
										0,
										-objectDimensions.y/2,
										0
									),
									new THREE.Vector3(
										0,
										objectDimensions.y/2,
										0
									),

									//linea orizzontale alta
									new THREE.Vector3( 
										-2,
										objectDimensions.y/2,
										0
									),
									new THREE.Vector3( 
										2,
										objectDimensions.y/2,
										0
									)
								);

								child.geometry = geometry;
								child.position.copy(new THREE.Vector3(
									objWorldPosition.x + (objectDimensions.x / 2) + 4,
									objWorldPosition.y,
									objWorldPosition.z + objectDimensions.z / 2
								));

							break;

							case "Z":
								geometry.vertices.push(
									//linea orizzontale bassa
									new THREE.Vector3( 
										-2,
										0,
										objectDimensions.z / 2
									),
									new THREE.Vector3( 
										2,
										0,
										objectDimensions.z / 2
									),

									//linea verticale
									new THREE.Vector3( 
										0,
										0,
										objectDimensions.z / 2
									),
									new THREE.Vector3(
										0,
										0,
										-objectDimensions.z / 2  
									),

									//linea orizzontale alta
									new THREE.Vector3( 
										-2,
										0,
										-objectDimensions.z / 2
									),
									new THREE.Vector3( 
										2,
										0,
										-objectDimensions.z / 2
									),
								);

								child.geometry = geometry;
								child.position.copy(new THREE.Vector3(
									objWorldPosition.x + objectDimensions.x / 2 + 4,
									0,
									objWorldPosition.z
								));
							break;
						}
					}
					
				}
			}
			

		};

		this.init();
		this.mode = "scale";

	};

	THREE.TransformGizmoScale.prototype = Object.create( THREE.TransformGizmo.prototype );
	THREE.TransformGizmoScale.prototype.constructor = THREE.TransformGizmoScale;

	THREE.TransformControlsCombined = function ( camera, domElement, scene, settings ) {

		// TODO: Make non-uniform scale and rotate play nice in hierarchies
		// TODO: ADD RXYZ contol

		THREE.Object3D.call( this );

		domElement = ( domElement !== undefined ) ? domElement : document;

		this.object = undefined;
		this.settings = settings;
		this.visible = false;
		this.translationSnap = null;
		this.rotationSnap = null;
		this.scaleSnap = null;
		this.space = "world";
		this.size = 1.5;
		this.axis = null;
		this.underground = true;
		this.planeBounds = false;
		this.lockProportions = false;
		this.planeSizes = {
			x : 0,
			y : 0,
			z : 0
		};
		this.camera = camera;
		this.scene = scene;

		var scope = this;
		var labelsEventNamespace = ".transformControlsCombined-" + Math.random().toString(36).slice(2);
		
		var _mode = "translate";
		var _dragging = false;
		var ignoreScaleRelease = false;
		var _plane = "XY";
		var _gizmo = {
			"translate": new THREE.TransformGizmoTranslate(),
			"rotate": new THREE.TransformGizmoRotate(),
			"scale": new THREE.TransformGizmoScale(scene)
		};

		for ( var type in _gizmo ) {
			var gizmoObj = _gizmo[ type ];

			gizmoObj.visible = ( type === _mode );
			this.add( gizmoObj );

		}
		var _prevEl = null;
		var changeEvent = { type: "change" };
		var mouseDownEvent = { type: "mouseDown" };
		var mouseUpEvent = { type: "mouseUp", mode: _mode, point : {} };
		var objectChangeEvent = { type: "objectChange" };
		var objectChangedLabelsEvent = {type : "objectChangedLabel"};

		var ray = new THREE.Raycaster();
		var pointerVector = new THREE.Vector2();

		var point = new THREE.Vector3();
		var offset = new THREE.Vector3();

		var rotation = new THREE.Vector3();
		var offsetRotation = new THREE.Vector3();
		var scale = 1;

		var lookAtMatrix = new THREE.Matrix4();
		var eye = new THREE.Vector3();

		var tempMatrix = new THREE.Matrix4();
		var tempVector = new THREE.Vector3();
		var tempQuaternion = new THREE.Quaternion();
		var unitX = new THREE.Vector3( 1, 0, 0 );
		var unitY = new THREE.Vector3( 0, 1, 0 );
		var unitZ = new THREE.Vector3( 0, 0, 1 );

		var quaternionXYZ = new THREE.Quaternion();
		var quaternionX = new THREE.Quaternion();
		var quaternionY = new THREE.Quaternion();
		var quaternionZ = new THREE.Quaternion();
		var quaternionE = new THREE.Quaternion();

		var oldPosition = new THREE.Vector3();
		var oldScale = new THREE.Vector3();
		var oldSizes = new THREE.Vector3();
		var oldRotationMatrix = new THREE.Matrix4();

		var parentRotationMatrix  = new THREE.Matrix4();
		var parentScale = new THREE.Vector3();

		var worldPosition = new THREE.Vector3();
		var worldRotation = new THREE.Euler();
		var worldRotationMatrix  = new THREE.Matrix4();
		var camPosition = new THREE.Vector3();
		var camRotation = new THREE.Euler();

		domElement.addEventListener( "mousedown", onPointerDown, false );
		domElement.addEventListener( "touchstart", onPointerDown, false );

		domElement.addEventListener( "mousemove", onPointerHover, false );
		domElement.addEventListener( "touchmove", onPointerHover, false );

		domElement.addEventListener( "mousemove", onPointerMove, false );
		domElement.addEventListener( "touchmove", onPointerMove, false );

		domElement.addEventListener( "mouseup", onPointerUp, false );
		//domElement.addEventListener( "mouseout", onPointerUp, false );
		domElement.addEventListener( "touchend", onPointerUp, false );
		domElement.addEventListener( "touchcancel", onPointerUp, false );
		//domElement.addEventListener( "touchleave", onPointerUp, false );

		//aggiunta input per la modifica delle misure
		var axes = ["X","Y","Z"];
		var rotationLabels = {
			X : {value : 0,step : (this.settings.snap)?this.settings.rotationSnap:1},
			Y : {value : 0,step : (this.settings.snap)?this.settings.rotationSnap:1},
			Z : {value : 0,step : (this.settings.snap)?this.settings.rotationSnap:1}
		};
		
		var scaleLabels = {
			X : {value : 0,step : (this.settings.snap)?this.settings.scaleSnap:1},
			Y : {value : 0,step : (this.settings.snap)?this.settings.scaleSnap:1},
			Z : {value : 0,step : (this.settings.snap)?this.settings.scaleSnap:1}
		};	
		
		var maxes = {
			X : this.settings.gridSize.w,
			Y : this.settings.maxPlaneHeight,
			Z : this.settings.gridSize.h,
		}

		this.nextForTab = {
			"X" : "Y",
			"Y" : "Z",
			"Z" : "X"
		};
		this.endEvent = { type: 'end' };

		this.quotasTranslations = {
			rotate : {
				X : new THREE.Vector3(20,0,0),
				Y : new THREE.Vector3(),
				Z : new THREE.Vector3(),
			},
			scale : {
				X : new THREE.Vector3(),
				Y : new THREE.Vector3(),
				Z : new THREE.Vector3(20,0,0),
			}
		};

		//calcola il boundingbox della mesh
		this.computeMeshBB = function(mesh){
			var realMesh = mesh;
			
			realMesh.geometry.computeBoundingBox();
			var workableBox = realMesh.geometry.boundingBox.clone();
		    workableBox.applyMatrix4(mesh.matrixWorld);
		    
		    return workableBox;
		}
		
		//calcola le dimensioni del boundingbox della mesh
		this.computeMeshSizes = function(mesh){
			var workableBox = scope.computeMeshBB(mesh);
			
		    return workableBox.max.sub(workableBox.min);
		}

		for(var a=0;a<axes.length;a++){
			var axis = axes[a];		
			$("<div class='axis-label transform-label' id='scale-label-"+axis+"' data-gizmo='scale' data-axis='"+axis+"'><input type='number' class='input-number' value='"+scaleLabels[axis]["value"]+"' min=0 max="+maxes[axis]+" step='"+scaleLabels[axis]["step"]+"' /><span class='measure-unit'>mm</span></div>").appendTo(".cad-stuff");	
			$("<div class='rotation-label transform-label' id='rotate-label-"+axis+"' data-gizmo='rotate' data-axis='"+axis+"'><input type='number' class='input-number' min=-360 max=360 value='"+rotationLabels[axis]["value"]+"' step='"+rotationLabels[axis]["step"]+"' /><span class='measure-unit'>&deg;</span></div>").appendTo(".cad-stuff");	
		}

		//listeners per le transform labels
		//$("#main").on("mouseup touchend",".transform-label .input-number",function(event){});

		function getScaleLabelTarget() {
			if(_mode !== "scale" || !scaleAllowed()) return null;
			if (
				!scope.object ||
				!scope.object.scale ||
				!scope.object.geometry
			) {
				return null;
			}

			if (!scope.object.geometry.boundingBox) {
				scope.object.geometry.computeBoundingBox();
			}

			if (!scope.object.geometry.boundingBox) {
				return null;
			}

			return scope.object;
		}

		function getScaleMeasureForAxis(target, axis) {
			if (!target || !axis) {
				return 0;
			}

			if (!target.geometry || typeof target.geometry.computeBoundingBox !== "function") {
				return 0;
			}

			target.geometry.computeBoundingBox();
			if (!target.geometry.boundingBox) {
				return 0;
			}

			var bbox = target.geometry.boundingBox;
			var axisName = axis.toLowerCase();
			var localMeasure = bbox.max[axisName] - bbox.min[axisName];
			if (!isFinite(localMeasure) || localMeasure <= 0) {
				return 0;
			}

			var scaleValue = 1;
			if (target.scale && typeof target.scale[axisName] === "number") {
				scaleValue = target.scale[axisName];
			}

			return localMeasure * scaleValue;
		}

		function getRotationLabelTarget() {
			if (
				!scope.object ||
				!scope.object.rotation ||
				!scope.object.children ||
				!scope.object.children[0] ||
				!scope.object.children[0].rawTransform
			) {
				return null;
			}

			return scope.object;
		}

		$("#main").on("keydown" + labelsEventNamespace, ".rotation-label .input-number", function(event){
			switch(event.keyCode){
				case 9: //tab
					event.preventDefault();
					event.stopPropagation();
					
					scope.endEvent.refreshLabels = false;
					
					var axis = $(this).closest(".transform-label").data("axis");
					var rotationTarget = getRotationLabelTarget();
					
				if(rotationTarget){
					rotationTarget.rotation.copy(
						new THREE.Euler(
							THREE.Math.degToRad($("#rotate-label-X .input-number").val()) - rotationTarget.children[0].rawTransform.rotation.x,
							THREE.Math.degToRad($("#rotate-label-Y .input-number").val()) - rotationTarget.children[0].rawTransform.rotation.y,
							THREE.Math.degToRad($("#rotate-label-Z .input-number").val()) - rotationTarget.children[0].rawTransform.rotation.z,
							"XYZ"
						)
					);
				}
					
					//var isTouch = (typeof(event.touches) != "undefined");

					scope.hideEditableQuotas();


					_gizmo[ "rotate" ].traverse(function(child){
						if(child.gizmoType == "quota" && child.axis == scope.nextForTab[axis]){
							var childPos = new THREE.Vector3();
							child.getWorldPosition(childPos);
							childPos.add(scope.quotasTranslations["rotate"][scope.nextForTab[axis]]);

							var pointDrag = scope.getScreenXY(childPos);
							var inputField = $("#rotate-label-"+scope.nextForTab[axis]);
							inputField
								.addClass("show active")
								.offset({ 
									top 	: pointDrag.y - (inputField.height()) + $("#draw-area").offset().top, 
									left 	: pointDrag.x 
								});

							inputField.find(".input-number").focus().select();
						}
					});	

					scope.dispatchEvent(objectChangedLabelsEvent);
					scope.dispatchEvent(changeEvent);

					//$("#rotate-label-"+scope.nextForTab[axis]).addClass("show active");
		
				break;
				case 13: //invio
					event.preventDefault();
					var rotationTarget = getRotationLabelTarget();
				if(rotationTarget){
					rotationTarget.rotation.copy(
						new THREE.Euler(
							THREE.Math.degToRad($("#rotate-label-X .input-number").val()) - rotationTarget.children[0].rawTransform.rotation.x,
							THREE.Math.degToRad($("#rotate-label-Y .input-number").val()) - rotationTarget.children[0].rawTransform.rotation.y,
							THREE.Math.degToRad($("#rotate-label-Z .input-number").val()) - rotationTarget.children[0].rawTransform.rotation.z,
							"XYZ"
						)
					);
				} else {
					return;
				}
					
					scope.dispatchEvent(objectChangedLabelsEvent);
					scope.dispatchEvent(changeEvent);
					
				break;
			}
		});

		$("#main").on("keydown" + labelsEventNamespace, ".axis-label .input-number", function(event){
			switch(event.keyCode){
				case 9: //tab
					event.preventDefault();
					event.stopPropagation();
					
					scope.endEvent.refreshLabels = false;
					
					var axis = $(this).closest(".transform-label").data("axis");
					var scaleTarget = getScaleLabelTarget();
					if (!scaleTarget) {
						return;
					}
					
					var objScale = scaleTarget.scale.clone();
					
					var inputVal = Math.max(0.1,$(this).val());
					var max = $(this).attr("max");
					var min = $(this).attr("min");
					
					inputVal = Math.min(max,inputVal);
					inputVal = Math.max(min,inputVal);
					
					var axis = $(this).closest(".axis-label").data("axis");
					var currentMeasure = getScaleMeasureForAxis(scaleTarget, axis);
					if (currentMeasure <= 0) {
						return;
					}

					//calcolo la nuova scala rispetto alla misura world corrente
					var newScale = scaleTarget.scale[axis.toLowerCase()] * (inputVal / currentMeasure);
					newScale = Math.max(0.01,newScale);
					
					objScale[axis.toLowerCase()] = newScale;
					if(scope.settings.lockProportions){
						objScale.copy(new THREE.Vector3(newScale,newScale,newScale));
					}
					scaleTarget.scale.copy(objScale);

					scope.hideEditableQuotas();

					_gizmo[ "scale" ].traverse(function(child){
						if(child.gizmoType == "quota" && child.axis == scope.nextForTab[axis]){
							var childPos = new THREE.Vector3();
							child.getWorldPosition(childPos);
							childPos.add(scope.quotasTranslations["scale"][scope.nextForTab[axis]]);
							
							var pointDrag = scope.getScreenXY(childPos);
							var inputField = $("#scale-label-"+scope.nextForTab[axis]);
							inputField
								.addClass("show active")
								.offset({ 
									top 	: pointDrag.y - (inputField.height()) + $("#draw-area").offset().top, 
									left 	: pointDrag.x 
								});
							inputField.find(".input-number").focus().select();
						}
					});

					scope.dispatchEvent(objectChangedLabelsEvent);
					scope.dispatchEvent(changeEvent);
				break;
				case 13: //invio
					event.preventDefault();
					var scaleTarget = getScaleLabelTarget();
					if (!scaleTarget) {
						return;
					}
					var objScale = scaleTarget.scale.clone();
			
					var inputVal = Math.max(0.1,$(this).val());
					var max = $(this).attr("max");
					var min = $(this).attr("min");
					
					inputVal = Math.min(max,inputVal);
					inputVal = Math.max(min,inputVal);
					
					var axis = $(this).closest(".axis-label").data("axis");
					var currentMeasure = getScaleMeasureForAxis(scaleTarget, axis);
					if (currentMeasure <= 0) {
						return;
					}

					//calcolo la nuova scala rispetto alla misura world corrente
					var newScale = scaleTarget.scale[axis.toLowerCase()] * (inputVal / currentMeasure);
					newScale = Math.max(0.01,newScale);
					
					objScale[axis.toLowerCase()] = newScale;
					if(scope.settings.lockProportions){
						objScale.copy(new THREE.Vector3(newScale,newScale,newScale));
					}
					scaleTarget.scale.copy(objScale);
					
					scope.dispatchEvent(objectChangedLabelsEvent);
					scope.dispatchEvent(changeEvent);
				break;
			}
		});

		this.dispose = function () {

			$("#main").off(labelsEventNamespace);

			domElement.removeEventListener( "mousedown", onPointerDown );
			domElement.removeEventListener( "touchstart", onPointerDown );

			domElement.removeEventListener( "mousemove", onPointerHover );
			domElement.removeEventListener( "touchmove", onPointerHover );

			domElement.removeEventListener( "mousemove", onPointerMove );
			domElement.removeEventListener( "touchmove", onPointerMove );

			domElement.removeEventListener( "mouseup", onPointerUp );
			//domElement.removeEventListener( "mouseout", onPointerUp );
			domElement.removeEventListener( "touchend", onPointerUp );
			domElement.removeEventListener( "touchcancel", onPointerUp );
			//domElement.removeEventListener( "touchleave", onPointerUp );

		};

		this.attach = function ( object ) {
			this.object = object;
			this.visible = true;
			this.update();
			scope.dispatchEvent( {type:"attached"} );

			for(var mode in _gizmo){
				_gizmo[mode].toggle(true);
			}
		};

		this.detach = function () {
			this.object = undefined;
			this.visible = false;
			this.axis = null;
			this.scene.getObjectByName("quota-line-X").visible = false;
			this.scene.getObjectByName("quota-line-Y").visible = false;
			this.scene.getObjectByName("quota-line-Z").visible = false;
			/*_gizmo[ "rotate" ].traverse(function(child){
				if(child.gizmoType == "quota"){child.visible = false;}
			});
			_gizmo[ "scale" ].traverse(function(child){
				if(child.gizmoType == "quota"){console.log("quo");child.visible = false;}
			});*/
			_gizmo["rotate"].updateQuotas(this.object,this.axis,"translate");
			_gizmo["scale"].updateQuotas(this.object,this.axis,"translate");

			this.setMode("translate");
		};
		
		this.getMode = function(){
			return _mode;
		}
		
		this.getGizmos = function(){
			return _gizmo;
		}

		this.getScreenXY = function(position){
			
			//scope.camera.updateProjectionMatrix();
			var pos = position.clone();
			var projScreenMat = new THREE.Matrix4();
			projScreenMat.multiplyMatrices( scope.camera.projectionMatrix.clone(), scope.camera.matrixWorldInverse.clone() );
			pos.applyMatrix4( projScreenMat );

			
			return {
				x: ( pos.x + 1 ) * $("#draw-area").width() / 2,
				y: ( -pos.y + 1 ) * $("#draw-area").height() / 2 
			};
		}

		this.hideEditableQuotas = function(){
			$(".transform-label.show.active").removeClass("show").removeClass("active");
		}

		this.isDragging = function(){
			return _dragging;
		}

		function scaleAllowed(){
			return !THREE.MeasurementCalibration || !THREE.MeasurementCalibration.protects(scope.object);
		}

		this.cancelScaleDrag = function(){
			if(_mode !== "scale") return;
			if(_dragging) ignoreScaleRelease = true;
			_dragging = false;
			scope.axis = null;
			_gizmo.scale.lockQuota(false);
			$(".transform-label[data-gizmo='scale']").removeClass("show active");
		};

		this.setMode = function ( mode ) {
			if(mode === "scale" && !scaleAllowed()){
				if(_mode !== "scale") return;
				mode = "translate";
			}

			_mode = mode ? mode : _mode;

			if ( _mode === "scale" ) scope.space = "local";
			
			//for ( var type in _gizmo ) _gizmo[ type ].visible = ( type === _mode );
			for ( var type in _gizmo ) _gizmo[ type ].visible = true;
			
			this.update();
			scope.dispatchEvent( changeEvent );

		};

		this.setTranslationSnap = function ( translationSnap ) {

			scope.translationSnap = translationSnap;

		};

		this.setRotationSnap = function ( rotationSnap ) {

			scope.rotationSnap = rotationSnap;

		};
		
		this.setScaleSnap = function ( scaleSnap ) {

			scope.scaleSnap = scaleSnap;

		};
		
		this.toggleLockProportions = function(toggle){
			
			if(typeof(toggle) != "undefined"){
				scope.lockProportions = toggle;
			}else{
				scope.lockProportions = !scope.lockProportions;	
			}
			
		}

		this.setSize = function ( size ) {

			scope.size = size;
			this.update();
			scope.dispatchEvent( changeEvent );

		};

		this.setCamera = function ( newCamera ) {
			camera = newCamera;
			scope.camera = newCamera;
			this.update();
			scope.dispatchEvent( changeEvent );
		};

		this.setSpace = function ( space ) {

			scope.space = space;
			this.update();
			scope.dispatchEvent( changeEvent );

		};

		this.update = function () {

			if ( scope.object === undefined ) return;
			_gizmo.scale.visible = scaleAllowed();
			
			scope.object.updateMatrixWorld();
			worldPosition.setFromMatrixPosition( scope.object.matrixWorld );
			worldRotation.setFromRotationMatrix( tempMatrix.extractRotation( scope.object.matrixWorld ) );

			camera.updateMatrixWorld();
			camPosition.setFromMatrixPosition( camera.matrixWorld );
			camRotation.setFromRotationMatrix( tempMatrix.extractRotation( camera.matrixWorld ) );

			scale = worldPosition.distanceTo( camPosition ) / 6 * scope.size;
			this.position.copy( worldPosition );
			this.scale.set( scale, scale, scale );

			eye.copy( camPosition ).sub( worldPosition ).normalize();

			
			_gizmo[ _mode ].highlight( scope.axis,_mode );
			_gizmo["rotate"].updateQuotas(scope.object,scope.axis,_mode);
			_gizmo["scale"].updateQuotas(scope.object,scope.axis,_mode);

			var mode = "";

			if(_mode != "rotate"){
				_gizmo[ "translate" ].highlightLines( scope.axis );
				_gizmo[ "scale" ].highlightLines( scope.axis );
			}else{
				for(mode in _gizmo){
					_gizmo[ mode ].highlightLines( scope.axis );
				}
				_gizmo[ _mode ].update( scope.object.rotation );
				
			}

		};

		function onPointerHover( event ) {
			if ( scope.object === undefined || _dragging === true || ( event.button !== undefined && event.button !== 0 ) ) return;

			var pointer = event.changedTouches ? event.changedTouches[ 0 ] : event;

			var pickers = [];
			var mode = "";
			for(mode in _gizmo){
				if(mode === "scale" && !scaleAllowed()) continue;
				for(var p=0;p<_gizmo[ mode ].pickers.children.length;p++){
					var pickerChild = _gizmo[ mode ].pickers.children[p];
					pickerChild.mode = mode;

					pickers.push(pickerChild);
				}
			}

			

			//var intersect = intersectObjects( pointer, _gizmo[ _mode ].pickers.children );
			var intersect = intersectObjects( pointer, pickers );


			var axis = null;
			var isTouch = (typeof(event.touches) != "undefined");
			if ( intersect && !isTouch) {

				axis = intersect.object.name;

				scope.setMode(intersect.object.mode);

				event.preventDefault();

			}else{
				axis = null;
				//transformingObject = false;
			}

			if ( scope.axis !== axis ) {

				scope.axis = axis;
				scope.update();
				scope.dispatchEvent( changeEvent );

			}



		}

		function onPointerDown( event ) {
			ignoreScaleRelease = false;
			if(_mode === "scale" && !scaleAllowed()) return;
			if ( scope.object === undefined || _dragging === true || ( event.button !== undefined && event.button !== 0 ) ) return;

			var pointer = event.changedTouches ? event.changedTouches[ 0 ] : event;

			if ( pointer.button === 0 || pointer.button === undefined ) {
				var mod = "";
				for(mod in _gizmo){
					if(mod === "scale" && !scaleAllowed()) continue;

					var intersect = intersectObjects( pointer, _gizmo[ mod ].pickers.children );

					if ( intersect ) {
						_mode = mod;
						event.preventDefault();
						event.stopPropagation();

						scope.setMode(_mode);

						scope.dispatchEvent( mouseDownEvent );

						scope.axis = intersect.object.name;

						scope.update();

						eye.copy( camPosition ).sub( worldPosition ).normalize();

						_gizmo[ _mode ].setActivePlane( scope.axis, eye );

						var planeIntersect = intersectObjects( pointer, [ _gizmo[ _mode ].activePlane ] );
						
						if ( planeIntersect ) {

							oldPosition.copy( scope.object.position );
							oldScale.copy( scope.object.scale );

							if(scope.object.bb){
								var workableBox = scope.object.bb.clone();							
							}else{
								scope.object.geometry.computeBoundingBox();
								var workableBox = scope.object.geometry.boundingBox.clone();
							}

							//var workableBox = scope.object.bb.clone();
							workableBox.applyMatrix4(scope.object.matrixWorld);
							oldSizes = workableBox.max.sub(workableBox.min);

							oldRotationMatrix.extractRotation( scope.object.matrix );
							worldRotationMatrix.extractRotation( scope.object.matrixWorld );

							parentRotationMatrix.extractRotation( scope.object.parent.matrixWorld );
							parentScale.setFromMatrixScale( tempMatrix.getInverse( scope.object.parent.matrixWorld ) );

							offset.copy( planeIntersect.point );

						}

					}else{
						continue;
					}
				}

			}

			_dragging = true;

		}

		function onPointerMove( event ) {
			if(_mode === "scale" && !scaleAllowed()) return;
			if(_dragging){
				if(scope.axis != null){
					$(".transform-label.show.active").removeClass("show").removeClass("active");	
				}else{
					var inputFields = $(".transform-label.show.active");
					if(inputFields.length > 0){
						for(var i=0; i<inputFields.length;i++){
							var inputField = $(inputFields[i]);
							var dataGizmo = inputField.data("gizmo");
							var dataAxis = inputField.data("axis");
							_gizmo[ dataGizmo ].traverse(function(child){
								if(child.gizmoType == "quota" && child.axis == dataAxis){
									var childPos = new THREE.Vector3();
									child.getWorldPosition(childPos);
									childPos.add(scope.quotasTranslations[dataGizmo][dataAxis]);
									var pointDrag = scope.getScreenXY(childPos);
									inputField.offset({ 
										top 	: pointDrag.y - (inputField.height()) + $("#draw-area").offset().top, 
										left 	: pointDrag.x });
								}
							});	
						}					
					}	
				}
			}

			if ( scope.object === undefined || scope.axis === null || _dragging === false || ( event.button !== undefined && event.button !== 0 ) ) return;

			var pointer = event.changedTouches ? event.changedTouches[ 0 ] : event;


			var planeIntersect = intersectObjects( pointer, [ _gizmo[ _mode ].activePlane ] );


			if ( planeIntersect === false ) return;

			event.preventDefault();
			event.stopPropagation();
			
			
			point.copy( planeIntersect.point );

			_gizmo[ _mode ].highligtGuide(scope.axis);

			for(var mode in _gizmo){
				if(mode != _mode){
					_gizmo[mode].toggle(false);
				}else{
					_gizmo[mode].toggle(true,scope.axis);
				}
			}

			if ( _mode === "translate" ) {

				point.sub( offset );
				point.multiply( parentScale );



				if ( scope.space === "local" ) {

					point.applyMatrix4( tempMatrix.getInverse( worldRotationMatrix ) );

					if ( scope.axis.search( "X" ) === - 1 ) point.x = 0;
					if ( scope.axis.search( "Y" ) === - 1 ) point.y = 0;
					if ( scope.axis.search( "Z" ) === - 1 ) point.z = 0;

					point.applyMatrix4( oldRotationMatrix );

					scope.object.position.copy( oldPosition );
					scope.object.position.add( point );

				}

				if ( scope.space === "world" || scope.axis.search( "XYZ" ) !== - 1 ) {

					if ( scope.axis.search( "X" ) === - 1 ) point.x = 0;
					if ( scope.axis.search( "Y" ) === - 1 ) point.y = 0;
					if ( scope.axis.search( "Z" ) === - 1 ) point.z = 0;

					point.applyMatrix4( tempMatrix.getInverse( parentRotationMatrix ) );

					scope.object.position.copy( oldPosition );
					scope.object.position.add( point );

				}

				if ( scope.translationSnap !== null ) {

					if ( scope.space === "local" ) {

						scope.object.position.applyMatrix4( tempMatrix.getInverse( worldRotationMatrix ) );

					}

					if ( scope.axis.search( "X" ) !== - 1 ) scope.object.position.x = Math.round( scope.object.position.x / scope.translationSnap ) * scope.translationSnap;
					if ( scope.axis.search( "Y" ) !== - 1 ) scope.object.position.y = Math.round( scope.object.position.y / scope.translationSnap ) * scope.translationSnap;
					if ( scope.axis.search( "Z" ) !== - 1 ) scope.object.position.z = Math.round( scope.object.position.z / scope.translationSnap ) * scope.translationSnap;
					
					if(!scope.underground){
						//if(typeof(scope.object.geometry.role) == "undefined" || scope.object.geometry.role != "modifier"){
						var objectSizes = scope.object.sizes;
						var objectHeight = objectSizes.y;
						if(typeof(scope.object.geometry.role) != "undefined" && scope.object.geometry.modifierType == "vertex"){
							var worldVector = scope.object.position.clone();
							worldVector.applyMatrix4( scope.object.parent.matrixWorld );							
							worldVector.y = (worldVector.y >= 0)?worldVector.y:0;
							var localVector = scope.object.parent.worldToLocal(worldVector.clone());
							scope.object.position.copy(localVector.clone());						
						}else{
							scope.object.position.y = (scope.object.position.y >= (objectHeight/2))?scope.object.position.y:(objectHeight/2);	
						}
						//}
					}
					
					if(scope.planeBounds){
						var bbox = scope.object.bb.clone();
						bbox.min.sub(scope.object.position);
						bbox.max.sub(scope.object.position);
						var objectWidth = (bbox.max.x - bbox.min.x);
						var objectHeight = (bbox.max.y - bbox.min.y);
						var objectDepth = (bbox.max.z - bbox.min.z);
						var posClone = scope.object.position.clone();
						
						
						var boundsMin = new THREE.Vector3(
							(-scope.planeSizes.x/2 + (objectWidth/2)),
							(objectHeight/2),
							(-scope.planeSizes.z/2 + (objectDepth/2))
						);
						
						var boundsMax = new THREE.Vector3(
							(scope.planeSizes.x/2 - (objectWidth/2)),
							(scope.planeSizes.y - (objectHeight/2)),
							(scope.planeSizes.z/2 - (objectDepth/2))
						);
						
						scope.object.position.copy(posClone.clamp(boundsMin,boundsMax))
					}
					
					if ( scope.space === "local" ) {

						scope.object.position.applyMatrix4( worldRotationMatrix );

					}

				}

			}else if ( _mode === "scale" ) {

				point.sub( offset );
				point.multiply( parentScale );
				_gizmo[_mode].lockQuota(true);

				if ( scope.space === "local" ) {
					if ( scope.axis === "XYZ" ) {
						scope.lockProportions = true;
					}

					var meshSizes = oldSizes.clone();
					
					point.applyMatrix4( tempMatrix.getInverse( worldRotationMatrix ) );

					
					var step = 1;
					
					if(scope.scaleSnap !== null){
						var refactoredScaleSnap = scope.scaleSnap;
						point.x = (Math.round( point.x / refactoredScaleSnap ) * refactoredScaleSnap);
						point.y = (Math.round( point.y / refactoredScaleSnap ) * refactoredScaleSnap);
						point.z = (Math.round( point.z / refactoredScaleSnap ) * refactoredScaleSnap);

						//console.log(point.x,refactoredScaleSnap);
													
						//step = scope.scaleSnap;
					}
					
					var stop = false;
					if(point[scope.axis.toLowerCase()] > 0){
						stop = true;
					}
					
					if(
						(meshSizes[scope.axis.toLowerCase()] >= scope.planeSizes[scope.axis.toLowerCase()]) && stop
					){
						return;
					}else{
						var newScale = new THREE.Vector3(
							parseFloat(Math.max(((meshSizes.x + (step*point.x)) / meshSizes.x),0.1).toFixed(3)),
							parseFloat(Math.max(((meshSizes.y + (step*point.y)) / meshSizes.y),0.1).toFixed(3)),
							parseFloat(Math.max(((meshSizes.z + (step*point.z)) / meshSizes.z),0.1).toFixed(3)),
						);
					}
					
					if(scope.lockProportions ){
						var ax = scope.axis;
						if ( scope.axis === "XYZ" ) {
							ax = "X";
						}
						scope.object.scale.x = newScale[ax.toLowerCase()];
						scope.object.scale.y = newScale[ax.toLowerCase()];
						scope.object.scale.z = newScale[ax.toLowerCase()];
					}else{
						if ( scope.axis === "X" ) scope.object.scale.x = newScale.x;
						if ( scope.axis === "Y" ) scope.object.scale.y = newScale.y;
						if ( scope.axis === "Z" ) scope.object.scale.z = newScale.z;
					}
					
					if(scope.object.scale.x <= 0) scope.object.scale.x = 0.1; 
					if(scope.object.scale.y <= 0) scope.object.scale.y = 0.1;
					if(scope.object.scale.z <= 0) scope.object.scale.z = 0.1;
				}

			} else if ( _mode === "rotate" ) {

				point.sub( worldPosition );
				point.multiply( parentScale );
				tempVector.copy( offset ).sub( worldPosition );
				tempVector.multiply( parentScale );

				if ( scope.axis === "E" ) {

					point.applyMatrix4( tempMatrix.getInverse( lookAtMatrix ) );
					tempVector.applyMatrix4( tempMatrix.getInverse( lookAtMatrix ) );

					rotation.set( Math.atan2( point.z, point.y ), Math.atan2( point.x, point.z ), Math.atan2( point.y, point.x ) );
					offsetRotation.set( Math.atan2( tempVector.z, tempVector.y ), Math.atan2( tempVector.x, tempVector.z ), Math.atan2( tempVector.y, tempVector.x ) );

					tempQuaternion.setFromRotationMatrix( tempMatrix.getInverse( parentRotationMatrix ) );

					quaternionE.setFromAxisAngle( eye, rotation.z - offsetRotation.z );
					quaternionXYZ.setFromRotationMatrix( worldRotationMatrix );

					tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionE );
					tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionXYZ );

					scope.object.quaternion.copy( tempQuaternion );

				} else if ( scope.axis === "XYZE" ) {

					quaternionE.setFromEuler( point.clone().cross( tempVector ).normalize() ); // rotation axis

					tempQuaternion.setFromRotationMatrix( tempMatrix.getInverse( parentRotationMatrix ) );
					quaternionX.setFromAxisAngle( quaternionE, - point.clone().angleTo( tempVector ) );
					quaternionXYZ.setFromRotationMatrix( worldRotationMatrix );

					tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionX );
					tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionXYZ );

					scope.object.quaternion.copy( tempQuaternion );

				} else if ( scope.space === "local" ) {

					point.applyMatrix4( tempMatrix.getInverse( worldRotationMatrix ) );

					tempVector.applyMatrix4( tempMatrix.getInverse( worldRotationMatrix ) );

					rotation.set( Math.atan2( point.z, point.y ), Math.atan2( point.x, point.z ), Math.atan2( point.y, point.x ) );
					offsetRotation.set( Math.atan2( tempVector.z, tempVector.y ), Math.atan2( tempVector.x, tempVector.z ), Math.atan2( tempVector.y, tempVector.x ) );

					quaternionXYZ.setFromRotationMatrix( oldRotationMatrix );

					if ( scope.rotationSnap !== null ) {

						quaternionX.setFromAxisAngle( unitX, Math.round( ( rotation.x - offsetRotation.x ) / scope.rotationSnap ) * scope.rotationSnap );
						quaternionY.setFromAxisAngle( unitY, Math.round( ( rotation.y - offsetRotation.y ) / scope.rotationSnap ) * scope.rotationSnap );
						quaternionZ.setFromAxisAngle( unitZ, Math.round( ( rotation.z - offsetRotation.z ) / scope.rotationSnap ) * scope.rotationSnap );
					} else {

						quaternionX.setFromAxisAngle( unitX, rotation.x - offsetRotation.x );
						quaternionY.setFromAxisAngle( unitY, rotation.y - offsetRotation.y );
						quaternionZ.setFromAxisAngle( unitZ, rotation.z - offsetRotation.z );

					}

					if ( scope.axis === "X" ) quaternionXYZ.multiplyQuaternions( quaternionXYZ, quaternionX );
					if ( scope.axis === "Y" ) quaternionXYZ.multiplyQuaternions( quaternionXYZ, quaternionY );
					if ( scope.axis === "Z" ) quaternionXYZ.multiplyQuaternions( quaternionXYZ, quaternionZ );

					scope.object.quaternion.copy( quaternionXYZ );



				} else if ( scope.space === "world" ) {

					rotation.set( Math.atan2( point.z, point.y ), Math.atan2( point.x, point.z ), Math.atan2( point.y, point.x ) );
					offsetRotation.set( Math.atan2( tempVector.z, tempVector.y ), Math.atan2( tempVector.x, tempVector.z ), Math.atan2( tempVector.y, tempVector.x ) );

					tempQuaternion.setFromRotationMatrix( tempMatrix.getInverse( parentRotationMatrix ) );

					if ( scope.rotationSnap !== null ) {

						quaternionX.setFromAxisAngle( unitX, Math.round( ( rotation.x - offsetRotation.x ) / scope.rotationSnap ) * scope.rotationSnap );
						quaternionY.setFromAxisAngle( unitY, Math.round( ( rotation.y - offsetRotation.y ) / scope.rotationSnap ) * scope.rotationSnap );		
						quaternionZ.setFromAxisAngle( unitZ, Math.round( ( rotation.z - offsetRotation.z ) / scope.rotationSnap ) * scope.rotationSnap );


					} else {

						quaternionX.setFromAxisAngle( unitX, rotation.x - offsetRotation.x );
						quaternionY.setFromAxisAngle( unitY, rotation.y - offsetRotation.y );
						quaternionZ.setFromAxisAngle( unitZ, rotation.z - offsetRotation.z );

					}

					quaternionXYZ.setFromRotationMatrix( worldRotationMatrix );

					if ( scope.axis === "X" ) tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionX );
					if ( scope.axis === "Y" ) tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionY );
					if ( scope.axis === "Z" ) tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionZ );

					tempQuaternion.multiplyQuaternions( tempQuaternion, quaternionXYZ );

					scope.object.quaternion.copy( tempQuaternion );

				}

			}

			scope.update();
			scope.dispatchEvent( changeEvent );
			scope.dispatchEvent( objectChangeEvent );

		}

		function onPointerUp( event ) {
			if(ignoreScaleRelease){
				ignoreScaleRelease = false;
				return;
			}
			//console.log(scope.object.rotation.z,scope.object.children[0].rotation.z,scope.object.children[0].rawTransform.rotation.z);
			_gizmo["scale"].lockQuota(false);
			
			scope.dispatchEvent( changeEvent );

			if(scope.object && scope.object.children && scope.object.children[0] && scope.object.children[0].rawTransform){
				var rot = scope.object.rotation.clone();
				var newX = parseInt(Math.round(THREE.Math.radToDeg(scope.object.children[0].rawTransform.rotation.x + rot.x)));
				var newY = parseInt(Math.round(THREE.Math.radToDeg(scope.object.children[0].rawTransform.rotation.y + rot.y)));
				var newZ = parseInt(Math.round(THREE.Math.radToDeg(scope.object.children[0].rawTransform.rotation.z + rot.z)));
				
				$("#rotate-label-X .input-number").val(newX);
				$("#rotate-label-Y .input-number").val(newY);
				$("#rotate-label-Z .input-number").val(newZ);

				var objectDimensions = scope.computeMeshSizes(scope.object);

				var newX = parseFloat(Math.round(objectDimensions.x * 100) / 100).toFixed(1);
				var newY = parseFloat(Math.round(objectDimensions.y * 100) / 100).toFixed(1);
				var newZ = parseFloat(Math.round(objectDimensions.z * 100) / 100).toFixed(1);

				$("#scale-label-X .input-number").val(newX);
				$("#scale-label-Y .input-number").val(newY);
				$("#scale-label-Z .input-number").val(newZ);
			}
			


			if ( event.button !== undefined && event.button !== 0 ) return;

			if ( _dragging && ( scope.axis !== null ) ) {
				
				var point = {
					x : 0,
					y : 0
				}

				var isTouch = (typeof(event.touches) != "undefined");
				if(isTouch){
					var touch = event.touches[0] || event.changedTouches[0];
					point.x = touch.pageX;
					point.y = touch.pageY;
				}else{
					point.x = event.clientX;
					point.y = event.clientY;
				}
				

				
				mouseUpEvent.mode = _mode;
				mouseUpEvent.point = point;

				scope.dispatchEvent( mouseUpEvent );

				$(".transform-label").removeClass("show");

				if(_mode == "rotate" || _mode == "scale"){

					var inputField = $("#"+_mode+"-label-"+scope.axis);

					_gizmo[ _mode ].traverse(function(child){
						if(child.gizmoType == "quota" && child.axis == scope.axis){
							var childPos = new THREE.Vector3();
							child.getWorldPosition(childPos);
							childPos.add(scope.quotasTranslations[_mode][scope.axis]);

							var pointDrag = scope.getScreenXY(childPos);
							inputField
								.addClass("show active")
								.offset({ 
									top 	: pointDrag.y - (inputField.height()) + $("#draw-area").offset().top, 
									left 	: pointDrag.x 
								});
							
							if(!isTouch){
								inputField.find(".input-number").focus().select();
							}
						}
					});	
				}

			}

			_dragging = false;
			
			

			
			onPointerHover( event );
			_gizmo[ _mode ].resetGuides();
			/*_gizmo[ _mode ].resetGuides();
			_gizmo[ "rotate" ].update( new THREE.Euler() );
			for(var mode in _gizmo){
				_gizmo[mode].toggle(false);
			}*/
			
			
		}

		function intersectObjects( pointer, objects ) {
			

			var rect = domElement.getBoundingClientRect();

			if(_prevEl != null){
				pointer = _prevEl;
			}
			//console.log(pointer.target.localName);
		
			/*var x = ( pointer.clientX - rect.left) / $("#draw-area canvas").width();
			var y = ( pointer.clientY - rect.top) / $("#draw-area canvas").height();*/
			if($(domElement).hasClass("cad-stuff")){
				var x = ( pointer.clientX - rect.left) / $("#draw-area canvas").width();
				var y = ( pointer.clientY - rect.top) / $("#draw-area canvas").height();
			}else{
				var x = ( pointer.clientX - rect.left ) / rect.width;
				var y = ( pointer.clientY - rect.top ) / rect.height;	
			}
			
			pointerVector.set( ( x * 2 ) - 1, - ( y * 2 ) + 1 );
			ray.setFromCamera( pointerVector, camera );

			var intersections = ray.intersectObjects( objects, true );
			
			return intersections[ 0 ] ? intersections[ 0 ] : false;

		}

	};

	THREE.TransformControlsCombined.prototype = Object.create( THREE.Object3D.prototype );
	THREE.TransformControlsCombined.prototype.constructor = THREE.TransformControlsCombined;

}() );
