# PHerc. 0846B · WSM v3 surface review

**[Start with 270-1](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/#270-1)**. The bright strip between two dark gaps has no integer phase contour through its middle in either window. Is it a separate sheet, or part of a split layer?

[![CT, WSM phase contours and proposed centerline at Z 4874](example.png)](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/#270-1)

## What to check

Play the 17 slices. Toggle **Shift window** to switch from A to B while holding CT fixed. **Show band** displays the model's separate surface score. **Compare lines** overlays the current trace on either prediction.

| Patch | Question | Window A | Window B |
|---|---|---:|---:|
| [270-1](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/#270-1) | Is there a sheet between the yellow and green contours in A? | 10.1 | 9.9 |
| [112-1](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/#112-1) | Does B recover a sheet just above the dark gap? | 12.9 | 1.8 |
| [112-2](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/#112-2) | Can the same narrow strip be followed through Z? | 10.7 | 1.2 |
| [29-1](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/#29-1) | Does A follow the edge instead of the center? | 5.7 | 0.7 |
| [29-2](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/#29-2) | Are the two close contours on separate sheets? | 3.3 | 1.0 |

Values are median absolute offsets in **L0 voxels along Y** to the nearest integer phase contour at each of 187 proposed points. In 270-1 the median band scores at those points are 0.73 and 0.77. High band response alone cannot establish sheet identity.

These five patches come from three regions. The selection favors unusual predictions and strong CT contrast. The example windows were chosen for inspection. **All cyan traces start as machine suggestions. No winding counts have been certified.**

## Review and export

1. Drag along the cyan trace to correct it at fixed X positions. Approve only slices that belong to the same physical sheet. Use **Uncertain** if identity is ambiguous, including at a tear, split, or contact. The editor represents a single surface with one Y per X and Z.
2. **Export review** downloads a local JSON for the selected patch, including each decision. Changes are saved in the current browser when local storage is available. The viewer sends no edits to a server.
3. With NumPy and Villa's `vc_reader` installed, run the following from this directory after reviewing all 17 slices.

```sh
python3 convert.py 0846B-270-1-review.json reviewed
```

[convert.py](convert.py) reads [patches.json](patches.json) next to it. It rejects pending or uncertain rows, coordinate mismatches and jumps of 6 voxels or more. It writes and reads back a 17 × 11 **TIFXYZ** surface with global XYZ coordinates plus a review record. The review record keeps the original proposal and the approved coordinates separately. Use the resulting patch with [Villa’s surface loader](https://github.com/ScrollPrize/villa/blob/4aedfb25892acd8f2b662b6e6d50cc845df5335c/vesuvius/src/vesuvius/neural_tracing/winding_models/atlas_surface/dataset.py). Regenerate the training index and check splits for your configuration. Keep `wrap_id = -1` until winding relationships are independently established.

For a wider view, use Python 3 and NumPy from this directory in a checkout of this repository.

```sh
python3 ../fetch.py --trace 270 112 29
```

This retrieves three 256³ uint8 CT cubes from the open data bucket and verifies each cube and each displayed model input. Keep patches from the same region together. The displayed windows pass the pinned [Villa tile and high-Z split checks](https://github.com/ScrollPrize/villa/blob/4aedfb25892acd8f2b662b6e6d50cc845df5335c/vesuvius/src/vesuvius/neural_tracing/winding_models/atlas_surface/certify_wrap_ids.py) for scroll key `PHerc0846B`.

## Measurement details

- Masked volume 20250804142305, L0, 9.362 µm voxels, global ZYX. Each grayscale PNG stacks 17 consecutive 64 × 64 XY slices from low to high Z. The viewer maps CT 40–185 to black–white. Band PNGs store the model sigmoid rounded to bytes.
- The initial trace follows the midpoint between two smoothed CT intensity minima. We track the minima across X and Z, sample every two voxels and linearly interpolate alternate Z rows. Fiber bundles and delamination can mimic separate sheets.
- WSM v3 EMA, MPS FP32, 192³ inputs. Phase contours come from trilinear sampling of foreground-masked `phi_96` at `(global_zyx − window_origin_zyx − 0.5) / 2` before stitching. Colors are local to each window. [Patch data](patches.json) includes the source URL, checkpoint SHA-256, Villa revision, window origins, prediction archive hashes and measurements.

Derived from Giorgio Angelotti et al., [Vesuvius Challenge and EduceLab](https://scrollprize.org/data), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Changes include cropping, display contrast, model prediction, contouring and proposed tracing.
