"""Collect unique restaurant, cafe, and hotel leads from OpenStreetMap via Overpass API.

Usage:
    pip install requests
    python scripts/collect_leads.py

Also supports converting manually exported Overpass Turbo JSON/GeoJSON files placed in
data/raw/*.json when network access is unavailable.
"""

import csv
import json
import pathlib
import re
import sys
import time
import urllib.parse
import urllib.request

try:
    import requests
except ImportError:
    requests = None

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]

AREAS = [
    # Priority order: Cebu City first
    "Cebu City",
    "Mandaue City",
    "Lapu-Lapu City",
    "Talisay City",
    "Consolacion",
    "Cordova",
    "Minglanilla",
    "Liloan",
    "Manila",
    "Makati",
    "Quezon City",
    "Taguig",
    "Pasig",
    "Davao City",
    "Iloilo City",
    "Baguio",
    "Tagbilaran",
    "Puerto Princesa",
    "Bacolod",
]

TARGET = 150            # stop once we have this many unique rows
PER_CATEGORY_CAP = 70   # keeps the three categories balanced

QUERY = """[out:json][timeout:180];
area["name"="{area}"]["boundary"="administrative"]->.a;
(
  nwr["amenity"="restaurant"]["name"](area.a);
  nwr["amenity"="cafe"]["name"](area.a);
  nwr["tourism"="hotel"]["name"](area.a);
);
out center tags;"""

CATEGORY = {
    "restaurant": "Restaurant",
    "cafe": "Cafe",
    "hotel": "Hotel",
}

FIELDS = [
    "osm_id",
    "name",
    "category",
    "city",
    "address",
    "phone",
    "email",
    "website",
    "source_url",
    "latitude",
    "longitude",
]

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
RAW.mkdir(parents=True, exist_ok=True)


def area_cache_path(area: str) -> pathlib.Path:
    slug = re.sub(r"[^a-z0-9]+", "_", area.lower()).strip("_")
    return RAW / f"{slug}.json"


def fetch(area: str) -> dict:
    cache = area_cache_path(area)
    if cache.exists():
        print(f"  using cached {cache.name}")
        return json.loads(cache.read_text(encoding="utf-8"))

    for url in ENDPOINTS:
        try:
            payload = {"data": QUERY.format(area=area)}
            headers = {"User-Agent": "mini-crm-lead-collector/1.0"}
            if requests is not None:
                r = requests.post(url, data=payload, headers=headers, timeout=200)
                r.raise_for_status()
                data = r.json()
            else:
                encoded = urllib.parse.urlencode(payload).encode("utf-8")
                req = urllib.request.Request(url, data=encoded, headers=headers, method="POST")
                with urllib.request.urlopen(req, timeout=200) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
            cache.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
            time.sleep(8)  # be polite to the public server
            return data
        except Exception as e:
            print(f"  {url} failed for {area}: {e}")
    return {"elements": []}


def first(tags: dict, *keys: str) -> str:
    for k in keys:
        v = (tags.get(k) or "").strip()
        if v:
            return v
    return ""


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", s.lower()).strip()


def normalize_city(raw_city: str, area: str) -> str:
    city = (raw_city or "").strip()
    if not city:
        return area
    if area == "Cebu City" and city.lower() in {"cebu", "cebú city", "cebu city", "pardo", "san nicolas central"}:
        return "Cebu City"
    return city


def to_row(el: dict, area: str):
    t = el.get("tags", {})
    kind = CATEGORY.get(t.get("amenity")) or CATEGORY.get(t.get("tourism"))
    lat = el.get("lat") if el.get("lat") is not None else el.get("center", {}).get("lat")
    lon = el.get("lon") if el.get("lon") is not None else el.get("center", {}).get("lon")
    name = (t.get("name") or "").strip()
    if not kind or lat is None or lon is None or not name:
        return None

    street = " ".join(p.strip() for p in [t.get("addr:housenumber", ""), t.get("addr:street", "")] if p and p.strip())
    suburb = (t.get("addr:suburb") or t.get("addr:neighbourhood") or "").strip()
    city = (t.get("addr:city") or "").strip()
    parts = [p for p in [street, suburb, city] if p]
    address = ", ".join(parts)
    has_real_address = bool(street)
    if not address:
        address = f"Coordinates {lat:.5f}, {lon:.5f}"

    el_type = el.get("type", "node")
    el_id = el.get("id")
    return {
        "osm_id": f"{el_type}/{el_id}",
        "name": name,
        "category": kind,
        "city": normalize_city(city, area),
        "address": address,
        "phone": first(t, "phone", "contact:phone"),
        "email": first(t, "email", "contact:email"),
        "website": first(t, "website", "contact:website", "url"),
        "source_url": f"https://www.openstreetmap.org/{el_type}/{el_id}",
        "latitude": round(float(lat), 6),
        "longitude": round(float(lon), 6),
        "_real_addr": has_real_address,
    }


def extract_elements_from_geojson(geojson: dict) -> list:
    """Convert an Overpass Turbo GeoJSON export to Overpass-like element dicts."""
    elements = []
    for feat in geojson.get("features", []):
        props = feat.get("properties") or {}
        geom = feat.get("geometry") or {}
        coords = geom.get("coordinates")
        el_id = props.get("@id") or feat.get("id") or ""
        if "/" in str(el_id):
            el_type, raw_id = str(el_id).split("/", 1)
        else:
            el_type, raw_id = "node", str(el_id)
        if geom.get("type") == "Point" and isinstance(coords, list) and len(coords) >= 2:
            lon, lat = coords[0], coords[1]
        else:
            continue
        tags = {k: v for k, v in props.items() if not str(k).startswith("@")}
        elements.append({"type": el_type, "id": raw_id, "lat": lat, "lon": lon, "tags": tags})
    return elements


def load_elements(data: dict) -> list:
    if "elements" in data:
        return data.get("elements", [])
    if data.get("type") == "FeatureCollection":
        return extract_elements_from_geojson(data)
    return []


def main():
    rows, seen_ids, seen_geo, seen_addr = [], set(), set(), set()
    per_cat = {}

    for area in AREAS:
        print(f"Querying {area} ...")
        data = fetch(area)
        els = load_elements(data)
        # rows with a real street address first: better leads
        mapped = [r for r in (to_row(e, area) for e in els) if r]
        mapped.sort(key=lambda r: not r["_real_addr"])
        for r in mapped:
            geo = (norm(r["name"]), round(r["latitude"], 4), round(r["longitude"], 4))
            addr = (norm(r["name"]), norm(r["address"]))
            if r["osm_id"] in seen_ids or geo in seen_geo:
                continue
            if r["_real_addr"] and addr in seen_addr:
                continue
            if per_cat.get(r["category"], 0) >= PER_CATEGORY_CAP:
                continue
            seen_ids.add(r["osm_id"])
            seen_geo.add(geo)
            if r["_real_addr"]:
                seen_addr.add(addr)
            per_cat[r["category"]] = per_cat.get(r["category"], 0) + 1
            rows.append(r)
        print(f"  total unique so far: {len(rows)} ({per_cat})")
        if len(rows) >= TARGET:
            break

    out = ROOT / "data" / "leads.csv"
    with out.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)

    print(f"\nWrote {len(rows)} rows to {out}")
    print("By category:", per_cat)
    if len(rows) < 100:
        print("ERROR: Fewer than 100 unique leads: add more areas or inspect data/raw/", file=sys.stderr)
        sys.exit(1)
    if len(per_cat) < 3:
        print("ERROR: A category is missing from the dataset.", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
