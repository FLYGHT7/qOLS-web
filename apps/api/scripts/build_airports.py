#!/usr/bin/env python3
"""Rebuild apps/api/src/data/airports.json from OurAirports (public domain).

Usage: build_airports.py airports.csv runways.csv
Download both from https://davidmegginson.github.io/ourairports-data/
"""
import csv
import datetime
import json
import math
import re
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "src" / "data" / "airports.json"
FT = 0.3048


def metres(value, digits=1):
    return round(float(value) * FT, digits) if value else None


def length_m(a, b):
    lat = math.radians((a[0] + b[0]) / 2)
    return math.hypot((b[0] - a[0]) * 111_320, (b[1] - a[1]) * 111_320 * math.cos(lat))


def end(row, side):
    lat, lon = row[f"{side}_latitude_deg"], row[f"{side}_longitude_deg"]
    if not lat or not lon:
        return None
    return [
        row[f"{side}_ident"],
        round(float(lat), 6),
        round(float(lon), 6),
        metres(row[f"{side}_elevation_ft"]),
        metres(row[f"{side}_displaced_threshold_ft"]) or 0,
    ]


def main(airports_csv, runways_csv):
    runways = {}
    with open(runways_csv, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row["closed"] == "1":
                continue
            le, he = end(row, "le"), end(row, "he")
            if not le or not he or not 100 <= length_m(le[1:3], he[1:3]) <= 10_000:
                continue
            runways.setdefault(row["airport_ident"], []).append([le, he])

    airports = []
    with open(airports_csv, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            code = row["icao_code"] or row["ident"]
            if row["type"] == "closed" or row["ident"] not in runways or not re.fullmatch(r"[A-Z0-9]{4}", code):
                continue
            airports.append(
                [code, row["name"], row["iso_country"], row["iata_code"], metres(row["elevation_ft"]), runways[row["ident"]]]
            )

    airports.sort(key=lambda a: a[0])
    data = {"source": "OurAirports (public domain)", "date": datetime.date.today().isoformat(), "airports": airports}
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(airports)} airports, {OUT.stat().st_size // 1024} KiB -> {OUT}")


if __name__ == "__main__":
    main(*sys.argv[1:3])
