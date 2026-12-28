# PHerc. 0846B

[Explore the full scroll](https://daviddemeij.github.io/pherc0846b-unrolled/) · [Page 1 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=1) · [Page 2 area](https://daviddemeij.github.io/pherc0846b-unrolled/#page=2) · [WSM v3 comparisons](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/) · [Review WSM traces](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/)

An experimental virtual unrolling across the full masked CT scan of a carbonised papyrus from Herculaneum. The atlas covers 110 winding labels from −64 through +45. 108 labels have at least one display sample, including 19 with fewer than 1,000. Labels identify assigned surfaces. They do not establish the number of complete physical turns.

Drag, pinch or scroll to explore. Use the strip below the image for long jumps, or open **Atlas** to see all windings. Arrow keys move one winding at a time. **F** fits the current winding. The link button copies the current location, zoom, layer and opacity.

| Key | Layer | Display |
| --- | --- | --- |
| 1 | CT scan | Grayscale intensity at the centre of the estimated surface, with a fixed contrast window |
| 2 | Overlay | A warm rendering of the same CT, darkened according to the Reader V5 prediction |
| 3 | Reader V5 | Linear 8-bit ink probability. Black is 0% and white is 100% |

## Reading the map

The scan runs from high Z at the top to low Z at the bottom. The horizontal axis follows an estimated arc coordinate within each winding. Each panel is rotated 180° from the sampling frame. The readout shows the winding label, the horizontal display pixel within that winding and an approximate scan Z. The page links are approximate locations in the new map.

A dashed line marks a cut in the angular coordinate. The physical match between adjacent edges is unverified. Dark gaps include unresolved fragments, missing samples, conflicting assignments and possible physical breaks. Stretching and winding errors remain possible. The full extent of the map includes empty space, so its width is an unreliable measure of papyrus length. Predictions are model outputs and can contain false positives.

## Method and data

- **Source scan** — PHerc0846B, volume 20250804142305, masked L0, 9.362 µm voxels, global ZYX.
- **Surface** — WSM v3, EMA checkpoint SHA-256 `f4a8747c12cf499ead3cb25ece58ee812b20f88eb102768046b8b601c720e0d9`. This rendering uses a component-aware projection of the estimated surface cells. Conflicting bins and unsupported normals stay empty. Geometry is fixed before ink inference.
- **Ink** — [DomRusso2/reader-v5](https://github.com/DomRusso2/reader-v5/tree/6b9b3d21120c688786dc6e27746963b84d508aae), checkpoint SHA-256 `f0b95b10be83ffdfc92005646b268266768b5b466205a4969b3ea9554d8ef826`. One face and one orientation, both volumetric passes and the planar branch. Each of 97,737 windows samples 21 CT layers at 0.75-voxel intervals. Layer i is (10 − i) × 0.75 voxels along the normal computed from increasing Z and increasing corrected angle in ZYX order. Input windows are 384 × 384 with a 288-pixel stride.
- **Display** — The 367,424 × 4,642 map has a nominal pitch of 28.086 µm per display pixel. Samples are reduced in 3 × 3 blocks with support-aware overlap blending and 8-bit quantization. The overlay darkens the CT with a linear ramp between probability bytes 74 and 157, scaled by the ink slider. The probability-only view bypasses this ramp.
- **Tiles** — Lossless WebP, in stacked grayscale planes for CT and linear prediction. Zero CT marks missing support. Lower resolutions include a third plane for area coverage. The index lists only nonempty tiles. Each key is ten times the tile column plus the tile row.

## Attribution

Derived from Giorgio Angelotti et al., [Vesuvius Challenge – CT Scans of Herculaneum Papyri](https://scrollprize.org/data), Vesuvius Challenge and EduceLab. The CT-derived imagery is shared under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Changes include surface estimation, virtual unrolling, resampling, ink prediction, contrast adjustment and tiling. WSM v3 comes from the [Vesuvius Challenge team](https://github.com/ScrollPrize/villa). The ink model is by DomRusso2.

The viewer is static. Serve this directory over HTTP to run it locally.
