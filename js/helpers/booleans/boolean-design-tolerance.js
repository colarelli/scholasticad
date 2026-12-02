(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BooleanDesignTolerance = factory();
})(typeof self !== 'undefined' ? self : this, function() {
'use strict';

// Temporary subtraction preparation near axis-aligned exterior supporting planes.
const DESIGN_OPENING_TOLERANCE_MM = 0.01;


function points(payload) {
  return Array.from({length: payload.positions.length / 3}, (_, i) => Array.from(payload.positions.slice(3 * i, 3 * i + 3)));
}

function bounds(vertices) {
  const result = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]];
  for (const point of vertices) for (const axis of [0, 1, 2]) {
    result[axis][0] = Math.min(result[axis][0], point[axis]);
    result[axis][1] = Math.max(result[axis][1], point[axis]);
  }
  return result;
}

function float32Error(value) {
  if (!value) return 2 ** -150;
  return 2 ** (Math.floor(Math.log2(Math.abs(value))) - 24);
}

function strictInside2D(point, triangle, axes) {
  const signs = triangle.map((a, i) => {
    const b = triangle[(i + 1) % 3];
    const left = (b[axes[0]] - a[axes[0]]) * (point[axes[1]] - a[axes[1]]);
    const right = (b[axes[1]] - a[axes[1]]) * (point[axes[0]] - a[axes[0]]);
    const determinant = left - right;
    const error = 16 * Number.EPSILON * (Math.abs(left) + Math.abs(right));
    return Math.abs(determinant) > error ? Math.sign(determinant) : 0;
  });
  return signs.every(s => s > 0) || signs.every(s => s < 0);
}

function faces(payload, vertices) {
  return Array.from({length: payload.triVerts.length / 3}, (_, i) => Array.from(payload.triVerts.slice(i * 3, i * 3 + 3), index => vertices[index]));
}

function normalAxis(triangle, axis) {
  const axes = [0, 1, 2].filter(k => k !== axis);
  const a = triangle[0], b = triangle[1], c = triangle[2];
  const value = (b[axes[0]] - a[axes[0]]) * (c[axes[1]] - a[axes[1]]) - (b[axes[1]] - a[axes[1]]) * (c[axes[0]] - a[axes[0]]);
  return axis === 1 ? -value : value;
}

// A strict interior projection through a supporting face must enter material
// and reach the negative volume before the next outward-facing boundary.
function intersectsMaterial(point, triangles, axis, plane, end, cutterBounds) {
  const axes = [0, 1, 2].filter(k => k !== axis), hits = [];
  for (const triangle of triangles) {
    if (!strictInside2D(point, triangle, axes)) continue;
    const a = triangle[0], u = triangle[1].map((v, k) => v - a[k]), v = triangle[2].map((v, k) => v - a[k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (!n[axis]) continue;
    const level = a[axis] - axes.reduce((sum, k) => sum + n[k] * (point[k] - a[k]), 0) / n[axis];
    hits.push({level, normal: n[axis]});
  }
  hits.sort((a, b) => a.level - b.level);
  const index = hits.findIndex(hit => hit.level === plane && (end ? hit.normal > 0 : hit.normal < 0));
  if (index < 0) return false;
  const adjacent = hits[index + (end ? -1 : 1)];
  if (!adjacent || (end ? adjacent.normal >= 0 : adjacent.normal <= 0)) return false;
  return Math.min(plane, adjacent.level) < cutterBounds[1] && Math.max(plane, adjacent.level) > cutterBounds[0] && Math.min(Math.max(plane, adjacent.level), cutterBounds[1]) > Math.max(Math.min(plane, adjacent.level), cutterBounds[0]);
}

function prepare(operation, positive, cutter) {
  const started = performance.now();
  const unchanged = reason => ({payload: cutter, applied: false, reason, ms: performance.now() - started});
  if (operation !== 'subtract') return unchanged('operation');
  const a = points(positive), b = points(cutter), ab = bounds(a), bb = bounds(b);
  if (ab.some((range, axis) => Math.min(range[1], bb[axis][1]) <= Math.max(range[0], bb[axis][0]))) return unchanged('disjoint-bounds');
  const af = faces(positive, a), bf = faces(cutter, b), candidates = [];
  for (const axis of [0, 1, 2]) {
    const axes = [0, 1, 2].filter(k => k !== axis);
    for (const end of [0, 1]) {
      const plane = ab[axis][end], direction = end ? 1 : -1;
      const gap = end ? plane - bb[axis][1] : bb[axis][0] - plane;
      const error = float32Error(plane) + float32Error(bb[axis][end]) + float32Error(DESIGN_OPENING_TOLERANCE_MM);
      // Boundary is exclusive. Uncertainty overlapping the boundary preserves the floor.
      if (gap < -error || gap + error >= DESIGN_OPENING_TOLERANCE_MM) continue;
      const supporting = af.filter(triangle => triangle.every(p => p[axis] === plane) && direction * normalAxis(triangle, axis) > 0);
      if (!supporting.length) continue;
      // Select only the terminal band of this supporting plane. Other levels
      // of a composite cutter retain their intentional floor thickness.
      const band = [];
      for (let index = 0; index < b.length; index++) {
        const distance = direction * (plane - b[index][axis]);
        if (distance >= -error && distance + error < DESIGN_OPENING_TOLERANCE_MM) band.push(index);
      }
      const ringSet = new Set(band);
      const capFaces = [];
      for (let face = 0; face < bf.length; face++) {
        if ([0, 1, 2].every(k => ringSet.has(cutter.triVerts[face * 3 + k]))) capFaces.push(face);
      }
      const caps = capFaces.map(face => bf[face]);
      if (!caps.length || caps.some(triangle => direction * normalAxis(triangle, axis) <= 0)) continue;
      const ring = [...new Set(capFaces.flatMap(face => [0, 1, 2].map(k => cutter.triVerts[face * 3 + k])))];
      let overlapWitness = null;
      // A cap prefix can miss legitimate partial overlaps.
      for (const cap of caps) {
        const center = [0, 1, 2].map(k => cap.reduce((sum, p) => sum + p[k], 0) / 3);
        if (supporting.some(triangle => strictInside2D(center, triangle, axes)) && intersectsMaterial(center, af, axis, plane, end, bb[axis])) { overlapWitness = center; break; }
      }
      if (!overlapWitness) continue;
      const margin = (DESIGN_OPENING_TOLERANCE_MM - Math.max(0, gap)) / 2;
      const target = Math.fround(plane + direction * margin);
      let maxDisplacement = 0;
      for (const index of ring) maxDisplacement = Math.max(maxDisplacement, Math.abs(target - b[index][axis]));
      if (maxDisplacement > DESIGN_OPENING_TOLERANCE_MM || direction * (target - plane) <= 0) continue;
      candidates.push({axis, end, plane, gap, target, maxDisplacement, ring, overlapWitness});
    }
  }
  if (!candidates.length) return unchanged('no-qualified-supporting-plane');
  // Simultaneous openings on several planes need their own qualification.
  if (candidates.length > 1) return unchanged('multiple-near-exterior-planes');
  const selected = candidates[0], payload = {positions: Array.from(cutter.positions), triVerts: Array.from(cutter.triVerts)};
  for (const index of selected.ring) payload.positions[index * 3 + selected.axis] = selected.target;
  return {payload, applied: true, ...selected, ms: performance.now() - started, toleranceMm: DESIGN_OPENING_TOLERANCE_MM};
}

function isAxisAlignedBox(payload) {
  if (payload.positions.length !== 24 || payload.triVerts.length !== 36) return false;
  const vertices = points(payload), box = bounds(vertices);
  if (vertices.length !== 8 || payload.triVerts.length !== 36 || new Set(vertices.map(p => p.join(','))).size !== 8) return false;
  if (box.some(range => !(range[1] > range[0])) || vertices.some(p => p.some((v, k) => !box[k].includes(v)))) return false;
  return faces(payload, vertices).every(triangle => [0, 1, 2].some(axis => {
    const plane = triangle[0][axis];
    if (!triangle.every(p => p[axis] === plane)) return false;
    const direction = plane === box[axis][0] ? -1 : 1;
    return direction * normalAxis(triangle, axis) > 0;
  }));
}

// An exact axis-aligned Box union has boundary faces on input coordinate planes.
// A sloping facet proves a material change, even when its incidence is regular.
function hasSlopingBoxUnionFace(operation, a, b, result) {
  if (operation !== 'union' || !isAxisAlignedBox(a) || !isAxisAlignedBox(b)) return false;
  const aa = bounds(points(a)), bb = bounds(points(b)), vertices = points(result);
  return faces(result, vertices).some(triangle => ![0, 1, 2].some(axis => {
    const plane = triangle[0][axis];
    return (aa[axis].includes(plane) || bb[axis].includes(plane)) && triangle.every(p => p[axis] === plane);
  }));
}

function isBoxUnionContact(operation, a, b) {
  if (operation !== 'union' || !isAxisAlignedBox(a) || !isAxisAlignedBox(b)) return false;
  const ab = bounds(points(a)), bb = bounds(points(b));
  const overlaps = ab.map((range, axis) => Math.min(range[1], bb[axis][1]) - Math.max(range[0], bb[axis][0]));
  return overlaps.every(value => value >= 0) && overlaps.filter(value => value === 0).length >= 2;
}

function prepareTangentOpening(operation, positive, cutter) {
  if (operation !== 'subtract') return null;
  const tolerance = DESIGN_OPENING_TOLERANCE_MM;
  const a = points(positive), b = points(cutter), ab = bounds(a), bb = bounds(b);
  // The first domain is a solid rectangular positive, with a line tangent
  // on the strict interior of a supporting face and an overlapping volume.
  if (!isAxisAlignedBox(positive)) return null;
  if (ab.some((r, k) => Math.min(r[1], bb[k][1]) <= Math.max(r[0], bb[k][0]))) return null;
  const changes = [];
  for (const axis of [0, 1, 2]) for (const end of [0, 1]) {
    const plane = ab[axis][end], direction = end ? 1 : -1;
    // Exact tangency only. Near-contact policies remain in the existing helper.
    if (bb[axis][end] !== plane) continue;
    const ids = b.flatMap((p, i) => p[axis] === plane ? [i] : []);
    if (ids.length !== 2) continue;
    const axes = [0, 1, 2].filter(k => k !== axis);
    const variable = axes.filter(k => b[ids[0]][k] !== b[ids[1]][k]);
    if (variable.length !== 1) continue;
    const lineAxis = variable[0], fixedAxis = axes.find(k => k !== lineAxis);
    if (!(b[ids[0]][fixedAxis] > ab[fixedAxis][0] && b[ids[0]][fixedAxis] < ab[fixedAxis][1])) continue;
    if (Math.min(bb[lineAxis][1], ab[lineAxis][1]) <= Math.max(bb[lineAxis][0], ab[lineAxis][0])) continue;
    const incident = [];
    for (let f = 0; f < cutter.triVerts.length; f += 3) {
      const face = cutter.triVerts.slice(f, f + 3);
      if (ids.every(i => face.includes(i))) incident.push(face);
    }
    if (incident.length !== 2) continue;
    const target = Math.fround(plane + direction * tolerance / 2);
    if (Math.abs(target - plane) >= tolerance || direction * (target - plane) <= 0) continue;
    changes.push({axis, end, plane, ids, target, displacement: Math.abs(target - plane)});
  }
  if (!changes.length || changes.some(c => changes.some(d => d !== c && c.ids.some(i => d.ids.includes(i))))) return null;
  const payload = {positions: cutter.positions.slice(), triVerts: cutter.triVerts.slice()};
  for (const c of changes) for (const i of c.ids) payload.positions[i * 3 + c.axis] = c.target;
  return {payload, changes, maxDisplacement: Math.max(...changes.map(c => c.displacement)), tolerance};
}

function recoverBoxUnion(a, b) {
  function rectangularBounds(payload) {
    if (!isAxisAlignedBox(payload) || !Array.from(payload.positions).every(v => Number.isFinite(v) && Math.fround(v) === v)) return null;
    const vertices = Array.from({length: 8}, (_, i) => Array.from(payload.positions.slice(i * 3, i * 3 + 3)));
    const bounds = [0, 1, 2].map(axis => [Math.min(...vertices.map(v => v[axis])), Math.max(...vertices.map(v => v[axis]))]);
    for (const axis of [0, 1, 2]) for (const plane of bounds[axis]) {
      const triangles = [];
      for (let i = 0; i < payload.triVerts.length; i += 3) {
        const triangle = Array.from(payload.triVerts.slice(i, i + 3));
        if (triangle.every(index => vertices[index][axis] === plane)) triangles.push(triangle);
      }
      if (triangles.length !== 2) return null;
      const shared = triangles[0].filter(index => triangles[1].includes(index));
      const axes = [0, 1, 2].filter(k => k !== axis);
      if (shared.length !== 2 || !axes.every(k => vertices[shared[0]][k] !== vertices[shared[1]][k])) return null;
    }
    return bounds;
  }
  const boxes = [rectangularBounds(a), rectangularBounds(b)];
  if (boxes.some(box => !box)) return null;
  if ([0, 1, 2].some(axis => Math.min(boxes[0][axis][1], boxes[1][axis][1]) <= Math.max(boxes[0][axis][0], boxes[1][axis][0]))) return null;
  const grid = [0, 1, 2].map(axis => [...new Set(boxes.flatMap(box => box[axis]))].sort((x, y) => x - y));
  const cells = new Set();
  for (let x = 0; x < grid[0].length - 1; x++) for (let y = 0; y < grid[1].length - 1; y++) for (let z = 0; z < grid[2].length - 1; z++) {
    const cell = [x, y, z];
    if (boxes.some(box => cell.every((index, axis) => grid[axis][index] >= box[axis][0] && grid[axis][index + 1] <= box[axis][1]))) cells.add(cell.join(','));
  }
  const positions = [], triVerts = [], vertexIds = new Map();
  function vertex(indices) {
    const key = indices.join(',');
    if (!vertexIds.has(key)) {
      vertexIds.set(key, positions.length / 3);
      positions.push(...indices.map((index, axis) => grid[axis][index]));
    }
    return vertexIds.get(key);
  }
  for (const key of cells) {
    const cell = key.split(',').map(Number);
    for (const axis of [0, 1, 2]) for (const direction of [-1, 1]) {
      const neighbor = cell.slice(); neighbor[axis] += direction;
      if (cells.has(neighbor.join(','))) continue;
      const u = (axis + 1) % 3, v = (axis + 2) % 3;
      const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(offset => {
        const indices = cell.slice();
        indices[axis] += direction > 0 ? 1 : 0;
        indices[u] += offset[0]; indices[v] += offset[1];
        return vertex(indices);
      });
      if (direction < 0) corners.reverse();
      triVerts.push(corners[0], corners[1], corners[2], corners[0], corners[2], corners[3]);
    }
  }
  return {positions: new Float32Array(positions), triVerts: new Uint32Array(triVerts)};
}

// Recover a subtraction only when a rejected intersection lies on an exterior
// plane straddled by roundoff in the positive operand. A one-sided gap is real
// as far as the available coordinates can tell.
function prepareRoundoffContact(positive, cutter, validation) {
  const witness = validation.witnesses && validation.witnesses[0];
  if (validation.outcome !== 'DEFINITE_INVALID' || !witness || witness.relation !== 'transverse') return null;
  const a = points(positive), b = points(cutter);
  const ab = bounds(a), bb = bounds(b);
  const af = faces(positive, a), bf = faces(cutter, b);
  const candidates = [];
  for (const axis of [0, 1, 2]) {
    const tolerance = 4 * Number.EPSILON * Math.min(ab[axis][1] - ab[axis][0], bb[axis][1] - bb[axis][0]);
    if (!(tolerance > 0 && Number.isFinite(tolerance))) continue;
    for (const end of [0, 1]) {
      const plane = bb[axis][end];
      const extreme = ab[axis][end];
      if (Math.abs(plane - extreme) > tolerance) continue;
      const outward = end ? 1 : -1;
      if (!bf.some(face => normalAxis(face, axis) * outward > 0 && face.every(point => point[axis] === plane))) continue;
      const support = new Set();
      for (const face of af) {
        if (normalAxis(face, axis) * outward > 0 && face.every(point => Math.abs(point[axis] - plane) <= tolerance)) {
          face.forEach(point => support.add(point));
        }
      }
      const levels = Array.from(support, point => point[axis]);
      if (!levels.some(level => level < plane) || !levels.some(level => level > plane)) continue;
      if (!witness.points.every(point => {
        const [n, d] = point[axis].split('/').map(Number);
        return Math.abs(n / d - plane) <= tolerance;
      })) continue;
      candidates.push({axis, plane, support});
    }
  }
  if (candidates.length !== 1) return null;
  const {axis, plane, support} = candidates[0];
  const positions = new Float32Array(positive.positions);
  a.forEach((point, index) => {
    if (support.has(point)) positions[3 * index + axis] = plane;
  });
  return {positions, triVerts: positive.triVerts};
}

return {recoverBoxUnion, prepare, prepareRoundoffContact, prepareTangentOpening, isBoxUnionContact, isAxisAlignedBox, hasSlopingBoxUnionFace, toleranceMm: DESIGN_OPENING_TOLERANCE_MM};
});
