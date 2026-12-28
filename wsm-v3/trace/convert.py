"""Write a reviewed local patch as a Villa TIFXYZ surface, without assigning a winding."""

import argparse
import json
from pathlib import Path
import numpy as np
from vc_reader import tifxyz


def validate(review, data):
    c = next((p for p in data["cases"] if p["id"] == review.get("id")), None)
    if c is None:
        raise ValueError("Unknown patch")
    for field, value in {
        "schema": "pherc0846b-review-v1",
        "level": 0,
        "axes": "ZYX",
        "wrap_id": -1,
        "origin": "machine_proposal",
        "scan": data["scan"],
        "cube_sha256": c["cube_sha256"],
        "checkpoint_sha256": data["checkpoint_sha256"],
    }.items():
        if review.get(field) != value:
            raise ValueError(f"Mismatch in {field}")
    z0, y0, x0 = c["crop_zyx"]
    rows = review["slices"]
    if len(rows) != 17 or any(
        row["status"] != "approved" or row["z"] != z0 + i for i, row in enumerate(rows)
    ):
        raise ValueError(
            "Every slice must be individually approved in order. Drafts and uncertain rows are excluded."
        )
    y = np.asarray([r["y"] for r in rows], dtype=np.float32)
    if (
        y.shape != (17, 11)
        or not np.isfinite(y).all()
        or y.min() < y0
        or y.max() > y0 + 63
    ):
        raise ValueError("Invalid trace")
    x = np.array(c["x"]) + x0
    if not np.array_equal(review["x"], x):
        raise ValueError("Unexpected X grid")
    z, x = np.broadcast_arrays(np.arange(z0, z0 + 17)[:, None], x)
    xyz = np.stack([x, y, z], axis=-1).astype(np.float32)
    for axis in (0, 1):
        if (np.linalg.norm(np.diff(xyz, axis=axis), axis=-1) >= 6).any():
            raise ValueError(
                "Trace jumps by at least 6 voxels. Inspect adjacent rows and points."
            )
    return xyz, c


def convert(review, data, folder):
    xyz, c = validate(review, data)
    name = "PHerc0846B-" + c["id"]
    path = folder / name
    if path.exists():
        raise FileExistsError(path)
    folder.mkdir(parents=True, exist_ok=True)
    surface = tifxyz.Surface(xyz, scale=(1.0, 0.5), uuid=name)
    tifxyz.write(str(path), surface, tile=32, pixel_um=data["voxel_um"])
    loaded = tifxyz.read(str(path))
    if not np.array_equal(loaded.xyz, xyz) or not np.all(loaded.valid):
        raise RuntimeError("Failed TIFXYZ round trip")
    audit = {
        "review": review,
        "source": data["source"],
        "model": data["model"],
        "villa_commit": data["villa_commit"],
        "inference_windows": [
            {k: v for k, v in w.items() if k != "contours"} for w in c["windows"]
        ],
        "initial_y_local": c["proposal_y"],
        "crop_zyx": c["crop_zyx"],
        "edited_points": int(
            np.count_nonzero(
                xyz[:, :, 1]
                != (np.asarray(c["proposal_y"]) + c["crop_zyx"][1]).astype("f")
            )
        ),
    }
    (path / "review.json").write_text(
        json.dumps(audit, indent=2, allow_nan=False) + "\n"
    )
    return path


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("review", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(
        convert(
            json.loads(args.review.read_text()),
            json.loads(Path(__file__).with_name("patches.json").read_text()),
            args.output,
        )
    )
