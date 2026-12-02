# Exact Boolean service — experimental, no publication

Feature `SCHOLASTICAD_EXACT_GEOMETRY_EXPERIMENT` defaults OFF. Loading the small
client script does not construct a Worker or fetch WASM. No normal Boolean
code calls this service. Existing exact Boolean refusal remains in place.

`build.ps1` builds offline/locked with Rust 1.90.0 from the five clean,
qualified Engineering vendor checkouts; it verifies their Git identities.
Cargo.lock pins registry dependencies. No fixture, auditor or CGAL is compiled
into the library. Engineering source availability is a **build** prerequisite,
not a deployment dependency. Static deployment needs the Worker, the authority
codec and `assets/wasm/scholasticad-hypermesh.wasm` only. Its sole host import
is `env.now` for timings. No filesystem, pthreads, SharedArrayBuffer or server
geometry process.

The client provides `init`, `operand`, `operandFromObject`, `boolean`,
`register`, `setRevision`, `cancel`, `release`, `dispose`. Callers must advance
an operand's revision when its authority **or captured pose** changes.
`operandFromObject` captures the existing Three.js hierarchy's world matrix;
the bridge converts every finite matrix entry to exact binary64 dyadic Real.
Affine positive-determinant transforms only. Stored authority stays local and
unchanged. Result coordinates are in the supplied common world frame; the
canonical result's geometryFrame is identity. Reuse a result with identity
pose, unless explicitly applying another pose. There is no automatic recenter.

All coordinates enter/leave as HYPER-RATIONAL-001 text. The binary ABI's f64
fields contain **pose only**. No source coordinate enters a finite mesh.
Stateless REGISTER validates/imports and returns a canonical record; it is not
a geometric certification. RELEASE acknowledges zero cached authorities.
Cancellation terminates the whole Worker epoch and rejects all in-flight and
queued requests. Kernel cooperation is unavailable. Restart imports canonical
payloads again. A terminated epoch cannot return an accepted result.

Errors fail closed. Empty results return EXACT_BOOLEAN_EMPTY without publication:
the qualified authority schema requires nonempty meshes.
Reflections/nonaffine/singular matrices are unsupported. Memory traps without
an explicit OOM diagnostic remain generic failure, never a fallback mesh.
Large allocation capacity is retained until Worker termination.

No scene, geometry proxy, pivot, History, exporter or 80k policy is invoked.
Controlled publication is implemented separately in ExactBooleanPublication.js;
it does not move scene/History responsibilities into this Worker adapter.

The asset manifest records source revisions, licenses, registry checksums,
toolchain, build flags, imports and asset hashes. Release packaging must retain
upstream notices and the Rust runtime notices. This is not legal clearance.
