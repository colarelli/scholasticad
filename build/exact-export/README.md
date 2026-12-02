# Certified export derivative (experimental)

Static JS -> dedicated single-request Worker -> single-thread Rust/WASM.
No Node/PHP geometry service, CGAL, pthreads, SharedArrayBuffer or COOP/COEP.
The authority flag remains OFF by default; the Boolean pilot flag is unchanged.

`src/{lib,predicates,bvh,topology}.rs` ports the qualified REALIZER-002B code.
Predicates and BVH are copied unchanged. Topology is the former census module,
now included locally. The production delta adds an exact dyadic affine transform
BEFORE projection, ABI matrix input, bounded structural counts, certificate fields
and exact positive-volume checks for every closed component. Contraction policy,
global BVH coverage and exact/adaptive narrow phase are unchanged. Removed faces
are only those justified by a link-valid edge contraction, never arbitrary repair.

Scope: one selected active exact leaf, positive persistable APP TRS. Output uses
the existing Z-up/mm convention via exact `(x,y,z) -> (x,-z,y)`. Negative nested
cavity shells are not qualified by the initial per-component orientation policy;
failure is explicit, not repair. Multiple positive disjoint components in ONE
authority are allowed after global validation. Mixed/multiple-object and whole
scene exact export remain blocked. Binary STL is NOT QUALIFIED. STL here is ASCII.

Build: `build.ps1` uses the qualified cached Rust/Cargo 1.90.0 toolchain, offline,
locked, `wasm32-unknown-unknown`, release O3/LTO/one codegen unit/panic=abort.
An alternative prepared toolchain/cache root can be passed explicitly. No fast-math.
Cargo.lock pins the same num dependency family as Engineering. No Hypermesh build
or Boolean Worker change is required. Artifact/source identities are in
`assets/wasm/scholasticad-exact-export.manifest.json`.

Original application-owned source: AGPL-3.0-or-later. num and transitive registry
dependencies: MIT OR Apache-2.0 (autocfg build-only). Rust standard library and
allocator carry their applicable MIT/Apache notices. Preserve upstream notices in
redistribution; project-owner compliance validation is required, not legal clearance.

Worker buffers are transferred once, privately owned by the client capsule, and
discarded after serialization. Worker termination releases its retained WASM heap
after success/error/cancel. No realization cache or scene/SPJ binding exists.
# Adjacent representatives (015) — default path

The existing nearest-only/contraction path runs first and is unchanged on success.
Only a final local forbidden-pair/invalid-face dead end with **no contractions**
and fully used, unchanged topology can enter the deterministic extension.
Candidates per axis are nearest, nextDown(nearest), nextUp(nearest), with exact
rational endpoint enclosure and per-candidate squared displacement certification
`4 * distanceSquared <= 1e-8` (radius 5e-5 mm, below the unchanged 1e-4 mm ceiling).
No faces/indices are removed or reordered by the extension.

Search follows the first local failure in the existing deterministic BVH traversal,
ascending involved vertex IDs, fewest altered axes first, then numeric lexicographic
total order. Visited identities use binary64 bits (signed zero normalized).
Limits: depth 16, 128 visited states, 1024 attempted candidates. Failed candidates
are discarded; DFS state clones are bounded by depth, visited signatures by states.
No cache survives the request/Worker. Exhaustion and no-candidate failures remain
typed refusals; they cannot reach serialization.

Once any representative moves, source-normal orientation uses the original exact
rational normal, not the nearest-rounding interval shortcut. The source-expanded
local BVH remains conservative: original nearest error <=5e-5, moved source error
<=5e-5, less than its existing outward 2e-4 mm margin. Exact displacement is
certified again for every moved vertex before output. The final global validator
and per-component positive-volume/nested-cavity policy are unchanged.

## Coordinated conflict-directed pilot (044) — opt-in only

The standard export path does not select this solver: the caller must construct
`ScholastiCADExactExport.Client({ coordinatedPilot: true })`. The normal UI/export
entry point omits that option, so the pilot is OFF by default. The Worker validates
the boolean flag and sets a one-shot WASM mode; each WASM invocation resets it.

The pilot starts from the original topology without contractions. It builds one
conservative candidate-pair adjacency from the existing 2e-4-expanded face boxes.
That margin contains every pair that could touch after two independently
displacement-certified representatives move: each nearest coordinate differs
from its exact source by at most the checked 5e-5 mm projection bound, and each
candidate's Euclidean source displacement is at most 5e-5 mm. Thus each face
box can drift by at most 1e-4 mm per axis from q and a pair by at most 2e-4 mm;
the 2e-4 mm expansion on each box is conservative. It first scans the complete
candidate set, then checks only pairs incident to the active face closure: any
new conflict must involve a changed face. It obtains an exact conflict, branches
on coordinate axes in the involved faces, and allows an intermediate assignment
to retain conflicts. Active face stars use the original exact predicates. A
certified interval-separation predicate is used only to order moves, never to
accept or discard a branch. The unchanged final global validator, topology
census, shell forest and displacement certificate remain mandatory before
serialization.

Each axis has only `{nextDown(nearest), nearest, nextUp(nearest)}`; the nearest
value is the implicit no-change choice. Changed candidates are checked against the
existing exact source-displacement budget. The deterministic fail-closed limits
are depth 128 coordinates, 100,000 states, 500,000 candidate attempts and 2,048
active coordinates. The result diagnostics also report conservative candidate
pair count and exact global pair tests. A local depth/interface cutoff does not prevent sibling
branches; a reached global work limit returns `REPRESENTATIVE_SEARCH_EXHAUSTED`.
That status is not UNSAT. The pilot has no propagation/GAC phase and no persistent
cache. A completed pilot result includes deterministic search statistics and the
changed representative list. A fail-closed search exhaustion exposes only its
deterministic counters on the rejected Client error; it never carries partial
geometry and cannot reach the writer.

The current algorithm can miss coordinated solutions because the default
extension rejects a move as soon as the local star still contains a conflict,
searches whole-vertex alternatives, and only invokes the global validator after
that local search returns. It does not reopen the search on a global conflict.
The pilot changes these three search mechanics without changing predicate or
validator semantics. Pilot qualification remains incomplete until the frozen 043
lettering authority is found and validated; this document does not qualify that
authority or enable its production admission.

An optional `realizer_stage()` export reports search activity through the existing
clock import. The dedicated Worker emits a strictly identity-tagged diagnostic
phase message; cancellation still terminates the Worker, including synchronous
search. No new import, shared memory, partial geometry or user-facing progress
percentage is introduced. ABI protocol and final certified serializer are unchanged.

## Oriented nested shells (016)

The former per-component-positive policy is replaced, not deleted, by
`oriented-shell-forest-v1`. Final zero-area, topology, winding, duplicate and global
forbidden-intersection validation is unchanged and runs BEFORE shell acceptance.
The same final binary64 embedding is then certified as a strict shell forest.

For a compact, connected, closed embedded oriented surface, bounded interior and
unbounded exterior are separated. Disjoint shell boundaries are either nested or
have disjoint interiors. A deterministic boundary vertex of one shell is therefore
a valid inside/outside witness relative to any OTHER separated shell. Exact source
cross-shell intersections/contacts are checked with rational-to-integer predicates;
the full finite embedding is independently globally checked with exact dyadics.
The established canonical exact-authority validity contract is unchanged: this is
not a replacement for the independent rational authority auditor.

Containment uses exact rational ray/triangle determinants. Edge/vertex/coplanar ray
degeneracies retry directions `(1,k,k*k+1)`, k=1..64; exhaustion refuses rather than
guessing. Strict boundary contact refuses. BVH slab tests and shell bounding boxes
are conservative outward enclosures only; uncertain projection falls back to exact
linear testing. Sparse ancestor sets avoid a dense component-squared allocation.
One component skips containment/ray work. Parent uniqueness, acyclicity, transitivity
and depth consistency are all checked, with IDs derived from original face lineage.
Finite components must correspond one-to-one with source components, with the same
forest. No approximate component matching is used after contractions.

With the existing determinant-positive export frame, outward positive volume means
material inside a root. Each strictly nested boundary changes material occupancy:
depth 0 positive, depth 1 negative cavity, depth 2 positive island, and so on.
Every shell sign must match depth; a positive aggregate cannot hide a wrong shell.
Each independent root's signed volume sum must be strictly positive. No faces,
indices, components or orientations are changed by validation.

Source volume signs/material positivity use outward interval certificates, with
full BigRational fallback whenever inconclusive. No epsilon decision is made.
The certificate records exact rational source volume bounds and a strictly positive
material lower bound per root (zero placeholders at non-roots), not fabricated exact
volume values. Final dyadic volume sums are exact. The client verifies forest
metadata and signs; `componentVolumesPositive` is honestly false for valid cavities.
It is no longer treated as the acceptance policy. `runtimeStrong` requires both
unchanged global embedding validation and the new forest contract. The displacement
ceiling remains 1e-4 mm. OBJ/ASCII STL writers, source immutability, stale/cancel,
single-selected-leaf scope and binary-STL refusal remain unchanged.
