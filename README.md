# PHerc. 0846B

[Explore the full CT reconstruction](https://daviddemeij.github.io/pherc0846b-unrolled/) · [Page 1 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=1) · [Page 2 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=2)

This experimental virtual unrolling follows the surface of a carbonised papyrus from Herculaneum. It combines four offset WSM v3 grids across the full masked volume. Local adjustments to the flat map reduce stretch.

Drag to pan and pinch or scroll to zoom. Click the overview strip for a long jump. **A** opens the section atlas, **←** and **→** move between sections, and **F** fits the current section. The link button copies the location, zoom and display mode.

| Key | Display | What it shows |
| --- | --- | --- |
| 1 | CT scan | All sampled surface intensities |
| 2 | Core only | The main surface, excluding tentative recoveries |
| 3 | Recovery | The same CT with recovered overlaps highlighted in amber |

## Reading the map

The 50 sections divide a continuous coordinate system into equal widths for navigation. Their number has no physical significance. The two page shortcuts are approximate. Links with pixel coordinates from the previous reconstruction open the starting view because the surface has changed.

Dark gaps include damage, missing CT and regions where the surface could not be resolved. A continuous-looking patch can still jump between layers. Overlap recovery adds about 7.9 million tentative samples to the 70.2 million core samples. The extent of the map includes empty space and cannot be used to measure papyrus length.

## Method and data

- **Scan** — PHerc0846B, volume 20250804142305, masked L0, 9.362 µm voxels, global ZYX.
- **Surface** — [WSM v3](https://github.com/ScrollPrize/villa), EMA checkpoint SHA-256 `f4a8747c12cf499ead3cb25ece58ee812b20f88eb102768046b8b601c720e0d9`. We combined predictions from four shifted grids, flattened the surface and adjusted local spacing using geometry alone.
- **Display** — The 101,329 × 1,804 map has a nominal pitch of 74.896 µm per pixel. CT intensity averages five samples along the surface normal at −2.8, −1.4, 0, 1.4 and 2.8 scan voxels. Both display axes are reversed from the sampling frame. The grayscale window runs from 28 to 166.
- **Tiles** — Lossless WebP stores the core and recovered intensities in separate stacked grayscale planes. Zero indicates absent support. Reduced levels include coverage for each plane. The index lists nonempty tiles by column × 10 + row.

Related work includes [WSM v3 window comparisons](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/) and [trace review](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/).

## Attribution

Derived from Giorgio Angelotti et al., [Vesuvius Challenge – CT Scans of Herculaneum Papyri](https://scrollprize.org/data), Vesuvius Challenge and EduceLab. The CT-derived imagery is shared under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Changes include surface estimation, virtual unrolling, resampling, contrast adjustment and tiling. WSM v3 comes from the Vesuvius Challenge team.

The viewer is static. Serve this directory over HTTP to run it locally.
