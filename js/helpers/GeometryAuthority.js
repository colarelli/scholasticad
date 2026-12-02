/** ScholastiCAD — AGPL-3.0-or-later.
 * Inert authority/codec foundation. No kernel, renderer, or scene publication.
 * Existing mesh.geometry remains legacy authority unless explicitly test-bound.
 */
(function(root){
	'use strict';
	var bindings = new WeakMap();
	var validated = new WeakSet();
	var activeProxies = new WeakSet();
	var objectAuthorities = new WeakMap();
	var objectBindingIdentities = new WeakMap();
	var CODEC = 'HYPER-RATIONAL-001';
	var MAX_PAYLOAD = 32 * 1024 * 1024;
	var MAX_VERTICES = 200000, MAX_FACES = 400000, MAX_DIGITS = 2048;
	function fail(code, message){
		var error = new Error(message); error.code = code; throw error;
	}
	function enabled(){ return root.SCHOLASTICAD_EXACT_GEOMETRY_EXPERIMENT === true || root.SCHOLASTICAD_EXACT_BOOLEAN_PILOT === true; }
	function requireEnabled(){
		if(!enabled()) fail('EXACT_AUTHORITY_DISABLED', 'Exact authority infrastructure is developer-only and disabled.');
	}
	function invalid(){ fail('EXACT_PAYLOAD_INVALID', 'Invalid or unsupported exact authority record.'); }
	function keysAre(value, keys){
		return value && typeof value === 'object' && !Array.isArray(value) &&
			Object.keys(value).sort().join(',') === keys.slice().sort().join(',');
	}
	function integer(token){
		if(!/^(0|[1-9][0-9]*)$/.test(token)) invalid();
		var n = Number(token); if(!Number.isSafeInteger(n)) invalid(); return n;
	}
	function ratio(token){
		if(token.length > MAX_DIGITS * 2 + 2 || !/^(0|-?[1-9][0-9]*)\/[1-9][0-9]*$/.test(token)) invalid();
		var parts = token.split('/');
		if(parts[0].length > MAX_DIGITS || parts[1].length > MAX_DIGITS) invalid();
		// Only integer arithmetic: never parse rational coordinates as Number.
		if(typeof BigInt !== 'function') fail('EXACT_CODEC_UNAVAILABLE', 'Exact integer validation is unavailable.');
		var a = BigInt(parts[0]), b = BigInt(parts[1]);
		if(a < BigInt(0)) a = -a;
		while(b !== BigInt(0)){ var remainder = a % b; a = b; b = remainder; }
		if(a !== BigInt(1)) invalid();
	}
	function validatePayload(payload){
		if(typeof payload !== 'string' || payload.length > MAX_PAYLOAD ||
			payload.indexOf(CODEC + '\n') !== 0 || payload.charAt(payload.length-1) !== '\n' ||
			!/^[A-Z0-9/ \n-]+$/.test(payload)) invalid();
		var lines = payload.split('\n');
		var counts = lines[1].split(' '); if(counts.length !== 2) invalid();
		var nv = integer(counts[0]), nf = integer(counts[1]);
		if(nv === 0 || nf === 0 || nv > MAX_VERTICES || nf > MAX_FACES || lines.length !== nv + nf + 3) invalid();
		for(var v=0; v<nv; v++){
			var coordinates = lines[v+2].split(' '); if(coordinates.length !== 3) invalid();
			coordinates.forEach(ratio);
		}
		for(var f=0; f<nf; f++){
			var indices = lines[nv+2+f].split(' '); if(indices.length !== 3) invalid();
			indices.forEach(function(token){ if(integer(token) >= nv) invalid(); });
		}
		return payload;
	}
	function createExact(input){
		requireEnabled();
		if(!keysAre(input, ['payload'])) invalid();
		var record = Object.freeze({schema:1, kind:'hypermesh-exact', codec:CODEC,
			payload:validatePayload(input.payload), geometryFrame:Object.freeze({kind:'identity'})});
		validated.add(record); return record;
	}
	function deserialize(record){
		requireEnabled();
		if(!keysAre(record, ['schema','kind','codec','payload','geometryFrame']) ||
			record.schema !== 1 || record.kind !== 'hypermesh-exact' || record.codec !== CODEC ||
			!keysAre(record.geometryFrame, ['kind']) || record.geometryFrame.kind !== 'identity') invalid();
		return createExact({payload:record.payload});
	}
	function geometryOf(value){ return value && value.geometry ? value.geometry : value; }
	function get(value){
		if(value && objectAuthorities.has(value)) return objectAuthorities.get(value);
		var geometry = geometryOf(value);
		return geometry && bindings.get(geometry) || Object.freeze({kind:'legacy-mesh', geometry:geometry});
	}
	function attachForTesting(value, record){
		requireEnabled();
		var geometry = geometryOf(value);
		// Only the already-serializable synthetic carrier is supported in this step.
		if(!geometry || geometry.type !== 'BooledGeometry') fail('UNSUPPORTED_AUTHORITY_CARRIER', 'Only synthetic BooledGeometry carriers are supported.');
		bindings.set(geometry, deserialize(record));
		return get(geometry);
	}
	function copy(source, target){
		var authority = get(source);
		if(authority.kind === 'hypermesh-exact'){
			requireEnabled();
			if(!target || target.type !== 'BooledGeometry') fail('UNSUPPORTED_AUTHORITY_CARRIER', 'Exact clone requires the synthetic carrier.');
			bindings.set(target, authority); // Immutable value, independently releasable binding.
			if(isActive(source)) activeProxies.add(target);
		}
	}
	function serialize(value){
		var authority = get(value);
		if(authority.kind !== 'hypermesh-exact') return null;
		requireEnabled(); return authority; // Frozen JSON-safe value; payload stays rational text.
	}
	function writeRecord(geometry, record){
		var authority = serialize(geometry);
		if(authority) record.exactAuthority = authority;
		if(isActive(geometry)) record.exactRenderProxy = 1;
		return record;
	}
	function readRecord(record){
		if(Object.prototype.hasOwnProperty.call(record, 'exactRenderProxy') &&
			(record.exactRenderProxy !== 1 || !Object.prototype.hasOwnProperty.call(record, 'exactAuthority'))) invalid();
		if(!Object.prototype.hasOwnProperty.call(record, 'exactAuthority')) return null;
		if(record.type !== 'BooledGeometry') fail('UNSUPPORTED_AUTHORITY_CARRIER', 'Unsupported exact geometry record.');
		if(Object.prototype.hasOwnProperty.call(record, 'modifier')) fail('UNSUPPORTED_AUTHORITY_MUTATION', 'Exact carrier cannot be a modifier geometry.');
		return deserialize(record.exactAuthority);
	}
	function restoreRecord(geometry, authority){
		if(authority){
			requireEnabled();
			if(!validated.has(authority)) invalid();
			if(!geometry || geometry.type !== 'BooledGeometry') fail('UNSUPPORTED_AUTHORITY_CARRIER', 'Unsupported exact geometry carrier.');
			bindings.set(geometry, authority);
		}
	}
	function writeObject(object, serialized){
		var records = serialized.geometries || [];
		object.traverse(function(child){
			assertCurrentProxy(child);
			if(!child.geometry || get(child.geometry).kind !== 'hypermesh-exact') return;
			var record = records.filter(function(entry){ return entry.uuid === child.geometry.uuid; })[0];
			if(!record) fail('EXACT_PAYLOAD_INVALID', 'Missing serialized exact carrier.');
			writeRecord(child.geometry, record);
		});
		return serialized;
	}
	function isActive(value){ var geometry = geometryOf(value); return !!value && objectAuthorities.has(value) || !!geometry && activeProxies.has(geometry); }
	function assertCurrentProxy(object){
		if(object && objectAuthorities.has(object) && bindings.get(object.geometry) !== objectAuthorities.get(object)){
			fail('EXACT_RENDER_PROXY_INVALID','Exact object render proxy was replaced without authority binding.');
		}
	}
	function bindObject(object){
		requireEnabled();
		var authority = bindings.get(object && object.geometry);
		if(!authority || !isActive(object.geometry)) invalid();
		objectAuthorities.set(object,authority);
		objectBindingIdentities.set(object,{}); // in-session rebind identity, never serialized
	}
	function copyObjectTree(source,target){
		assertCurrentProxy(source);
		if(isActive(source)){
			copy(source.geometry,target.geometry);bindObject(target);
		}
		(source.children || []).forEach(function(child,index){
			if(target.children[index])copyObjectTree(child,target.children[index]);
		});
	}
	function markRenderProxy(geometry){
		requireEnabled();
		if(get(geometry).kind !== 'hypermesh-exact') invalid();
		activeProxies.add(geometry);
	}
	function projectForRender(record){
		// Lossy derivative only. Canonical rational text is never modified.
		var authority = validated.has(record) ? record : deserialize(record);
		requireEnabled();
		var lines = authority.payload.split('\n'),counts=lines[1].split(' '),nv=Number(counts[0]),nf=Number(counts[1]);
		function finiteRatio(token){
			var pair=token.split('/'),n=BigInt(pair[0]),d=BigInt(pair[1]),negative=n<BigInt(0);
			if(negative)n=-n;
			var ns=Math.max(0,n.toString(2).length-54),ds=Math.max(0,d.toString(2).length-54);
			var value=Number(n>>BigInt(ns))/Number(d>>BigInt(ds))*Math.pow(2,ns-ds);
			if(!Number.isFinite(value))fail('RENDER_PROJECTION_UNSUPPORTED','Coordinate cannot be projected to a finite render value.');
			return negative?-value:value;
		}
		return {vertices:lines.slice(2,2+nv).map(function(line){return line.split(' ').map(finiteRatio);}),
			faces:lines.slice(2+nv,2+nv+nf).map(function(line){return line.split(' ').map(Number);})};
	}
	function assertLegacyOperation(values, code, operation){
		function inspect(value){
			if(get(value).kind === 'hypermesh-exact')fail(code,operation+' is unavailable for exact authority.');
			(value && value.children || []).forEach(inspect);
		}
		(values || []).forEach(inspect);
	}
	function containsExact(values){return (values||[]).some(function(o){return get(o).kind==='hypermesh-exact'||containsExact(o&&o.children);});}
	// Tool permissions, not Boolean readiness: context-sensitive readiness has
	// one gate, ExactBooleanPublication.admit (including lifecycle witnesses).
	function capabilities(value){var exact=containsExact([value]);return Object.freeze({canRequestBoolean:true,canTransform:true,canClone:true,canSave:true,canMutateGeometry:!exact,canSeparate:!exact,canExportMesh:!exact});}
	root.ScholastiCADGeometryAuthority = Object.freeze({
		containsExact:containsExact,capabilities:capabilities,
		enabled:enabled, get:get, createExact:createExact, serialize:serialize, deserialize:deserialize,
		attachForTesting:attachForTesting, copy:copy, writeRecord:writeRecord,
		readRecord:readRecord, restoreRecord:restoreRecord, writeObject:writeObject,
		isActive:isActive, markRenderProxy:markRenderProxy, projectForRender:projectForRender,
		bindObject:bindObject,copyObjectTree:copyObjectTree,assertCurrentProxy:assertCurrentProxy,
		getBindingIdentity:function(object){return objectBindingIdentities.get(object);},
		assertLegacyBoolean:function(values){assertLegacyOperation(values,'EXACT_BOOLEAN_UNAVAILABLE','Boolean');},
		assertLegacyOperation:function(values,operation){assertLegacyOperation(values,'EXACT_OPERATION_UNSUPPORTED',operation);},
		release:function(value){var geometry=geometryOf(value);bindings.delete(geometry);activeProxies.delete(geometry);objectAuthorities.delete(value);},
		assertLegacyMutation:function(value, operation){
			if(get(value).kind === 'hypermesh-exact') fail('UNSUPPORTED_AUTHORITY_MUTATION', operation + ' cannot mutate an exact authority render carrier.');
		}
	});
})(typeof window !== 'undefined' ? window : globalThis);
