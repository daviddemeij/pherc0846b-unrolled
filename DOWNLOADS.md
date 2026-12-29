# PHerc. 0846B reconstruction data

[Open Page 1 in the viewer](https://daviddemeij.github.io/pherc0846b-unrolled/#vmap=5&u=51405&v=1220&s=3&layer=overlay&traces=1) · [All release files](https://github.com/daviddemeij/pherc0846b-unrolled/releases/tag/846b-20261229) · [SHA-256 checksums](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/SHA256SUMS)

This release covers the full masked volume. It is an experimental reconstruction with gaps, possible layer switches and false ink detections. Check the CT before interpreting any prediction. Tentative surface points are marked separately.

## Choose a download

| To do this | Download |
| --- | --- |
| Try a small area | [Page 1 example](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/example-page1.npz) · 2.43 MB. Corrected geometry, normals, CT and linear ink probabilities in a single NumPy file. |
| Open the surface in a tifxyz reader | [25 TIFF strips](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/surface-tifxyz.zip) · 786 MB. Each folder contains X, Y, Z and metadata. Quality masks are in a separate directory. |
| Resample the original surface | [Native geometry](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/surface-native.zip) · 765 MB. Includes normals, flattening offsets and quality flags. |
| Work with Reader V5 and CT | [17 independent ZIPs](https://github.com/daviddemeij/pherc0846b-unrolled/releases/tag/846b-20261229) · 6.95 GB total. Select just the bands you need below. |
| Overlay existing annotations | [Published traces](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/traces.json) · 563 kB. Projected onto this surface. |

The two surface downloads describe the same reconstruction. Choose one. The [manifest](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/manifest.json) lists the scan, model versions, strip positions and individual NPZ checksums.

## Read a region

Use Python 3.10+ and NumPy. Download [read_846b.py](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/read_846b.py) and run it without an output path to list the ZIPs needed for a rectangle. Coordinates are in the viewer's overview pixels, ordered **left, top, width, height**. You can read the center from `u` and `v` in a copied viewer link with `vmap=5`.

```sh
python3 read_846b.py --box 51296 1170 224 100
```

For this rectangle, place [surface-native.zip](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/surface-native.zip), [reader-bands-15-17.zip](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/reader-bands-15-17.zip) and [SHA256SUMS](https://github.com/daviddemeij/pherc0846b-unrolled/releases/download/846b-20261229/SHA256SUMS) in the current directory. Leave the ZIPs compressed.

```sh
python3 read_846b.py --box 51296 1170 224 100 --verify --out crop.npz
```

Add `--ink` for just probabilities and CT or `--surface` for just geometry. Use `--data PATH` for a different download directory. Process large areas in smaller rectangles to control memory use.

You can also inspect the small example on its own.

```python
import numpy as np

with np.load("example-page1.npz", allow_pickle=False) as crop:
    p = crop["linear"]
    valid = p >= 0
    print(p.shape, valid.sum())     # (800, 1792) and 1428201 supported samples
    print(crop["zyx"].shape)       # (100, 224, 3)
    print(crop["ct3_origin_uv"])   # top left edge of the CT crop
```

## Coordinates and masks

All distances below refer to scan `20250804142305`, PHerc0846B, level 0. Voxels are 9.362 µm on each side. The overview spans **101,329 × 1,804** cells at a nominal pitch of eight voxels (74.896 µm). Its origin is the upper left edge. U increases rightward and V downward, with higher scan Z toward the top. Array indexing always uses row first. The overall width includes empty space and cannot measure the length of the papyrus.

### Output of the crop tool

- `box_uvwh` is the requested rectangle. `zyx` contains global floating-point scan coordinates at overview cell centers. `normal` has the same ZYX order. Missing vectors are NaN.
- `status` is 0 for missing, 1 for regular and 2 for tentative overlap recovery. For a conservative selection, use `(status == 1) & (strict_conflict == 0) & (grade == 3)`. Grade 3 has no violated turn constraint on the patch or its immediate neighbors. Grade 2 marks other measured geometry. The stricter overlap test flags competing 3D positions. These checks cannot guarantee continuity.
- `linear` contains unthresholded Reader V5 probabilities from 0 to 1, with −1 outside support. There are eight pixels per overview cell on each axis. A supported zero is a valid prediction.
- `ct3` is central-plane CT at three-voxel pitch. The crop includes complete CT cells touching the request, so the first pixel can start a little earlier. For CT column `i` and row `j`, its center is `ct3_origin_uv + (3/8) * (i+0.5, j+0.5)`. Zero means insufficient support.

### TIFF geometry

Unzip `surface-tifxyz.zip`. Each folder under `segments/` contains float32 `x.tif`, `y.tif` and `z.tif` in global scan coordinates, plus `meta.json`. All three coordinates are −1 for missing samples. The flattening correction is already applied. For the example above, open `PHerc0846B-20261229-u049152.tifxyz`.

The number after `u` is the first overview column. Strips start 4,096 columns apart with one shared column. When joining them, skip the first column of every strip after the first. The matching TIFF in `quality/` uses the low two bits for status, bit value 4 for a stricter overlap conflict and bit value 8 for either endpoint of a neighboring step over 18 voxels within the strip. Combine seam flags with bitwise OR.

All 25 folders were read back with `vc_reader.tifxyz`. Adjacent strips agree exactly at their shared column. Of 152,042,633 supported horizontal or vertical edges, 83,470 (0.055%) exceed 18 voxels. Short steps can also cross layers, so the layer error rate remains unknown. Small floating-point differences can occur between a cropped inverse projection and the precomputed TIFFs.

### Native geometry

`surface/map-UUUUUU.npz` holds up to 2,048 consecutive columns, starting at UUUUUU, and all 1,804 rows. Rows run from low to high scan Z. The 70,337,352 regular and 7,899,870 tentative points describe geometric support. CT coverage is slightly smaller.

For valid points, decode `zyx` with `zyx / 4 + 0.5` and normalize `normal / 127` to unit length. The coordinate sentinel is 65535. For a global zero-based column `i`, native row `j` and signed `shift` bytes `(du, dv)`, the corrected overview position is

```text
U = i + 0.5 + du / 128
V = 1804 - (j + 0.5 + dv / 128)
```

The crop tool inverts this displacement before interpolating points and normals. It omits incompatible neighbors near gaps, large steps and normal reversals. The source lattice, TIFFs and crops share a common scan frame.

### Raw Reader files

Each ZIP covers three bands of 288 rows each. Each `reader/band-YY-BB.npz` holds one block across a band. The last block can be narrower. Entirely unsupported blocks are omitted. The nominal unpadded image spans 810,632 × 14,432 samples. A whole-map float16 array would require over 23 GB of memory.

- `linear` is float16 in native row order, increasing toward high scan Z. For zero-based block column `i` and row `j`, the sample center in overview pixels is given below.
- `ct3` is the uint8 mean of each 3 × 3 central-plane block, including zeros for unsupported samples. The crop tool counts supported pixels using `linear`. It keeps groups of at least five and scales the stored mean by nine divided by the count, as in the zoomed CT viewer.

```text
U = (36864 * BB + i + 0.5 - 48) / 8
V = 1804 - (288 * YY + j + 0.5 - 48) / 8
```

### Traces

The [previously published hand traces](https://github.com/daviddemeij/pherc0846b-wsmv3-herculabels/tree/f54de0e10735abb5636a76ba9448cf7971ba90ef) were transferred through 3D space. The overlay retains 30,078 of 32,749 source points. Ambiguous transfers and large jumps were excluded. In `traces.json`, each entry in `pages[].paths` is a polyline in the viewer's stored tile coordinates. Convert its continuous points with `U = 101329 - x` and `V = y` to draw them on a crop or TIFF. Apply this conversion only to the stored traces.

## Method and credit

We ran [WSM v3 EMA](https://github.com/ScrollPrize/villa) on four shifted grids of 192³ windows with a nominal stride of 154 voxels. We aligned the local winding estimates, joined consistent patches and solved for integer turns. We flattened the resulting sheet, corrected local length and shear, and froze the geometry before ink detection. This independent implementation draws on [Forrest's Paris 3 method notes](https://dl.ash2txt.org/community-uploads/forrest/volcomp/PHercParis3/segments/max-unroll-20261226/METHODS.txt).

[Reader V5 by DomRusso2](https://github.com/DomRusso2/reader-v5/tree/6b9b3d21120c688786dc6e27746963b84d508aae) used 91,592 overlapping windows of 384 × 384 pixels with stride 288. We sampled 21 layers from +7.5 to −7.5 voxels along the normal at intervals of 0.75. The release covers one face and orientation. See the [viewer notes](https://github.com/daviddemeij/pherc0846b-unrolled/tree/846b-20261229#method-and-data) for inference and display details.

Derived from Giorgio Angelotti et al., [Vesuvius Challenge – CT Scans of Herculaneum Papyri](https://scrollprize.org/data), Vesuvius Challenge. Changes include surface estimation, virtual unrolling, resampling, ink prediction and trace projection. Hand traces by David de Meij, based on pages by Brian Koenders, also distributed in [HercuLabels](https://huggingface.co/datasets/Dreamskid/herculabels/tree/8f8221d74b39f2405fd04a05743ab15ecfac02bc/3d/9.36um/PHerc0846B/pherc0846b_wsmv3_hand). The derived data and annotations are shared under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Please retain these credits and identify further changes.
