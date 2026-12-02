# SCHEMATIC export provenance

The editable export integration in `js/export-controllers.js` descends from [the SugarCAD controller served by INDIRE](https://3d.indire.it/sugarcad/js/export-controllers.js). The controller retains Alessandro Ferrini’s 2017 INDIRE copyright and its AGPL-3.0-or-later grant. The three scripts below also match their current INDIRE-distributed files and the local SugarCAD snapshot, byte for byte. Their external portions retain their own licenses.

- `schematic.js` is a readable Browserify bundle. Module 1 exposes the writer. Module 3 derives from [Will Franzen’s minecraft-schematic 0.0.1](https://registry.npmjs.org/minecraft-schematic/-/minecraft-schematic-0.0.1.tgz), whose release manifest and repository README grant MIT. The local variant adds schema fields and a writer method. Module 2 matches prismarine-nbt 0.0.1, including Sijmen Mulder’s public-domain dedication with an unconditional fallback grant. Module 6 is an empty shim.
- `nbt.js` is a browser variant of Sijmen Mulder’s NBT.js. The standalone script and the public-domain release have the same parser and serializer lineage. The compared 0.7.0 release has formatting, compatibility and implementation differences. The exact predecessor of the INDIRE variant remains unidentified.
- `minecraftCharacter.js` differs from [the same author’s copy in the AR.js demo](https://raw.githubusercontent.com/jeromeetienne/AR.js/master/aframe/demos/demo-minecraft-launch-demo/vendor/threex.minecraft/threex.minecraft.js) only in the base URL. The AR.js distribution includes Jerome Etienne’s MIT license. The preview’s referenced Agentsmith texture is absent from the source distribution. No skin file was added.

The table gives comparison releases for the Browserify preamble and payloads, with module IDs from the shipped file. Source comparison disregards whitespace and the generated wrapper where applicable. These releases identify the covered code and notices. A historical lockfile for the original bundle has not been recovered.

| Module | Original package | Comparison release | License |
| --- | --- | --- | --- |
| preamble | browser-pack | 6.0.2 | MIT |
| 4 | assert | 1.4.1 | MIT |
| 5 | base64-js | 1.2.1 | MIT |
| 7–8 | browserify-zlib | 0.2.0 | MIT |
| 9 | buffer | 5.0.8 | MIT |
| 10 | core-util-is | 1.0.2 | MIT |
| 11 | events | 1.1.1 | MIT |
| 12 | ieee754 | 1.1.8 | BSD-3-Clause |
| 13, 46 | inherits | 2.0.3 | ISC |
| 14 | is-buffer | 1.1.6 | MIT |
| 15 | isarray | 1.0.0 | MIT |
| 16–26 | pako | 1.0.6 | (MIT AND Zlib) |
| 27 | process-nextick-args | 1.0.7 | MIT |
| 28 | process | 0.11.10 | MIT |
| 29–41 | readable-stream | 2.3.3 | MIT |
| 42 | safe-buffer | 5.1.1 | MIT |
| 43 | stream-browserify | 2.0.1 | MIT |
| 44 | string_decoder | 1.0.3 | MIT |
| 45 | util-deprecate | 1.0.2 | MIT |
| 47–48 | util | 0.10.3 | MIT |

The original notices embedded in the bundle remain in place. The complete accompanying texts are in `THIRD_PARTY_LICENSES.txt`.

## SugarCAD file hashes

| File | SHA-256 |
| --- | --- |
| schematic.js | `46df1fce35070ce7eb4a6fcff0c72dce73f46d7907d71824e26195f22715a6ec` |
| nbt.js | `dd07ee110e241f2da7fa50983f22a3c56a11e69b86e4c584b43b877f568b3115` |
| minecraftCharacter.js | `bf4a9a3ac5ecb557f426faa2048717c558d2fed69f264e35a42e495da14bc1d4` |
