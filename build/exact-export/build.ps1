param(
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '../../assets/wasm')
)

$ErrorActionPreference = 'Stop'
if ($env:RUSTFLAGS -or $env:CARGO_ENCODED_RUSTFLAGS) {
    throw 'Clear external Rust flags before building this component.'
}
$manifest = Join-Path $PSScriptRoot 'Cargo.toml'
$target = Join-Path $PSScriptRoot 'target'
cargo +1.90.0 test --locked --lib --manifest-path $manifest --target-dir $target
if ($LASTEXITCODE -ne 0) { throw 'Rust tests failed.' }
cargo +1.90.0 build --locked --release --lib --target wasm32-unknown-unknown --manifest-path $manifest --target-dir $target
if ($LASTEXITCODE -ne 0) { throw 'WASM build failed.' }
New-Item -ItemType Directory -Force $OutputDirectory | Out-Null
$output = Join-Path $OutputDirectory 'scholasticad-exact-export.wasm'
Copy-Item -LiteralPath (Join-Path $target 'wasm32-unknown-unknown/release/scholasticad_local_realizer002.wasm') -Destination $output
Get-FileHash -Algorithm SHA256 -LiteralPath $output
