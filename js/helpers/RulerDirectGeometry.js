/* RUNTIME AUTHORITY: certified Direct Ruler D1-D11. No CSG, fallback or final weld.
 * Mechanical promotion of the approved eight-module canonical dependency closure.
 * Engineering imports this implementation; specialized copies are reference only.
 */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.RulerDirect=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const factories={"./ruler-conforming-prototype":function(module,exports,require){
"use strict";
// Engineering prototype only. Pure 2D contour arrangement -> exposed boundary.
// No source solid construction, CSG, fuzzy vertex weld, or final mesh repair.
function ring(points) {
  const result = points.map(p => Array.isArray(p) ? p.slice() : [p.x, p.y]);
  if (result.length > 1 && result[0].every((v, i) => v === result.at(-1)[i])) result.pop();
  return result.filter((p, i) => !i || p.some((v, k) => v !== result[i - 1][k]));
}
function insideRing(p, contour) {
  let inside = false;
  for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
    const a = contour[i], b = contour[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function insideRegion(p, region) { return insideRing(p, region.outer) && !region.holes.some(h => insideRing(p, h)); }
function rectangle(x0, z0, x1, z1) { return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; }

function profileElapsed(profile, key, started) {
  if (profile) profile[key] = (profile[key] || 0) + performance.now() - started;
}
function modelFromParameters(ctx, parameters, stage, profile) {
  const THREE = ctx.THREE, p = { ...parameters };
  const totalLength = p.length + 10, corners = stage >= 2 ? p.roundCorners : 0;
  // Match the existing ExtrudeGeometry's authoritative Float32 sampled outer
  // contour. This happens BEFORE arrangement, never as a weld of output faces.
  const outer = corners > 0 ? ring(ctx.buildRoundedRectShape(totalLength, p.width, Math.min(corners, p.width / 2 - 1, 5)).extractPoints(12).shape).map(v => v.map(Math.fround)) : rectangle(0, 0, totalLength, p.width);
  // The old negative builder shifts its EXTERNAL top down 0.02. Preserve that
  // measured surface plane, without reproducing overlapping slabs underneath.
  const model = { parameters: p, outer, regions: [], bottom: 0, top: p.height - (p.negativeMarks ? 0.02 : 0), totalLength, width: p.width, construction: "planar vertical-slab arrangement with explicit height regions", stage };
  const grooveOnly = p.enableChamfer && stage === 8;
  if (stage >= 3 && !grooveOnly) {
    const tickStarted=performance.now(),tickDescriptors=ctx.buildRulerTickDescriptors(p.length, 5, p.tickWidth, p.mmTickExtra);
    profileElapsed(profile,"sourceTickDescriptorGenerationMs",tickStarted);
    for (const tick of tickDescriptors) {
      const span = Math.min(tick.height, p.width - (p.negativeMarks ? 0.01 : 0));
      const z0 = p.reversed ? p.width - span : 0, z1 = p.reversed ? p.width : span;
      model.regions.push({ kind: p.negativeMarks ? "engraved-tick" : "raised-tick", outer: rectangle(Math.max(0, tick.xMin), z0, Math.min(totalLength, tick.xMax), z1), holes: [], level: p.negativeMarks ? p.height - Math.min(p.negativeDepth, Math.max(0.1, p.height - 0.05)) : p.height + 0.35 });
    }
  }
  if (stage >= 4 && p.showNumbers && !grooveOnly) {
    const font = ctx.window.loadedFonts["lato-bold"] || ctx.window.loadedFonts["lato-regular"];
    const descStarted=performance.now(),descriptors=ctx.buildRulerNumberDescriptors(p.length, p.units, 5);
    profileElapsed(profile,"numeralDescriptorGenerationMs",descStarted);
    for (const desc of descriptors) {
      const shapeStarted=performance.now(),shapes = font.generateShapes(desc.text, 4);
      profileElapsed(profile,"latoShapeGenerationMs",shapeStarted);
      const contourStarted=performance.now(),sampled = shapes.map(s => s.extractPoints(p.negativeMarks ? 6 : 2));
      profileElapsed(profile,"latoContourExtractionMs",contourStarted);
      const counterStarted=performance.now(),counterCount=sampled.reduce((n,shape)=>n+shape.holes.length,0);
      profileElapsed(profile,"counterClassificationMs",counterStarted);
      // Preserve CURRENT layout, including the distinct raised/engraved bbox authority.
      // A 2D sampled cap has the SAME XY bounds as the unbeveled raised
      // extrusion. No temporary closed marking solids are needed here either.
      const bboxStarted=performance.now(),bboxGeometry = p.negativeMarks ? new THREE.ShapeGeometry(shapes) : new THREE.ShapeGeometry(shapes, 2);
      bboxGeometry.computeBoundingBox();
      const bb = bboxGeometry.boundingBox, textWidth = bb.max.x - bb.min.x, textHeight = bb.max.y - bb.min.y;
      profileElapsed(profile,"glyphBoundsTriangulationMs",bboxStarted);
      const centerY = p.negativeMarks ? Math.max(2, Math.min(p.width - 2, p.reversed ? p.width - 10 : 10)) : (p.reversed ? p.width - 10 : 10);
      const dx = p.negativeMarks ? desc.centerX - (bb.min.x + textWidth / 2) : desc.centerX - textWidth / 2;
      const dy = p.negativeMarks ? centerY - (bb.min.y + textHeight / 2) : centerY - textHeight / 2;
      const normalizationStarted=performance.now(),normalized=sampled.map(contour=>({
        outer:ring(contour.shape),holes:contour.holes.map(ring)
      }));
      profileElapsed(profile,"contourNormalizationMs",normalizationStarted);
      const placementStarted=performance.now();
      for (const contour of normalized) {
        const translate = r => r.map(v => [v[0] + dx, v[1] + dy]);
        model.regions.push({ kind: p.negativeMarks ? "engraved-number" : "raised-number", text: desc.text, outer: translate(contour.outer), holes: contour.holes.map(translate), level: p.negativeMarks ? p.height - Math.min(p.negativeDepth, Math.max(0.1, p.height - 0.05)) : p.height + 0.25 });
      }
      profileElapsed(profile,"glyphPlacementTransformMs",placementStarted);
      if(profile)profile.glyphCounterLoops=(profile.glyphCounterLoops||0)+counterCount;
    }
  }
  if (p.enableChamfer) {
    if (stage !== 8 || corners > 0) throw new Error("D9: groove plus marking/corner contours requires height-dependent footprints and slope intersections; flat footprint approximation is forbidden");
    const floor = Math.max(0.05, Math.min(p.baseWall, p.height - 0.05)), span = Math.max(0.2, Math.min(p.chamferDepth, p.width / 2 - 0.2)), rise = p.height - floor;
    model.top = p.height - 0.02; model.wallLevels = [floor];
    model.heightAt = q => Math.max(floor, Math.min(model.top, floor - 0.02 + rise * (p.reversed ? p.width - q[1] : q[1]) / span));
    const starts = span * 0.02 / rise, v0 = p.reversed ? p.width - starts : starts, v1 = p.reversed ? p.width - span : span;
    model.partitionContours = [rectangle(0, 0, totalLength, v0), rectangle(0, 0, totalLength, v1)];
    model.groove = { floor, span, slopeStart: starts, rise, externalLegacyOffset: 0.02 };
  }
  // Use the sampled source precision of the existing THREE extrusion pipeline.
  // All operands enter the arrangement in ONE source coordinate representation;
  // it must not invent sub-Float32 sliver cells between equivalent source points.
  model.outer = ring(model.outer.map(v => v.map(Math.fround)));
  for (const region of model.regions) {
    region.outer = ring(region.outer.map(v => v.map(Math.fround)));
    region.holes = region.holes.map(h => ring(h.map(v => v.map(Math.fround))));
  }
  return model;
}

function buildArrangement(model) {
  const contours = [model.outer, ...(model.partitionContours || []), ...model.regions.flatMap(r => [r.outer, ...r.holes])];
  const segments = [], xs = new Set(), eventPoints = new Map();
  function event(x, z, segment) {
    xs.add(x);
    if (!eventPoints.has(x)) eventPoints.set(x, new Map());
    eventPoints.get(x).set(segment.id, z);
  }
  for (const contour of contours) for (let i = 0; i < contour.length; i++) {
    const a = contour[i], b = contour[(i + 1) % contour.length];
    if (a.every((v, k) => v === b[k])) continue;
    const s = { id: segments.length, a, b, min: Math.min(a[0], b[0]), max: Math.max(a[0], b[0]) };
    segments.push(s); event(a[0], a[1], s); event(b[0], b[1], s);
  }
  // Real contour crossings become arrangement events, independent of 3D geometry.
  for (let i = 0; i < segments.length; i++) for (let j = i + 1; j < segments.length; j++) {
    const a = segments[i], b = segments[j];
    if (a.max < b.min || b.max < a.min) continue;
    const rx = a.b[0] - a.a[0], rz = a.b[1] - a.a[1], sx = b.b[0] - b.a[0], sz = b.b[1] - b.a[1];
    const den = rx * sz - rz * sx;
    if (!den) continue;
    const qx = b.a[0] - a.a[0], qz = b.a[1] - a.a[1], t = (qx * sz - qz * sx) / den, u = (qx * rz - qz * rx) / den;
    if (t > 0 && t < 1 && u > 0 && u < 1) {
      const x = a.a[0] + t * rx, z = a.a[1] + t * rz;
      event(x, z, a); event(x, z, b);
    }
  }
  const xValues = [...xs].sort((a, b) => a - b), endpointValues = new Map(), cells = [];
  function ordinate(s, x) {
    const registered = eventPoints.get(x);
    if (registered && registered.has(s.id)) return registered.get(s.id);
    return s.a[1] + (x - s.a[0]) * (s.b[1] - s.a[1]) / (s.b[0] - s.a[0]);
  }
  function register(x, z) { if (!endpointValues.has(x)) endpointValues.set(x, new Set()); endpointValues.get(x).add(z); }
  for (let i = 0; i + 1 < xValues.length; i++) {
    const x0 = xValues[i], x1 = xValues[i + 1], xm = (x0 + x1) / 2;
    const active = segments.filter(s => s.min < xm && s.max > xm).map(s => ({ s, z: ordinate(s, xm) })).sort((a, b) => a.z - b.z);
    const lines = active.filter((s, j) => !j || s.z !== active[j - 1].z);
    for (let j = 0; j + 1 < lines.length; j++) {
      const lo = lines[j], hi = lines[j + 1], point = [xm, (lo.z + hi.z) / 2];
      if (!insideRing(point, model.outer)) continue;
      const regions = model.regions.filter(r => insideRegion(point, r));
      const level = regions.length ? (regions.some(r => r.kind.startsWith("engraved")) ? Math.min(...regions.map(r => r.level)) : Math.max(...regions.map(r => r.level))) : (model.heightAt ? model.heightAt(point) : model.top);
      const cell = { x0, x1, lo0: ordinate(lo.s, x0), lo1: ordinate(lo.s, x1), hi0: ordinate(hi.s, x0), hi1: ordinate(hi.s, x1), level, heightAt: model.heightAt || (() => level), kinds: regions.map(r => r.kind) };
      cells.push(cell); register(x0, cell.lo0); register(x0, cell.hi0); register(x1, cell.lo1); register(x1, cell.hi1);
    }
  }
  for (const [x, values] of endpointValues) endpointValues.set(x, [...values].sort((a, b) => a - b));
  for (const c of cells) {
    c.contour = [[c.x0, c.lo0], [c.x1, c.lo1], ...endpointValues.get(c.x1).filter(z => z > c.lo1 && z < c.hi1).map(z => [c.x1, z]), [c.x1, c.hi1], [c.x0, c.hi0], ...endpointValues.get(c.x0).filter(z => z < c.hi0 && z > c.lo0).reverse().map(z => [c.x0, z])];
    c.contour = ring(c.contour);
  }
  return { model, cells, segmentCount: segments.length, xEventCount: xValues.length };
}

function exposedBoundary(THREE, arrangement) {
  const { model, cells } = arrangement, geometry = new THREE.Geometry(), vertices = new Map(), edges = new Map();
  const key2 = p => p.join("|"), levels = [...new Set([model.bottom, model.top, ...(model.wallLevels || []), ...model.regions.map(r => r.level)])].sort((a, b) => a - b);
  function vi(p, y) {
    const v = [p[0] - model.totalLength / 2, y - model.parameters.height / 2, model.width / 2 - p[1]], key = v.join("|");
    if (!vertices.has(key)) { vertices.set(key, geometry.vertices.length); geometry.vertices.push(new THREE.Vector3(...v)); }
    return vertices.get(key);
  }
  function triangle(a, b, c, normal) {
    const p = geometry.vertices[a], q = geometry.vertices[b], r = geometry.vertices[c];
    const n = q.clone().sub(p).cross(r.clone().sub(p));
    if (n.dot(new THREE.Vector3(...normal)) < 0) [b, c] = [c, b];
    geometry.faces.push(new THREE.Face3(a, b, c));
  }
  for (const cell of cells) {
    const poly = cell.contour, center = [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
    for (const [at, n] of [[cell.heightAt, [0, 1, 0]], [() => model.bottom, [0, -1, 0]]]) {
      const mid = vi(center, at(center));
      for (let i = 0; i < poly.length; i++) triangle(mid, vi(poly[i], at(poly[i])), vi(poly[(i + 1) % poly.length], at(poly[(i + 1) % poly.length])), n);
    }
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ka = key2(a), kb = key2(b), key = ka < kb ? ka + ":" + kb : kb + ":" + ka;
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push({ a, b, cell });
    }
  }
  for (const uses of edges.values()) {
    if (uses.length > 2) throw new Error("Arrangement edge has more than two cells");
    const high = uses.reduce((a, b) => a.cell.level > b.cell.level ? a : b), lowAt = uses.length === 1 ? () => model.bottom : uses.find(u => u !== high).cell.heightAt;
    const { a, b } = high, normal = [b[1] - a[1], 0, b[0] - a[0]];
    const ha = high.cell.heightAt(a), hb = high.cell.heightAt(b), la = lowAt(a), lb = lowAt(b);
    if (ha === la && hb === lb) continue;
    const side = [[a, la], [b, lb], ...levels.filter(y => y > lb && y < hb).map(y => [b, y]), [b, hb], [a, ha], ...levels.filter(y => y < ha && y > la).reverse().map(y => [a, y])];
    const ids = side.map(([p, y]) => vi(p, y)).filter((id, i, all) => !i || id !== all[i - 1]);
    if (ids[0] === ids.at(-1)) ids.pop();
    const center3 = ids.map(id => geometry.vertices[id]).reduce((v, p) => v.add(p), new THREE.Vector3()).multiplyScalar(1 / ids.length);
    const centerId = vi([center3.x + model.totalLength / 2, model.width / 2 - center3.z], center3.y + model.parameters.height / 2);
    for (let i = 0; i < ids.length; i++) triangle(centerId, ids[i], ids[(i + 1) % ids.length], normal);
  }
  geometry.type = "SimpleRulerGeometry"; geometry.parameters = { ...model.parameters };
  geometry.computeFaceNormals(); geometry.computeVertexNormals(); geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}
function build(ctx, parameters, stage) {
  const started = performance.now(), model = modelFromParameters(ctx, parameters, stage), modelMs = performance.now() - started;
  const partitionStart = performance.now(), arrangement = buildArrangement(model), partitionMs = performance.now() - partitionStart;
  const meshStart = performance.now(), geometry = exposedBoundary(ctx.THREE, arrangement);
  return { geometry, model, arrangement, timing: { modelMs, partitionMs, boundaryMs: performance.now() - meshStart, totalMs: performance.now() - started } };
}
module.exports = { ring, insideRing, insideRegion, rectangle, modelFromParameters, buildArrangement, exposedBoundary, build };


},
"./ruler-conforming-local":function(module,exports,require){
"use strict";
// Engineering only: patch-local planar arrangements, authoritative interface
// partitions BEFORE triangulation. No CSG, output welding, or mesh repair.
const globalProof = require("./ruler-conforming-prototype");
function partitionInterfaces(cells) {
  const lines = new Map();
  const line = (a, b) => a[0] === b[0] ? ["x:" + a[0], 1] : a[1] === b[1] ? ["z:" + a[1], 0] : null;
  for (const cell of cells) for (let i = 0; i < cell.contour.length; i++) {
    const a = cell.contour[i], b = cell.contour[(i + 1) % cell.contour.length], l = line(a, b);
    if (!l) continue;
    if (!lines.has(l[0])) lines.set(l[0], new Set());
    lines.get(l[0]).add(a[l[1]]); lines.get(l[0]).add(b[l[1]]);
  }
  for (const cell of cells) {
    const contour = [];
    for (let i = 0; i < cell.contour.length; i++) {
      const a = cell.contour[i], b = cell.contour[(i + 1) % cell.contour.length], l = line(a, b);
      contour.push(a);
      if (!l) continue;
      const values = [...lines.get(l[0])].filter(v => v > Math.min(a[l[1]], b[l[1]]) && v < Math.max(a[l[1]], b[l[1]])).sort((a, b) => a - b);
      if (a[l[1]] > b[l[1]]) values.reverse();
      for (const v of values) contour.push(l[1] === 0 ? [v, a[1]] : [a[0], v]);
    }
    cell.contour = globalProof.ring(contour);
  }
  return lines;
}
function build(ctx, p, options = {}) {
  const started = performance.now();
  if (p.roundCorners) throw new Error("D10 not implemented: outer section provider required");
  const totalLength = p.length + 10, b = Math.max(.05, Math.min(p.baseWall, p.height - .05)), r = Math.max(.05, p.height - b);
  const groove = p.enableChamfer, negative = p.negativeMarks;
  if (groove && !negative) throw new Error("local groove proof covers engraving only");
  const t = p.height - (negative ? .02 : 0), c = Math.max(.2, Math.min(p.chamferDepth, p.width / 2 - .2)), start = c * .02 / r;
  const floor = groove ? b : p.height - Math.min(p.negativeDepth, Math.max(.1, p.height - .05));
  const cells = [], counts = { body: 0, ticks: 0, glyphs: 0 }, z = u => p.reversed ? p.width - u : u;
  const uIdentity = new Map();
  function remember(u) { const value = z(u); uIdentity.set(value, u); return value; }
  function distance(q) { return uIdentity.has(q[1]) ? uIdentity.get(q[1]) : p.reversed ? p.width - q[1] : q[1]; }
  function rect(x0, x1, u0, u1, heightAt, kind) {
    if (x1 <= x0 || u1 <= u0) return;
    const za = remember(u0), zb = remember(u1);
    const contour = globalProof.rectangle(x0, Math.min(za, zb), x1, Math.max(za, zb));
    const center = [(x0 + x1) / 2, (za + zb) / 2];
    cells.push({ contour, heightAt, level: heightAt(center), kind }); counts[kind]++;
  }
  // Tick and glyph neighborhoods have a certified positive separation in the
  // current UI: ticks reach <=7, numeral profiles start above 7.94.
  const interfaceU = 7.5;
  const ticks = options.ticks || ctx.buildRulerTickDescriptors(p.length, 5, p.tickWidth, p.mmTickExtra).map(t => ({ x0: Math.max(0, t.xMin), x1: Math.min(totalLength, t.xMax), depth: t.height }));
  const tickXs = [...new Set([0, totalLength, ...ticks.flatMap(t => [t.x0, t.x1])])].sort((a, b) => a - b);
  const surrounding = q => { const u = distance(q); return !groove ? t : u <= start ? b : u >= c ? t : b - .02 + r * u / c; };
  for (let i = 0; i + 1 < tickXs.length; i++) {
    const x0 = tickXs[i], x1 = tickXs[i + 1], xm = (x0 + x1) / 2;
    const active = ticks.filter(t => t.x0 < xm && t.x1 > xm), d = active.length ? Math.max(...active.map(t => t.depth)) : 0;
    const split = !groove ? [0, ...(d ? [d] : []), interfaceU] : [0, start, c, ...(d ? [d < c ? d + .02 / r * (c - d) : d] : []), interfaceU];
    const breaks = [...new Set(split)].sort((a, b) => a - b);
    for (let j = 0; j + 1 < breaks.length; j++) {
      const lo = breaks[j], hi = breaks[j + 1];
      let at = surrounding;
      if (d) {
        if (!negative) at = () => hi <= d ? p.height + .35 : t;
        else if (!groove) at = () => hi <= d ? floor : t;
        else if (d >= c) at = () => hi <= d ? b : t;
        else {
          const terminal = d + .02 / r * (c - d);
          at = q => { const u = distance(q); return u <= terminal ? b : u >= c ? t : b - .02 + r * (u - d) / (c - d); };
        }
      }
      rect(x0, x1, lo, hi, at, d ? "ticks" : "body");
    }
  }
  const source = globalProof.modelFromParameters(ctx, { ...p, enableChamfer: false }, 7);
  const glyphs = (options.glyphs || source.regions.filter(r => r.kind.endsWith("number"))).map(region => ({ ...region, level: negative ? floor : p.height + .25 }));
  const modelMs = performance.now() - started, localStart = performance.now();
  // One small fixed-height neighborhood per numeral group. Only bbox endpoints
  // reach the coarse surrounding top surface; glyph events remain in the box.
  const groups = new Map();
  for (const glyph of glyphs) {
    const key = glyph.text || "custom";
    if (!groups.has(key)) groups.set(key, []); groups.get(key).push(glyph);
  }
  const patches = [...groups.values()].map(regions => {
    const points = regions.flatMap(r => r.outer), x0 = Math.min(...points.map(q => q[0])) - .1, x1 = Math.max(...points.map(q => q[0])) + .1;
    const u0 = Math.min(...points.map(q => distance(q))) - .1, u1 = Math.max(...points.map(q => distance(q))) + .1;
    if (u0 <= interfaceU || u1 >= p.width) throw new Error("glyph neighborhood outside supported separated top-plane model");
    return { regions, x0, x1, u0, u1 };
  }).sort((a, b) => a.x0 - b.x0);
  let cursor = 0;
  for (const patch of patches) {
    if (patch.x0 < cursor) throw new Error("overlapping numeral neighborhoods require local group union");
    rect(cursor, patch.x0, interfaceU, p.width, () => t, "body");
    rect(patch.x0, patch.x1, interfaceU, patch.u0, () => t, "body");
    rect(patch.x0, patch.x1, patch.u1, p.width, () => t, "body");
    const za = z(patch.u0), zb = z(patch.u1);
    // Direct hole/counter domain: no vertical decomposition through glyphs.
    cells.push({ contour: globalProof.rectangle(patch.x0, Math.min(za, zb), patch.x1, Math.max(za, zb)), holes: patch.regions.map(r => r.outer), level: t, heightAt: () => t, kind: "glyphs" }); counts.glyphs++;
    for (const region of patch.regions) {
      cells.push({ contour: region.outer, holes: region.holes, level: region.level, heightAt: () => region.level, kind: "glyphs" }); counts.glyphs++;
      for (const counter of region.holes) { cells.push({ contour: counter, level: t, heightAt: () => t, kind: "glyphs" }); counts.glyphs++; }
    }
    cursor = patch.x1;
  }
  rect(cursor, totalLength, interfaceU, p.width, () => t, "body");
  const partition = partitionInterfaces(cells), partitionMs = performance.now() - localStart;
  const wallLevels = [...new Set(cells.flatMap(cell => cell.contour.map(cell.heightAt)))];
  const model = { parameters: p, totalLength, width: p.width, bottom: 0, top: t, wallLevels, regions: glyphs, construction: "local tick/glyph patches with authoritative interface partitions" };
  if (options.layoutOnly) return { model, cells, counts, partition };
  const budget = { body: 0, ticks: 0, glyphs: 0 }, emitStart = performance.now(), emitted = emit(ctx.THREE, model, cells, budget), geometry = emitted.geometry;
  return { geometry, model, cells, counts, triangleBudget: budget, ridgePartition: [...(partition.get("z:" + z(c)) || [])].sort((a, b) => a - b), timing: { modelMs, partitionMs, triangulationMs: emitted.triangulationMs, boundaryMs: performance.now() - emitStart - emitted.triangulationMs, totalMs: performance.now() - started } };
}
module.exports = { build, partitionInterfaces, capTriangles, emit };

function capTriangles(THREE, rings) {
  const points = rings.flat(), vectors = rings.map(r => r.map(p => new THREE.Vector2(...p)));
  let tris = THREE.ShapeUtils.triangulateShape(vectors[0], vectors.slice(1));
  // Same exact-collinear partition invariant as approved Ruler cap refinement.
  // Reinsert only source ring endpoints simplified by earcut, BEFORE emitting.
  const edge = (a, b) => [a, b].sort((a, b) => a - b).join(":");
  const required = new Set(); let offset = 0;
  const present = new Set(tris.flatMap(f => f.map((a, i) => edge(a, f[(i + 1) % 3]))));
  for (const ring of rings) { for (let i = 0; i < ring.length; i++) if (!present.has(edge(offset + i, offset + (i + 1) % ring.length))) { required.add(offset + i); required.add(offset + (i + 1) % ring.length); } offset += ring.length; }
  for (const pi of required) {
    const p = points[pi];
    tris = tris.flatMap(f => {
      for (let i = 0; i < 3; i++) {
        const a = f[i], b = f[(i + 1) % 3], c = f[(i + 2) % 3]; if (a === pi || b === pi || c === pi) continue;
        const q = points[a], r = points[b], dx = r[0] - q[0], dz = r[1] - q[1], px = p[0] - q[0], pz = p[1] - q[1], dot = px * dx + pz * dz;
        if (dx * pz - dz * px === 0 && dot > 0 && dot < dx * dx + dz * dz) return [[a, pi, c], [pi, b, c]];
      }
      return [f];
    });
  }
  const final = new Set(tris.flatMap(f => f.map((a, i) => edge(a, f[(i + 1) % 3])))); offset = 0;
  for (const ring of rings) { for (let i = 0; i < ring.length; i++) if (!final.has(edge(offset + i, offset + (i + 1) % ring.length))) throw new Error("local cap lost source boundary partition"); offset += ring.length; }
  return { points, tris };
}
function emit(THREE, model, cells, budget, options = {}) {
  const g = options.geometry || new THREE.Geometry(), indices = new Map(), edges = new Map();
  let kind = "body", triangulationMs = 0;
  const pointLevels = new Map(), key2 = p => p.join("|");
  for (const cell of cells) for (const ring of [cell.contour, ...(cell.holes || [])]) for (const p of ring) {
    if (!pointLevels.has(key2(p))) pointLevels.set(key2(p), new Set([0])); pointLevels.get(key2(p)).add(cell.heightAt(p));
    for (const y of options.interfaceLevels ? options.interfaceLevels(p) : []) pointLevels.get(key2(p)).add(y);
  }
  function vi(p, y) {
    if (options.vertex) return options.vertex(p, y);
    const v = [p[0] - model.totalLength / 2, y - model.parameters.height / 2, model.width / 2 - p[1]], key = v.join("|");
    if (!indices.has(key)) { indices.set(key, g.vertices.length); g.vertices.push(new THREE.Vector3(...v)); } return indices.get(key);
  }
  function face(a, b, c, n) {
    const normal = g.vertices[b].clone().sub(g.vertices[a]).cross(g.vertices[c].clone().sub(g.vertices[a]));
    if (normal.lengthSq() === 0) throw new Error("local emitter received zero-area triangle" + (options.geometry ? " " + JSON.stringify([a,b,c].map(i=>g.vertices[i].toArray())) : ""));
    if (normal.dot(n) < 0) [b, c] = [c, b]; g.faces.push(new THREE.Face3(a, b, c)); budget[kind]++;
  }
  for (const cell of cells) {
    kind = cell.kind;
    const rings = [cell.contour, ...(cell.holes || [])], capStart = performance.now(), cap = options.capTriangles ? options.capTriangles(THREE,rings) : capTriangles(THREE, rings); triangulationMs += performance.now() - capStart;
    for (const [at, normal] of [[cell.heightAt, new THREE.Vector3(0, 1, 0)], [() => 0, new THREE.Vector3(0, -1, 0)]]) for (const tri of cap.tris) face(...tri.map(i => vi(cap.points[i], at(cap.points[i]))), normal);
    rings.forEach((ring, ri) => {
      let oriented = ring.slice();
      const area = oriented.reduce((n, a, i) => { const b = oriented[(i + 1) % oriented.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0);
      if ((area > 0) !== (ri === 0)) oriented.reverse();
      for (let i = 0; i < oriented.length; i++) {
        const a = oriented[i], b = oriented[(i + 1) % oriented.length], key = [key2(a), key2(b)].sort().join(":");
        if (!edges.has(key)) edges.set(key, []); edges.get(key).push({ a, b, cell });
      }
    });
  }
  for (const uses of edges.values()) {
    if (uses.length > 2) throw new Error("local arrangement edge over-use");
    const mid = [(uses[0].a[0] + uses[0].b[0]) / 2, (uses[0].a[1] + uses[0].b[1]) / 2];
    const high = uses.reduce((a, b) => a.cell.heightAt(mid) >= b.cell.heightAt(mid) ? a : b), low = uses.find(u => u !== high);
    kind = high.cell.kind;
    const { a, b } = high, ha = high.cell.heightAt(a), hb = high.cell.heightAt(b), la = low ? low.cell.heightAt(a) : 0, lb = low ? low.cell.heightAt(b) : 0;
    if (!low && options.omitExteriorEdge && options.omitExteriorEdge(a, b)) continue;
    if (ha === la && hb === lb) continue;
    if (ha < la || hb < lb) throw new Error("patch surfaces cross without an interface split");
    const al = [...pointLevels.get(key2(a))].filter(y => y > la && y < ha).sort((a, b) => b - a), bl = [...pointLevels.get(key2(b))].filter(y => y > lb && y < hb).sort((a, b) => a - b);
    const poly = [[a, la], [b, lb], ...bl.map(y => [b, y]), [b, hb], [a, ha], ...al.map(y => [a, y])];
    const ids = poly.map(([p, y]) => vi(p, y)).filter((id, i, all) => !i || id !== all[i - 1]); if (ids[0] === ids.at(-1)) ids.pop();
    const center = ids.reduce((p, id) => p.add(g.vertices[id]), new THREE.Vector3()).multiplyScalar(1 / ids.length);
    const ci = g.vertices.length; g.vertices.push(center);
    const normal = new THREE.Vector3(b[1] - a[1], 0, b[0] - a[0]);
    for (let i = 0; i < ids.length; i++) face(ci, ids[i], ids[(i + 1) % ids.length], normal);
  }
  g.type = "SimpleRulerGeometry"; g.parameters = { ...model.parameters };
  g.computeFaceNormals(); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return { geometry: g, triangulationMs };
}


},
"./ruler-conforming-d10":function(module,exports,require){
"use strict";
// Test-only D10 section/column construction. No closed-shell merge, CSG, weld,
// renderer geometry or production-constructor substitution.
const proof = require("./ruler-conforming-prototype");
function model(ctx, p) {
  const L = p.length + 10, W = p.width, b = Math.max(.05, Math.min(p.baseWall, p.height - .05));
  const r = Math.min(p.roundCorners, W / 2 - .1, L / 2 - .1), h0 = b - .02;
  const c = Math.max(.2, Math.min(p.chamferDepth, W / 2 - .2)), rise = Math.max(.05, p.height - b);
  const top = p.height - .02, ring = proof.ring(ctx.buildRoundedRectShape(L, W, r).extractPoints(12).shape).map(a => a.map(Math.fround));
  const planes = [], fans = [], corners = [[0, 0], [L, 0], [L, W], [0, W]];
  // Corner membership follows the generated Float32 contour endpoints. At a
  // translated tangent (for example L-r), subtracting the rounded coordinate
  // from L can be one representable step larger than fround(r); derive each
  // axis extent from that exact endpoint instead of widening by an epsilon.
  const extents=corners.map(o=>{const sx=o[0]?-1:1,su=o[1]?-1:1;return [Math.abs(Math.fround(o[0]+sx*r)-o[0]),Math.abs(Math.fround(o[1]+su*r)-o[1])];});
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], z = ring[(i + 1) % ring.length];
    for (const o of corners) {
      const sx = o[0] ? -1 : 1, su = o[1] ? -1 : 1;
      const local = q => [sx * (q[0] - o[0]), su * (q[1] - o[1])];
      const pa = local(a), pz = local(z);
      if (![pa, pz].every(q => q[0]>=0&&q[0]<=extents[corners.indexOf(o)][0]&&q[1]>=0&&q[1]<=extents[corners.indexOf(o)][1])) continue;
      let nx = pz[1] - pa[1], nu = pa[0] - pz[0], k = nx * pa[0] + nu * pa[1];
      if (!k) continue;
      if (k < 0) { nx = -nx; nu = -nu; k = -k; }
      planes.push(q => b * (1 - (nx * local(q)[0] + nu * local(q)[1]) / k));
      fans.push([o, a, z]); break;
    }
  }
  const lowerEntry = q => Math.max(0, ...planes.map(at => at(q)));
  function edgeAt(x, h) {
    // Above the body, extend its terminal measurement edge; there is no body
    // section at those heights. This extension does NOT preserve clamp padding.
    h = Math.min(h, top);
    let lo = 0;
    if (b > .1) {
      for (const at of planes) {
        const a = at([x, 0]), slope = at([x, 1]) - a;
        if (slope < 0) lo = Math.max(lo, (h - a) / slope);
      }
    } else {
      // The constant-footprint branch has the same half-plane envelope at h=0.
      for (const at of planes) { const a = at([x,0]), slope = at([x,1])-a;
        if (slope < 0) lo = Math.max(lo, -a / slope); }
    }
    const lower = h <= b ? lo : Infinity;
    const upper = h >= h0 ? upperFront(h) : Infinity;
    return Math.min(lower, upper);
  }
  const sectionRegistry = new Map(), radialRegistry = new Map(), pointOwners = new Map();
  function registerPoint(id, q, owner) {
    if (!sectionRegistry.has(id)) sectionRegistry.set(id, q);
    const point = sectionRegistry.get(id);
    if (owner) pointOwners.set(point, owner);
    return point;
  }
  ring.forEach((q, i) => {
    const corner = corners.findIndex((o,j) => Math.abs(q[0] - o[0]) <= extents[j][0] && Math.abs(q[1] - o[1]) <= extents[j][1]);
    if (corner < 0) return;
    const owner = `corner:${corner}:sample:${i}`;
    radialRegistry.set(owner, { a: corners[corner], b: q, points: [q] });
    pointOwners.set(q, owner);
  });
  const lowerRingAt = h => ring.map((q, i) => {
    for (let j=0;j<corners.length;j++){const o=corners[j];if (Math.abs(q[0] - o[0]) <= extents[j][0] && Math.abs(q[1] - o[1]) <= extents[j][1])
      {
        const owner = pointOwners.get(q), scale = b > .1 ? 1 - h / b : 1;
        const point = registerPoint(`${owner}:height:${h}`, [o[0] + (q[0] - o[0]) * scale, o[1] + (q[1] - o[1]) * scale], owner);
        const ray = radialRegistry.get(owner);
        if (ray && !ray.points.includes(point)) ray.points.push(point);
        return point;
      }}
    return q.slice();
  });
  const upperFront = h => c * (h - h0) / (rise + 1e-6);
  const distance = q => p.reversed ? W - q[1] : q[1];
  const upperInterfaceHeights=new Map();
  // Authoritative profile breaks are owned in the actual exported frame
  // before any patch is partitioned. A nominal tick end and the limiting
  // ridge can be the SAME representable interface, not two sub-ULP cells.
  const representableU=u=>W/2-Math.fround(W/2-u),
    plateau=representableU(c*.02/(rise+1e-6)),ridge=representableU(c*rise/(rise+1e-6));
  upperInterfaceHeights.set(p.reversed?W-plateau:plateau,b);
  upperInterfaceHeights.set(p.reversed?W-ridge:ridge,top);
  const upperTop = q => upperInterfaceHeights.has(q[1])?upperInterfaceHeights.get(q[1]):Math.min(top, h0 + (rise + 1e-6) * distance(q) / c);
  // The complete C(h) is a union of SECTION DOMAINS, not joined solid meshes.
  // At b<=.1 production does not morph: explicitly retain that separate branch.
  const lowerContains = (q, h) => b > .1 ? lowerEntry(q) <= h : proof.insideRing(q, ring);
  const containsSection = (q, h) => h >= 0 && h <= top && q[0] >= 0 && q[0] <= L && q[1] >= 0 && q[1] <= W &&
    ((h <= b && lowerContains(q, h)) || (h >= h0 && distance(q) >= upperFront(h)));
  return { parameters: p, L, W, b, r, c, h0, rise, top, plateau,ridge,ring, planes, fans,
    sectionBranch:b<=.1?"constant-rounded":"interpolated-rounded",
    lowerEntry, lowerRingAt, upperFront, upperTop, containsSection, edgeAt,
    sectionRegistry, radialRegistry, pointOwners,upperInterfaceHeights,
    bottomAt: q => b > .1 ? Math.min(h0, lowerEntry(q)) : (proof.insideRing(q, ring) ? 0 : h0),
    topAt: q => Math.max(b > .1 || proof.insideRing(q, ring) ? b : h0, upperTop(q)) };
}
function build(ctx, p, ticks = []) {
  if (ticks.length) throw new Error("D10.2 body-only gate: tick integration is not authorized");
  return buildWithSurfaceRegions(ctx, p, []);
}
// D10.5 test-only extension point. The body-only builder above still supplies
// no regions and therefore follows the exact D10.2 arrangement. Recess regions
// replace local portions of the exposed upper envelope before the common
// conforming emitter runs; they are not negative solids or post-hoc cuts.
function buildWithSurfaceRegions(ctx, p, surfaceRegions = [], providedModel, localPatches = [], options = {}) {
  if (!p.enableChamfer || !p.roundCorners) throw new Error("D10 only; D1-D9 stay on their approved paths");
  if (p.showNumbers) throw new Error("numerals gated until D10.2-D10.5 certification");
  const totalStarted=performance.now(),modelStarted=performance.now();
  const m = providedModel || model(ctx, p),modelMs=providedModel?0:performance.now()-modelStarted;
  const start = m.plateau, ridge = m.ridge;
  const zu = u => p.reversed ? m.W - u : u;
  // The constant-rounded branch affects the upper-cap height only in the
  // plateau strip where max(baseWall, upperTop) differs from upperTop. Keep
  // that semantic ring interface local to the strip; unrelated corner events
  // must not divide the full ridge/top cap into sub-Float32 slivers.
  function ringClippedAt(uMax) {
    const edge=p.reversed?m.W-uMax:uMax,inside=q=>p.reversed?q[1]>=edge:q[1]<=edge;
    const out=[];
    for(let i=0;i<m.ring.length;i++) {
      const a=m.ring[i],b=m.ring[(i+1)%m.ring.length],ain=inside(a),bin=inside(b);
      if(ain)out.push(a);
      if(ain!==bin) {
        const t=(edge-a[1])/(b[1]-a[1]);
        out.push([a[0]+t*(b[0]-a[0]),edge]);
      }
    }
    return proof.ring(out);
  }
  const plateauRoundedInterface=m.b<=.1?ringClippedAt(start):null;
  // The same break line owns its coordinate AND height in both incident caps.
  // In reversed coordinates, W-(W-u) is not necessarily bit-identical to u.
  // Do not recompute its authoritative section height by that round trip.
  m.upperInterfaceHeights.set(zu(start),m.b);
  m.upperInterfaceHeights.set(zu(ridge),m.top);
  // Independent exposed caps. A bottom corner event is NOT a top-plane event:
  // overlaying these two unrelated partitions creates artificial micro-strips.
  const layers=[
    {sign:1,contours:[...(plateauRoundedInterface&&plateauRoundedInterface.length>2?[plateauRoundedInterface]:[]),proof.rectangle(0,0,m.L,zu(start)),proof.rectangle(0,0,m.L,zu(ridge)),...localPatches.map(patch=>proof.rectangle(patch.bounds[0],patch.bounds[1],patch.bounds[2],patch.bounds[3]))],at:m.topAt,regions:surfaceRegions}
  ];
  const cells=[],arrangementStarted=performance.now();
  for(const layer of layers) {
    const arr=arrange({outer:proof.rectangle(0,0,m.L,m.W),partitionContours:layer.contours,regions:layer.regions||[],heightAt:layer.at,sectionModel:m},options.profile,"global");
    for (const cell of arr.cells) {
    cell.sign=layer.sign;
    const bodyAt=layer.at;
    cell.at=q=>{
      let value=bodyAt(q);
      for(const region of cell.activeRegions||[])value=Math.min(value,region.surfaceAt(q));
      return value;
    };
    if (m.b <= .1) {
      const insideLower = proof.insideRing([(cell.x0+cell.x1)/2,(cell.lo0+cell.lo1+cell.hi0+cell.hi1)/4],m.ring);
      const sectionAt=layer.sign<0?()=>insideLower?0:m.h0:q=>insideLower?Math.max(m.b,m.upperTop(q)):m.upperTop(q);
      cell.at=q=>{
        let value=sectionAt(q);
        for(const region of cell.activeRegions||[])value=Math.min(value,region.surfaceAt(q));
        return value;
      };
    }
    cells.push(cell);
    }
  }
  const arrangementMs=performance.now()-arrangementStarted;
  const localPatchStarted=performance.now();if(localPatches.length) replaceLocalSurfacePatches(ctx,m,cells,localPatches,options.profile);
  const localPatchReplacementMs=performance.now()-localPatchStarted;
  const lowerPatchStarted=performance.now();cells.push(...localLowerPatches(m));
  const lowerPatchPreparationMs=performance.now()-lowerPatchStarted;
  // Capture provider-owned lower geometry before the shared emitter refines
  // outer seams to match the upper-cap boundary. Those added seam vertices
  // are required for conformity and are not a change to the D10.2 provider.
  const lowerProviderSignature=cells.filter(cell=>cell.sign<0).map(cell=>({
    role:cell.interfaceRole||null,
    contour:cell.contour.map(point=>point.slice())
  }));
  const emissionStarted=performance.now(),trace={faceOwners:[]},geometry = emitSeparate(ctx.THREE,m,cells,trace),emissionMs=performance.now()-emissionStarted;
  if(options.profile) {
    const add=(key,value)=>options.profile[key]=(options.profile[key]||0)+value;
    add("d10GlobalArrangementMs",arrangementMs);add("d10LocalPatchReplacementMs",localPatchReplacementMs);
    add("d10LowerPatchPreparationMs",lowerPatchPreparationMs);add("geometryEmissionMs",emissionMs);
    for(const [key,value] of Object.entries(trace.timing||{}))add("emitter"+key[0].toUpperCase()+key.slice(1),value);
  }
  return { geometry, model: m, cells, trace, surfaceRegions, lowerProviderSignature,
    timing:{modelMs,arrangementMs,localPatchReplacementMs,lowerPatchPreparationMs,triangulationAndEmissionMs:emissionMs,emissionPhases:trace.timing||null,totalMs:performance.now()-totalStarted} };
}
function replaceLocalSurfacePatches(ctx,m,cells,patches,profile) {
  const area=poly=>Math.abs(poly.reduce((sum,a,i)=>{const b=poly[(i+1)%poly.length];return sum+a[0]*b[1]-b[0]*a[1];},0)/2);
  const records=patches.map(patch=>({patch,removed:[],removedArea:0,neighbors:[]})),sorted=[...records].sort((a,b)=>a.patch.bounds[0]-b.patch.bounds[0]),prefixMax=[];
  let maxX=-Infinity;for(const row of sorted){maxX=Math.max(maxX,row.patch.bounds[2]);prefixMax.push(maxX);}
  function ownerFor(center) {
    let lo=0,hi=sorted.length;while(lo<hi){const mid=(lo+hi)>>1;if(sorted[mid].patch.bounds[0]<center[0])lo=mid+1;else hi=mid;}
    for(let i=lo-1;i>=0&&prefixMax[i]>center[0];i--) {
      const [x0,y0,x1,y1]=sorted[i].patch.bounds;
      if(center[0]>x0&&center[0]<x1&&center[1]>y0&&center[1]<y1)return sorted[i];
    }
    return null;
  }
  const ringBoundary=(bounds,contours)=>{
    const [x0,y0,x1,y1]=bounds,points=new Map();
    for(const q of [[x0,y0],[x1,y0],[x1,y1],[x0,y1],...contours.flat()])if(q[0]===x0||q[0]===x1||q[1]===y0||q[1]===y1)points.set(q.join("|"),q);
    const all=[...points.values()],bottom=all.filter(q=>q[1]===y0).sort((a,b)=>a[0]-b[0]),right=all.filter(q=>q[0]===x1&&q[1]!==y0).sort((a,b)=>a[1]-b[1]),top=all.filter(q=>q[1]===y1&&q[0]!==x1).sort((a,b)=>b[0]-a[0]),left=all.filter(q=>q[0]===x0&&q[1]!==y0&&q[1]!==y1).sort((a,b)=>b[1]-a[1]);
    return proof.ring([...bottom,...right,...top,...left]);
  };
  const selectionStarted=performance.now(),kept=[];
  for(const cell of cells) {
    if(cell.sign<0){kept.push(cell);continue;}
    const center=cell.contour.reduce((sum,q)=>[sum[0]+q[0]/cell.contour.length,sum[1]+q[1]/cell.contour.length],[0,0]),record=ownerFor(center);
    if(!record){kept.push(cell);continue;}
    const [x0,y0,x1,y1]=record.patch.bounds;
    if(cell.contour.some(q=>q[0]<x0||q[0]>x1||q[1]<y0||q[1]>y1))throw new Error("D10 local patch bounds do not own complete global arrangement cells");
    record.removed.push(cell.contour);record.removedArea+=area(cell.contour);
    for(const q of cell.contour)if(Math.abs(cell.at(q)-m.top)>.002)throw new Error("D10 glyph patch intersects a non-top groove/tick surface");
  }
  for(const record of records) {
    const [x0,y0,x1,y1]=record.patch.bounds,expected=(x1-x0)*(y1-y0);
    if(Math.abs(record.removedArea-expected)>1e-7*Math.max(1,expected))throw new Error("D10 local patch does not cover exactly one top-plane neighborhood: "+JSON.stringify({text:record.patch.text,removedArea:record.removedArea,expected}));
  }
  if(profile)profile.glyphPatchCellSelectionMs=(profile.glyphPatchCellSelectionMs||0)+performance.now()-selectionStarted;
  const neighborIndexStarted=performance.now(),vertical=new Map(),horizontal=new Map(),edgeKey=(axis,value)=>axis+"|"+value;
  for(const cell of kept)if(cell.sign>0)for(let i=0;i<cell.contour.length;i++) {
    const a=cell.contour[i],b=cell.contour[(i+1)%cell.contour.length];let index,low,high;
    if(a[0]===b[0]){index=vertical;low=Math.min(a[1],b[1]);high=Math.max(a[1],b[1]);}
    else if(a[1]===b[1]){index=horizontal;low=Math.min(a[0],b[0]);high=Math.max(a[0],b[0]);}
    else continue;
    const key=edgeKey(index===vertical?"v":"h",index===vertical?a[0]:a[1]);if(!index.has(key))index.set(key,[]);index.get(key).push({cell,low,high});
  }
  if(profile)profile.glyphPatchNeighborIndexMs=(profile.glyphPatchNeighborIndexMs||0)+performance.now()-neighborIndexStarted;
  const localCells=[];
  for(const record of records) {
    const patch=record.patch,[x0,y0,x1,y1]=patch.bounds;
    const boundaryStarted=performance.now();
    const outer=ringBoundary(patch.bounds,record.removed);
    const boundaryMs=performance.now()-boundaryStarted;
    if(profile)profile.glyphPatchBoundaryConstructionMs=(profile.glyphPatchBoundaryConstructionMs||0)+boundaryMs;
    const arrangeStarted=performance.now(),arranged=arrange({outer,partitionContours:[],regions:patch.regions,heightAt:()=>m.top,sectionModel:m,float32Frame:[m.L/2,m.W/2]},profile,"engravedGlyphLocal");
    if(profile)profile.glyphPatchLocalArrangementMs=(profile.glyphPatchLocalArrangementMs||0)+performance.now()-arrangeStarted;
    const candidateSet=new Set();
    function addCandidates(index,key,lo,hi) {for(const item of index.get(key)||[])if(item.high>lo&&item.low<hi)candidateSet.add(item.cell);}
    addCandidates(vertical,edgeKey("v",x0),y0,y1);addCandidates(vertical,edgeKey("v",x1),y0,y1);
    addCandidates(horizontal,edgeKey("h",y0),x0,x1);addCandidates(horizontal,edgeKey("h",y1),x0,x1);
    record.neighbors=[...candidateSet];
    const neighborStarted=performance.now();refinePatchBoundaryNeighbors(record.neighbors,patch.bounds,arranged.cells.flatMap(cell=>cell.contour),[m.L/2,m.W/2]);
    if(profile)profile.glyphPatchNeighborRefinementMs=(profile.glyphPatchNeighborRefinementMs||0)+performance.now()-neighborStarted;
    for(const cell of arranged.cells){cell.sign=1;cell.triangulationMode="local-glyph-zipper";cell.interfaceRole="local-"+patch.mode+"-glyph-"+patch.text;cell.at=q=>{
      let value=m.top;for(const region of cell.activeRegions||[]){const level=region.surfaceAt?region.surfaceAt(q):region.level;value=patch.mode==="raised"?Math.max(value,level):Math.min(value,level);}return value;
    };localCells.push(cell);}
    patch.cells=arranged.cells.length;patch.boundaryVertices=outer.length;patch.coveredArea=record.removedArea;
  }
  const replaceStarted=performance.now();cells.splice(0,cells.length,...kept,...localCells);
  if(profile)profile.glyphPatchArrayReplacementMs=(profile.glyphPatchArrayReplacementMs||0)+performance.now()-replaceStarted;
  return cells;
}
// Local arrangements may introduce extra collinear points where their
// vertical decomposition meets the padded patch boundary. Give those points
// to only the immediately adjacent top cells; never sweep glyph events across
// unrelated cap regions.
function refinePatchBoundaryNeighbors(cells,bounds,sourceContours,frame) {
  const [x0,y0,x1,y1]=bounds,points=sourceContours.filter(q=>
    q[0]===x0||q[0]===x1||q[1]===y0||q[1]===y1);
  if(frame) {
    const [ox,oy]=frame,key=q=>`${Math.fround(q[0]-ox)}|${Math.fround(oy-q[1])}`,owners=new Map(points.map(q=>[key(q),q]));
    for(const cell of cells)for(let i=0;i<cell.contour.length;i++) {
      const q=cell.contour[i],onBoundary=q[0]===x0||q[0]===x1||q[1]===y0||q[1]===y1;
      if(onBoundary&&owners.has(key(q)))cell.contour[i]=owners.get(key(q));
    }
  }
  for(const cell of cells) {
    if(cell.sign<0)continue;
    const refined=[];let inserted=false;
    for(let i=0;i<cell.contour.length;i++) {
      const a=cell.contour[i],b=cell.contour[(i+1)%cell.contour.length];refined.push(a);
      const vertical=a[0]===b[0]&&(a[0]===x0||a[0]===x1),horizontal=a[1]===b[1]&&(a[1]===y0||a[1]===y1);
      if(!vertical&&!horizontal)continue;
      const axis=vertical?1:0,lo=Math.min(a[axis],b[axis]),hi=Math.max(a[axis],b[axis]),dir=a[axis]<b[axis]?1:-1,seen=new Set();
      for(const q of points.filter(q=>q[axis===1?0:1]===a[axis===1?0:1]&&q[axis]>lo&&q[axis]<hi)
        .sort((p,r)=>dir*(p[axis]-r[axis]))) {
        const key=q.join("|");if(!seen.has(key)){seen.add(key);refined.push(q);inserted=true;}
      }
    }
    cell.contour=refined;
    if(inserted)cell.triangulationMode="local-glyph-neighbor-zipper";
  }
}
function localLowerPatches(m) {
  const cells=[{sign:-1,contour:m.ring,at:()=>0,interfaceRole:"lower-main-cap"}];
  const section=m.lowerRingAt(m.h0),index=new Map(m.ring.map((q,i)=>[q,i])),levels=new Map();
  const key=q=>q.join("|");
  for(const q of m.ring)levels.set(key(q),0);
  if(m.b>.1)for(const q of section)levels.set(key(q),m.h0);
  // One local patch per authoritative corner facet, not every facet event
  // swept through unrelated caps. The section cuts share the same ray owners.
  for(const [o,a,b]of m.fans) {
    if(m.b<=.1)cells.push({sign:-1,contour:proof.ring([o,a,b]),at:()=>m.h0,interfaceRole:"constant-rounded-underside"});
    else {
      const a0=section[index.get(a)],b0=section[index.get(b)];
      cells.push({sign:-1,contour:proof.ring([o,a0,b0]),at:()=>m.h0,interfaceRole:"corner-underside"});
      cells.push({sign:-1,contour:proof.ring([a,b,b0,a0]),
        at:q=>levels.has(key(q))?levels.get(key(q)):m.bottomAt(q),interfaceRole:"corner-entry-facet"});
    }
  }
  // All cap contours follow the same orientation used by the existing registry.
  for(const cell of cells) {
    let area=0;const p=cell.contour;
    for(let i=0;i<p.length;i++)area+=p[i][0]*p[(i+1)%p.length][1]-p[(i+1)%p.length][0]*p[i][1];
    if(area<0)cell.contour=[...p].reverse();
  }
  return cells;
}
function emitSeparate(THREE,m,cells,trace) {
  const g=new THREE.Geometry(),ids=new Map(),edges=new Map(),edgeUseGroups=[],outerUses=new Map(),outerUseGroups=[],levels=new Map(),boundary=[new Map(),new Map(),new Map(),new Map()];
  const emitTiming={outerInterfaceRegistryMs:0,capTriangulationMs:0,capEdgeRegistryMs:0,perimeterWallMs:0,finalNormalsBoundsMs:0};
  const pointKeys=new WeakMap(),pointIds=new WeakMap(),pointsByX=new Map(),axisNormals={"1":{x:0,y:1,z:0},"-1":{x:0,y:-1,z:0}};
  const side=q=>q[1]===0?0:q[0]===m.L?1:q[1]===m.W?2:q[0]===0?3:-1;
  const coordinate=(q,s)=>s%2?q[1]:q[0],key=q=>{let k=pointKeys.get(q);if(k===undefined){k=q.join("|");pointKeys.set(q,k);}return k;};
  let nextPointId=0;
  function pointId(q) {
    let id=pointIds.get(q);if(id!==undefined)return id;
    let byY=pointsByX.get(q[0]);if(!byY){byY=new Map();pointsByX.set(q[0],byY);}
    id=byY.get(q[1]);
    if(id===undefined){id=nextPointId++;byY.set(q[1],id);}
    pointIds.set(q,id);return id;
  }
  function pairUses(root,a,b,list) {
    let ia=pointId(a),ib=pointId(b);if(ia>ib)[ia,ib]=[ib,ia];
    let bySecond=root.get(ia);if(!bySecond){bySecond=new Map();root.set(ia,bySecond);}
    let uses=bySecond.get(ib);if(!uses){uses=[];bySecond.set(ib,uses);list.push(uses);}
    return uses;
  }
  const exportedCoordinate=(q,s)=>Math.fround(s%2?m.W/2-q[1]:q[0]-m.L/2);
  // One ordered OUTER interface, shared by both caps and the side wall.
  // Partition parameters that are indistinguishable in THREE/OBJ Float32 use
  // one semantic owner before triangulation. This is not a distance weld: the
  // registry key is the exact exported Float32 coordinate on this known edge.
  // Upper exposed patches are visited first, so an upper-over-lower envelope
  // owns a shared representation point instead of producing a sub-ULP strip.
  let registryStarted=performance.now();
  for(const cell of cells)for(let i=0;i<cell.contour.length;i++) {
    const a=cell.contour[i],b=cell.contour[(i+1)%cell.contour.length];
    for(let s=0;s<4;s++)if((s===0&&a[1]===0&&b[1]===0)||(s===1&&a[0]===m.L&&b[0]===m.L)||(s===2&&a[1]===m.W&&b[1]===m.W)||(s===3&&a[0]===0&&b[0]===0))
      for(const q of [a,b])boundary[s].set(exportedCoordinate(q,s),boundary[s].get(exportedCoordinate(q,s))||q);
  }
  for(const cell of cells) {
    // Interior local patches have no outer-section interface to reconcile.
    // Keep the same ordered boundary and exact adjacent-duplicate policy.
    const exterior=cell.contour.some(q=>side(q)>=0);
    if(!exterior){
      const p=cell.contour,same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
      if(p.some((q,i)=>i&&same(q,p[i-1]))||same(p[0],p.at(-1)))cell.contour=proof.ring(p);
      for(const q of cell.contour){const id=pointId(q);let at=levels.get(id);if(!at){at=new Set();levels.set(id,at);}at.add(cell.at(q));}
      continue;
    }
    for(let i=0;i<cell.contour.length;i++) {
      const q=cell.contour[i],s=side(q);
      if(s>=0)cell.contour[i]=boundary[s].get(exportedCoordinate(q,s))||q;
    }
    const refined=[];
    for(let i=0;i<cell.contour.length;i++) {
      const a=cell.contour[i],b=cell.contour[(i+1)%cell.contour.length];refined.push(a);
      for(let s=0;s<4;s++) {
        const axial=s%2?a[0]===b[0]&&a[0]===(s===1?m.L:0):a[1]===b[1]&&a[1]===(s===2?m.W:0);
        if(!axial)continue;
        const ca=coordinate(a,s),cb=coordinate(b,s);
        const added=[...boundary[s].values()].filter(q=>coordinate(q,s)>Math.min(ca,cb)&&coordinate(q,s)<Math.max(ca,cb)).sort((a,b)=>(ca<cb?1:-1)*(coordinate(a,s)-coordinate(b,s)));
        refined.push(...added);
      }
    }
    cell.contour=proof.ring(refined);
    for(const q of refined) {
      const id=pointId(q);let at=levels.get(id);if(!at){at=new Set();levels.set(id,at);}
      at.add(cell.at(q));
    }
  }
  emitTiming.outerInterfaceRegistryMs=performance.now()-registryStarted;
  const orderedLevels=new Map([...levels].map(([k,values])=>[k,[...values].sort((a,b)=>a-b)]));
  function vi(q,h) {
    const k=pointId(q);let heights=ids.get(k);if(!heights){heights=new Map();ids.set(k,heights);}
    let index=heights.get(h);
    if(index===undefined){index=g.vertices.length;heights.set(h,index);g.vertices.push(new THREE.Vector3(q[0]-m.L/2,h-m.parameters.height/2,m.W/2-q[1]));}
    return index;
  }
  let currentOwner,currentCell;
  const floatCoordinates=[];
  function floatPoint(id){let p=floatCoordinates[id];if(!p){const v=g.vertices[id];p=[Math.fround(v.x),Math.fround(v.y),Math.fround(v.z)];floatCoordinates[id]=p;}return p;}
  function face(a,b,c,n) {
    const pa=g.vertices[a],pb=g.vertices[b],pc=g.vertices[c],ux=pb.x-pa.x,uy=pb.y-pa.y,uz=pb.z-pa.z,vx=pc.x-pa.x,vy=pc.y-pa.y,vz=pc.z-pa.z,
      nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    if(a===b||b===c||c===a||!(nx*nx+ny*ny+nz*nz>0))throw new Error("D10 invalid registry face "+JSON.stringify({owner:currentOwner,ids:[a,b,c],points:[pa,pb,pc].map(v=>v.toArray())}));
    const [ax,ay,az]=floatPoint(a),[bx,by,bz]=floatPoint(b),[cx,cy,cz]=floatPoint(c),
      fux=bx-ax,fuy=by-ay,fuz=bz-az,fvx=cx-ax,fvy=cy-ay,fvz=cz-az,
      f32Area2=(fuy*fvz-fuz*fvy)**2+(fuz*fvx-fux*fvz)**2+(fux*fvy-fuy*fvx)**2;
    if(!(f32Area2>0))throw new Error("D10 face collapses in Float32 output frame "+JSON.stringify({owner:currentOwner,rawPoints:[pa,pb,pc].map(v=>v.toArray()),points:[pa,pb,pc].map(v=>v.toArray().map(Math.fround)),cell:currentCell&&{contour:currentCell.contour,x0:currentCell.x0,x1:currentCell.x1,lo0:currentCell.lo0,lo1:currentCell.lo1,hi0:currentCell.hi0,hi1:currentCell.hi1}}));
    if(nx*n.x+ny*n.y+nz*n.z<0)[b,c]=[c,b];g.faces.push(new THREE.Face3(a,b,c));trace.faceOwners.push(currentOwner);
  }
  function zipper(cell) {
    const xs=[...new Set(cell.contour.map(q=>q[0]))].sort((a,b)=>a-b);if(xs.length!==2)return false;
    const depth=q=>Math.fround(m.parameters.reversed?m.W/2-q[1]:q[1]-m.W/2),
      left=cell.contour.filter(q=>q[0]===xs[0]).sort((a,b)=>depth(a)-depth(b)),right=cell.contour.filter(q=>q[0]===xs[1]).sort((a,b)=>depth(a)-depth(b));
    // A slab may close at a contour extremum: one side then has one vertex.
    // Its triangular wedge must use the boundary directly. A centroid fan
    // introduces a sub-Float32 Steiner point and splits a valid thin triangle
    // into export-unstable faces (reachable in label 29 at length 300).
    if(!left.length||!right.length||left[0][1]!==(m.parameters.reversed?cell.hi0:cell.lo0)||right[0][1]!==(m.parameters.reversed?cell.hi1:cell.lo1))return false;
    let i=0,j=0;
    while(i<left.length-1||j<right.length-1) {
      const advanceLeft=j===right.length-1||(i<left.length-1&&depth(left[i+1])<=depth(right[j+1]));
      if(advanceLeft){face(vi(left[i],cell.at(left[i])),vi(right[j],cell.at(right[j])),vi(left[i+1],cell.at(left[i+1])),axisNormals[cell.sign]);i++;}
      else {face(vi(left[i],cell.at(left[i])),vi(right[j],cell.at(right[j])),vi(right[j+1],cell.at(right[j+1])),axisNormals[cell.sign]);j++;}
    }
    return true;
  }
  for(const [patchId,cell] of cells.entries()) {
    currentCell=cell;
    currentOwner={kind:"cap",patchId,role:cell.interfaceRole||"upper-groove",sign:cell.sign};
    const p=cell.contour;
    const capStarted=performance.now();
    // Two-column local cells need no interior Steiner point. This includes
    // ridge/recess strips outside glyph patches: their boundary can remain
    // representable while its midpoint collapses onto one side in Float32.
    if(!(cell.sign>0&&(cell.triangulationMode||cell.x0!==undefined)&&zipper(cell))) {
      const center=p.reduce((a,q)=>[a[0]+q[0]/p.length,a[1]+q[1]/p.length],[0,0]),ci=vi(center,cell.at(center));
      for(let i=0;i<p.length;i++) {const a=p[i],b=p[(i+1)%p.length];face(ci,vi(a,cell.at(a)),vi(b,cell.at(b)),axisNormals[cell.sign]);}
    }
    emitTiming.capTriangulationMs+=performance.now()-capStarted;
    const edgeStarted=performance.now();
    let signEdges=edges.get(cell.sign);if(!signEdges){signEdges=new Map();edges.set(cell.sign,signEdges);}
    for(let i=0;i<p.length;i++) {const a=p[i],b=p[(i+1)%p.length];pairUses(signEdges,a,b,edgeUseGroups).push({a,b,cell});}
    emitTiming.capEdgeRegistryMs+=performance.now()-edgeStarted;
  }
  trace.capFaceCount=g.faces.length;trace.capVertexCount=g.vertices.length;
  currentCell=null;
  function wall(owner,lo,hi) {
    const wallStarted=performance.now();
    const {a,b}=owner,loA=lo(a),hiA=hi(a),loB=lo(b),hiB=hi(b),levelsB=orderedLevels.get(pointId(b))||[],levelsA=orderedLevels.get(pointId(a))||[],
      poly=[[a,loA],[b,loB],...levelsB.filter(h=>h>loB&&h<hiB).map(h=>[b,h]),[b,hiB],[a,hiA],
        ...levelsA.filter(h=>h>loA&&h<hiA).reverse().map(h=>[a,h])],verts=[],normal={x:b[1]-a[1],y:0,z:b[0]-a[0]};
    currentOwner={kind:"wall",interface:[key(a),key(b)].sort().join(":"),sign:owner.cell.sign,vertices:poly.map(([q,h])=>({q,h}))};
    for(const [q,h]of poly){const id=vi(q,h);if(verts.at(-1)!==id)verts.push(id);}
    if(verts[0]===verts.at(-1))verts.pop();if(verts.length<3){emitTiming.perimeterWallMs+=performance.now()-wallStarted;return;}
    if(verts.length===4) {
      const area2=(ia,ib,ic)=>{const [ax,ay,az]=floatPoint(ia),[bx,by,bz]=floatPoint(ib),[cx,cy,cz]=floatPoint(ic),ux=bx-ax,uy=by-ay,uz=bz-az,vx=cx-ax,vy=cy-ay,vz=cz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;return nx*nx+ny*ny+nz*nz;};
      // Tie-break in the canonical (non-reversed) ruler frame. Using |z|
      // makes the two diagonals indistinguishable on symmetric end walls and
      // lets enumeration order choose opposite pairings after reflection.
      const canonicalSide=v=>m.parameters.reversed?-v.z:v.z;
      const diagonalKey=(i,j)=>[g.vertices[i],g.vertices[j]].map(v=>[v.x,v.y,canonicalSide(v)]).map(v=>v.join(",")).sort().join("|");
      const first={tris:[[verts[0],verts[1],verts[2]],[verts[0],verts[2],verts[3]]],diagonal:()=>diagonalKey(verts[0],verts[2])},
        second={tris:[[verts[0],verts[1],verts[3]],[verts[1],verts[2],verts[3]]],diagonal:()=>diagonalKey(verts[1],verts[3])};
      first.minArea2=Math.min(...first.tris.map(t=>area2(...t)));second.minArea2=Math.min(...second.tris.map(t=>area2(...t)));
      const candidates=[first,second].filter(c=>c.minArea2>1e-20);
      if(candidates.length){const chosen=candidates.length===1?candidates[0]:first.minArea2>second.minArea2?first:second.minArea2>first.minArea2?second:first.diagonal().localeCompare(second.diagonal())<=0?first:second;
        for(const t of chosen.tris)face(...t,normal);emitTiming.perimeterWallMs+=performance.now()-wallStarted;return;}
    }
    const center=verts.reduce((v,i)=>v.add(g.vertices[i]),new THREE.Vector3()).multiplyScalar(1/verts.length),ci=g.vertices.length;g.vertices.push(center);
    for(let i=0;i<verts.length;i++)face(ci,verts[i],verts[(i+1)%verts.length],normal);
    emitTiming.perimeterWallMs+=performance.now()-wallStarted;
  }
  for(const uses of edgeUseGroups) {
    if(uses.length>2)throw new Error("D10 cap interface over-use");
    if(uses.length===1) {
      const owner=uses[0];pairUses(outerUses,owner.a,owner.b,outerUseGroups).push(owner);continue;
    }
    const [a,b]=uses,mid=a.a.map((v,i)=>(v+a.b[i])/2),av=a.cell.at(mid),bv=b.cell.at(mid);
    if(a.cell.at(a.a)===b.cell.at(a.a)&&a.cell.at(a.b)===b.cell.at(a.b))continue;
    const high=av>=bv?a:b,low=high===a?b:a;
    wall(a.cell.sign>0?high:low,low.cell.at,high.cell.at);
  }
  for(const uses of outerUseGroups) {
    if(uses.length>2)throw new Error("D10 outer registry is over-owned: "+JSON.stringify(uses.map(u=>({a:u.a,b:u.b,role:u.cell.interfaceRole,sign:u.cell.sign}))));
    if(uses.length===2) {
      const top=uses.find(u=>u.cell.sign>0),bottom=uses.find(u=>u.cell.sign<0);
      wall(top,bottom.cell.at,top.cell.at);
    } else {
      const owner=uses[0],perimeter=(owner.a[0]===owner.b[0]&&(owner.a[0]===0||owner.a[0]===m.L))||(owner.a[1]===owner.b[1]&&(owner.a[1]===0||owner.a[1]===m.W));
      if(owner.cell.sign<0&&owner.cell.interfaceRole==="lower-main-cap") {
        // The constant-rounded lower body retains its rounded outer wall up
        // to the exposed shelf at h0; the rectangle begins there.
        wall(owner,owner.cell.at,()=>m.h0);
      } else if(owner.cell.sign>0&&perimeter) {
        // Rectangular upper side starts at h0 and follows the cap envelope.
        wall(owner,()=>m.h0,owner.cell.at);
      } else throw new Error("D10 unmatched non-perimeter cap interface: "+JSON.stringify({a:owner.a,b:owner.b,role:owner.cell.interfaceRole,sign:owner.cell.sign}));
    }
  }
  const finalStarted=performance.now();g.computeFaceNormals();g.computeVertexNormals();
  emitTiming.normalsMs=performance.now()-finalStarted;const boundsStarted=performance.now();g.computeBoundingBox();g.computeBoundingSphere();emitTiming.boundsMs=performance.now()-boundsStarted;
  emitTiming.finalNormalsBoundsMs=performance.now()-finalStarted;trace.timing=emitTiming;return g;
}
function raisedTickWitness(ctx, m, tick) {
  const bottom = m.top, top = m.parameters.height + .35;
  const g = new ctx.THREE.BoxGeometry(tick.x1 - tick.x0, tick.depth, top - bottom);
  g.translate((tick.x0 + tick.x1) / 2, tick.depth / 2, (bottom + top) / 2);
  for (const v of g.vertices) {
    const anchor = m.edgeAt(v.x, v.z);
    v.y += anchor;
    if (m.parameters.reversed) v.y = m.W - v.y;
    const u = v.y, h = v.z;
    v.set(v.x - m.L / 2, h - m.parameters.height / 2, m.W / 2 - u);
  }
  if (m.parameters.reversed) for (const f of g.faces) [f.b, f.c] = [f.c, f.b];
  g.computeFaceNormals(); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
// Shared exposed-boundary emitter; D10.2 build remains body-only and unchanged.
module.exports = { model, build, buildWithSurfaceRegions, replaceLocalSurfacePatches, refinePatchBoundaryNeighbors, raisedTickWitness, arrange, emitSectionBoundary:emitSeparate };
function arrange(model, profile, profilePrefix="arrangement") {
  const totalStarted=performance.now();
  const segments = [], xs = new Set(), events = new Map(), endpoints = new Map(), cells = [];
  const segmentRegistry = new Map();
  const same = (a,b) => a[0] === b[0] && a[1] === b[1];
  let phaseStarted=performance.now();
  if(model.float32Frame) {
    const [xOrigin,yOrigin]=model.float32Frame,canonical=q=>[xOrigin+Math.fround(q[0]-xOrigin),yOrigin-Math.fround(yOrigin-q[1])];
    const contour=ring=>{const result=ring.map(canonical),normalized=proof.ring(result);if(normalized.length!==ring.length)throw new Error("D10 local Float32 frame collapses required contour vertices");return normalized;};
    model={...model,outer:contour(model.outer),partitionContours:(model.partitionContours||[]).map(contour),regions:model.regions.map(region=>({...region,outer:contour(region.outer),holes:(region.holes||[]).map(contour)}))};
  }
  const canonicalizationMs=performance.now()-phaseStarted;phaseStarted=performance.now();
  function event(q,s) { xs.add(q[0]); if (!events.has(q[0])) events.set(q[0],new Map()); events.get(q[0]).set(s.id,q[1]); }
  for (const ring of [model.outer,...model.partitionContours,...model.regions.flatMap(r=>[r.outer,...(r.holes||[])])]) for(let i=0;i<ring.length;i++) {
    let a=ring[i],b=ring[(i+1)%ring.length]; if(same(a,b))continue;
    let owner;
    for (const [id, ray] of model.sectionModel.radialRegistry) {
      if ((a === ray.a && b === ray.b) || (b === ray.a && a === ray.b)) { owner=id; break; }
    }
    if (a[0]>b[0] || (a[0]===b[0] && a[1]>b[1])) [a,b]=[b,a];
    const segmentId=`${a.join("|")}:${b.join("|")}`;
    if(segmentRegistry.has(segmentId))continue;
    const s={id:segments.length,a,b,owner,min:Math.min(a[0],b[0]),max:Math.max(a[0],b[0])};segments.push(s);event(a,s);event(b,s);
    segmentRegistry.set(segmentId,s);
  }
  // Known section/ray incidences are semantic adjacency, not numerical tests.
  // The cap and its side partition consume the very same registered point.
  for (const s of segments) if (s.owner) for (const q of model.sectionModel.radialRegistry.get(s.owner).points) event(q,s);
  const segmentRegistryMs=performance.now()-phaseStarted;phaseStarted=performance.now();
  for(let i=0;i<segments.length;i++)for(let j=i+1;j<segments.length;j++) {
    const a=segments[i],b=segments[j];if(a.max<b.min||b.max<a.min)continue;
    // Known adjacency owns its endpoint; never solve it as a new crossing.
    if([a.a,a.b].some(q=>same(q,b.a)||same(q,b.b)))continue;
    if ((a.owner && [b.a,b.b].some(q=>model.sectionModel.pointOwners.get(q)===a.owner)) ||
        (b.owner && [a.a,a.b].some(q=>model.sectionModel.pointOwners.get(q)===b.owner))) continue;
    const r=[a.b[0]-a.a[0],a.b[1]-a.a[1]],s=[b.b[0]-b.a[0],b.b[1]-b.a[1]],q=[b.a[0]-a.a[0],b.a[1]-a.a[1]];
    const den=r[0]*s[1]-r[1]*s[0];if(!den)continue;
    const t=(q[0]*s[1]-q[1]*s[0])/den,u=(q[0]*r[1]-q[1]*r[0])/den;
    if(t>0&&t<1&&u>0&&u<1){
      const p=[a.a[0]+t*r[0],a.a[1]+t*r[1]];
      // Axis interfaces already own their exact ordinate/abscissa. Consume
      // that coordinate, rather than rediscovering it from a slanted segment.
      if(a.a[1]===a.b[1])p[1]=a.a[1];else if(b.a[1]===b.b[1])p[1]=b.a[1];
      if(a.a[0]===a.b[0])p[0]=a.a[0];else if(b.a[0]===b.b[0])p[0]=b.a[0];
      if(model.float32Frame){const [xOrigin,yOrigin]=model.float32Frame;p[0]=xOrigin+Math.fround(p[0]-xOrigin);p[1]=yOrigin-Math.fround(yOrigin-p[1]);}
      event(p,a);event(p,b);
    }
  }
  const intersectionMs=performance.now()-phaseStarted;phaseStarted=performance.now();
  const ordinate=(s,x)=>{
    if(events.get(x)?.has(s.id))return events.get(x).get(s.id);
    const line=s.owner?model.sectionModel.radialRegistry.get(s.owner):s;
    return line.a[1]+(x-line.a[0])*(line.b[1]-line.a[1])/(line.b[0]-line.a[0]);
  };
  const register=(x,u)=>{if(!endpoints.has(x))endpoints.set(x,new Set());endpoints.get(x).add(u);};
  const sorted=[...xs].sort((a,b)=>a-b);
  for(let i=0;i+1<sorted.length;i++){
    const x0=sorted[i],x1=sorted[i+1],xm=(x0+x1)/2;
    const active=segments.filter(s=>s.min<xm&&s.max>xm).map(s=>({s,u:ordinate(s,xm)})).sort((a,b)=>a.u-b.u);
    const lines=active.filter((v,i)=>!i||v.u!==active[i-1].u);
    for(let j=0;j+1<lines.length;j++){
      const lo=lines[j],hi=lines[j+1],q=[xm,(lo.u+hi.u)/2];if(!proof.insideRing(q,model.outer))continue;
      const regions=model.regions.filter(r=>proof.insideRegion(q,r)),level=regions.length?Math.max(...regions.map(r=>r.level)):model.heightAt(q);
      const cell={x0,x1,lo0:ordinate(lo.s,x0),lo1:ordinate(lo.s,x1),hi0:ordinate(hi.s,x0),hi1:ordinate(hi.s,x1),level,heightAt:model.heightAt,kinds:regions.map(r=>r.kind),activeRegions:regions};
      cells.push(cell);register(x0,cell.lo0);register(x0,cell.hi0);register(x1,cell.lo1);register(x1,cell.hi1);
    }
  }
  const slabClassificationMs=performance.now()-phaseStarted;phaseStarted=performance.now();
  // One immutable ordering per shared slab interface, not a re-sort for each
  // incident cell. This changes no event, coordinate or contour ordering.
  const orderedEndpoints=new Map([...endpoints].map(([x,values])=>[x,[...values].sort((a,b)=>a-b)]));
  for(const c of cells){const at=x=>orderedEndpoints.get(x);c.contour=proof.ring([[c.x0,c.lo0],[c.x1,c.lo1],...at(c.x1).filter(u=>u>c.lo1&&u<c.hi1).map(u=>[c.x1,u]),[c.x1,c.hi1],[c.x0,c.hi0],...at(c.x0).filter(u=>u<c.hi0&&u>c.lo0).reverse().map(u=>[c.x0,u])]);}
  const zipperPreparationMs=performance.now()-phaseStarted;
  if(profile) {
    const add=(key,value)=>profile[key]=(profile[key]||0)+value;
    add(profilePrefix+"ContourCanonicalizationMs",canonicalizationMs);
    add(profilePrefix+"SegmentAndInterfaceRegistryMs",segmentRegistryMs);
    add(profilePrefix+"ContourIntersectionMs",intersectionMs);
    add(profilePrefix+"XSlabClassificationMs",slabClassificationMs);
    add(profilePrefix+"ZipperPreparationMs",zipperPreparationMs);
    add(profilePrefix+"ArrangementTotalMs",performance.now()-totalStarted);
  }
  return {cells,segments,events};
}


},
"./ruler-conforming-d10-raised":function(module,exports,require){
"use strict";
// Test-only D10.3/D10.4. Additive upper-surface patches, never closed tick shells.
const body=require("./ruler-conforming-d10"),proof=require("./ruler-conforming-prototype");
const {partitionInterfaces}=require("./ruler-conforming-local");
const MARKING_INSET=.2;
function build(ctx,p,options={}) {
  if(p.negativeMarks)throw new Error("D10.5 engraving is not implemented");
  const started=performance.now(),profile=options.profile,baseStarted=performance.now(),base=body.build(ctx,p),m=base.model;
  if(profile) {
    profile.bodyProviderMs=(profile.bodyProviderMs||0)+performance.now()-baseStarted;
    profile.bodySectionModelMs=(profile.bodySectionModelMs||0)+(base.timing.modelMs||0);
    profile.bodyArrangementMs=(profile.bodyArrangementMs||0)+(base.timing.arrangementMs||0);
    profile.bodyEmissionMs=(profile.bodyEmissionMs||0)+(base.timing.triangulationAndEmissionMs||0);
  }
  const tickStarted=performance.now(),ticks=(options.ticks||ctx.buildRulerTickDescriptors(p.length,5,p.tickWidth,p.mmTickExtra).map(t=>({index:t.index,x0:t.xMin,x1:t.xMax,depth:t.height}))).map(t=>({...t}));
  if(profile)profile.tickDescriptorGenerationMs=(profile.tickDescriptorGenerationMs||0)+performance.now()-tickStarted;
  const localPatches=options.localPatches||[];
  if(!ticks.length&&!localPatches.length)return {...base,ticks,timing:{totalMs:performance.now()-started}};
  const provider={baseLevel:m.top,raisedLevel:p.height+.35,inwardInset:MARKING_INSET,
    ridge:m.ridge,toSection:u=>p.reversed?m.W-u:u};
  const outer=m.c+MARKING_INSET,maxDepth=ticks.length?Math.max(...ticks.map(t=>t.depth)):0,extra=options.extendPatchBounds;
  let x0=ticks.length?Math.min(...ticks.map(t=>t.x0))-.1:(extra?extra.x0:Math.min(...localPatches.map(p=>p.bounds[0]))-.1),
    x1=ticks.length?Math.max(...ticks.map(t=>t.x1))+.1:(extra?extra.x1:Math.max(...localPatches.map(p=>p.bounds[2]))+.1),
    u0=outer-.1,u1=outer+maxDepth+.1;
  if(extra) {
    x0=Math.min(x0,extra.x0);x1=Math.max(x1,extra.x1);
    u0=Math.min(u0,extra.u0);u1=Math.max(u1,extra.u1);
  }
  for(const patch of localPatches) {
    const [px0,py0,px1,py1]=patch.bounds,pu0=p.reversed?m.W-py1:py0,pu1=p.reversed?m.W-py0:py1;
    x0=Math.min(x0,px0-.1);x1=Math.max(x1,px1+.1);u0=Math.min(u0,pu0);u1=Math.max(u1,pu1+.1);
  }
  if(!(x0>0&&x1<m.L&&u0>provider.ridge&&u1<m.W))throw new Error("raised neighborhood must be inside the upper-surface provider");
  for(const t of ticks)if(!(t.x1>t.x0&&t.depth>0))throw new Error("invalid nominal tick footprint");
  const capStarted=performance.now(),top=[],lower=base.cells.filter(c=>c.sign<0).map(c=>({...c,contour:c.contour.map(q=>q.slice())}));
  for(const cell of base.cells.filter(c=>c.sign>0)) {
    const center=cell.contour.reduce((a,q)=>[a[0]+q[0]/cell.contour.length,a[1]+q[1]/cell.contour.length],[0,0]);
    if(cell.at(center)!==m.top)top.push({...cell,contour:cell.contour.map(q=>q.slice())});
  }
  const topRegionPreparationMs=performance.now()-capStarted;
  function rect(a,b,lo,hi,level,role) {
    if(!(b>a&&hi>lo))return;
    const za=provider.toSection(lo),zb=provider.toSection(hi);
    top.push({sign:1,contour:proof.rectangle(a,Math.min(za,zb),b,Math.max(za,zb)),at:()=>level,interfaceRole:role});
  }
  // Four coarse surrounding patches. Tick X events remain ONLY inside the
  // bounded marking corridor, not the groove, body perimeter or lower corners.
  function surround(points){
    const contour=proof.ring(points.map(([x,u])=>[x,provider.toSection(u)]));
    let pieces=[contour];for(const patch of localPatches)pieces=pieces.flatMap(poly=>subtractRect(poly,patch.bounds));
    for(const piece of pieces){const area=piece.reduce((a,q,i)=>a+q[0]*piece[(i+1)%piece.length][1]-q[1]*piece[(i+1)%piece.length][0],0);
      if(Math.abs(area)>0)top.push({sign:1,contour:area<0?piece.reverse():piece,at:()=>m.top,interfaceRole:"upper-coarse"});}
  }
  function clip(poly,axis,limit,less) {
    if(!poly.length)return [];
    const inside=q=>less?q[axis]<=limit:q[axis]>=limit,out=[];
    for(let i=0;i<poly.length;i++) {
      const a=poly[i],b=poly[(i+1)%poly.length],ia=inside(a),ib=inside(b);
      if(ia)out.push(a);
      if(ia!==ib){const t=(limit-a[axis])/(b[axis]-a[axis]),q=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])];q[axis]=limit;out.push(q);}
    }
    return proof.ring(out);
  }
  function area(poly){return Math.abs(poly.reduce((sum,q,i)=>sum+q[0]*poly[(i+1)%poly.length][1]-q[1]*poly[(i+1)%poly.length][0],0)/2);}
  function subtractRect(poly,bounds) {
    const [x0,y0,x1,y1]=bounds,parts=[clip(poly,0,x0,true),clip(poly,0,x1,false)],middle=clip(clip(poly,0,x0,false),0,x1,true);
    parts.push(clip(middle,1,y0,true),clip(middle,1,y1,false));return parts.filter(q=>q.length>=3&&area(q)>0);
  }
  // Connect neighborhood corners to existing plateau corners. No neighborhood
  // endpoint reaches an outer body edge, so lower caps retain their partition.
  surround([[0,provider.ridge],[x0,u0],[x0,u1],[0,m.W]]);
  surround([[x1,u0],[m.L,provider.ridge],[m.L,m.W],[x1,u1]]);
  surround([[0,provider.ridge],[m.L,provider.ridge],[x1,u0],[x0,u0]]);
  surround([[x0,u1],[x1,u1],[m.L,m.W],[0,m.W]]);
  const xSlabStarted=performance.now();
  const xs=[...new Set([x0,x1,...ticks.flatMap(t=>[t.x0,t.x1]),...localPatches.flatMap(p=>[p.bounds[0],p.bounds[2]])])].sort((a,b)=>a-b);
  const skippedPatchRects=new Map(localPatches.map(p=>[p,[]]));
  for(let i=0;i+1<xs.length;i++) {
    const a=xs[i],b=xs[i+1],mid=(a+b)/2,active=ticks.filter(t=>t.x0<mid&&t.x1>mid);
    const depth=active.length?Math.max(...active.map(t=>t.depth)):0;
    const breaks=[u0,u1,outer,...(depth?[outer+depth]:[])];
    const incidentPatches=localPatches.filter(glyphPatch=>{
      const pu0=p.reversed?m.W-glyphPatch.bounds[3]:glyphPatch.bounds[1],pu1=p.reversed?m.W-glyphPatch.bounds[1]:glyphPatch.bounds[3];
      return (mid>glyphPatch.bounds[0]&&mid<glyphPatch.bounds[2])||b===glyphPatch.bounds[0]||a===glyphPatch.bounds[2] ? (breaks.push(pu0,pu1),true) : false;
    });
    const ys=[...new Set(breaks.filter(u=>u>=u0&&u<=u1))].sort((a,b)=>a-b);
    for(let j=0;j+1<ys.length;j++) {
      const lo=ys[j],hi=ys[j+1],um=(lo+hi)/2,patch=localPatches.find(glyphPatch=>{
        const pu0=p.reversed?m.W-glyphPatch.bounds[3]:glyphPatch.bounds[1],pu1=p.reversed?m.W-glyphPatch.bounds[1]:glyphPatch.bounds[3];
        return mid>glyphPatch.bounds[0]&&mid<glyphPatch.bounds[2]&&um>pu0&&um<pu1;
      });
      if(patch) {
        const qa=provider.toSection(lo),qb=provider.toSection(hi);
        skippedPatchRects.get(patch).push(proof.rectangle(a,Math.min(qa,qb),b,Math.max(qa,qb)));
      } else {
        let level=m.top,role="marking-gap";
        if(depth&&lo>=outer&&hi<=outer+depth){level=provider.raisedLevel;role="raised-tick";}
        else if(depth)role="marking-surround";
        rect(a,b,lo,hi,level,role);
      }
    }
  }
  for(const cell of top.filter(c=>c.interfaceRole==="raised-tick"))for(const q of cell.contour)
    if(m.topAt(q)!==m.top)throw new Error("raised footprint leaves the rectangular top plane");
  const xSlabMs=performance.now()-xSlabStarted;
  if(profile)profile.topRegionPreparationMs=(profile.topRegionPreparationMs||0)+topRegionPreparationMs;
  const partitionStart=performance.now();partitionInterfaces(top);
  if(profile)profile.interfacePartitionRegistryMs=(profile.interfacePartitionRegistryMs||0)+performance.now()-partitionStart;
  function patchOuter(patch) {
    const bounds=patch.bounds,[bx0,by0,bx1,by1]=bounds,points=new Map();
    for(const q of [[bx0,by0],[bx1,by0],[bx1,by1],[bx0,by1],...skippedPatchRects.get(patch).flat(),...top.flatMap(c=>c.contour)])
      if(q[0]>=bx0&&q[0]<=bx1&&q[1]>=by0&&q[1]<=by1&&(q[0]===bx0||q[0]===bx1||q[1]===by0||q[1]===by1))points.set(q.join("|"),q);
    const all=[...points.values()],bottom=all.filter(q=>q[1]===by0).sort((a,b)=>a[0]-b[0]),right=all.filter(q=>q[0]===bx1&&q[1]!==by0).sort((a,b)=>a[1]-b[1]),topEdge=all.filter(q=>q[1]===by1&&q[0]!==bx1).sort((a,b)=>b[0]-a[0]),left=all.filter(q=>q[0]===bx0&&q[1]!==by0&&q[1]!==by1).sort((a,b)=>b[1]-a[1]);
    return proof.ring([...bottom,...right,...topEdge,...left]);
  }
  // Index only immediate patch neighbors once. The previous implementation
  // revisited every top cell for every label, even at the opposite ruler end.
  const orderedPatches=[...localPatches].sort((a,b)=>a.bounds[0]-b.bounds[0]),
    separate=orderedPatches.every((p,i)=>!i||orderedPatches[i-1].bounds[2]<=p.bounds[0]),
    neighbors=new Map(localPatches.map(p=>[p,[]]));
  if(separate)for(const cell of top){
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(const q of cell.contour){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}
    let lo=0,hi=orderedPatches.length;while(lo<hi){const mid=(lo+hi)>>1;if(orderedPatches[mid].bounds[2]<x0)lo=mid+1;else hi=mid;}
    for(let j=lo;j<orderedPatches.length&&orderedPatches[j].bounds[0]<=x1;j++){const patch=orderedPatches[j];if(patch.bounds[1]<=y1&&patch.bounds[3]>=y0)neighbors.get(patch).push(cell);}
  }
  const localCells=[];let patchBoundaryConstructionMs=0,localArrangementMs=0,neighborRefinementMs=0;
  for(const patch of localPatches) {
    let phase=performance.now();const outerRing=patchOuter(patch);
    patchBoundaryConstructionMs+=performance.now()-phase;
    phase=performance.now();const tickRegions=ticks.filter(t=>t.x1>patch.bounds[0]&&t.x0<patch.bounds[2]&&
      (p.reversed?m.W-patch.bounds[3]:patch.bounds[1])<=(t.depth+m.c+.2)&&
      (p.reversed?m.W-patch.bounds[1]:patch.bounds[3])>=m.c+.2).map(t=>{
        const a=provider.toSection(m.c+MARKING_INSET),b=provider.toSection(m.c+MARKING_INSET+t.depth);
        return {kind:"raised-tick",outer:proof.rectangle(t.x0,Math.min(a,b),t.x1,Math.max(a,b)),holes:[],level:provider.raisedLevel,mode:"raised",surfaceAt:()=>provider.raisedLevel};
      });
    const patchRegions=[...patch.regions,...tickRegions],local=body.arrange({outer:outerRing,partitionContours:[],regions:patchRegions,heightAt:()=>m.top,sectionModel:m,float32Frame:[m.L/2,m.W/2]},profile,"glyphLocal");
    localArrangementMs+=performance.now()-phase;
    phase=performance.now();
    body.refinePatchBoundaryNeighbors(separate?neighbors.get(patch):top,patch.bounds,local.cells.flatMap(cell=>cell.contour),[m.L/2,m.W/2]);
    neighborRefinementMs+=performance.now()-phase;
    for(const cell of local.cells){cell.sign=1;cell.triangulationMode="local-glyph-zipper";cell.interfaceRole="local-raised-glyph-"+patch.text;cell.at=q=>Math.max(m.top,...(cell.activeRegions||[]).map(r=>r.surfaceAt?r.surfaceAt(q):r.level));localCells.push(cell);}
    patch.cells=local.cells.length;patch.boundaryVertices=outerRing.length;
  }
  const partitionMs=performance.now()-partitionStart,cells=[...top,...localCells,...lower],trace={faceOwners:[]},emitStart=performance.now();
  if(profile) {
    profile.localPatchBoundaryConstructionMs=(profile.localPatchBoundaryConstructionMs||0)+patchBoundaryConstructionMs;
    profile.localGlyphArrangementMs=(profile.localGlyphArrangementMs||0)+localArrangementMs;
    profile.localBoundaryRefinementMs=(profile.localBoundaryRefinementMs||0)+neighborRefinementMs;
    profile.localXSlabPreparationMs=(profile.localXSlabPreparationMs||0)+xSlabMs;
  }
  const geometry=body.emitSectionBoundary(ctx.THREE,m,cells,trace);
  if(profile)profile.geometryEmissionMs=(profile.geometryEmissionMs||0)+performance.now()-emitStart;
  return {geometry,model:m,cells,trace,ticks,provider,body:base,
    neighborhood:{x0,x1,u0,u1},localPatches:localPatches.map(p=>({text:p.text,cells:p.cells,boundaryVertices:p.boundaryVertices,bounds:p.bounds})),timing:{partitionMs,emitMs:performance.now()-emitStart,totalMs:performance.now()-started,emissionPhases:trace.timing||null}};
}
module.exports={build,MARKING_INSET};


},
"./ruler-conforming-d10-engraved":function(module,exports,require){
"use strict";
// Engineering-only D10.5. Engraved ticks are height regions in the certified
// rounded/groove provider, not negative solids or Boolean results.
const d10=require("./ruler-conforming-d10");
const proof=require("./ruler-conforming-prototype");

function build(ctx,p,options={}) {
  if(!p.enableChamfer||!p.roundCorners)throw new Error("D10.5 requires the rounded/groove body provider");
  if(!p.negativeMarks)throw new Error("D10.5 only models engraved graduation ticks");
  if(p.showNumbers)throw new Error("D10.6 numerals are not implemented");
  const started=performance.now(),profile=options.profile,modelStarted=performance.now(),m=d10.model(ctx,p),modelMs=performance.now()-modelStarted;
  if(profile)profile.sectionModelMs=(profile.sectionModelMs||0)+modelMs;
  const patchStarted=performance.now();
  const ticks=(options.ticks||ctx.buildRulerTickDescriptors(p.length,5,p.tickWidth,p.mmTickExtra)
    .map(t=>({index:t.index,x0:t.xMin,x1:t.xMax,depth:t.height})))
    .map(t=>({...t}));
  if(profile)profile.tickDescriptorGenerationMs=(profile.tickDescriptorGenerationMs||0)+performance.now()-patchStarted;
  const regionStarted=performance.now();
  const b=m.b,c=m.c,rise=m.rise,ridge=m.ridge,top=m.top;
  const uIdentity=new Map();
  const qOf=u=>{const q=p.reversed?m.W-u:u;uIdentity.set(q,u);return q;};
  const uOf=q=>uIdentity.has(q[1])?uIdentity.get(q[1]):p.reversed?m.W-q[1]:q[1];
  const regions=[];
  function region(tick,u0,u1,kind,surfaceAt) {
    if(!(tick.x1>tick.x0&&u1>u0))return;
    const q0=qOf(u0),q1=qOf(u1),outer=proof.rectangle(tick.x0,Math.min(q0,q1),tick.x1,Math.max(q0,q1));
    regions.push({kind:"engraved-"+kind+"-"+tick.index,outer,holes:[],level:b,surfaceAt,tickIndex:tick.index,
      sourceInterval:[u0,u1],xInterval:[tick.x0,tick.x1]});
  }
  for(const tick of ticks) {
    if(!(tick.x0>=0&&tick.x1<=m.L&&tick.depth>0&&tick.depth<m.W))throw new Error("invalid engraved tick footprint");
    if(tick.depth<ridge) {
      // D9 exposed moving-wall rule, terminated at D10's authoritative ridge
      // (the body provider's Float32-stable interface owner).
      const terminal=tick.depth+.02/rise*(ridge-tick.depth);
      region(tick,0,terminal,"floor",()=>b);
      region(tick,terminal,ridge,"moving-wall",q=>{
        const u=uOf(q);
        // Shared endpoint levels are registry values, not independently
        // recomputed near-equalities (which would create sub-ULP wall strips).
        if(u<=terminal)return b;
        if(u>=ridge)return top;
        return Math.max(b,Math.min(top,b-.02+rise*(u-tick.depth)/(ridge-tick.depth)));
      });
    } else {
      // Once the nominal engraved footprint reaches/passes the ridge, its
      // exposed floor stays at baseWall and the wall is vertical at depth d.
      region(tick,0,tick.depth,"floor",()=>b);
    }
  }
  const localArrangementSetupMs=performance.now()-patchStarted;
  // Reuse the exact D10.2 body/section registry and emitter. Regions change
  // only the cap cells they cover; their partition events do not enter lower
  // corner patches except where the exterior side interface requires them.
  const regionConstructionMs=performance.now()-regionStarted;
  if(profile)profile.engravingRegionConstructionMs=(profile.engravingRegionConstructionMs||0)+regionConstructionMs;
  const out=d10.buildWithSurfaceRegions(ctx,p,regions,m,options.localPatches||[],options);
  return {...out,ticks,regions,timing:{...out.timing,modelMs,localArrangementSetupMs,
    totalMs:performance.now()-started}};
}

module.exports={build};


},
"./ruler-conforming-d10-numerals":function(module,exports,require){
"use strict";
// Engineering-only D10 numeral patches. Glyph contours use the approved D9
// source/layout extraction and are inserted into bounded top-plane cells.
const d10 = require("./ruler-conforming-d10");
const proof = require("./ruler-conforming-prototype");
const raisedTicks = require("./ruler-conforming-d10-raised");
const engravedTicks = require("./ruler-conforming-d10-engraved");
let contourCache=new WeakMap(),contourCacheCounters={hits:0,misses:0};

function fontFor(ctx, fontName) {
  const fonts = ctx.window.loadedFonts || {};
  if (!fontName) return fonts["lato-bold"] || fonts["lato-regular"];
  if (fonts[fontName]) return fonts[fontName];
  throw new Error('RULER_FONT_PROFILE_NOT_LOADED: '+fontName);
}

function deepFreeze(value) {
  if(value&&typeof value==="object"&&!Object.isFrozen(value)) {
    for(const child of Object.values(value))deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
function cachedLocalGlyph(font, text, mode, ctx, profile, disableCache) {
  const lookupStarted=profile?performance.now():0;
  const extractSegments=mode==="engraved"?6:2,bboxSegments=mode==="engraved"?12:2,
    cacheKey=JSON.stringify({text,size:4,extractSegments,bboxSegments});
  let byKey=contourCache.get(font);
  if(!byKey){byKey=new Map();contourCache.set(font,byKey);}
  if(!disableCache&&byKey.has(cacheKey)) {
    if(profile)profile.glyphContourLookupMs=(profile.glyphContourLookupMs||0)+performance.now()-lookupStarted;
    contourCacheCounters.hits++;if(profile)profile.glyphContourCacheHits=(profile.glyphContourCacheHits||0)+1;
    return byKey.get(cacheKey);
  }
  if(profile)profile.glyphContourLookupMs=(profile.glyphContourLookupMs||0)+performance.now()-lookupStarted;
  contourCacheCounters.misses++;if(profile)profile.glyphContourCacheMisses=(profile.glyphContourCacheMisses||0)+1;
  let started=performance.now();const shapes=font.generateShapes(text,4);
  if(profile)profile.latoShapeGenerationMs=(profile.latoShapeGenerationMs||0)+performance.now()-started;
  started=performance.now();const sampled=shapes.map(shape=>shape.extractPoints(extractSegments));
  if(profile)profile.latoContourExtractionMs=(profile.latoContourExtractionMs||0)+performance.now()-started;
  started=performance.now();const loops=sampled.map(shape=>({outer:proof.ring(shape.shape),holes:shape.holes.map(proof.ring)}));
  if(profile)profile.contourNormalizationMs=(profile.contourNormalizationMs||0)+performance.now()-started;
  started=performance.now();const counterLoops=loops.reduce((n,shape)=>n+shape.holes.length,0);
  if(profile)profile.counterClassificationMs=(profile.counterClassificationMs||0)+performance.now()-started;
  started=performance.now();const bboxGeometry=mode==="engraved"?new ctx.THREE.ShapeGeometry(shapes):new ctx.THREE.ShapeGeometry(shapes,2);
  bboxGeometry.computeBoundingBox();const bb=bboxGeometry.boundingBox,
    bbox=[bb.min.x,bb.min.y,bb.max.x,bb.max.y];
  if(profile)profile.glyphBoundsTriangulationMs=(profile.glyphBoundsTriangulationMs||0)+performance.now()-started;
  const local=deepFreeze({loops,bbox,counterLoops});
  if(!disableCache)byKey.set(cacheKey,local);
  return local;
}
function uncachedGlyphRegions(ctx,p,mode,fontName,onlyText,profile) {
  const font=fontFor(ctx,fontName),prior=ctx.window.loadedFonts,descriptors=ctx.buildRulerNumberDescriptors;
  ctx.window.loadedFonts={"lato-bold":font,"lato-regular":font};
  if(onlyText&&!descriptors(p.length,p.units,5).some(d=>d.text===onlyText))ctx.buildRulerNumberDescriptors=()=>[{text:onlyText,centerX:(p.length+10)/2}];
  let source;
  try {source=proof.modelFromParameters(ctx,{...p,roundCorners:0,enableChamfer:false,showNumbers:true,negativeMarks:mode==="engraved"},4,profile);}
  finally {ctx.window.loadedFonts=prior;ctx.buildRulerNumberDescriptors=descriptors;}
  const positiveShift=mode==="raised"?(p.reversed?-.5:.5):0;
  return source.regions.filter(r=>r.kind.endsWith("number")&&(!onlyText||r.text===onlyText)).map(r=>({
    kind:mode+"-number",text:r.text,
    outer:proof.ring(r.outer.map(q=>[Math.fround(q[0]),Math.fround(q[1]+positiveShift)])),
    holes:r.holes.map(h=>proof.ring(h.map(q=>[Math.fround(q[0]),Math.fround(q[1]+positiveShift)]))),mode
  }));
}
function glyphRegions(ctx, p, mode, fontName, onlyText, profile, disableCache=false) {
  if (!p.showNumbers) return [];
  const fontStarted=performance.now(),font = fontFor(ctx, fontName);
  if(profile)profile.fontSelectionMs=(profile.fontSelectionMs||0)+performance.now()-fontStarted;
  const descriptorStarted=performance.now(),allDescriptors=ctx.buildRulerNumberDescriptors(p.length,p.units,5);
  const descriptors=onlyText&&!allDescriptors.some(d=>d.text===onlyText)?[{text:onlyText,centerX:(p.length+10)/2}]:allDescriptors.filter(d=>!onlyText||d.text===onlyText);
  if(profile)profile.numeralDescriptorGenerationMs=(profile.numeralDescriptorGenerationMs||0)+performance.now()-descriptorStarted;
  const positiveShift = mode === "raised" ? (p.reversed ? -.5 : .5) : 0;
  const regions=[];
  for(const desc of descriptors) {
    const local=cachedLocalGlyph(font,desc.text,mode,ctx,profile,disableCache),[minX,minY,maxX,maxY]=local.bbox,
      textWidth=maxX-minX,textHeight=maxY-minY,
      centerY=mode==="engraved"?Math.max(2,Math.min(p.width-2,p.reversed?p.width-10:10)):(p.reversed?p.width-10:10),
      dx=mode==="engraved"?desc.centerX-(minX+textWidth/2):desc.centerX-textWidth/2,
      dy=mode==="engraved"?centerY-(minY+textHeight/2):centerY-textHeight/2;
    const place=r=>proof.ring(r.map(q=>[Math.fround(Math.fround(q[0]+dx)),Math.fround(Math.fround(q[1]+dy)+positiveShift)]));
    const placementStarted=performance.now();
    for(const loop of local.loops)regions.push({kind:mode+"-number",text:desc.text,outer:place(loop.outer),holes:loop.holes.map(place),mode});
    if(profile)profile.glyphPlacementTransformMs=(profile.glyphPlacementTransformMs||0)+performance.now()-placementStarted;
    if(profile)profile.glyphCounterLoops=(profile.glyphCounterLoops||0)+local.counterLoops;
  }
  return regions;
}

function groupGlyphs(regions, pad = .1) {
  const groups = new Map();
  for (const region of regions) {
    if (!groups.has(region.text)) groups.set(region.text, []);
    groups.get(region.text).push(region);
  }
  return [...groups].map(([text, glyphs]) => {
    const points = glyphs.flatMap(g => g.outer);
    return { text, glyphs, bounds: [
      Math.fround(Math.min(...points.map(q => q[0])) - pad),
      Math.fround(Math.min(...points.map(q => q[1])) - pad),
      Math.fround(Math.max(...points.map(q => q[0])) + pad),
      Math.fround(Math.max(...points.map(q => q[1])) + pad)
    ] };
  }).sort((a, b) => a.bounds[0] - b.bounds[0]);
}

function canonicalPatchBounds(bounds, p) {
  const L=p.length+10,W=p.width,canon=(x,y)=>[L/2+Math.fround(x-L/2),W/2-Math.fround(W/2-y)],
    corners=[[bounds[0],bounds[1]],[bounds[0],bounds[3]],[bounds[2],bounds[1]],[bounds[2],bounds[3]]].map(q=>canon(...q));
  return [Math.min(...corners.map(q=>q[0])),Math.min(...corners.map(q=>q[1])),Math.max(...corners.map(q=>q[0])),Math.max(...corners.map(q=>q[1]))];
}

function productDomain(p, m, groups) {
  const rows = [];
  let prior = null;
  for (const group of groups) {
    const [x0, y0, x1, y1] = group.bounds;
    if (!(x0 > 0 && x1 < m.L && y0 > 0 && y1 < m.W)) throw new Error("D10 numeral patch outside ruler body");
    if (prior && x0 < prior[2] && y0 < prior[3] && y1 > prior[1]) throw new Error("D10 numeral neighborhoods overlap");
    prior = group.bounds;
    const points = group.glyphs.flatMap(g => [...g.outer, ...g.holes.flat()]);
    const distances = points.map(q => p.reversed ? m.W - q[1] : q[1]);
    const minMarkedEdgeMm = Math.min(...distances), maxMarkedEdgeMm = Math.max(...distances);
    const minOppositeEdgeMm = Math.min(...points.map(q => p.reversed ? q[1] : m.W - q[1]));
    if (!(minMarkedEdgeMm > m.c + .002)) throw new Error("D10 numeral contour enters groove/ramp domain: " + JSON.stringify({ text: group.text, minMarkedEdgeMm, groove: m.c }));
    // The lower rounded C(h) ends at the effective baseWall. At that level
    // the production envelope is rectangular (or the upper rectangular layer
    // already owns the section in the <=0.1 branch). Numeral walls/floors do
    // not descend below that interface, so plan-view proximity to a lower
    // rounded corner is not itself an intersection.
    const minEndClearanceMm = Math.min(...points.map(q => Math.min(q[0], m.L - q[0]))),
      closestCornerMm = Math.min(...points.flatMap(q => [[0,0],[0,m.W],[m.L,0],[m.L,m.W]].map(c => Math.hypot(q[0]-c[0],q[1]-c[1]))));
    rows.push({ text: group.text, bounds: group.bounds, minMarkedEdgeMm, maxMarkedEdgeMm, minOppositeEdgeMm,
      minEndClearanceMm, closestOuterCornerMm: closestCornerMm, grooveWidthMm: m.c,
      lowerTransitionEndsMm: m.b, raisedGlyphBaseMm: m.top, engravedGlyphFloorMm: m.b,
      onRectangularUpperPlane: true, disjointFromLowerTransitionByHeight: true });
  }
  return rows;
}

function localPatches(groups, mode, p, floor) {
  const level = mode === "raised" ? p.height + .25 : floor;
  return groups.map(group => ({ text: group.text, bounds: group.bounds, mode,
    regions: group.glyphs.map(g => ({ ...g, level, surfaceAt: () => level })) }));
}

function build(ctx, p, options = {}) {
  if (!p.enableChamfer || !p.roundCorners) throw new Error("D10 numerals require the rounded/groove provider");
  if (!p.showNumbers) throw new Error("D10 numeral prototype requires showNumbers=true");
  const started=performance.now(),contourStarted=performance.now(),profile=options.profile||null,
    mode = p.negativeMarks ? "engraved" : "raised", baseParams = { ...p, showNumbers: false };
  const regions = glyphRegions(ctx, p, mode, options.fontName,options.onlyText,profile,options.disableContourCache===true);
  if (!regions.length) throw new Error("D10 showNumbers produced no glyph contours");
  let phaseStarted=performance.now();
  const groups = groupGlyphs(regions, options.patchPad || .1).map(g=>({...g,bounds:canonicalPatchBounds(g.bounds,p)}));
  if(profile)profile.glyphGroupingAndBoundsMs=(profile.glyphGroupingAndBoundsMs||0)+performance.now()-phaseStarted;
  phaseStarted=performance.now();const m = d10.model(ctx, p);
  if(profile)profile.sectionModelMs=(profile.sectionModelMs||0)+performance.now()-phaseStarted;
  phaseStarted=performance.now();const positionProof = productDomain(p, m, groups);
  if(profile)profile.glyphDomainChecksMs=(profile.glyphDomainChecksMs||0)+performance.now()-phaseStarted;
  phaseStarted=performance.now();const patches = localPatches(groups, mode, p, m.b);
  if(profile)profile.glyphPatchDescriptorMs=(profile.glyphPatchDescriptorMs||0)+performance.now()-phaseStarted;
  const glyphContourPreparationMs=performance.now()-contourStarted;
  let out;
  if (mode === "raised") {
    out = raisedTicks.build(ctx, baseParams, { ...options, localPatches: patches, profile });
  } else {
    out = engravedTicks.build(ctx, baseParams, { ...options, localPatches: patches, profile });
  }
  return { ...out, glyphRegions: regions, glyphPatches: patches.map(patch => ({ text: patch.text, bounds: patch.bounds,
    componentContours: patch.regions.length, counters: patch.regions.reduce((n, g) => n + g.holes.length, 0),
    cells: patch.cells, boundaryVertices: patch.boundaryVertices, coveredArea: patch.coveredArea })), positionProof,
    mode, timing:{...out.timing,...(profile||{}),glyphContourPreparationMs,totalIncludingGlyphsMs:performance.now()-started},
    numeralVerticalAuthority: mode === "raised" ? { attachment: "height - 0.05", bodyTop: "height - 0.02", top: "height + 0.25", visibleProtrusion: .27, buriedOverlapIsNotEmitted: true } :
      { opening: "height - 0.02", floor: m.b, walls: "vertical", counters: "retained top-plane material" } };
}

function clearContourCache() { contourCache=new WeakMap();contourCacheCounters={hits:0,misses:0}; }
function cacheStats(font) { return {...contourCacheCounters,...(font?{fontLocalKeys:contourCache.get(font)?.size||0}:{})}; }
module.exports = { build, glyphRegions, groupGlyphs, productDomain, canonicalPatchBounds,clearContourCache,cacheStats };


},
"./ruler-conforming-unrounded-raised":function(module,exports,require){
"use strict";
// Engineering-only unrounded groove provider. Occupied 2D sections -> exposed
// boundary strips. No closed feature solids, CSG, final weld or hole repair.
const proof=require("./ruler-conforming-prototype"),local=require("./ruler-conforming-local");
function build(ctx,p,options={}) {
  const started=performance.now(),THREE=ctx.THREE,L=p.length+10,W=p.width,H=p.height,I=7.5,
    b=Math.max(.05,Math.min(p.baseWall,H-.05)),r=Math.max(.05,H-b),c=Math.max(.2,Math.min(p.chamferDepth,W/2-.2)),cf=c+.05,
    inward=u=>W/2-Math.fround(W/2-u),level=h=>H/2+Math.fround(h-H/2),longitudinal=x=>L/2+Math.fround(x-L/2),
    top=level(H-.02),bottomTick=level(H-.05),roof=level(H+.35),base=level(b),plateau=inward(c*.02/r),ridge=inward(c),
    ticks=(options.ticks||ctx.buildRulerTickDescriptors(p.length,5,p.tickWidth,p.mmTickExtra).map(t=>({x0:t.xMin,x1:t.xMax,depth:t.height})))
      .map(t=>({...t,x0:longitudinal(Math.max(0,t.x0)),x1:longitudinal(Math.min(L,t.x1))})),
    depths=[...new Set(ticks.map(t=>t.depth))].sort((a,b)=>a-b),points=new Map();
  function point(u,h) {u=inward(u);h=level(h);const key=u+"|"+h;if(!points.has(key))points.set(key,{id:points.size,u,h});return points.get(key);}
  const map=(u,h)=>h<=b+1e-6?u:u>=cf?u:u+Math.max(0,Math.min(1,(h-b)/(H+.401-b)))*(cf-u),
    bodyEdge=h=>h<=base?0:inward(c*(h-(b-.02))/r),rawEdge=h=>c*(h-(b-.02))/r;
  const descriptions=depths.map(d=>{
    const ob=point(map(0,H-.05),bottomTick),ot=point(map(0,H+.35),roof),ib=point(map(d,H-.05),bottomTick),it=point(map(d,H+.35),roof),
      inner=h=>ib.u+(h-bottomTick)*(it.u-ib.u)/(roof-bottomTick),
      detached=bottomTick>base&&ib.u<rawEdge(bottomTick)&&inner(top)<ridge;
    let joinHeight=top;
    if(!detached&&bottomTick>base&&inner(top)<ridge) {
      const slope=(it.u-ib.u)/(roof-bottomTick);
      joinHeight=level((ib.u-slope*bottomTick+c*(b-.02)/r)/(c/r-slope));
    } else if(!detached&&bottomTick<=base&&inner(top)<ridge) {
      const slope=(it.u-ib.u)/(roof-bottomTick);
      joinHeight=level((ib.u-slope*bottomTick+c*(b-.02)/r)/(c/r-slope));
    }
    if(joinHeight<bottomTick||joinHeight>top)throw new Error("unrounded raised attachment outside source overlap interval");
    const join=joinHeight===top?point(inner(top),top):point(bodyEdge(joinHeight),joinHeight),
      attach=point(bodyEdge(bottomTick),bottomTick);
    return{depth:d,ob,ot,ib,it,inner,join,attach,detached,
      regularization:detached?{kind:"minimum inward attachment over existing vertical overlap",from:bottomTick,to:top,
        maximumExtensionMm:Math.max(rawEdge(bottomTick)-ib.u,ridge-inner(top)),roofUnchanged:true,outerWallUnchanged:true}:null};
  });
  // One owner for height AND coordinate on the body ramp. Every profile
  // consumes this same partition; no independently rediscovered cuts.
  const heights=[...new Set([0,base,bottomTick,top,roof,...descriptions.map(d=>d.join.h)])].sort((a,b)=>a-b),
    rampPoints=heights.filter(h=>h>base&&h<=top).map(h=>point(bodyEdge(h),h)),
    bodyTopPoints=[...new Set([ridge,I,...descriptions.filter(d=>d.join.h===top).map(d=>d.join.u)])]
      .filter(u=>u>=ridge&&u<=I).sort((a,b)=>b-a).map(u=>point(u,top)),
    bodyFront=[...rampPoints].reverse();
  bodyFront.push(point(plateau,base),point(0,base),point(0,0));
  function clean(ring) {return ring.filter((q,i)=>!i||q!==ring[i-1]).filter((q,i,a)=>i!==a.length-1||q!==a[0]);}
  const body=clean([point(0,0),point(I,0),...bodyTopPoints,...bodyFront]),profiles=[body];
  for(const d of descriptions) {
    const topPart=d.join.h===top?
      [...bodyTopPoints.filter(q=>q.u>d.join.u),d.join]:
      [...bodyTopPoints,...bodyFront.filter(q=>q.h>d.join.h),d.join];
    const lower=bodyFront.filter(q=>q.h<d.attach.h),
      contour=clean([point(0,0),point(I,0),...topPart,d.it,d.ot,d.ob,d.attach,...lower]);
    profiles.push(contour);
  }
  // Refine shared horizontal interfaces once, then construct a small section
  // arrangement. Glyph events are not part of this arrangement.
  const edges=new Map(),rowPoints=new Map(heights.map(h=>[h,new Set()]));
  for(const ring of profiles)for(let i=0;i<ring.length;i++) {
    const a=ring[i],z=ring[(i+1)%ring.length];if(a===z)continue;
    const key=[a.id,z.id].sort((a,b)=>a-b).join(":");if(!edges.has(key))edges.set(key,{a,z,key,at:new Map()});
  }
  function at(e,h) {
    if(!e.at.has(h))e.at.set(h,h===e.a.h?e.a:h===e.z.h?e.z:point(e.a.u+(h-e.a.h)*(e.z.u-e.a.u)/(e.z.h-e.a.h),h));
    return e.at.get(h);
  }
  for(const e of edges.values())for(const h of heights)if(h>=Math.min(e.a.h,e.z.h)&&h<=Math.max(e.a.h,e.z.h)) {
    if(e.a.h===e.z.h){rowPoints.get(h).add(e.a);rowPoints.get(h).add(e.z);}else rowPoints.get(h).add(at(e,h));
  }
  const cells=[];
  for(let hi=0;hi+1<heights.length;hi++) {
    const h0=heights[hi],h1=heights[hi+1],hm=(h0+h1)/2,
      active=[...edges.values()].filter(e=>hm>Math.min(e.a.h,e.z.h)&&hm<Math.max(e.a.h,e.z.h))
        .map(e=>({e,u:e.a.u+(hm-e.a.h)*(e.z.u-e.a.u)/(e.z.h-e.a.h)})).sort((a,b)=>a.u-b.u),
      lines=active.filter((a,i)=>!i||a.u!==active[i-1].u);
    for(let j=0;j+1<lines.length;j++) {
      const lo=lines[j].e,high=lines[j+1].e,center=[(lines[j].u+lines[j+1].u)/2,hm],
        masks=profiles.map(ring=>proof.insideRing(center,ring.map(q=>[q.u,q.h])));
      if(!masks.some(Boolean))continue;
      const a=at(lo,h0),z=at(high,h0),q=at(high,h1),v=at(lo,h1),
        lower=[...rowPoints.get(h0)].filter(p=>p.u>a.u&&p.u<z.u).sort((a,b)=>a.u-b.u),
        upper=[...rowPoints.get(h1)].filter(p=>p.u>v.u&&p.u<q.u).sort((a,b)=>b.u-a.u),
        contour=clean([a,...lower,z,q,...upper,v]);
      if(contour.length<3)continue;
      const cap=local.capTriangles(THREE,[contour.map(p=>[p.u,p.h])]);
      cells.push({contour,masks,cap});
    }
  }
  const sectionEdges=new Map();
  for(const cell of cells)for(let i=0;i<cell.contour.length;i++) {
    const a=cell.contour[i],z=cell.contour[(i+1)%cell.contour.length],key=[a.id,z.id].sort((a,b)=>a-b).join(":");
    if(!sectionEdges.has(key))sectionEdges.set(key,[]);sectionEdges.get(key).push({a,z,cell});
  }
  for(const uses of sectionEdges.values())if(uses.length>2)throw new Error("unrounded section interface over-use");
  // Reuse the existing raised glyph/counter patches, with their unrounded
  // placement (no D10 .5 shift), not a new glyph algorithm.
  const rearLayout=local.build(ctx,{...p,enableChamfer:false},{...options,ticks:[],layoutOnly:true}),
    rearCells=rearLayout.cells.filter(cell=>cell.contour.every(q=>(p.reversed?W-q[1]:q[1])>=I)).map(cell=>{
      const h=level(cell.level===H?top:cell.level),represent=q=>{
        const u=inward(p.reversed?W-q[1]:q[1]);return[longitudinal(q[0]),p.reversed?W-u:u];
      };
      return{...cell,contour:proof.ring(cell.contour.map(represent)),holes:(cell.holes||[]).map(r=>proof.ring(r.map(represent))),level:h,heightAt:()=>h};
    }),physicalInterface=p.reversed?W-I:I;
  // Canonicalize local boundary events in the output representation BEFORE
  // partition/triangulation. A bbox endpoint and its section event have one
  // owner, rather than inserting a second sub-Float32 cell beside it.
  local.partitionInterfaces(rearCells);
  const xs=[...new Set([0,L,...ticks.flatMap(t=>[t.x0,t.x1]),...rearCells.flatMap(cell=>cell.contour.filter(q=>q[1]===physicalInterface).map(q=>longitudinal(q[0])))])].sort((a,b)=>a-b);
  for(const cell of rearCells) {
    const refined=[];
    for(let i=0;i<cell.contour.length;i++) {
      const a=cell.contour[i],z=cell.contour[(i+1)%cell.contour.length];refined.push(a);
      if(a[1]===physicalInterface&&z[1]===physicalInterface) {
        const events=xs.filter(x=>x>Math.min(a[0],z[0])&&x<Math.max(a[0],z[0])).sort((a,b)=>a-b);
        if(a[0]>z[0])events.reverse();for(const x of events)refined.push([x,physicalInterface]);
      }
    }
    cell.contour=proof.ring(refined);
  }
  const geometry=new THREE.Geometry(),indices=new Map(),budget={body:0,ticks:0,glyphs:0};
  function vertex(x,u,h) {
    const q=[Math.fround(x-L/2),Math.fround(h-H/2),(p.reversed?-1:1)*Math.fround(W/2-u)],key=q.join("|");
    if(!indices.has(key)){indices.set(key,geometry.vertices.length);geometry.vertices.push(new THREE.Vector3(...q));}
    return indices.get(key);
  }
  function face(a,z,q,n,kind="body") {
    const cross=geometry.vertices[z].clone().sub(geometry.vertices[a]).cross(geometry.vertices[q].clone().sub(geometry.vertices[a]));
    if(cross.lengthSq()===0)throw new Error("unrounded raised Float32-collapsed face "+JSON.stringify([a,z,q].map(i=>geometry.vertices[i].toArray())));
    if(cross.dot(new THREE.Vector3(...n))<0)[z,q]=[q,z];geometry.faces.push(new THREE.Face3(a,z,q));budget[kind]++;
  }
  const selected=xs.slice(0,-1).map((x,i)=>{
    const mid=(x+xs[i+1])/2,active=ticks.filter(t=>mid>t.x0&&mid<t.x1);
    return active.length?1+depths.indexOf(Math.max(...active.map(t=>t.depth))):0;
  });
  // X-normal faces are emitted only when occupied section cells change.
  for(let i=0;i<xs.length;i++)for(const cell of cells) {
    const left=i?cell.masks[selected[i-1]]:false,right=i<selected.length?cell.masks[selected[i]]:false;
    if(left===right)continue;
    for(const tri of cell.cap.tris)face(...tri.map(j=>vertex(xs[i],...cell.cap.points[j])),[left?1:-1,0,0],i&&i+1<xs.length?"ticks":"body");
  }
  for(let i=0;i<selected.length;i++)for(const uses of sectionEdges.values()) {
    const exposed=uses.filter(u=>u.cell.masks[selected[i]]);if(exposed.length!==1)continue;
    const {a,z}=exposed[0];if(a.u===I&&z.u===I)continue;
    const ids=[vertex(xs[i],a.u,a.h),vertex(xs[i+1],a.u,a.h),vertex(xs[i+1],z.u,z.h),vertex(xs[i],z.u,z.h)],
      n=[0,a.u-z.u,(p.reversed?1:-1)*(z.h-a.h)],kind=selected[i]&&Math.max(a.h,z.h)>=bottomTick?"ticks":"body";
    face(ids[0],ids[1],ids[2],n,kind);face(ids[0],ids[2],ids[3],n,kind);
  }
  const sectionMs=performance.now()-started;
  local.emit(THREE,{parameters:p,totalLength:L,width:W},rearCells,budget,{
    geometry,vertex:(q,h)=>vertex(q[0],p.reversed?W-q[1]:q[1],h),
    capTriangles:(THREE,rings)=>{
      // Work in the same inward frame for both physical groove directions.
      // Text placement is supplied independently and remains readable.
      const ordered=rings.map((ring,ri)=>{
        const copy=ring.slice(),u=q=>p.reversed?W-q[1]:q[1],
          area=copy.reduce((n,a,i)=>{const z=copy[(i+1)%copy.length];return n+a[0]*u(z)-z[0]*u(a);},0);
        if((area>0)!==(ri===0))copy.reverse();
        let first=0;for(let i=1;i<copy.length;i++)if(copy[i][0]<copy[first][0]||copy[i][0]===copy[first][0]&&u(copy[i])<u(copy[first]))first=i;
        return [...copy.slice(first),...copy.slice(0,first)];
      }),cap=local.capTriangles(THREE,ordered.map(ring=>ring.map(q=>[q[0],p.reversed?W-q[1]:q[1]])));
      return{points:ordered.flat(),tris:cap.tris};
    },
    omitExteriorEdge:(a,z)=>a[1]===physicalInterface&&z[1]===physicalInterface,
    interfaceLevels:q=>q[1]===physicalInterface?heights.filter(h=>h<=top):[]
  });
  geometry.computeFaceNormals();geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
  return {geometry,model:{parameters:p,regions:rearLayout.model.regions,top,b,c,totalLength:L,width:W},
    descriptions:descriptions.map(d=>({depth:d.depth,detached:d.detached,regularization:d.regularization,
      sourceRoof:[d.ot,d.it].map(q=>[q.u,q.h]),sourceOuterWall:[d.ob,d.ot].map(q=>[q.u,q.h])})),
    sectionCells:cells.length,triangleBudget:budget,timing:{sectionAndLayoutMs:sectionMs,totalMs:performance.now()-started}};
}
module.exports={build};


},
"./ruler-direct-canonical":function(module,exports,require){
"use strict";
// D11 Engineering entry point. Production still owns its existing constructor.
const proof=require("./ruler-conforming-prototype"),local=require("./ruler-conforming-local"),
  raised=require("./ruler-conforming-d10-raised"),engraved=require("./ruler-conforming-d10-engraved"),
  numerals=require("./ruler-conforming-d10-numerals"),unroundedRaised=require("./ruler-conforming-unrounded-raised");
const defaults=Object.freeze({length:100,width:25,height:2.5,units:"centimeters",showNumbers:false,
  reversed:false,roundCorners:0,negativeMarks:false,tickWidth:.4,enableChamfer:false,
  chamferDepth:3,negativeDepth:.8,mmTickExtra:0,baseWall:1});
function parameters(input={}) {
  const out={...input};
  for(const [name,fallback]of Object.entries(defaults)) {
    if(typeof fallback==="number") {
      const parsed=Number.parseFloat(String(input[name]).replace(",","."));
      out[name]=Number.isFinite(parsed)?parsed:fallback;
    } else if(typeof fallback==="boolean")out[name]=input[name]===undefined?fallback:!!input[name];
    else out[name]=input[name]||fallback;
  }
  return out;
}
function build(ctx,input={},options={}) {
  const started=performance.now(),p=parameters(input),prior=ctx.window.loadedFonts;
  if(options.fontName) {
    const selected=prior[options.fontName];
    if(!selected)throw new Error("RULER_FONT_PROFILE_NOT_LOADED: "+options.fontName);
    const font=selected;ctx.window.loadedFonts={"lato-bold":font,"lato-regular":font};
  }
  let out,route;
  try {
    if(p.enableChamfer&&p.roundCorners>0) {
      route=p.showNumbers?"D10-numerals":p.negativeMarks?"D10-engraved-ticks":"D10-raised-ticks";
      // A historical inches ruler shorter than one inch has no labels.
      const hasLabels=ctx.buildRulerNumberDescriptors(p.length,p.units,5).length>0;
      const q={...p,showNumbers:p.showNumbers&&hasLabels};
      out=q.showNumbers?numerals.build(ctx,q,options):q.negativeMarks?
        engraved.build(ctx,q,options):raised.build(ctx,q,options);
    } else if(p.enableChamfer&&p.negativeMarks) {
      route="D9-local-engraved";out=local.build(ctx,p,options);
    } else if(p.enableChamfer) {
      route="unrounded-groove-raised";out=unroundedRaised.build(ctx,p,options);
    } else if(p.roundCorners<=0) {
      route="D1-D7-local-planar";out=local.build(ctx,p,options);
    } else {
      route="D2-D7-rounded-planar";
      const model=proof.modelFromParameters(ctx,p,7);
      if(!p.negativeMarks) {
        // Existing rounded raised body uses a .5 mm topOffset. Engraving
        // instead retains the current full-width rounded footprint.
        const shift=p.reversed?-.5:.5;
        for(const r of model.regions)for(const ring of [r.outer,...r.holes])for(const q of ring)q[1]=Math.fround(q[1]+shift);
      }
      const arrangement=proof.buildArrangement(model),geometry=proof.exposedBoundary(ctx.THREE,arrangement);
      out={geometry,model,arrangement};
    }
  } finally {ctx.window.loadedFonts=prior;}
  out.geometry.type="SimpleRulerGeometry";out.geometry.parameters={...p};
  return {...out,parameters:p,route,timing:{...out.timing,canonicalTotalMs:performance.now()-started}};
}
module.exports={build,parameters,defaults};


}},cache={};
function require(id){if(!cache[id]){if(!factories[id])throw Error('Ruler runtime dependency '+id);const m={exports:{}};cache[id]=m;factories[id](m,m.exports,require);}return cache[id].exports;}
const api=require('./ruler-direct-canonical'),direct=new WeakSet();
api.numerals=require('./ruler-conforming-d10-numerals');
api.register=function(g){direct.add(g);return g;};api.isDirect=function(g){return !!g&&direct.has(g);};
return api;
});
