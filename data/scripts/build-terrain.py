#!/usr/bin/env python3
"""Builds a region's terrain data from AWS Terrain Tiles (spec 004, DATA-006, DATA-015, DATA-016).

Writes into OUT_DIR:
  terrain.mbtiles          terrarium-encoded lossless WebP tiles, elevations rounded to whole metres (DATA-015).
                           Convert with: pmtiles convert terrain.mbtiles terrain.pmtiles
  elevation-<region>.dem   the engine's elevation grid, every 1/400 degree or coarser for a large region (DATA-006, WEB-028)

Needs Python 3.10+, numpy and Pillow (with WebP support):
  python3 data/scripts/build-terrain.py OUT_DIR --region colorado --bbox -109.06,36.99,-102.04,41.00
"""
import argparse
import concurrent.futures as cf
import io
import math
import os
import sqlite3
import struct
import sys
import time
import urllib.request
import zlib

import numpy as np
from PIL import Image

TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
GRID_PER_DEGREE = 400  # DATA-006: placeholder spacing, about 280 m north to south; large regions pass a coarser one (WEB-028)
GRID_ZOOM = 12  # DATA-006: the grid samples zoom 12 tiles
MAGIC = b'RDSDEM1\0'
ATTRIBUTION = ('Terrain: <a href="https://registry.opendata.aws/terrain-tiles" target="_blank" rel="noopener">AWS Terrain Tiles</a>; '
               '3DEP data courtesy of the U.S. Geological Survey; other sources per '
               '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Joerd</a>')


def tile_x(lon, z):
    return (lon + 180) / 360 * 2 ** z


def tile_y(lat, z):
    return (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * 2 ** z


def tiles_for(bbox, z):
    w, s, e, n = bbox
    x0, x1 = int(tile_x(w, z)), int(tile_x(e, z) - 1e-9)
    y0, y1 = int(tile_y(n, z)), int(tile_y(s, z) - 1e-9)
    return [(z, x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]


def fetch(t):
    url = TILE_URL.format(z=t[0], x=t[1], y=t[2])
    for attempt in range(5):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                return r.read()
        except Exception as err:  # retry network errors with backoff
            if attempt == 4:
                raise RuntimeError(f'{url}: {err}')
            time.sleep(2 ** attempt)


def decode(png):
    a = np.asarray(Image.open(io.BytesIO(png)).convert('RGB'), dtype=np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def encode_webp(h):
    """Terrarium encoding of whole metres (the blue channel is 0), as lossless WebP (DATA-015)."""
    v = np.clip(np.round(h), -32768, 32767).astype(np.int32) + 32768
    rgb = np.stack([v // 256, v % 256, np.zeros_like(v)], axis=-1).astype(np.uint8)
    b = io.BytesIO()
    Image.fromarray(rgb, 'RGB').save(b, format='WEBP', lossless=True, quality=100, method=4)
    return b.getvalue()


def grid_axes(bbox, per_degree=GRID_PER_DEGREE):
    w, s, e, n = bbox
    cols, rows = round((e - w) * per_degree) + 1, round((n - s) * per_degree) + 1
    return np.linspace(w, e, cols), np.linspace(n, s, rows)


def sample_into(grid, lons, lats, t, h):
    """Fills the grid points that fall inside zoom-12 tile t, bilinear between pixel centres."""
    z, x, y = t
    px = (tile_x(lons, z) - x) * 256 - 0.5
    py = (tile_y_arr(lats, z) - y) * 256 - 0.5
    ci = np.nonzero((px >= -0.5) & (px < 255.5))[0]
    ri = np.nonzero((py >= -0.5) & (py < 255.5))[0]
    if not len(ci) or not len(ri):
        return
    fx, fy = np.clip(px[ci], 0, 255), np.clip(py[ri], 0, 255)
    x0, y0 = np.minimum(fx.astype(int), 254), np.minimum(fy.astype(int), 254)
    tx, ty = (fx - x0)[None, :], (fy - y0)[:, None]
    a = h[y0][:, x0] * (1 - tx) + h[y0][:, x0 + 1] * tx
    b = h[y0 + 1][:, x0] * (1 - tx) + h[y0 + 1][:, x0 + 1] * tx
    grid[np.ix_(ri, ci)] = np.round(a * (1 - ty) + b * ty)


def tile_y_arr(lat, z):
    return (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * 2 ** z


def write_dem(path, bbox, grid):
    """DATA-006 file: 64-byte header, then zlib-compressed row deltas as little-endian int16."""
    rows, cols = grid.shape
    g = np.clip(grid, -32768, 32767).astype(np.int32)
    d = g.copy()
    d[:, 1:] = g[:, 1:] - g[:, :-1]
    d = ((d + 32768) % 65536 - 32768).astype('<i2')  # wrap to 16 bits, as the reader does
    head = MAGIC + struct.pack('<4d2I', *bbox, cols, rows)
    head += b'\0' * (64 - len(head))
    with open(path, 'wb') as f:
        f.write(head + zlib.compress(d.tobytes(), 9))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('out_dir')
    ap.add_argument('--region', required=True)
    ap.add_argument('--bbox', required=True, help='west,south,east,north')
    ap.add_argument('--minzoom', type=int, default=5)
    ap.add_argument('--maxzoom', type=int, default=12)
    ap.add_argument('--workers', type=int, default=16)
    ap.add_argument('--grid-per-degree', type=int, default=GRID_PER_DEGREE, help='elevation grid points per degree (WEB-028)')
    a = ap.parse_args()
    bbox = tuple(float(v) for v in a.bbox.split(','))
    os.makedirs(a.out_dir, exist_ok=True)
    mb_path = os.path.join(a.out_dir, 'terrain.mbtiles')
    if os.path.exists(mb_path):
        os.remove(mb_path)
    db = sqlite3.connect(mb_path)
    db.executescript('CREATE TABLE metadata (name TEXT, value TEXT); CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB);')
    meta = {
        'name': f'{a.region} terrain', 'format': 'webp', 'type': 'baselayer', 'encoding': 'terrarium',
        'minzoom': str(a.minzoom), 'maxzoom': str(a.maxzoom), 'bounds': ','.join(str(v) for v in bbox),
        'center': f'{(bbox[0] + bbox[2]) / 2},{(bbox[1] + bbox[3]) / 2},{a.minzoom}', 'attribution': ATTRIBUTION,
    }
    db.executemany('INSERT INTO metadata VALUES (?, ?)', meta.items())

    lons, lats = grid_axes(bbox, a.grid_per_degree)
    print(f'Elevation grid: {len(lons)} by {len(lats)} points, {a.grid_per_degree} per degree', file=sys.stderr)
    grid = np.full((len(lats), len(lons)), np.nan)
    grid_zoom = min(GRID_ZOOM, a.maxzoom)

    def work(t):
        h = decode(fetch(t))
        return t, h, encode_webp(h)

    total_bytes = 0
    for z in range(a.minzoom, a.maxzoom + 1):
        tiles = tiles_for(bbox, z)
        done, zbytes = 0, 0
        with cf.ThreadPoolExecutor(a.workers) as ex:
            for t, h, webp in ex.map(work, tiles):
                db.execute('INSERT INTO tiles VALUES (?, ?, ?, ?)', (z, t[1], 2 ** z - 1 - t[2], webp))
                zbytes += len(webp)
                if z == grid_zoom:
                    sample_into(grid, lons, lats, t, h)
                done += 1
        db.commit()
        total_bytes += zbytes
        print(f'zoom {z}: {done} tiles, {zbytes / 1e6:.1f} MB (total {total_bytes / 1e6:.1f} MB)', flush=True)
    db.execute('CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row)')
    db.commit()
    db.close()

    if np.isnan(grid).any():
        sys.exit(f'{int(np.isnan(grid).sum())} grid points were not covered by any tile')
    dem_path = os.path.join(a.out_dir, f'elevation-{a.region}.dem')
    write_dem(dem_path, bbox, grid)
    print(f'elevation grid: {grid.shape[1]} x {grid.shape[0]} points, {grid.min():.0f} to {grid.max():.0f} m, '
          f'{os.path.getsize(dem_path) / 1e6:.1f} MB', flush=True)


if __name__ == '__main__':
    main()
