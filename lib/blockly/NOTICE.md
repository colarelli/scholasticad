# Blockly distribution provenance

The core and blocks in `lib/blockly/` and the JavaScript generator in `lib/pxt-blockly/` match the filenames and implementation families in the SugarCAD snapshot. The core and blocks are near copies of the [Microsoft PXT Blockly 2.0.3 distribution](https://registry.npmjs.org/pxt-blockly/-/pxt-blockly-2.0.3.tgz), with differences in the generated XML/UI and block behavior. The original Google Blockly work and MIT material identify Apache-2.0 in the retained headers. Microsoft’s MakeCode fork supplies its MIT license. The `MIT` in the embedded Massachusetts Institute of Technology copyright names the institution. It does not designate a license.

SugarCAD supplies the editable project block definitions, transformations and geometry generators. Files changed in ScholastiCAD include `shapes.js`, `transformations.js`, `utilitiesSugarcad.js`, and `blockly/generators/javascript/sugarcad.js`. The PXT cursor `handdelete.cur` matches the 2.0.3 package. The local sprites and shape/help GIFs match the established SugarCAD copies where present. The retract image is at a later path in the local snapshot.

Source families and tools are available from [Microsoft MakeCode Blockly](https://github.com/microsoft/pxt-blockly), including the fork build scripts, and [the historical Google Blockly distribution](https://github.com/google/blockly/tree/3.20200924.0). The downloaded PXT Blockly v2.0.3 source archive includes the producer scripts and editable JavaScript generator, and its generated JavaScript generator matches the shipped generator byte for byte. The npm metadata gives gitHead 9e81047b2ba8c7b7a0a50ec540cb663b96512e96. The unchanged SugarCAD core and blocks differ from the PXT artifacts; their editable SugarCAD delta has not been recovered. The legacy SugarCAD sprite differed from the PXT sprite. It was replaced with the original 96 × 124 PXT Blockly v2.0.3 sprite at the same path. See source-inputs.json for the acquisitions and THIRD-PARTY-NOTICES-PXT.txt for upstream notices. The English, Greek, Slovenian and Portuguese compatibility packs now use the MIT-licensed messages in pxt-blockly 2.0.3. ScholastiCAD supplies three missing atan2 entries in each language. The earlier messages attributed to UIFlow were removed.

The existing Blockly runtime, translations and media remain in use.


## Contributors and source correspondence

- Google Blockly provides the original editor and standard blocks. Its code remains covered by Apache-2.0.
- Microsoft PXT Blockly provides the MakeCode fork and its generator. Microsoft contributions are covered by MIT; preserve the upstream third-party notices and original copyrights in the artifacts.
- Alessandro Ferrini and INDIRE are credited for the SugarCAD CAD integration and local Blockly customizations. SugarCAD's application contribution is distributed under the AGPL grant described in the application source. That grant does not change the license of externally sourced components.
- ScholastiCAD maintains the later edits to the project block definitions, transformations, geometry generators, font compatibility and localization. These application changes use the project AGPL grant.

The installed compressed core and standard blocks are byte-identical to their SugarCAD counterparts. Relative to the PXT 2.0.3 npm artifacts, line-ending-normalized diffs change 146 removed and 126 added lines in the core across 16 hunks, and 42 removed and 38 added lines in the blocks across 2 hunks. A generated line can contain several statements. The measurements do not identify authorship or establish the number of source changes. The generator is an exact byte match to the archive and has editable sources there. The exact editable SugarCAD delta for core and blocks has not been recovered. Upstream source availability and a compressed diff do not establish corresponding source for that delta.

## Distribution conditions for the preserved runtime

Google Blockly Apache-2.0 section 4 allows distribution in source or object form subject to the license, applicable notices and prominent identification of modified files. Microsoft PXT's MIT grant requires retention of its copyright and permission notice. Neither grant itself requires publication of the build source. Both upstream texts and the PXT third-party notices accompany this distribution.

For the legacy SugarCAD application contribution as distributed under the project AGPL grant, AGPL section 1 defines source as the preferred form for modification. Corresponding Source includes the implementation and scripts needed to generate the covered object code. Section 6 governs conveying object code and section 6(d) describes network distribution with equivalent source access. Section 13 separately concerns users interacting remotely with a modified version. The source question for a first GitHub distribution arises under sections 1 and 6, independently of any assessment of the existing installations.

The two files still lacking verified source correspondence are `lib/blockly/blockly_compressed.js` and `lib/blockly/blocks_compressed.js`. They identify themselves as generated with build.py and match the historical SugarCAD copies byte for byte. The PXT source archive supplies the base and generator but does not account for all deviations in those two generated files. The archive and the trial reconstruction do not establish the upstream authorship or per-file licensing of every deviation. If the deltas are SugarCAD application changes distributed under AGPL, the missing material is their preferred editable form and any changed build settings/scripts needed to generate the covered artifacts. A recovered implementation from another upstream revision could close individual deviations if its grant and correspondence are established.

The later ScholastiCAD changes are available as editable JavaScript in the repo, including CAD integration, block definitions, generators, the worker, localization and text compatibility. The Git history for the two compressed files records baseline/import revisions and no later runtime delta. These two generated bundles and the exact-match PXT JavaScript generator remain unchanged. The historic Blockly help GIFs also retain a separate media provenance question. A copy found in the SugarCAD distribution establishes origin, without independently identifying its rights holder.

Ways to retain the exact runtime include obtaining the original source delta and build inputs from SugarCAD's maintainers, identifying a matching licensed source fork, or validating a complete editable reconstruction against the existing runtime and demonstrating how it corresponds to the shipped code. Byte-identical output is useful evidence but it is not the stated AGPL test. A separate written grant expressly covering redistribution of the inherited deltas as shipped could be evaluated if it comes from the relevant rights holders and is compatible with the project's obligations. The associated artwork rights need independent evidence. The Engineering trial reconstructs only three behaviors and is preserved separately from the application.


## Local review snapshot

The original editable source for some inherited SugarCAD customizations was not recovered. The verified PXT source archive, including its build scripts, accompanies the snapshot at `build/blockly/pxt-blockly-v2.0.3-source.zip`. Its SHA-256 is listed in `source-inputs.json`. This inclusion and the available ScholastiCAD sources do not discharge any applicable AGPL corresponding-source obligation for the missing SugarCAD delta. Legal review and any request to INDIRE are separate from technical preparation.

The legacy GIFs were compared individually. The comparison establishes provenance for 18 files. It does not supply a redistribution grant or identify an independent rights holder for the original artwork. The following media hold remains separate from the source hold.

| File | Comparison | SHA-256 |
| --- | --- | --- |
| `cilindro.gif` | Byte-identical with archived SugarCAD asset | `1b1c49ff15ff2e6e9ba12937c22190333df5ae2d6b066e6558fa8a30a5b788be` |
| `cono.gif` | Byte-identical with archived SugarCAD asset | `db173b11fb1ba58a72a03124ba64e1f5b00737e217a304e41382826ea4ea1a22` |
| `cubo.gif` | Byte-identical with archived SugarCAD asset | `04e2cca762574653201865cced4cd90ddb79ccae383df26f451a918a4359ba87` |
| `cuore.gif` | Byte-identical with archived SugarCAD asset | `bf5a2c9a67ec98dae141aea49b275b11763abee7679d0e286460eb97e2fa162c` |
| `dodecaedro.gif` | Byte-identical with archived SugarCAD asset | `7a10accfb3df27a2192363dd847147b1baffff01edcfe88ec1dae3d2564d0e23` |
| `expand.gif` | Byte-identical with archived SugarCAD asset | `fd4d3d478b1f2fd15d932f59a9b8507802219bfe35e2fa86a46276c8b78fb47a` |
| `icosaedro.gif` | Byte-identical with archived SugarCAD asset | `b85b28a240d51dc9b48a4dd07bf231c9b52d2e77a6528fcb69df02c36a47454f` |
| `ottaedro.gif` | Byte-identical with archived SugarCAD asset | `11db592aeef2b15c6b9de2227af006739757f03e6ba9123357ef304450629f87` |
| `piramide.gif` | Byte-identical with archived SugarCAD asset | `95c82e6adb083ff63be1b13f6140ba12e5268847c2a01542d4fe127fdfec5c12` |
| `retract.gif` | No matching asset in the archived SugarCAD directory; present in ScholastiCAD baseline | `d6aeadcc0b11a70a6e6c47620f263bd2bb105d326aa99f7ae16fddb24348561a` |
| `semisfera.gif` | Byte-identical with archived SugarCAD asset | `c5c270c4a944e38df50dce93a2bf2034340ba2a8763c55667378a0b3d2225bdc` |
| `sfera.gif` | Byte-identical with archived SugarCAD asset | `8f3a335aafd27e9f8ec6cafa1e25497c0377d3e66b58806edb07cd2a06fe69ac` |
| `stella.gif` | Byte-identical with archived SugarCAD asset | `96d0b9e1db0c27449f50f0b0e801d37fe4a8434b09393c417f323aa5d0d403fe` |
| `testo.gif` | Byte-identical with archived SugarCAD asset | `ab98fef4c20ebd7f4447944ffc321ca403ad0faf4ee100eb8d667dd4c88f578f` |
| `tetraedro.gif` | Byte-identical with archived SugarCAD asset | `e90396e37c75458e04c1d89f3644a7f6ede8c918a235c86b6de5229b8d22d117` |
| `tetto.gif` | Byte-identical with archived SugarCAD asset | `7c6d80e415d88e78ee3a6fedb765dfbf774059d2036d15fdbfde95647922353e` |
| `tettoarrotondato.gif` | Byte-identical with archived SugarCAD asset | `8865cebb080d91ccfbf267949b9d3a86a5d34c662442af6ead0e62329b7fbc9b` |
| `toro.gif` | Byte-identical with archived SugarCAD asset | `af5b0365b61631c19669f3c29521235297334b10b773ec8eef520deb00397453` |
| `tubo.gif` | Byte-identical with archived SugarCAD asset | `1e1b98fe31b04b82b633c4b6f5f4d4d06148de356b3a349db57e01e82ea87251` |

The 19 historic GIFs listed above were retired from the publication snapshot. The baseline location of retract.gif does not establish original authorship, so it was replaced with an original chevron alongside expand.svg. The shape help images use the existing original ScholastiCAD drawings. Existing block fields, click handlers and expansion state are preserved. The corresponding-source hold still applies to the two unchanged SugarCAD Blockly bundles.
