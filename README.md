# PHerc. 0846B — Virtually Unrolled (CORE_360)

Interactive full-resolution OpenSeadragon Deep Zoom viewer of **16 consecutive full-360° windings** of `PHerc. 0846B` (`2.10 m`, `576 cm²`, `74,787 × 1,202 px` at `28.1 µm/px`), rotated `180°` upright so Greek text reads left-to-right.

- **Live viewer:** https://daviddemeij.github.io/pherc0846b-unrolled/
- **Geometry:** 100% pure-CT WSM v3 (`CORE_360`, overlap 76) global integer phase isosurfaces (`w=-4` inner on left → `w=-19` outer on right).
- **Ink:** Unedited Reader V5 (`1.0 vx/px`, `view=0.75`) overlaid on gently contrast-enhanced CT fibers; toggle **Papyrus** off for black-on-white ink, or check **Raw** for unedited white-on-black probability values.
- **Labels:** Optional **Labels** checkbox overlays hand-traced strokes, bounding boxes, and Greek glyphs projected via exact 3D scan coordinates onto Page 1 (`w=-15`, `62` letters) and Page 2 (`w=-8`, `49` letters).
- **Navigation:** Drag to pan, scroll/pinch to zoom down to individual fibers, `←`/`→` arrows to step winding-by-winding, **P1**/**P2** quick jumps, **Go to** (`-15` or `z y x`), and click anywhere for copyable `9.362 µm` scan coordinates and a permalink.

## Credits & License
- **Scan:** Vesuvius Challenge & EduceLab (`PHerc0846B`, `9.362 µm`, CC BY-NC 4.0).
- **First Letters prize:** Previously awarded to **Brian Koenders** (Page 1, `w=-15`); select adjacent letters verified by **Vincent Lemonnier**.
- **Winding model:** WSM v3 (Vesuvius Challenge).
- **Ink model:** Reader V5 (`DomRusso2/reader-v5`).
- **Viewer:** OpenSeadragon 5.0.1.

## Caveats
On the tight `180°` hairpin bends of the flattened oval scroll, radial ray-casting (`r(z, θ)`) slices obliquely across layers and stretches fibers. Rectangular dark cutouts are local WSM v3 tile phase splits (`12.1%`), and the wide vertical black band on each turn is a real edge crack.
