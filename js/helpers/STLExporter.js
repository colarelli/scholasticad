/**
 * @author kovacsv / http://kovacsv.hu/
 * @author mrdoob / http://mrdoob.com/
 */

THREE.STLExporter = function () {};

THREE.STLExporter.prototype = {

	constructor: THREE.STLExporter,

	parse: ( function () {

		var vector = new THREE.Vector3();
		var normalMatrixWorld = new THREE.Matrix3();

		return function parse( scene ) {
			if(typeof ScholastiCADGeometryAuthority !== 'undefined')ScholastiCADGeometryAuthority.assertLegacyOperation([scene],'Legacy STL export');

			var output = '';
			var vA = new THREE.Vector3();
			var vB = new THREE.Vector3();
			var vC = new THREE.Vector3();
			var ab = new THREE.Vector3();
			var ac = new THREE.Vector3();
			var cross = new THREE.Vector3();
			var degenerateEps = 1e-20;

			output += 'solid exported\n';

			scene.traverse( function ( object ) {

				if ( object instanceof THREE.Mesh ) {

					var geometry = object.geometry;
					var matrixWorld = object.matrixWorld;
					var keepThinChamferStrip = false;
					if ( geometry && geometry.__preserveThinChamferStrip === true ) {
						keepThinChamferStrip = true;
					} else if ( geometry && geometry.type === 'SimpleRulerGeometry' ) {
						var p = geometry.parameters || {};
						var rc = parseFloat( p.roundCorners );
						if ( !isFinite( rc ) ) rc = 0;
						keepThinChamferStrip = !!p.enableChamfer && rc > 0;
					} else if ( geometry && geometry.type === 'SimpleSetSquareGeometry' ) {
						var sp = geometry.parameters || {};
						keepThinChamferStrip = !!sp.enableChamfer;
					}

					if ( geometry instanceof THREE.Geometry ) {

						var vertices = geometry.vertices;
						var faces = geometry.faces;

						normalMatrixWorld.getNormalMatrix( matrixWorld );

						for ( var i = 0, l = faces.length; i < l; i ++ ) {

							var face = faces[ i ];
							var ia = face.a;
							var ib = face.b;
							var ic = face.c;

							if ( !keepThinChamferStrip && ( ia === ib || ib === ic || ia === ic ) ) {
								continue;
							}

							vA.copy( vertices[ ia ] ).applyMatrix4( matrixWorld );
							vB.copy( vertices[ ib ] ).applyMatrix4( matrixWorld );
							vC.copy( vertices[ ic ] ).applyMatrix4( matrixWorld );
							ab.subVectors( vB, vA );
							ac.subVectors( vC, vA );
							cross.crossVectors( ab, ac );
							if ( !keepThinChamferStrip && cross.lengthSq() <= degenerateEps ) {
								continue;
							}

							vector.copy( face.normal ).applyMatrix3( normalMatrixWorld ).normalize();

							output += '\tfacet normal ' + vector.x + ' ' + vector.y + ' ' + vector.z + '\n';
							output += '\t\touter loop\n';
							output += '\t\t\tvertex ' + vA.x + ' ' + vA.y + ' ' + vA.z + '\n';
							output += '\t\t\tvertex ' + vB.x + ' ' + vB.y + ' ' + vB.z + '\n';
							output += '\t\t\tvertex ' + vC.x + ' ' + vC.y + ' ' + vC.z + '\n';

							output += '\t\tendloop\n';
							output += '\tendfacet\n';

						}

					}

				}

			} );

			output += 'endsolid exported\n';

			return output;

		};

	}() )

};
