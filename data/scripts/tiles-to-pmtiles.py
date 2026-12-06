"""WLD-003: packs the engine tiles (tiles/<x>/<y>.json from world-rail.mjs) into one PMTiles archive, tiles.pmtiles,
of gzip-compressed JSON tiles. Needs the `pmtiles` Python package (BSD-3-Clause).

Usage: python3 data/scripts/tiles-to-pmtiles.py <tiles dir> <zoom> <out.pmtiles>
"""
import gzip, os, sys
from pmtiles.tile import zxy_to_tileid, TileType, Compression
from pmtiles.writer import Writer


def pack(tiles_dir, zoom, out):
    tiles = []
    for x in os.listdir(tiles_dir):
        for name in os.listdir(os.path.join(tiles_dir, x)):
            y = int(name.split('.')[0])
            tiles.append((zxy_to_tileid(zoom, int(x), y), os.path.join(tiles_dir, x, name)))
    tiles.sort()  # PMTiles wants tiles in id order; it also makes the archive the same for the same tiles
    with open(out, 'wb') as f:
        w = Writer(f)
        for tile_id, path in tiles:
            with open(path, 'rb') as t:
                w.write_tile(tile_id, gzip.compress(t.read(), compresslevel=9, mtime=0))
        w.finalize(
            {'tile_type': TileType.UNKNOWN, 'tile_compression': Compression.GZIP,
             'min_lon_e7': -1800000000, 'min_lat_e7': -850511287, 'max_lon_e7': 1800000000, 'max_lat_e7': 850511287,
             'center_zoom': zoom, 'center_lon_e7': 0, 'center_lat_e7': 0},
            {'name': 'engine tiles', 'format': 'json', 'attribution': '© OpenStreetMap contributors',
             'description': 'Railway Development Simulator engine tiles (spec 011 WLD-003): JSON, one tile per zoom-%d tile' % zoom})
    return len(tiles)


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    print(f'{pack(sys.argv[1], int(sys.argv[2]), sys.argv[3])} engine tiles packed into {sys.argv[3]}')
