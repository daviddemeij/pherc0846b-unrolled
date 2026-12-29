# PHerc. 0846B

[Explore the full CT reconstruction](https://daviddemeij.github.io/pherc0846b-unrolled/) · [Page 1 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=1) · [Page 2 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=2)

This experimental virtual unrolling follows the surface of a carbonised papyrus from Herculaneum. It combines four offset WSM v3 grids across the full masked volume. Local adjustments to the flat map reduce stretch.

Drag to pan and pinch or scroll to zoom. Click the overview strip for a long jump. **A** opens the section atlas, **←** and **→** move between sections, and **F** fits the current section. The link button copies the location, zoom and visible layers.

## Letter traces

Toggle **Letter traces** or press **T**. [Page 1 with traces](https://daviddemeij.github.io/pherc0846b-unrolled/#page=1&traces=1) and [Page 2 with traces](https://daviddemeij.github.io/pherc0846b-unrolled/#page=2&traces=1) open directly on the two annotated areas.

The amber lines come from David de Meij’s [published 846B hand traces](https://github.com/daviddemeij/pherc0846b-wsmv3-herculabels/tree/f54de0e10735abb5636a76ba9448cf7971ba90ef), distributed in [HercuLabels](https://huggingface.co/datasets/Dreamskid/herculabels/tree/8f8221d74b39f2405fd04a05743ab15ecfac02bc/3d/9.36um/PHerc0846B/pherc0846b_wsmv3_hand) under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The original pages build on work by Brian Koenders. This layer only transfers existing annotations.

We projected each point in the original scan onto local surface patches and applied the same flattening correction as the CT. We excluded ambiguous matches, distances above four scan voxels and jumps across gaps. Of 606 source polylines, 475 transferred in full and 76 in part. The other 55 were omitted. The resulting overlay contains 30,078 of 32,749 source points. A letter can have several polylines. A close match in 3D cannot rule out every layer switch.

## Reading the map

The 50 sections divide a continuous coordinate system into equal widths for navigation. Their number has no physical significance. The two page shortcuts are approximate. Links with pixel coordinates from the previous reconstruction open the starting view because the surface has changed.

Dark gaps include damage, missing CT and regions where the surface could not be resolved. A continuous-looking patch can still jump between layers. Overlap recovery adds about 7.9 million tentative samples to the 70.2 million core samples. The extent of the map includes empty space and cannot be used to measure papyrus length.

## Method and data

- **Scan** — PHerc0846B, volume 20250804142305, masked L0, 9.362 µm voxels, global ZYX.
- **Surface** — [WSM v3](https://github.com/ScrollPrize/villa), EMA checkpoint SHA-256 `f4a8747c12cf499ead3cb25ece58ee812b20f88eb102768046b8b601c720e0d9`. We combined predictions from four shifted grids, flattened the surface and adjusted local spacing using geometry alone.
- **Display** — The 101,329 × 1,804 map has a nominal pitch of 74.896 µm per pixel. CT intensity averages five samples along the surface normal at −2.8, −1.4, 0, 1.4 and 2.8 scan voxels. The display keeps increasing U to the right and places high scan Z at the top. The viewer reverses tile X to match both published pages. The grayscale window runs from 28 to 166.
- **Tiles** — Lossless WebP stores the core and recovered intensities in separate stacked grayscale planes. Zero indicates absent support. Reduced levels include coverage for each plane. The index lists nonempty tiles by column × 10 + row.

Related work includes [WSM v3 window comparisons](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/) and [trace review](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/).

## Attribution

Derived from Giorgio Angelotti et al., [Vesuvius Challenge – CT Scans of Herculaneum Papyri](https://scrollprize.org/data), Vesuvius Challenge and EduceLab. The CT-derived imagery is shared under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Changes include surface estimation, virtual unrolling, resampling, contrast adjustment and tiling. WSM v3 comes from the Vesuvius Challenge team.

The viewer is static. Serve this directory over HTTP to run it locally.
