# WSM v3 on PHerc. 0846B

[Review five proposed traces](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/trace/) · [Open the comparisons](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/) · [All coordinates](cases.json) · [CT download script](fetch.py)

Shifting a 192³ input window changes the predicted separation of the same two points by about one winding in nine locations. Two additional locations show agreement. These are candidates for manual tracing. **No ground truth is assigned.**

[![Case 187. Follow the cyan line near the center. The right view predicts an extra pink line between the same two CT features.](187.png)](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/#187)

In [187](https://daviddemeij.github.io/pherc0846b-unrolled/wsm-v3/#187) the two points are 14 voxels apart. Four windows predict about one turn and five predict about two. Both points lie in the interior 128³ of all nine windows. The count is measured before tile synchronization or stitching.

## Get the exact CT inputs

Save [fetch.py](fetch.py) and [cases.json](cases.json) together. With Python 3 and NumPy installed, run the following in a fresh output directory.

```sh
python3 fetch.py 187 29
```

Each case produces a verified 256³ uint8 NumPy array (16 MiB, roughly 54 MiB of network traffic). The script checks the SHA-256 of the entire cube and every model input against the original data. It refuses to overwrite an existing file.

- All coordinates are global L0 **Z, Y, X** in masked volume `20250804142305`, 9.362 µm per voxel. Origins are inclusive. Subtract the cube origin from a window origin to slice a 192³ input.
- `pair` gives zero-based indices into `windows` in display order. Each entry includes the two phase values. Their absolute difference is invariant to sign and constant offset. To sample the 96³ field use `(point - window_origin - 0.5) / 2` per axis.
- Each panel shows the same 128 × 128 XY crop at the marked Z, averaging the two adjacent CT slices. Intensities 40–195 map to black–white with 4× bicubic enlargement. Lines follow integer contours of the foreground-masked `phi_96` field. Colors count from the nearest integer at the first point, oriented toward the second. They repeat every ten levels.
- WSM v3 EMA, MPS FP32, [Villa source](https://github.com/ScrollPrize/villa/tree/4aedfb25892acd8f2b662b6e6d50cc845df5335c), checkpoint SHA-256 `f4a8747c12cf499ead3cb25ece58ee812b20f88eb102768046b8b601c720e0d9`.

## Selection

We screened 32 targeted regions using 115 saved windows. We compared the change in predicted separation over 40-voxel intervals for each overlapping pair. In each of the nine selected regions at least one pair differed by ≥0.75 turns on more than half of those intervals. We then selected shorter examples with bright endpoints near integer phase. For each displayed disagreement the difference persists on all 49 parallel measurements in a 7 × 7 neighborhood at two-voxel spacing. The two comparisons agree to within 0.2 turns across their neighborhoods.

The selection favors disagreement. These counts cannot estimate a scroll-wide error rate or identify the correct winding. A useful next annotation would trace the intervening sheets in 3D, leaving ambiguous regions unlabeled.

CT by Giorgio Angelotti et al., [Vesuvius Challenge and EduceLab](https://scrollprize.org/data), [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Changes include cropping, averaging, contrast adjustment, resampling and predicted winding overlays.
