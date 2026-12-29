"""Read a PHerc0846B region directly from the 846b-20261229 release ZIPs.

Python 3.10+ and NumPy. Coordinates use the viewer's orientation and overview
pixel edges. See DOWNLOADS.md for conventions and limitations.
"""
import argparse
import hashlib
import io
from pathlib import Path
from zipfile import ZipFile

import numpy as np

W, H = 101329, 1804
PAD, STEP, BLOCK = 48, 288, 36864
STRIPE = 2048
NATIVE = 'surface-native.zip'


def bounds(box):
    u, v, w, h = box
    if not (0 <= u < u+w <= W and 0 <= v < v+h <= H):
        raise ValueError(f'Box must lie within {W} × {H} overview pixels')
    return u*8+PAD, (H-v-h)*8+PAD, (u+w)*8+PAD, (H-v)*8+PAD


def band_file(y):
    start = y//3*3
    return f'reader-bands-{start:02}-{start+2:02}.zip'


def ink_files(box):
    _, y0, _, y1 = bounds(box)
    return list(dict.fromkeys(band_file(i) for i in range(y0//STEP, (y1-1)//STEP+1)))


def check_sha(path, expected):
    sha = hashlib.sha256()
    with path.open('rb') as stream:
        for buf in iter(lambda: stream.read(1024**2), b''):
            sha.update(buf)
    if sha.hexdigest() != expected:
        raise ValueError(f'Checksum mismatch for {path.name}')


def ink(folder, box):
    """Return original Reader probabilities and the registered central CT crop."""
    x0, y0, x1, y1 = bounds(box)
    q = np.full((y1-y0, x1-x0), -1, dtype='<f2')
    # Whole 3 x 3 CT cells intersecting the request, in original storage order.
    ax, ay = x0//3, y0//3
    bx, by = (x1+2)//3, (y1+2)//3
    c = np.zeros((by-ay, bx-ax), 'u1')
    for file in ink_files(box):
        with ZipFile(Path(folder)/file) as archive:
            for i in range(y0//STEP, (y1-1)//STEP+1):
                if band_file(i) != file:
                    continue
                for j in range(x0//BLOCK, (x1-1)//BLOCK+1):
                    name = f'reader/band-{i:02}-{j:02}.npz'
                    if name not in archive.namelist():
                        continue  # entirely unsupported
                    with np.load(io.BytesIO(archive.read(name)), allow_pickle=False) as data:
                        prob, ct = data['linear'], data['ct3']
                    left, top = j*BLOCK, i*STEP
                    l, r = max(x0, left), min(x1, left+prob.shape[1])
                    t, b = max(y0, top), min(y1, top+STEP)
                    q[t-y0:b-y0, l-x0:r-x0] = prob[t-top:b-top, l-left:r-left]
                    sx, sy = left//3, top//3
                    l, r = max(ax, sx), min(bx, sx+ct.shape[1])
                    t, b = max(ay, sy), min(by, sy+ct.shape[0])
                    value = ct[t-sy:b-sy, l-sx:r-sx]
                    support = prob[3*(t-sy):3*(b-sy), 3*(l-sx):3*(r-sx)] >= 0
                    n = support.reshape(b-t, 3, r-l, 3).sum((1, 3), dtype='u2')
                    mean = (value.astype('u2')*9 + n//2)//np.maximum(n, 1)
                    c[t-ay:b-ay, l-ax:r-ax] = np.where(n >= 5, mean.clip(1, 255), 0)
    origin = np.array([(3*ax-PAD)/8, H-(3*by-PAD)/8])
    return dict(linear=q[::-1].copy(), ct3=c[::-1].copy(), ct3_origin_uv=origin)


# Compact arrays on the undistorted source lattice, plus forward displacements.
DTYPE = np.dtype([('zyx','<u2',(3,)), ('normal','i1',(3,)), ('shift','i1',(2,)),
                  ('status','u1'), ('grade','u1'), ('strict_conflict','u1')])


def lattice(folder, box):
    """Read the selected source vertices plus one halo cell on all sides."""
    bounds(box)
    u, v, w, h = box
    x0, y0 = u-1, H-v-h-1
    grid = np.zeros((h+2, w+2), dtype=DTYPE)
    grid['zyx'] = 65535
    with ZipFile(Path(folder)/NATIVE) as archive:
        for j in range(max(0, x0)//STRIPE, (min(W, u+w+1)-1)//STRIPE+1):
            x = j*STRIPE
            with np.load(io.BytesIO(archive.read(f'surface/map-{x:06}.npz')), allow_pickle=False) as data:
                l, r = max(x0, x), min(u+w+1, x+STRIPE, W)
                t, b = max(0, y0), min(H, y0+h+2)
                for k in DTYPE.names:
                    grid[k][t-y0:b-y0, l-x0:r-x0] = data[k][t:b, l-x:r-x]
    return grid


def project(grid, x, y):
    """Sample at zero-based source lattice indices after the local metric warp.

    x,y are array vectors with one cell of halo. Integer indices are centers.
    Returns scan ZYX and unit normals, with NaN where support is inadequate.
    """
    x, y = np.broadcast_arrays(np.asarray(x, dtype='f8'), np.asarray(y, dtype='f8'))
    shape = x.shape
    x, y = x.ravel(), y.ravel()
    height, width = grid.shape
    if not ((x >= .5) & (y >= .5) & (x <= width-1.5) & (y <= height-1.5)).all():
        raise ValueError('Need a one-cell halo')
    flat = grid.ravel()
    shifts = flat['shift']
    a, b = x.copy(), y.copy()
    # Invert the bilinear displacement with Newton steps, bounded to the
    # displacement radius. Fall back to the contractive fixed-point iteration.
    for step in range(256):
        ix, iy = a.astype(np.int64), b.astype(np.int64)
        u, v = (a-ix)[:, None], (b-iy)[:, None]
        i = iy*width+ix
        p = shifts[i].astype('f8')/128
        q = shifts[i+1].astype('f8')/128
        r = shifts[i+width].astype('f8')/128
        s = shifts[i+width+1].astype('f8')/128
        d = (1-v)*((1-u)*p+u*q) + v*((1-u)*r+u*s)
        ex, ey = x-d[:,0]-a, y-d[:,1]-b
        if max(np.abs(ex).max(initial=0), np.abs(ey).max(initial=0)) < 1e-7:
            break
        if step >= 5:
            a, b = x-d[:,0], y-d[:,1]
            continue
        dx, dy = (1-v)*(q-p)+v*(s-r), (1-u)*(r-p)+u*(s-q)
        xx, xy, yx, yy = 1+dx[:,0], dy[:,0], dx[:,1], 1+dy[:,1]
        det = xx*yy-xy*yx
        nx, ny = a+(yy*ex-xy*ey)/det, b+(xx*ey-yx*ex)/det
        safe = np.maximum(abs(nx-x), abs(ny-y)) <= .34
        a, b = np.where(safe, nx, x-d[:,0]), np.where(safe, ny, y-d[:,1])
    else:
        raise ValueError('Displacement inverse did not converge')

    center = (b+.5).astype(np.int64)*width+(a+.5).astype(np.int64)
    ref = flat[center]
    pos = np.zeros((len(a), 3))
    normal = np.zeros_like(pos)
    total = np.zeros(len(a))
    for k, weight in ((i, (1-u)*(1-v)), (i+1, u*(1-v)),
                      (i+width, (1-u)*v), (i+width+1, u*v)):
        neighbor = flat[k]
        delta = (neighbor['zyx'].astype('f8')-ref['zyx'])*.25
        dist2 = (delta*delta).sum(1)
        dot = (neighbor['normal'].astype('i4')*ref['normal']).sum(1)
        axis = (abs(k-center) == 1) | (abs(k-center) == width)
        ok = (neighbor['status'] != 0) & (dot >= 0) & (dist2 <= np.where(axis, 324, 648))
        w = weight*ok[:, None]
        pos += w*(neighbor['zyx']*.25+.5)
        normal += w*(neighbor['normal']/127.)
        total += w[:,0]
    length = np.linalg.norm(normal, axis=1)
    valid = (ref['status'] != 0) & (total >= .499) & (length >= .65*total)
    pos[~valid] = normal[~valid] = np.nan
    pos /= np.maximum(total[:,None], 1e-12)
    normal /= np.maximum(length[:,None], 1e-12)
    return tuple(m.reshape(shape+(3,)).astype('f4') for m in (pos, normal))


def surface(folder, box):
    """Sample the corrected surface at each requested overview pixel center."""
    grid = lattice(folder, box)
    source = grid[1:-1,1:-1][::-1]
    result = {k:source[k].copy() for k in ('status','grade','strict_conflict')}
    h, w = source.shape
    pos = np.full((h, w, 3), np.nan, 'f4')
    norm = np.full_like(pos, np.nan)
    for row in range(0, h, 32):
        rows = slice(row, row+32)
        y, x = np.nonzero(result['status'][rows])
        if len(y):
            y += row
            pos[y,x], norm[y,x] = project(grid, x+1, h-y)
    if not np.array_equal(np.isfinite(pos).all(axis=2), result['status'] > 0):
        raise ValueError('Unexpected geometry support')
    return dict(zyx=pos, normal=norm, **result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--box', type=int, nargs=4, required=True, metavar=('U','V','WIDTH','HEIGHT'))
    parser.add_argument('--data', type=Path, default=Path('.'))
    parser.add_argument('--out', type=Path, help='Create a crop NPZ. Omit to just list required downloads.')
    parser.add_argument('--ink', action='store_true', help='Include Reader and CT')
    parser.add_argument('--surface', action='store_true', help='Include geometry')
    parser.add_argument('--verify', action='store_true', help='Verify selected ZIPs against SHA256SUMS')
    args = parser.parse_args()
    bounds(args.box)
    if not args.ink and not args.surface:
        args.ink = args.surface = True
    files = ([NATIVE] if args.surface else []) + (ink_files(args.box) if args.ink else [])
    checks = {}
    if args.verify:
        for line in (args.data/'SHA256SUMS').read_text().splitlines():
            sha, name = line.split(maxsplit=1)
            checks[name] = sha
    for name in files:
        print(name)
        if args.verify:
            check_sha(args.data/name, checks[name])
    if not args.out:
        return
    if args.box[2]*args.box[3] > 4_000_000:
        parser.error('Choose a smaller box or process the map in strips.')
    if args.out.exists():
        parser.error('Choose a new output file.')
    result = dict(box_uvwh=np.array(args.box), voxel_um=9.362)
    if args.ink:
        result.update(ink(args.data, args.box))
    if args.surface:
        result.update(surface(args.data, args.box))
    with args.out.open('xb') as f:
        np.savez_compressed(f, **result)


if __name__ == '__main__':
    main()

