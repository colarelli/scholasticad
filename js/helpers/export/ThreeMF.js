/* AGPL-3.0-or-later. 3MF Core packages from fabrication meshes. */
(function(root){
	"use strict";

	const core = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";
	const contentTypes = '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>';
	const relationships = '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" Target="/3D/3dmodel.model"/></Relationships>';
	const entities = {"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "\t":"&#9;", "\r":"&#13;", "\n":"&#10;"};
	const encoder = new TextEncoder();
	const crcTable = Uint32Array.from({length:256}, (_, value) => {
		for(let bit=0; bit<8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
		return value;
	});

	function escapeXml(value){
		return String(value || "").replace(/[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "\ufffd")
			.replace(/[&<>"\t\r\n]/g, character => entities[character]);
	}

	function colorOf(object){
		const color = object.originalHex || object.material?.color;
		if(color && [color.r, color.g, color.b].every(Number.isFinite)){
			return "#" + new root.THREE.Color(color.r, color.g, color.b).getHexString().toUpperCase();
		}
		return "#808080";
	}

	// 3MF ST_Number uses decimal notation. Expand exponents without rounding.
	function decimal(value){
		if(!Number.isFinite(value)) throw new Error("Non-finite 3MF coordinate");
		const text = String(value);
		if(!text.includes("e")) return text;
		const [mantissa, exponent] = text.split("e");
		const sign = mantissa.startsWith("-") ? "-" : "";
		const [whole, fraction = ""] = mantissa.slice(sign.length).split(".");
		const digits = whole + fraction;
		const point = whole.length + Number(exponent);
		if(point <= 0) return sign + "0." + "0".repeat(-point) + digits;
		if(point >= digits.length) return sign + digits + "0".repeat(point - digits.length);
		return sign + digits.slice(0, point) + "." + digits.slice(point);
	}

	function legacyPart(mesh, metadata, mirrored, keepThinFaces, parentPose){
		const geometry = mesh.geometry;
		const position = mesh.position;
		const vertices = new Float64Array(geometry.vertices.length * 3);
		const indices = new Uint32Array(geometry.faces.length * 3);
		let cursor = 0;
		if(parentPose && parentPose.determinant() < 0) mirrored = !mirrored;
		geometry.vertices.forEach((v, i) => {
			vertices[i*3] = v.x + position.x;
			vertices[i*3+1] = v.y + position.y;
			vertices[i*3+2] = v.z + position.z;
		});
		// Match the STL writer's final degeneracy filter in the export frame.
		const ab = new root.THREE.Vector3(), ac = new root.THREE.Vector3();
		for(const {a,b,c} of geometry.faces){
			if(![a,b,c].every(i => Number.isInteger(i) && i >= 0 && i < geometry.vertices.length)){
				throw new Error("Invalid fabrication face");
			}
			ab.set(vertices[b*3]-vertices[a*3], vertices[b*3+1]-vertices[a*3+1], vertices[b*3+2]-vertices[a*3+2]);
			ac.set(vertices[c*3]-vertices[a*3], vertices[c*3+1]-vertices[a*3+1], vertices[c*3+2]-vertices[a*3+2]);
			if(!keepThinFaces && ab.cross(ac).lengthSq() <= 1e-20) continue;
			indices[cursor++] = a;
			indices[cursor++] = mirrored ? c : b;
			indices[cursor++] = mirrored ? b : c;
		}
		if(parentPose){
			const point = new root.THREE.Vector3();
			for(let i=0; i<vertices.length; i+=3){
				point.fromArray(vertices,i).applyMatrix4(parentPose);
				point.toArray(vertices,i);
			}
		}
		return {...metadata, vertices, indices:indices.subarray(0,cursor)};
	}

	function modelXml(parts, name){
		const colors = new Map();
		const assemblies = new Map();
		const build = [];
		const objects = [];
		let nextId = 2;
		for(const part of parts){
			const {vertices, indices, color, batch} = part;
			const vertexCount = vertices.length / 3;
			if(!Number.isInteger(vertexCount) || !vertexCount || !indices.length || indices.length % 3){
				throw new Error("Empty or invalid 3MF mesh");
			}
			if(!/^#[\dA-F]{6}$/.test(color)) throw new Error("Invalid 3MF color");
			if(!colors.has(color)) colors.set(color, colors.size);
			const id = nextId++;
			objects.push('<object id="'+id+'" type="model" name="'+escapeXml(part.name)+'" pid="1" pindex="'+colors.get(color)+'"><mesh><vertices>');
			for(let i=0; i<vertices.length; i+=3){
				objects.push('<vertex x="'+decimal(vertices[i])+'" y="'+decimal(vertices[i+1])+'" z="'+decimal(vertices[i+2])+'"/>');
			}
			objects.push("</vertices><triangles>");
			for(let i=0; i<indices.length; i+=3){
				const a = indices[i], b = indices[i+1], c = indices[i+2];
				if(a >= vertexCount || b >= vertexCount || c >= vertexCount || a === b || b === c || a === c){
					throw new Error("Invalid 3MF triangle indices");
				}
				objects.push('<triangle v1="'+a+'" v2="'+b+'" v3="'+c+'"/>');
			}
			objects.push("</triangles></mesh></object>");
			if(typeof batch === "string" && batch){
				if(!assemblies.has(batch)){
					assemblies.set(batch, []);
					build.push(assemblies.get(batch));
				}
				assemblies.get(batch).push(id);
			}else{
				build.push([id]);
			}
		}

		const items = build.map(ids => {
			if(ids.length === 1) return '<item objectid="'+ids[0]+'"/>';
			const id = nextId++;
			objects.push('<object id="'+id+'" type="model" name="'+escapeXml(name)+'"><components>');
			for(const partId of ids) objects.push('<component objectid="'+partId+'"/>');
			objects.push("</components></object>");
			return '<item objectid="'+id+'"/>';
		});
		const palette = Array.from(colors.keys(), color => '<base name="'+color+'" displaycolor="'+color+'"/>').join("");
		return '<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="'+core+'"><resources><basematerials id="1">'+palette+
			'</basematerials>'+objects.join("")+'</resources><build>'+items.join("")+'</build></model>';
	}

	function zipHeader(length, fields){
		const data = new Uint8Array(length);
		const view = new DataView(data.buffer);
		for(const [offset, size, value] of fields){
			if(size === 2) view.setUint16(offset, value, true);
			else view.setUint32(offset, value, true);
		}
		return data;
	}

	async function zip(files){
		const local = [], directory = [];
		let offset = 0, directorySize = 0;
		const zip32Limit = 0xffffffff;
		for(const [path, content] of files){
			const filename = encoder.encode(path);
			const data = encoder.encode(content);
			let checksum = 0xffffffff;
			for(const byte of data) checksum = (checksum >>> 8) ^ crcTable[(checksum ^ byte) & 255];
			checksum = (checksum ^ 0xffffffff) >>> 0;
			let stream;
			try { stream = new root.CompressionStream("deflate-raw"); } catch(error) {
				if(!(error instanceof TypeError)) throw error;
			}
			const compressed = stream ? await new Response(new Blob([data]).stream().pipeThrough(stream)).arrayBuffer() : data;
			const method = stream ? 8 : 0;
			if(data.length >= zip32Limit || offset + compressed.byteLength + filename.length + 30 >= zip32Limit){
				throw new Error("3MF package exceeds ZIP32 limit");
			}
			// ZIP local header and central directory use the same sizes and CRC.
			const common = [[0,2,20],[4,2,method],[8,2,33],[10,4,checksum],[14,4,compressed.byteLength],
				[18,4,data.length],[22,2,filename.length]];
			const header = (signature, length, start, extra) => zipHeader(length, [
				[0,4,signature], ...common.map(([i,size,value]) => [i+start,size,value]), ...extra
			]);
			local.push(header(0x04034b50,30,4,[]), filename, compressed);
			directory.push(header(0x02014b50,46,6,[[4,2,20],[42,4,offset]]), filename);
			offset += 30 + filename.length + compressed.byteLength;
			directorySize += 46 + filename.length;
		}
		if(offset + directorySize + 22 >= zip32Limit) throw new Error("3MF package exceeds ZIP32 limit");
		const end = zipHeader(22, [[0,4,0x06054b50],[8,2,files.length],[10,2,files.length],
			[12,4,directorySize],[16,4,offset]]);
		return new Blob([...local, ...directory, end], {type:"model/3mf"});
	}

	function create(parts, name){
		if(!parts.length) throw new Error("No 3MF parts");
		return zip([
			["[Content_Types].xml", contentTypes],
			["_rels/.rels", relationships],
			["3D/3dmodel.model", modelXml(parts, name)]
		]);
	}

	root.ScholastiCADThreeMF = Object.freeze({create, legacyPart, colorOf});
})(typeof window !== "undefined" ? window : globalThis);
