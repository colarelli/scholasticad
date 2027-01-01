<p align="center">
  <img src="img/logo-schad-color.png" width="82" alt="">
</p>
<h1 align="center">ScholastiCAD</h1>
<p align="center"><strong>3D CAD for schools, shaped by classroom practice.</strong></p>
<p align="center">
  English · <a href="README.it.md">Italiano</a> &nbsp; / &nbsp;
  <a href="https://www.scholafabra.com/scholasticad/app/"><strong>Launch ScholastiCAD</strong></a> · <a href="#tools-and-sections">Tools and sections</a> · <a href="#run-locally">Run locally</a>
</p>

Use ScholastiCAD to reconstruct a building from a floor plan, design a ruler for a 3D printer or turn a drawing into a bas-relief. As you build, you can check dimensions, explore the maths behind a shape and record your decisions in the **Journal**.

**Open source** · Runs in your browser without an account · Save projects on your device · Interface in 11 languages

![The Mausoleum of Saint Helena in ScholastiCAD, with a section drawing behind the model and the basic solids on the right.](https://www.scholafabra.com/scholasticad/hero-screenshot.png)

## Why ScholastiCAD exists

ScholastiCAD grew out of [Schola Fabra](https://www.scholafabra.com/) workshops. In a classroom, the finished model tells only part of the story. What did students measure? How did they spot a symmetry? What did they change after the first print?

That’s why geometry tools and the Journal share the same workspace as the drawing tools. Students can connect a formula to the surface it describes, compare two designs and keep a record of their decisions with the model.

## Tools and sections

On the **workplane**, you can use a plan or elevation as a background, set dimensions in millimetres and inspect the model from different angles. Align solids, join them, split them or subtract one from another to cut a hole or recess.

| Sidebar section | What you can do |
| --- | --- |
| **Basic solids** | Build with cubes, cylinders, prisms and other parametric solids. Edit their dimensions in the properties panel or import a 3D model. |
| **Mathematics** | Create patterns and symmetries using translations, rotations and reflections. Program a shape using Blockly blocks. |
| **Art and Architecture** | Use [Arches](docs/archi.md) (beta) to adjust the span and rise of an arch and compare its profile with examples from the architectural catalogue. |
| **Drawing** | Draw freehand, extrude a path, revolve a profile to make a solid or connect two points with [Line](docs/linea.md). Use [Hi-Storia](docs/hi-storia.md) to cut room for an electronic board, a breadboard and their wires into a model. |
| **Text** | Create 3D lettering with Latin, Bengali, Arabic and Chinese characters. |
| **Ready-made shapes** | Customise stars and hearts or design measuring tools such as rulers and set squares. |
| **Image to bas-relief** | Assign different heights to the colour regions of an image to [create a relief](docs/rilievo-a-campiture.md). |

### Geometry, the Journal and pair work

Explore how lengths, areas and volumes relate in the **properties panel**. For example, unfold a prism into its net or highlight the faces that make up the lateral surface of a pyramid.

The **Journal** collects notes, model views and audio recordings. Print it or download a blank notebook to fill in by hand. Use **Pair work** to take turns at one computer and leave instructions for the next person.

### Saving and 3D printing

Save an **SPJ project** to reopen the editable model and its Journal. For 3D printing, export an **STL** or, in the beta, a [3MF file with colours and components](docs/export-3mf.md). Use [Before printing](docs/prima-di-stampare.md) to see how many separate pieces will come out, which parts are too thin or left in mid-air, and where supports will probably be needed.

## Four principles behind ScholastiCAD

Classroom activities guide the development of [ScholastiCAD](https://www.scholafabra.com/scholasticad/) in four directions. The linked essays are in Italian.

- **[Local and open](https://www.scholafabra.com/scholasticad/vicino.html)** — Schools can run the software locally. Students and teachers choose where to keep their files.
- **[Working together](https://www.scholafabra.com/scholasticad/aggregativo.html)** — Two students at one computer can take turns as Guide and Reviewer and leave each other notes in the Journal.
- **[Across media](https://www.scholafabra.com/scholasticad/transmediale.html)** — Start with paper and a ruler, build a digital model, then take the printed part back to the bench to measure it.
- **[Teaching and learning](https://www.scholafabra.com/scholasticad/didattico.html)** — How long is the edge of a cube with a volume of 1,000 mm³? Enter the volume and follow the calculation before applying the new dimension.

## Run locally

You’ll need Git, PHP on the command line and a desktop browser with WebGL support.

```sh
git clone https://github.com/colarelli/scholasticad.git
cd scholasticad
php -S 127.0.0.1:8000 -t .
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) in your browser.

The CAD libraries are included in the repository. The local PHP server is sufficient for core modelling, the journal, and opening and saving local projects. Sharing projects through links requires a separately configured service.

Use the PHP development server for local work only.

<details>
<summary>Optional AI depth estimation lab (alpha)</summary>

The lab runs locally and in the beta. With Python 3.11 or later and curl installed, run the following command from the repository root.

```sh
python labs/depth-relief/install-assets.py
```

Open **Image to bas-relief → Estimated depth (AI)**. The model runs on your device. Import the resulting STL file into the CAD workspace.

See the [depth relief lab documentation](labs/depth-relief/README.md) for details.

</details>

## Development

ScholastiCAD uses Three.js for 3D graphics, AngularJS for the interface and Blockly for visual programming. PHP serves the application.

| Path | Contents |
| --- | --- |
| [`js/`](js/) | Modelling tools, user interface and translations. |
| [`build/`](build/) | Sources and scripts for compiled components. |
| [`tests/`](tests/) | Regression tests. |
| [`labs/depth-relief/`](labs/depth-relief/) | Experimental AI depth estimation lab. |
| [`docs/`](docs/) | Documentation and project media. |
| [`.github/workflows/checks.yml`](.github/workflows/checks.yml) | Automated PHP syntax checks and every test that needs no browser. |

See the [changelog](CHANGELOG.md) for release notes. [Versioni e rilasci](docs/versioni.md) (in Italian) explains what each version number means and how a release is prepared.

## Contributing and support

Feedback from classrooms, bug reports, translations, documentation and code contributions are welcome.

- Use [GitHub Issues](https://github.com/colarelli/scholasticad/issues) to report bugs or propose improvements. Include the application version, browser, steps to reproduce, and expected and actual behaviour.
- Use a minimal demonstration project for attachments. Do not include personal data or identifiable student work.
- For substantial changes, open an issue to discuss the approach before submitting a pull request.
- When changing modelling or project persistence behaviour, include a regression test where possible.

Teachers and schools interested in classroom trials can also use the [project website](https://www.scholafabra.com/scholasticad/).

## Credits and acknowledgements

ScholastiCAD builds on **SugarCAD**, originally developed by Alessandro Ferrini (INDIRE). It continues that work within the Schola Fabra educational project.

We thank **Oriana Persico**, **HER She Loves Data**, **Agnese Romano** and teachers **Paolo Carsetti** and **Riccardo Massimi** for their feedback and suggestions during the workshops.

Special thanks to the students of **IC Simonetta Salacone** in Rome and their families.

We also used AI tools to develop ScholastiCAD, including **Codex**, **Claude** and locally run models from **Qwen** and **Mistral**.

## Licence

ScholastiCAD is distributed under the **GNU Affero General Public License, version 3 or later (AGPL-3.0-or-later)**. See the [licence](LICENSE) and [trademark notice](img/TRADEMARKS.md).

For third-party licenses and pending provenance checks, see [Third-party notices](THIRD_PARTY_NOTICES.md).
