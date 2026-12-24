"""JPEG para los catalogos de Google y Meta (Meta no acepta WebP). Lo llama feed.js; no se usa a mano.

  python -I feed_jpg.py <lista.json>     lista = [[origen, destino], ...]

Lado largo 1200, sin agrandar; si el lado corto queda bajo 500 se completa con blanco (minimo que piden los dos).
Sin metadatos. Imprime {"ok": n, "mal": [origenes]}.
"""
import json
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    print(json.dumps({"error": "sin_pillow"}))
    sys.exit(2)

ok, mal = 0, []
for origen, destino in json.loads(Path(sys.argv[1]).read_text(encoding="utf-8")):
    try:
        with Image.open(origen) as cruda:
            im = cruda.convert("RGB")
        r = min(1, 1200 / max(im.size))
        if r < 1:
            im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
        if min(im.size) < 500:
            fondo = Image.new("RGB", (max(im.width, 500), max(im.height, 500)), "white")
            fondo.paste(im, ((fondo.width - im.width) // 2, (fondo.height - im.height) // 2))
            im = fondo
        Path(destino).parent.mkdir(parents=True, exist_ok=True)
        im.info = {}
        im.save(destino, "JPEG", quality=82, optimize=True, progressive=True)
        ok += 1
    except Exception:
        mal.append(origen)
print(json.dumps({"ok": ok, "mal": mal}))
