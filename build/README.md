# Exact geometry WASM builds

The checkout contains the adapter for Hypermesh, the Exact Export realizer, Cargo lockfiles and the pinned Hypermesh dependency sources under `exact-boolean/vendor/`. `exact-boolean/vendor-sources.json` records upstream revisions and SHA-256 values for the exact text inputs after normalizing CRLF to LF. License files are retained alongside each crate.

From the application root, with [Rustup](https://rustup.rs/) and PowerShell installed:

```powershell
rustup toolchain install 1.90.0
rustup target add wasm32-unknown-unknown --toolchain 1.90.0
./build/exact-boolean/build.ps1 -OutputDirectory ./wasm-check
./build/exact-export/build.ps1 -OutputDirectory ./wasm-check
```

Cargo fetches the registry crates listed in the lockfiles when absent from the user's cache. The scripts run Rust library tests before producing the WASM modules. A Rust host linker is necessary for the native tests, such as Visual Studio C++ Build Tools on Windows. The explicit output directory keeps the shipped modules and their manifests available for comparison. The default output writes to `assets/wasm/`.

A clean crate-cache build used Rust 1.90.0 and produced binaries different from the shipped artifacts. The sampled ABI operations and mesh/validation results matched. The release binaries and their manifests still identify the artifacts shipped with 2.4.2. Any distribution of rebuilt binaries needs a matching artifact record and release qualification.
