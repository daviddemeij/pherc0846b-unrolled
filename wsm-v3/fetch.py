"""Reconstruct selected PHerc0846B CT cubes from the Vesuvius open data bucket."""

import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from itertools import product
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen
import numpy as np


def digest(a):
    return hashlib.sha256(a.tobytes(order="C")).hexdigest()


def read_chunk(key):
    try:
        with urlopen(SOURCE + "/".join(map(str, key)), timeout=45) as response:
            return np.frombuffer(response.read(), "u1").reshape((128,) * 3)
    except HTTPError as exc:
        if exc.code != 404:
            raise
        return np.zeros((128,) * 3, "u1")


def build(case):
    origin = np.array(case["origin_zyx"])
    ct = np.zeros((256,) * 3, "u1")
    keys = list(product(*(range(i // 128, (i + 255) // 128 + 1) for i in origin)))
    with ThreadPoolExecutor(5) as pool:
        for key, block in zip(keys, pool.map(read_chunk, keys)):
            offset = np.array(key) * 128
            lo = np.maximum(offset, origin)
            hi = np.minimum(offset + 128, origin + 256)
            dst = tuple(map(slice, lo - origin, hi - origin))
            src = tuple(map(slice, lo - offset, hi - offset))
            ct[dst] = block[src]
    if digest(ct) != case["cube_sha256"]:
        raise ValueError("CT cube failed SHA-256 verification")
    for w in case["windows"]:
        p = np.array(w["origin_zyx"]) - origin
        window = ct[tuple(map(slice, p, p + 192))]
        if digest(window) != w["input_sha256"]:
            raise ValueError("Model input failed SHA-256 verification")
    return ct


SOURCE = "https://vesuvius-challenge-open-data.s3.us-east-1.amazonaws.com/PHerc0846B/volumes/20250804142305-9.362um-1.2m-113keV-masked.zarr/0/"
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--trace", action="store_true", help="Fetch review regions 270, 112 or 29"
    )
    parser.add_argument("ids", type=int, nargs="+")
    args = parser.parse_args()
    file = "trace/patches.json" if args.trace else "cases.json"
    data = json.loads(Path(__file__).parent.joinpath(file).read_text())
    cases = {}
    for c in data["cases"]:
        j = int(str(c["id"]).split("-")[0])
        if j in cases:
            if cases[j]["cube_sha256"] != c["cube_sha256"]:
                raise ValueError("Conflicting cube definitions")
            cases[j]["windows"].extend(c["windows"])
        else:
            cases[j] = c
    if not set(args.ids).issubset(cases):
        parser.error(f"Choose from {sorted(cases)}")
    for j in dict.fromkeys(args.ids):
        path = Path(f"PHerc0846B-{j:03}.npy")
        ct = build(cases[j])
        with path.open("xb") as f:
            np.save(f, ct, allow_pickle=False)
        print(path, "verified", len(cases[j]["windows"]), "inputs")
