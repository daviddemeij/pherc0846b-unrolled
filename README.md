# PHerc. 0846B

[Explore the full CT reconstruction](https://daviddemeij.github.io/pherc0846b-unrolled/) · [Page 1 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=1) · [Page 2 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=2)

**[Download the reconstruction](https://github.com/daviddemeij/pherc0846b-unrolled/releases/tag/846b-20261229)** · [Page 1 sample, 2.43 MB](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/example-page1.npz) · [File formats and crop tool](DOWNLOADS.md)

This experimental virtual unrolling follows the surface of a carbonised papyrus from Herculaneum. It combines four offset WSM v3 grids across the full masked volume. Local adjustments to the flat map reduce stretch.

Drag to pan and pinch or scroll to zoom. Click the overview strip for a long jump. **A** opens the section atlas, **←** and **→** move between sections, and **F** fits the current section. The link button copies the location, zoom and display mode.

**Ink detection** (<kbd>I</kbd>) and **Letter traces** (<kbd>T</kbd>) toggle independently. Start with both off to see CT alone. The shortcut keys **1**, **2** and **3** select CT, the Reader V5 overlay and the linear prediction respectively.

The overlay darkens the CT with a linear ramp between probability bytes 74 and 157 at 90% maximum opacity. The **Probability** setting bypasses the ramp, with 0% black and 100% white. Predictions can contain false positives.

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
- **CT display** — The 101,329 × 1,804 map has a nominal pitch of 74.896 µm per pixel. CT intensity averages five samples along the surface normal at −2.8, −1.4, 0, 1.4 and 2.8 scan voxels. The display keeps increasing U to the right and places high scan Z at the top. The viewer reverses tile X to match both published pages. The grayscale window runs from 28 to 166.
- **Close-up CT** — Zooming in streams 28.086 µm pixels, computed from 3 × 3 scan samples in the central plane on the same corrected surface. We keep pixels with at least five supported samples and compensate for the missing samples after integer averaging. The 270,211 × 4,811 image includes one voxel of padding along two edges. The viewer accounts for this offset. The close-up index lists tiles by column × 16 + row. The CT overview averages five depths, so the two scales can differ slightly in contrast.
- **CT tiles** — Lossless WebP stores the core and recovered intensities in separate stacked grayscale planes. Zero indicates absent support. Reduced levels include coverage for each plane. The index lists nonempty tiles by column × 10 + row.
- **Reader V5** — [DomRusso2/reader-v5](https://github.com/DomRusso2/reader-v5/tree/6b9b3d21120c688786dc6e27746963b84d508aae), checkpoint SHA-256 `f0b95b10be83ffdfc92005646b268266768b5b466205a4969b3ea9554d8ef826`. One face and orientation, both volumetric passes and the planar branch. Each of 91,592 windows samples 21 layers along the surface normal, from +7.5 through −7.5 scan voxels in 0.75-voxel steps. Input windows are 384 × 384 with a 288-pixel stride. Overlapping predictions are blended on supported pixels. The run used FP16 autocast on the first three bands and explicit FP16 on the remaining bands. The T4 and RTX 4090 workers each recomputed the previous band at their boundary to preserve the overlap. Geometry was frozen before ink prediction.
- **Prediction tiles** — We average the linear response over supported 2 × 2 scan samples before 8-bit quantization. The map has 405,316 × 7,216 pixels at a nominal 18.724 µm pitch. Four prediction pixels span each overview CT pixel along each axis. Reader tiles store the mean and coverage in two stacked planes. Each tile key is column × 16 + row.

Related work includes [WSM v3 window comparisons](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/) and [trace review](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/).

## Attribution

Derived from Giorgio Angelotti et al., [Vesuvius Challenge – CT Scans of Herculaneum Papyri](https://scrollprize.org/data), Vesuvius Challenge and EduceLab. The CT-derived data and imagery are shared under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Changes include surface estimation, virtual unrolling, resampling, ink prediction, contrast adjustment and tiling. WSM v3 comes from the Vesuvius Challenge team. The ink model is by DomRusso2.

The viewer is static. Serve this directory over HTTP to run it locally.
