# ScholastiCAD

**Open-source, browser-based 3D CAD for education.**

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-blue)](LICENSE)

English · [Italiano](README.it.md)

ScholastiCAD is a 3D modelling environment designed for schools. It brings together geometry, visual programming and digital fabrication, helping students not only build models but also explore, explain and document how they are constructed.

Developed within [Schola Fabra](https://www.scholafabra.com/), the project grows out of real classroom practice. Its core modelling workflow runs in the browser, without mandatory accounts or cloud storage.

**[Launch ScholastiCAD](https://www.scholafabra.com/scholasticad/app/)** · [Project website](https://www.scholafabra.com/scholasticad/) · [Run locally](#run-locally)

![ScholastiCAD workspace showing a cube, a sphere and a cylinder on the 3D grid](docs/media/scholasticad-viewport.png)

## Features

| Area | Capabilities |
| --- | --- |
| 3D modelling | Parametric solids, dimension editing and Boolean operations. |
| Geometry | Alignment, translations, rotations and reflections. |
| Shape construction | Freehand drawing, path extrusion and solids of revolution. |
| Computational thinking | Visual programming with Blockly. |
| Image-based modelling | [Relief from colour regions](docs/rilievo-a-campiture.md) and an experimental AI-based depth lab. |
| Learning documentation | An integrated journal for recording reasoning and model views. |
| Project files and fabrication | Save and reopen SPJ project files; export STL files for 3D printing and [3MF files in beta](docs/export-3mf.md). |
| Local use | Work with local project files without a mandatory account or cloud service. |
| Internationalisation | User interface available in 11 languages. |

## Designed for learning

ScholastiCAD is intended for teachers, students, makers and educational laboratories. Rather than treating education as a simplified version of professional CAD, the project uses classroom activities as a starting point for software design.

Four principles guide its development:

- **Local and open:** give users control over their files and the software they use.
- **Collaborative:** explore ways to support peer feedback, shared construction and group work.
- **Beyond the screen:** connect digital modelling with paper drawings, physical measurements, objects and fabrication.
- **Education first:** design tools around learning activities, mathematical concepts and classroom needs.

These are design directions, not a claim that every planned capability is already implemented. Read more on the [project website](https://www.scholafabra.com/scholasticad/) (Italian).

### Try a classroom activity

**Equal volume, different shapes.** Construct a cube and a cylinder with the same volume. Adjust their dimensions, record the formulas and reasoning in the journal, and attach a model view. Save the SPJ project or export an STL file for fabrication.

For a longer, real-world project, see the [Mausoleum of Saint Helena modelling activity](https://www.hi-storia.it/atlas/classe-disegno/) (Italian), which uses plans and elevations to reconstruct a historical building.

## Run locally

### Requirements

- Git, to clone the repository.
- PHP available from the command line.
- A desktop browser with WebGL support.

### Quick start

```sh
git clone https://github.com/colarelli/scholasticad.git
cd scholasticad
php -S 127.0.0.1:8000 -t .
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in your browser.

The CAD libraries are included in the repository. The local PHP server is sufficient for core modelling, the journal, and opening and saving local projects. Sharing projects through links requires a separately configured service.

The PHP development server is intended for local development, not public production hosting.

### Experimental lab: AI depth estimation

The depth estimation lab is an optional alpha feature. Prepare its assets from the repository root:

```sh
python labs/depth-relief/install-assets.py
```

Open the AI depth estimation tool in the image-to-relief section of the application. Inference runs on the device; the lab exports an STL file that can be imported into the CAD workspace.

See the [depth relief lab documentation](labs/depth-relief/README.md) for details.

## Development

The application uses a browser-based JavaScript stack with Three.js, AngularJS and Blockly, alongside PHP for serving the application.

| Path | Contents |
| --- | --- |
| [`js/`](js/) | Modelling tools, user interface and translations. |
| [`build/`](build/) | Sources and scripts for compiled components. |
| [`tests/`](tests/) | Regression tests. |
| [`labs/depth-relief/`](labs/depth-relief/) | Experimental AI depth estimation lab. |
| [`docs/`](docs/) | Documentation and project media. |
| [`.github/workflows/checks.yml`](.github/workflows/checks.yml) | Automated PHP syntax checks and selected geometry and file integrity tests. |

See the [checks workflow](.github/workflows/checks.yml) for the commands used by continuous integration.

## Contributing and support

Feedback from classrooms, bug reports, translations, documentation and code contributions are welcome.

- Use [GitHub Issues](https://github.com/colarelli/scholasticad/issues) to report bugs or propose improvements. Include the application version, browser, steps to reproduce, and expected and actual behaviour.
- Use a minimal demonstration project for attachments. Do not include personal data or identifiable student work.
- For substantial changes, open an issue to discuss the approach before submitting a pull request.
- When changing modelling or project persistence behaviour, include a regression test where possible.

Teachers and schools interested in classroom trials can also use the [project website](https://www.scholafabra.com/scholasticad/).

## Origins and license

ScholastiCAD builds on **SugarCAD**, originally developed by Alessandro Ferrini (INDIRE). It continues that work within the Schola Fabra educational project.

ScholastiCAD is distributed under the **GNU Affero General Public License, version 3 or later (AGPL-3.0-or-later)**. See [LICENSE](LICENSE).

For third-party licenses and pending provenance checks, see [Third-party notices](THIRD_PARTY_NOTICES.md).
