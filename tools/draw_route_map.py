import json, math, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = sys.argv[1]
FONT = sys.argv[2]
OUT = sys.argv[3]

S = 2  # supersample
W, H = 1080 * S, 1920 * S
BLACK = (0, 0, 0)
ORANGE = (255, 82, 0)
MAGENTA = (179, 25, 171)
WHITE = (255, 240, 235)

route = json.load(open(f"{HERE}/route.json"))["routes"][0]
pts = route["geometry"]["coordinates"]
miles = route["distance"] / 1609.34
streets = json.load(open(f"{HERE}/streets.json"))["elements"]
river = json.load(open(f"{HERE}/river.json"))["elements"]

stops = [
    ("START / FINISH", -118.23528, 34.04471, "up"),
    ("ANGEL WINGS", -118.23603, 34.04534, "right"),
    ("SUNNY, THE GRAPEFRUIT TREE", -118.24193, 34.04777, "right"),
    ("LA RISING", -118.24028, 34.04962, "left"),
    ("HOME IS LITTLE TOKYO", -118.23913, 34.04924, "left"),
    ("1ST ST BRIDGE TURNAROUND", -118.22776, 34.04784, "right"),
]

# Rotate so east points up: screen x = -north, screen y = -east.
lat0 = 34.047
k = math.cos(math.radians(lat0))
def proj(lon, lat):
    return (-(lat), -(lon * k))

xs, ys = zip(*[proj(*p) for p in pts])
minx, maxx, miny, maxy = min(xs), max(xs), min(ys), max(ys)
MAP_TOP, MAP_BOT = 430 * S, 1640 * S
MAP_L, MAP_R = 140 * S, 940 * S
scale = min((MAP_R - MAP_L) / (maxx - minx), (MAP_BOT - MAP_TOP) / (maxy - miny))
cx, cy = (minx + maxx) / 2, (miny + maxy) / 2
def xy(lon, lat):
    x, y = proj(lon, lat)
    return ((x - cx) * scale + (MAP_L + MAP_R) / 2, (y - cy) * scale + (MAP_TOP + MAP_BOT) / 2)

img = Image.new("RGB", (W, H), BLACK)

# Streets: faint magenta hairlines.
st = Image.new("RGB", (W, H), BLACK)
d = ImageDraw.Draw(st)
for e in streets:
    g = [xy(p["lon"], p["lat"]) for p in e.get("geometry", [])]
    if len(g) > 1:
        big = e["tags"].get("highway") in ("motorway", "trunk", "primary")
        d.line(g, fill=(60, 12, 58) if big else (38, 8, 37), width=(3 if big else 2) * S)
for e in river:
    g = [xy(p["lon"], p["lat"]) for p in e.get("geometry", [])]
    if len(g) > 1:
        d.line(g, fill=(70, 30, 10), width=14 * S)
img = Image.composite(st, img, Image.new("L", (W, H), 255))

# Route: wide magenta glow, then magenta tube, then hot core.
line = [xy(*p) for p in pts]
glow = Image.new("RGB", (W, H), BLACK)
ImageDraw.Draw(glow).line(line, fill=MAGENTA, width=34 * S, joint="curve")
glow = glow.filter(ImageFilter.GaussianBlur(22 * S))
img = Image.blend(img, glow, 0.0)
img = Image.fromarray if False else img
from PIL import ImageChops
img = ImageChops.add(img, glow)
d = ImageDraw.Draw(img)
d.line(line, fill=MAGENTA, width=12 * S, joint="curve")
d.line(line, fill=(255, 150, 240), width=4 * S, joint="curve")

f_title = ImageFont.truetype(FONT, 230 * S)
f_sub = ImageFont.truetype(FONT, 58 * S)
f_lab = ImageFont.truetype(FONT, 40 * S)
f_num = ImageFont.truetype(FONT, 38 * S)
f_tiny = ImageFont.truetype(FONT, 26 * S)

# Stops: orange glow rings with numbers.
ring_glow = Image.new("RGB", (W, H), BLACK)
rg = ImageDraw.Draw(ring_glow)
for i, (_, lon, lat, _) in enumerate(stops):
    x, y = xy(lon, lat)
    rg.ellipse([x - 40 * S, y - 40 * S, x + 40 * S, y + 40 * S], outline=ORANGE, width=14 * S)
ring_glow = ring_glow.filter(ImageFilter.GaussianBlur(12 * S))
img = ImageChops.add(img, ring_glow)
d = ImageDraw.Draw(img)
for i, (name, lon, lat, side) in enumerate(stops):
    x, y = xy(lon, lat)
    r = 34 * S
    d.ellipse([x - r, y - r, x + r, y + r], fill=BLACK, outline=ORANGE, width=6 * S)
    d.text((x, y + 2 * S), "S" if i == 0 else str(i), font=f_num, fill=WHITE, anchor="mm")
    if side == "right":
        d.text((x + 56 * S, y), name, font=f_lab, fill=ORANGE, anchor="lm")
    elif side == "up":
        d.text((x, y - 56 * S), name, font=f_lab, fill=ORANGE, anchor="ms")
    else:
        d.text((x - 56 * S, y), name, font=f_lab, fill=ORANGE, anchor="rm")

# Type.
TITLE = sys.argv[4] if len(sys.argv) > 4 else "LOOP"
size = 230
while ImageFont.truetype(FONT, size * S).getlength(TITLE) > (W - 120 * S) and size > 60:
    size -= 4
d.text((W / 2, 150 * S), TITLE, font=ImageFont.truetype(FONT, size * S), fill=ORANGE, anchor="mm")
d.text((W / 2, 320 * S), f"{miles:.1f} MI  ·  ARTS DISTRICT + LITTLE TOKYO  ·  FLAT",
       font=f_sub, fill=(220, 110, 215), anchor="mm")
d.text((W / 2, 1760 * S), "WONDERLAND", font=f_sub, fill=ORANGE, anchor="mm")
d.text((W / 2, 1830 * S), "run. walk. tag what you love.", font=f_lab, fill=(220, 110, 215), anchor="mm")

# North arrow (map is rotated: north points left).
ax, ay = 90 * S, 1700 * S
d.line([(ax + 40 * S, ay), (ax - 20 * S, ay)], fill=WHITE, width=4 * S)
d.polygon([(ax - 34 * S, ay), (ax - 14 * S, ay - 12 * S), (ax - 14 * S, ay + 12 * S)], fill=WHITE)
d.text((ax + 10 * S, ay + 34 * S), "N", font=f_tiny, fill=WHITE, anchor="mm")

d.text((W - 30 * S, H - 28 * S), "Map data © OpenStreetMap contributors", font=f_tiny,
       fill=(120, 60, 115), anchor="rs")

img = img.resize((1080, 1920), Image.LANCZOS)
img.save(OUT)
print("saved", OUT, f"{miles:.2f} mi")
