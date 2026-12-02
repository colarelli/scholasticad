# SvgMesh3d source and redistribution

The shipped readable Browserify bundle derives from the SugarCAD bundle with SHA-256 `c836a8f65a71e9c33084493915a80f4974a74417c934bcaece8059516da8a9a8`. The inherited module structure and dependency map remain in the file. The ScholastiCAD changes expose contour extraction and allow caller-specific contour sampling and deterministic source order during PSLG repair. The original triangulation, contour APIs and bundled modules are retained.

The preferred editable local JavaScript is present in `bundle.js`. For upstream inputs, use the package tarballs linked below. The package sources match the bundled module bodies after normalizing whitespace and disregarding Browserify wrappers, except for the derived variants documented above. Module 1 contains the app entry, and module 69 is an empty shim. The factory preamble matches browser-pack 6.0.2. The historical npm lockfile and byte-for-byte regeneration are unverified.

| Browserify module | Comparison source | License | Evidence |
| --- | --- | --- | --- |
| 2 | [svg-mesh-3d 1.1.0](https://registry.npmjs.org/svg-mesh-3d/-/svg-mesh-3d-1.1.0.tgz) | MIT | Derived variant |
| 3 | [abs-svg-path 0.1.1](https://registry.npmjs.org/abs-svg-path/-/abs-svg-path-0.1.1.tgz) | MIT | Source match |
| 4, 5 | [adaptive-bezier-curve 1.0.3](https://registry.npmjs.org/adaptive-bezier-curve/-/adaptive-bezier-curve-1.0.3.tgz) | BSD-3-Clause | Source match |
| 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21 | [big-rat 1.0.4](https://registry.npmjs.org/big-rat/-/big-rat-1.0.4.tgz) | MIT | Source match |
| 22 | [binary-search-bounds 2.0.3](https://registry.npmjs.org/binary-search-bounds/-/binary-search-bounds-2.0.3.tgz) | MIT | Source match |
| 23 | [bit-twiddle 1.0.2](https://registry.npmjs.org/bit-twiddle/-/bit-twiddle-1.0.2.tgz) | MIT | Source match |
| 24 | [bn.js 4.11.8](https://registry.npmjs.org/bn.js/-/bn.js-4.11.8.tgz) | MIT | Source match |
| 25 | [bound-points 1.0.0](https://registry.npmjs.org/bound-points/-/bound-points-1.0.0.tgz) | MIT | Source match |
| 26, 27, 28, 29, 30, 31, 32 | [box-intersect 1.0.1](https://registry.npmjs.org/box-intersect/-/box-intersect-1.0.1.tgz) | MIT | Source match |
| 33, 34, 35, 36, 37 | [cdt2d 1.0.0](https://registry.npmjs.org/cdt2d/-/cdt2d-1.0.0.tgz) | MIT | Source match |
| 38, 39 | [clean-pslg 1.1.2](https://registry.npmjs.org/clean-pslg/-/clean-pslg-1.1.2.tgz) | MIT | Derived variant |
| 40 | [double-bits 1.1.1](https://registry.npmjs.org/double-bits/-/double-bits-1.1.1.tgz) | MIT | Source match |
| 41 | [dup 1.0.0](https://registry.npmjs.org/dup/-/dup-1.0.0.tgz) | MIT | Source match |
| 42 | [nextafter 1.0.0](https://registry.npmjs.org/nextafter/-/nextafter-1.0.0.tgz) | MIT | Source match |
| 43 | [normalize-path-scale 2.0.0](https://registry.npmjs.org/normalize-path-scale/-/normalize-path-scale-2.0.0.tgz) | MIT | Source match |
| 44 | [normalize-svg-path 0.1.0](https://registry.npmjs.org/normalize-svg-path/-/normalize-svg-path-0.1.0.tgz) | MIT | Source match |
| 45 | [object-assign 4.1.1](https://registry.npmjs.org/object-assign/-/object-assign-4.1.1.tgz) | MIT | Source match |
| 46 | [parse-svg-path 0.1.2](https://registry.npmjs.org/parse-svg-path/-/parse-svg-path-0.1.2.tgz) | MIT | Source match |
| 47 | [random-float 1.0.0](https://registry.npmjs.org/random-float/-/random-float-1.0.0.tgz) | MIT | Source match |
| 48, 49, 50, 51 | [rat-vec 1.1.1](https://registry.npmjs.org/rat-vec/-/rat-vec-1.1.1.tgz) | MIT | Source match |
| 52 | [robust-in-sphere 1.1.3](https://registry.npmjs.org/robust-in-sphere/-/robust-in-sphere-1.1.3.tgz) | MIT | Source match |
| 53 | [robust-orientation 1.1.3](https://registry.npmjs.org/robust-orientation/-/robust-orientation-1.1.3.tgz) | MIT | Source match |
| 54 | [robust-scale 1.0.2](https://registry.npmjs.org/robust-scale/-/robust-scale-1.0.2.tgz) | MIT | Source match |
| 55 | [robust-segment-intersect 1.0.1](https://registry.npmjs.org/robust-segment-intersect/-/robust-segment-intersect-1.0.1.tgz) | MIT | Source match |
| 56 | [robust-subtract 1.0.0](https://registry.npmjs.org/robust-subtract/-/robust-subtract-1.0.0.tgz) | MIT | Source match |
| 57 | [robust-sum 1.0.0](https://registry.npmjs.org/robust-sum/-/robust-sum-1.0.0.tgz) | MIT | Source match |
| 58, 59, 60 | [simplify-path 1.1.0](https://registry.npmjs.org/simplify-path/-/simplify-path-1.1.0.tgz) | MIT | Source match |
| 61 | [svg-path-contours 2.0.0](https://registry.npmjs.org/svg-path-contours/-/svg-path-contours-2.0.0.tgz) | MIT | Derived variant |
| 62 | [two-product 1.0.2](https://registry.npmjs.org/two-product/-/two-product-1.0.2.tgz) | MIT | Source match |
| 63 | [two-sum 1.0.0](https://registry.npmjs.org/two-sum/-/two-sum-1.0.0.tgz) | MIT | Source match |
| 64 | [typedarray-pool 1.1.0](https://registry.npmjs.org/typedarray-pool/-/typedarray-pool-1.1.0.tgz) | MIT | Source match |
| 65 | [union-find 1.0.2](https://registry.npmjs.org/union-find/-/union-find-1.0.2.tgz) | MIT | Source match |
| 66 | [unlerp 1.0.1](https://registry.npmjs.org/unlerp/-/unlerp-1.0.1.tgz) | MIT | Source match |
| 67 | [vec2-copy 1.0.0](https://registry.npmjs.org/vec2-copy/-/vec2-copy-1.0.0.tgz) | MIT | Source match |
| 68 | [base64-js 1.2.1](https://registry.npmjs.org/base64-js/-/base64-js-1.2.1.tgz) | MIT | Source match |
| 70 | [buffer 5.0.8](https://registry.npmjs.org/buffer/-/buffer-5.0.8.tgz) | MIT | Source match |
| 71 | [ieee754 1.1.8](https://registry.npmjs.org/ieee754/-/ieee754-1.1.8.tgz) | BSD-3-Clause | Source match |

See `THIRD_PARTY_LICENSES.txt` for the license terms and copyright notices. Individual upstream licenses continue to apply to their modules. The MIT status of the Jake Rosoman modules is declared in the corresponding release manifests and their author attribution is retained in the notices.
