/*FIGURE*/
Blockly.JavaScript['shapes_cone'] = function(block) {
	
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_NONE);
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_NONE);
	var radialSegments = Blockly.JavaScript.valueToCode(block, 'radialSegments',Blockly.JavaScript.ORDER_NONE);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_NONE);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.ConeGeometry( ${radius}, ${height},  ${radialSegments} , ${heightSegments}, false, 0, Math.PI * 2);
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;
	return code;
};

Blockly.JavaScript['shapes_cylinder'] = function(block) {
	var radiusTop = Blockly.JavaScript.valueToCode(block, 'radiusTop',Blockly.JavaScript.ORDER_MEMBER);
	var radiusBottom = Blockly.JavaScript.valueToCode(block, 'radiusBottom',Blockly.JavaScript.ORDER_MEMBER);
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	var radialSegments = Blockly.JavaScript.valueToCode(block, 'radialSegments',Blockly.JavaScript.ORDER_NONE);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_NONE);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.CylinderGeometry( ${radiusTop}, ${radiusBottom}, ${height}, ${radialSegments}, ${heightSegments}, false, 0, Math.PI * 2);
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

Blockly.JavaScript['shapes_cube'] = function(block) {
	var width = Blockly.JavaScript.valueToCode(block, 'width',Blockly.JavaScript.ORDER_MEMBER);
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	var depth = Blockly.JavaScript.valueToCode(block, 'depth',Blockly.JavaScript.ORDER_MEMBER);
	var widthSegments = Blockly.JavaScript.valueToCode(block, 'widthSegments',Blockly.JavaScript.ORDER_NONE);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_NONE);
	var depthSegments = Blockly.JavaScript.valueToCode(block, 'depthSegments',Blockly.JavaScript.ORDER_NONE);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.BoxGeometry( ${width}, ${height}, ${depth}, ${widthSegments}, ${heightSegments}, ${depthSegments});
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}


geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

Blockly.JavaScript['shapes_sphere'] = function(block) {
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_MEMBER);
	var widthSegments = Blockly.JavaScript.valueToCode(block, 'widthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_MEMBER);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.SphereGeometry( ${radius}, ${widthSegments}, ${heightSegments});
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;
	
	return code;
};

Blockly.JavaScript['shapes_halfsphere'] = function(block) {
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_MEMBER);
	var widthSegments = Blockly.JavaScript.valueToCode(block, 'widthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_MEMBER);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.HalfsphereGeometry( ${radius}, ${widthSegments}, ${heightSegments});
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;
	
	return code;
};

Blockly.JavaScript['shapes_roof'] = function(block) {
	var width = Blockly.JavaScript.valueToCode(block, 'width',Blockly.JavaScript.ORDER_MEMBER);
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	var depth = Blockly.JavaScript.valueToCode(block, 'depth',Blockly.JavaScript.ORDER_MEMBER);
	var widthSegments = Blockly.JavaScript.valueToCode(block, 'widthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_MEMBER);
	var depthSegments = Blockly.JavaScript.valueToCode(block, 'depthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.RoofGeometry( ${width}, ${height}, ${depth}, ${widthSegments}, ${heightSegments}, ${depthSegments});
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;
	return code;
};

Blockly.JavaScript['shapes_roundedroof'] = function(block) {
	var width = Blockly.JavaScript.valueToCode(block, 'width',Blockly.JavaScript.ORDER_MEMBER);
	var depth = Blockly.JavaScript.valueToCode(block, 'depth',Blockly.JavaScript.ORDER_MEMBER);
	var widthSegments = Blockly.JavaScript.valueToCode(block, 'widthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var radialSegments = Blockly.JavaScript.valueToCode(block, 'radialSegments',Blockly.JavaScript.ORDER_MEMBER);
	var depthSegments = Blockly.JavaScript.valueToCode(block, 'depthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.RoundedroofGeometry( ${width}, ${depth}, ${widthSegments}, ${radialSegments}, ${depthSegments});
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

Blockly.JavaScript['shapes_pyramid'] = function(block) {
	var width = Blockly.JavaScript.valueToCode(block, 'width',Blockly.JavaScript.ORDER_MEMBER);
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	var depth = Blockly.JavaScript.valueToCode(block, 'depth',Blockly.JavaScript.ORDER_MEMBER);
	var baseSides = Blockly.JavaScript.valueToCode(block, 'baseSides',Blockly.JavaScript.ORDER_MEMBER) || '4';
	var regularBase = Blockly.JavaScript.valueToCode(block, 'regularBase',Blockly.JavaScript.ORDER_MEMBER) || 'true';
	var widthSegments = Blockly.JavaScript.valueToCode(block, 'widthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_MEMBER);
	var depthSegments = Blockly.JavaScript.valueToCode(block, 'depthSegments',Blockly.JavaScript.ORDER_MEMBER);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var pyramidWidth = ${width};
var pyramidDepth = ${depth};
var pyramidBaseSides = ${baseSides};
var pyramidRegularBase = ${regularBase};
if(pyramidRegularBase){ pyramidDepth = pyramidWidth * THREE.PyramidGeometry.getRegularBaseRatio(pyramidBaseSides); }
var geometry = new THREE.PyramidGeometry( pyramidWidth, ${height}, pyramidDepth, ${widthSegments}, ${heightSegments}, ${depthSegments}, pyramidBaseSides, pyramidRegularBase);
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

Blockly.JavaScript['shapes_tube'] = function(block) {
	var outerRadius = Blockly.JavaScript.valueToCode(block, 'outerRadius',Blockly.JavaScript.ORDER_MEMBER);
	var innerRadius = Blockly.JavaScript.valueToCode(block, 'innerRadius',Blockly.JavaScript.ORDER_MEMBER);
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_MEMBER);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_MEMBER);
	var roundHeight = Blockly.JavaScript.valueToCode(block, 'roundHeight',Blockly.JavaScript.ORDER_MEMBER);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_MEMBER);
	var bevel = (roundSize <= 0)?"false":"true";

	var code = `
var geometry = new THREE.TubesegmentGeometry( ${innerRadius}, ${outerRadius}, ${height}, 16, ${bevel}, ${roundHeight}, ${roundSize}, ${roundPrecision}, ${heightSegments});
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;
	return code;
};

Blockly.JavaScript['shapes_tetrahedron'] = function(block) {
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_MEMBER);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.TetrahedronGeometry( ${radius}, 0);
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

Blockly.JavaScript['shapes_octahedron'] = function(block) {
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_MEMBER);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.OctahedronGeometry( ${radius}, 0);
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

Blockly.JavaScript['shapes_dodecahedron'] = function(block) {
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_MEMBER);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.DodecahedronGeometry( ${radius}, 0);
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

Blockly.JavaScript['shapes_icosahedron'] = function(block) {
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_MEMBER);
	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_NONE);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.IcosahedronGeometry( ${radius}, 0);
if(${roundSize} > 0){
	geometry = sugarcadBlocklyRoundMesh(geometry,${roundSize},${roundPrecision});
}
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;
	
	return code;
}

Blockly.JavaScript['shapes_heart'] = function(block) {
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	var size = Blockly.JavaScript.valueToCode(block, 'size',Blockly.JavaScript.ORDER_MEMBER);
	var segments = Blockly.JavaScript.valueToCode(block, 'segments',Blockly.JavaScript.ORDER_MEMBER);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_MEMBER);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_MEMBER);
	var roundHeight = Blockly.JavaScript.valueToCode(block, 'roundHeight',Blockly.JavaScript.ORDER_MEMBER);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_MEMBER);
	var bevel = (roundSize <= 0)?"false":"true";

	var code = `
var geometry = new THREE.HeartGeometry( ${size}, ${height}, ${segments}, ${bevel}, ${roundHeight}, ${roundSize}, ${roundPrecision}, ${heightSegments} );
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
}

Blockly.JavaScript['shapes_torus'] = function(block) {
	var radius = Blockly.JavaScript.valueToCode(block, 'radius',Blockly.JavaScript.ORDER_MEMBER);
	var tube = Blockly.JavaScript.valueToCode(block, 'tube',Blockly.JavaScript.ORDER_MEMBER);
	var radialSegments = Blockly.JavaScript.valueToCode(block, 'radialSegments',Blockly.JavaScript.ORDER_MEMBER);
	var tubularSegments = Blockly.JavaScript.valueToCode(block, 'tubularSegments',Blockly.JavaScript.ORDER_MEMBER);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var code = `
var geometry = new THREE.TorusGeometry( ${radius}, ${tube}, ${radialSegments}, ${tubularSegments}, Math.PI * 2 );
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
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
}

Blockly.JavaScript['shapes_text'] = function(block) {
	//var text = Blockly.JavaScript.valueToCode(block, 'text',Blockly.JavaScript.ORDER_MEMBER);
	var text = block.getFieldValue('text');
	var size = Blockly.JavaScript.valueToCode(block, 'size',Blockly.JavaScript.ORDER_MEMBER);
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	var font = block.getFieldValue('font');
	var font_style = block.getFieldValue('font_style');
	var font_weight = block.getFieldValue('font_weight');
	var originalFont = font + "-" + font_weight;
	var migrated = ScholastiCADLegacyTextFonts.resolve(originalFont, text);
	if (migrated.font !== originalFont) font_style = " ";
	var parts = migrated.font.split("-");
	text = migrated.text;
	font = parts[0];
	font_weight = parts[1];
	var curveSegments = Blockly.JavaScript.valueToCode(block, 'curveSegments',Blockly.JavaScript.ORDER_MEMBER);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_MEMBER);
	var roundHeight = Blockly.JavaScript.valueToCode(block, 'roundHeight',Blockly.JavaScript.ORDER_MEMBER);
	var bevel = (roundSize <= 0)?"false":"true";


	var code = `
var fontDir = "${font}";
var fontName = fontDir+"-${font_weight}";
var fontStyle = "${font_style}";
if(fontStyle.length > 2){
	fontName += "-"+fontStyle;
}
var loadedFontsCache = (typeof loadedFonts !== "undefined" && loadedFonts)
	? loadedFonts
	: ((typeof self !== "undefined") ? (self.loadedFonts = self.loadedFonts || {}) : {});
var blocklyFontFolder = (typeof fontFolder !== "undefined" && fontFolder) ? fontFolder : "../fonts/modeler/";

if(!loadedFontsCache[fontName]){
	// Mappatura per gestire nomi di file diversi
	var fontFileName = fontName;
	if(fontDir === "notosansbengali"){
		// Mappa i nomi per Noto Sans Bengali
		if(fontName === "notosansbengali-thin"){
			fontFileName = "Noto Sans Bengali Thin_Regular";
		}else if(fontName === "notosansbengali-light"){
			fontFileName = "Noto Sans Bengali Light_Regular";
		}else if(fontName === "notosansbengali-regular"){
			fontFileName = "Noto Sans Bengali_Regular";
		}else if(fontName === "notosansbengali-semibold"){
			fontFileName = "Noto Sans Bengali SemiBold_Regular";
		}else if(fontName === "notosansbengali-bold"){
			fontFileName = "Noto Sans Bengali_Bold";
		}else if(fontName === "notosansbengali-extrabold"){
			fontFileName = "Noto Sans Bengali ExtraBold_Regular";
		}
	}

	try{
		var fontPath = blocklyFontFolder + fontDir + "/" + fontFileName + ".json";
		var request = new XMLHttpRequest();
		request.open("GET", fontPath, false);
		request.send(null);

		if(request.status !== 200 && request.status !== 0){
			throw new Error("HTTP " + request.status + " durante il caricamento di " + fontPath);
		}

		loadedFontsCache[fontName] = new THREE.Font(JSON.parse(request.responseText));
	}catch(fontLoadError){
		console.error("Errore caricamento font Blockly:", fontLoadError);
	}
}

if(loadedFontsCache[fontName]){
	var textDefaults = {
		font: loadedFontsCache[fontName],
		size: ${size},
		height: ${height},
		curveSegments:${curveSegments},
		bevelEnabled:${bevel},
		bevelThickness:${roundHeight},
		bevelSize:${roundSize}
	};
	var geometry = new THREE.TextGeometry( ${JSON.stringify(text)}, textDefaults );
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

	${transformations}
	geometry.hole = ${geometryHole};
	${geometryType}.push(geometry);
}
`;
	return code;
}

Blockly.JavaScript['shapes_star'] = function(block) {
	var height = Blockly.JavaScript.valueToCode(block, 'height',Blockly.JavaScript.ORDER_MEMBER);
	var size = Blockly.JavaScript.valueToCode(block, 'size',Blockly.JavaScript.ORDER_MEMBER);
	var peaks = Blockly.JavaScript.valueToCode(block, 'peaks',Blockly.JavaScript.ORDER_MEMBER);
	var heightSegments = Blockly.JavaScript.valueToCode(block, 'heightSegments',Blockly.JavaScript.ORDER_MEMBER);
	var meshFill = block.getFieldValue('meshFill');
	var transformations = Blockly.JavaScript.statementToCode(block, 'transformations',Blockly.JavaScript.ORDER_NONE);
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";
	var geometryHole = (meshFill == "full")?"false":"true";

	var roundSize = Blockly.JavaScript.valueToCode(block, 'roundSize',Blockly.JavaScript.ORDER_MEMBER);
	var roundHeight = Blockly.JavaScript.valueToCode(block, 'roundHeight',Blockly.JavaScript.ORDER_MEMBER);
	var roundPrecision = Blockly.JavaScript.valueToCode(block, 'roundPrecision',Blockly.JavaScript.ORDER_MEMBER);
	var bevel = (roundSize <= 0)?"false":"true";

	var code = `
var geometry = new THREE.StarGeometry( ${peaks}, ${size}, ${height}, ${bevel}, ${roundHeight}, ${roundSize}, ${roundPrecision}, ${heightSegments} );
${transformations}
geometry.hole = ${geometryHole};
${geometryType}.push(geometry);
`;

	return code;
};

/*FINE FIGURE*/

/*TRASFORMAZIONI*/
Blockly.JavaScript['transformation_move'] = function(block) {

	var x = Blockly.JavaScript.valueToCode(block, 'moveX',Blockly.JavaScript.ORDER_NONE);
	var y = Blockly.JavaScript.valueToCode(block, 'moveY',Blockly.JavaScript.ORDER_NONE);	
	var z = Blockly.JavaScript.valueToCode(block, 'moveZ',Blockly.JavaScript.ORDER_NONE);	

	var code = `
geometry.translate(${x},${y},${z});`;
	return code;
}

Blockly.JavaScript['transformation_rotate'] = function(block) {
	var x = Blockly.JavaScript.valueToCode(block, 'rotateX',Blockly.JavaScript.ORDER_NONE);
	var y = Blockly.JavaScript.valueToCode(block, 'rotateY',Blockly.JavaScript.ORDER_NONE);	
	var z = Blockly.JavaScript.valueToCode(block, 'rotateZ',Blockly.JavaScript.ORDER_NONE);
	var rotateAround = block.getFieldValue('rotateAround');

	var code = '';
	
	if (rotateAround === 'center') {
		// Ruota attorno al centro geometrico
		code = `
geometry.computeBoundingBox();
var center = new THREE.Vector3();
geometry.boundingBox.getCenter(center);
// Trasla all'origine
geometry.translate(-center.x, -center.y, -center.z);
// Applica la rotazione
var geometryMatrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(THREE.Math.degToRad(${x}),THREE.Math.degToRad(${y}),THREE.Math.degToRad(${z})));
geometry.applyMatrix(geometryMatrix);
// Riporta alla posizione originale
geometry.translate(center.x, center.y, center.z);`;
	} else {
		// Ruota attorno all'origine (comportamento originale)
		code = `
var geometryMatrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(THREE.Math.degToRad(${x}),THREE.Math.degToRad(${y}),THREE.Math.degToRad(${z})));
geometry.applyMatrix(geometryMatrix);`;
	}

	return code;
}

Blockly.JavaScript['transformation_scale'] = function(block) {
	var x = Blockly.JavaScript.valueToCode(block, 'scaleX',Blockly.JavaScript.ORDER_NONE);
	var y = Blockly.JavaScript.valueToCode(block, 'scaleY',Blockly.JavaScript.ORDER_NONE);	
	var z = Blockly.JavaScript.valueToCode(block, 'scaleZ',Blockly.JavaScript.ORDER_NONE);	
	var code = `
geometry.scale(${x},${y},${z});`;

	return code;
}

Blockly.JavaScript['transformation_twist'] = function(block) {
	var twistAngle = Blockly.JavaScript.valueToCode(block, 'twistAngle',Blockly.JavaScript.ORDER_NONE);
	var twistT = Blockly.JavaScript.valueToCode(block, 'twistT',Blockly.JavaScript.ORDER_NONE);	
	var twistS = Blockly.JavaScript.valueToCode(block, 'twistS',Blockly.JavaScript.ORDER_NONE);	
	var code = `
var tempObj = new THREE.Mesh(geometry,new THREE.MeshNormalMaterial());
var twister = new MOD3.ModifierStack( MOD3.LibraryThree, tempObj );
var s = THREE.Math.degToRad(${twistS});
var t = THREE.Math.degToRad(${twistT});
var normal = new THREE.Vector3(
	Math.cos(s) * Math.sin(t),
	Math.cos(t),
	Math.sin(s) * Math.sin(t)
);
mod = new MOD3.Twist( 0 );
mod.vector.xyz[0] = normal.x;
mod.vector.xyz[1] = normal.y;
mod.vector.xyz[2] = normal.z;

mod.angle = THREE.Math.degToRad(${twistAngle});
twister.addModifier( mod );
twister.apply();

geometry = tempObj.geometry.clone();
`;

	return code;
}

Blockly.JavaScript['transformation_taper'] = function(block) {
	var taperForce = Blockly.JavaScript.valueToCode(block, 'taperForce',Blockly.JavaScript.ORDER_NONE);
	var taperPower = Blockly.JavaScript.valueToCode(block, 'taperPower',Blockly.JavaScript.ORDER_NONE);
	var taperNormal = block.getFieldValue('taperNormal');
	var taperDimensions = block.getFieldValue('taperDimensions');

	var code = `
var tempObj = new THREE.Mesh(geometry,new THREE.MeshNormalMaterial());
var twister = new MOD3.ModifierStack( MOD3.LibraryThree, tempObj );
var decodeTaperDimensions = {
	width : [1,0,0],
	depth : [0,0,1],
	widthDepth : [1,0,1]
}
var decodeTaperNormals = {
	X : [1,0,0],
	Y : [0,0,1],
	Z : [0,1,0]
};

console.log('${taperDimensions}','${taperNormal}');

mod = new MOD3.Taper( 0 );
mod.force = ${taperForce};
mod.power = ${taperPower};

mod.vector.xyz[0] = decodeTaperDimensions['${taperDimensions}'][0];
mod.vector.xyz[1] = decodeTaperDimensions['${taperDimensions}'][1];
mod.vector.xyz[2] = decodeTaperDimensions['${taperDimensions}'][2];

mod.vector2.xyz[0] = decodeTaperNormals['${taperNormal}'][0];
mod.vector2.xyz[1] = decodeTaperNormals['${taperNormal}'][1];
mod.vector2.xyz[2] = decodeTaperNormals['${taperNormal}'][2];

twister.addModifier( mod );
twister.apply();

geometry = tempObj.geometry.clone();
`;

	return code;
}

Blockly.JavaScript['transformation_bend'] = function(block) {
	var bendForce = Blockly.JavaScript.valueToCode(block, 'bendForce',Blockly.JavaScript.ORDER_NONE);
	var bendAngle = Blockly.JavaScript.valueToCode(block, 'bendAngle',Blockly.JavaScript.ORDER_NONE);
	var bendOffset = Blockly.JavaScript.valueToCode(block, 'bendOffset',Blockly.JavaScript.ORDER_NONE);
	
	var code = `
var tempObj = new THREE.Mesh(geometry,new THREE.MeshNormalMaterial());
var twister = new MOD3.ModifierStack( MOD3.LibraryThree, tempObj );

mod = new MOD3.Bend();
mod.angle = THREE.Math.degToRad(${bendAngle});
mod.force = ${bendForce};
mod.offset = ${bendOffset};
mod.constraint = 0;

twister.addModifier( mod );
twister.apply();

geometry = tempObj.geometry.clone();
`;

	return code;
}

Blockly.JavaScript['transformation_envelope'] = function(block) {
	var firstGeometry = Blockly.JavaScript.statementToCode(block, 'firstGeometry',Blockly.JavaScript.ORDER_NONE);
	var secondGeometry = Blockly.JavaScript.statementToCode(block, 'secondGeometry',Blockly.JavaScript.ORDER_NONE);
	var meshFill = block.getFieldValue('meshFill');
	var geometryType = (meshFill == "full")?"solidGeometries":"holeGeometries";

	var code = `
var holes = false;
var firstGeom = new THREE.Geometry();
var secondGeom = new THREE.Geometry();
${firstGeometry}
if(geometry.hole){
	holes = true;
	holeGeometries.pop();
}else{
	firstGeom = solidGeometries.pop();

	${secondGeometry}
	if(geometry.hole){
		holes = true;
		holeGeometries.pop();
	}else{
		secondGeom = solidGeometries.pop();
	}
}
if(!holes){
	firstGeom.merge(secondGeom);
	
	firstGeom.mergeVertices();
	${geometryType}.push(new THREE.ConvexGeometry( firstGeom.vertices ));
}

	`;
	return code;
}

/*FINE TRASFORMAZIONI*/

/*CICLI - Override per gestire correttamente i blocchi annidati*/
Blockly.JavaScript['controls_for'] = function(block) {
  // For loop - versione personalizzata per gestire correttamente i blocchi annidati
  var variable0 = Blockly.JavaScript.variableDB_.getName(
      block.getFieldValue('VAR'), Blockly.Variables.NAME_TYPE);
  var argument0 = Blockly.JavaScript.valueToCode(block, 'FROM',
      Blockly.JavaScript.ORDER_ASSIGNMENT) || '0';
  var argument1 = Blockly.JavaScript.valueToCode(block, 'TO',
      Blockly.JavaScript.ORDER_ASSIGNMENT) || '0';
  var increment = Blockly.JavaScript.valueToCode(block, 'BY',
      Blockly.JavaScript.ORDER_ASSIGNMENT) || '1';
  var branch = Blockly.JavaScript.statementToCode(block, 'DO');
  // Aggiungi il loop trap per prevenire loop infiniti
  branch = Blockly.JavaScript.addLoopTrap(branch, block.id);
  var code;
  if (Blockly.isNumber(argument0) && Blockly.isNumber(argument1) &&
      Blockly.isNumber(increment)) {
    // Tutti gli argomenti sono numeri semplici
    var up = parseFloat(argument0) <= parseFloat(argument1);
    code = 'for (' + variable0 + ' = ' + argument0 + '; ' +
        variable0 + (up ? ' <= ' : ' >= ') + argument1 + '; ' +
        variable0;
    var step = Math.abs(parseFloat(increment));
    if (step == 1) {
      code += up ? '++' : '--';
    } else {
      code += (up ? ' += ' : ' -= ') + step;
    }
    code += ') {\n' + branch + '}\n';
  } else {
    // Gestione per valori non numerici
    code = '';
    var startVar = argument0;
    if (!argument0.match(/^\w+$/) && !Blockly.isNumber(argument0)) {
      startVar = Blockly.JavaScript.variableDB_.getDistinctName(
          variable0 + '_start', Blockly.Variables.NAME_TYPE);
      code += 'var ' + startVar + ' = ' + argument0 + ';\n';
    }
    var endVar = argument1;
    if (!argument1.match(/^\w+$/) && !Blockly.isNumber(argument1)) {
      endVar = Blockly.JavaScript.variableDB_.getDistinctName(
          variable0 + '_end', Blockly.Variables.NAME_TYPE);
      code += 'var ' + endVar + ' = ' + argument1 + ';\n';
    }
    var incVar = Blockly.JavaScript.variableDB_.getDistinctName(
        variable0 + '_inc', Blockly.Variables.NAME_TYPE);
    code += 'var ' + incVar + ' = ';
    if (Blockly.isNumber(increment)) {
      code += Math.abs(increment) + ';\n';
    } else {
      code += 'Math.abs(' + increment + ');\n';
    }
    code += 'if (' + startVar + ' > ' + endVar + ') {\n';
    code += Blockly.JavaScript.INDENT + incVar + ' = -' + incVar + ';\n';
    code += '}\n';
    code += 'for (' + variable0 + ' = ' + startVar + '; ' +
        incVar + ' >= 0 ? ' + variable0 + ' <= ' + endVar + ' : ' +
        variable0 + ' >= ' + endVar + '; ' + variable0 + ' += ' +
        incVar + ') {\n' + branch + '}\n';
  }
  return code;
};

Blockly.JavaScript['math_angle'] = function(block){
	return [block.getFieldValue("NUM"),Blockly.JavaScript.ORDER_NONE];
};
  
