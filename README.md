<p align="center">
  <img src="img/logo-schad-color.png" width="82" alt="">
</p>
<h1 align="center">ScholastiCAD</h1>
<p align="center"><strong>3D CAD for schools, shaped by classroom practice.</strong></p>
<p align="center">
  English · <a href="README.it.md">Italiano</a> &nbsp; / &nbsp;
  <a href="https://www.scholafabra.com/scholasticad/app/"><strong>Launch ScholastiCAD</strong></a> · <a href="#try-it-in-class">Try it in class</a> · <a href="#run-locally">Run locally</a>
</p>

Use ScholastiCAD to reconstruct a building from a floor plan, design a ruler for a 3D printer or turn a drawing into a bas-relief. As you build, you can check dimensions, explore the maths behind a shape and record your decisions in the **Journal**.

**Open source** · Runs in your browser without an account · Save projects on your device · Interface in 11 languages

![The Mausoleum of Saint Helena in ScholastiCAD, with a section drawing behind the model and the basic solids on the right.](https://www.scholafabra.com/scholasticad/hero-screenshot.png)

## Eight niches. Do you turn 45° or 90°?

The [floor plan of the Mausoleum of Saint Helena](https://www.hi-storia.it/atlas/index.html#materiali) shows eight evenly spaced niches. It’s tempting to divide 360° by eight. But lay one copy of the plan over another and turn the top sheet by 45°. A rectangular niche now sits over a semicircular one.

The next niche is **45°** away. To reach the next niche of the same shape, you need a quarter turn, **90°**.

**How did you work it out?** It’s hard to tell from the finished model why you needed both angles. ScholastiCAD grew out of [Schola Fabra](https://www.scholafabra.com/) workshops to help students share the reasoning behind their designs. With **Isometries**, you can show what changes when you go from eight elements to four. In the **Journal**, you can put your first prediction alongside a view of the model and discuss it with the class.

## Try it in class

1. [Launch ScholastiCAD](https://www.scholafabra.com/scholasticad/app/) and open [anello-nicchia.spj](https://www.hi-storia.it/atlas/classe-disegno/anello-nicchia.spj). Select the box and the rounded roof, then choose **Union**. The resulting solid defines the space you’ll cut out of the wall.
2. With the solid selected, choose **Isometries → Rotation**. Select the **Z axis** and set **Distance from axis** to **74.3 mm**. Look down at the preview as you change **Number of elements** from **8** to **4**. Which positions are now empty?
3. Set **Angular offset** to **45°** to see where the semicircular niches will go. Reset the offset to **0°** and confirm. In the **Journal**, use **Capture screenshot** and leave instructions for another pair to build the second set.

![The rotation preview over the floor plan. One pink solid and three blue copies sit at 90° intervals around the vertical axis.](https://www.scholafabra.com/scholasticad/home-sperimenta-isometria.jpg)

*In this screenshot from the lesson, the floor plan has been added as a background and each solid has been turned 90° about its own axis.*

The [full Hi-Storia lesson](https://www.hi-storia.it/atlas/classe-disegno/) (in Italian) includes project files for each stage and shows how to cut both sets of niches out of the walls.

## What you can do

| In the classroom | In ScholastiCAD |
| --- | --- |
| Build to scale | Use a plan or elevation as a background. Set the dimensions of parametric solids, align them, join them or subtract one from another. |
| Explore geometry | Unfold a prism into its net, highlight the surfaces in a formula or work backwards from an area to find a length. |
| Design an object | Extrude a path, revolve a profile to make a vase or use [Line](docs/linea.md) to build a straight section between two points. |
| Create a pattern | Repeat a shape by translation, rotation or reflection. Use **Blockly** to write a program that generates a shape. |
| Give a drawing depth | Turn [colour regions into a relief](docs/rilievo-a-campiture.md) by assigning a different height to each colour. |
| Record your work | Collect notes, pictures and audio recordings in the **Journal**. Print it or download a blank notebook to fill in by hand. |

Save an **SPJ project** to keep editing the model and its Journal. For 3D printing, export an **STL** or, in the beta, a [3MF file with colours and components](docs/export-3mf.md). The beta also lets you [design arches](docs/archi.md) and compare their profiles.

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
| [`.github/workflows/checks.yml`](.github/workflows/checks.yml) | Automated PHP syntax checks and selected geometry and file integrity tests. |

See the [changelog](CHANGELOG.md) for release notes.

## Contributing and support

Feedback from classrooms, bug reports, translations, documentation and code contributions are welcome.

- Use [GitHub Issues](https://github.com/colarelli/scholasticad/issues) to report bugs or propose improvements. Include the application version, browser, steps to reproduce, and expected and actual behaviour.
- Use a minimal demonstration project for attachments. Do not include personal data or identifiable student work.
- For substantial changes, open an issue to discuss the approach before submitting a pull request.
- When changing modelling or project persistence behaviour, include a regression test where possible.

Teachers and schools interested in classroom trials can also use the [project website](https://www.scholafabra.com/scholasticad/).

## Origins and license

ScholastiCAD builds on **SugarCAD**, originally developed by Alessandro Ferrini (INDIRE). It continues that work within the Schola Fabra educational project.

ScholastiCAD is distributed under the **GNU Affero General Public License, version 3 or later (AGPL-3.0-or-later)**. See the [licence](LICENSE) and [trademark notice](img/TRADEMARKS.md).

For third-party licenses and pending provenance checks, see [Third-party notices](THIRD_PARTY_NOTICES.md).
