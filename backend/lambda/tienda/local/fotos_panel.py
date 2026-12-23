"""Genera los tamanos de la tienda para UNA foto subida en el panel. Lo llama fotos.js; no se usa a mano.

  python -I fotos_panel.py <original> <carpeta fotos> <nombre>

Mismas reglas que TIENDA_PROPIA/herramientas/generar_tamanos.py: w360, w540 y w800 en WebP (el numero es el ANCHO) y
correo en JPEG de 400 de ancho, calidad 80, sin agrandar nunca. Ademas: zoom (lado largo hasta 4096) y web (lado
largo 1200). Se endereza segun EXIF, se pasa a sRGB y las salidas no llevan metadatos (ni GPS). No sobrescribe.
"""
import io
import json
import sys
import warnings
from pathlib import Path

try:
    from PIL import Image, ImageCms, ImageOps
except ImportError:
    print(json.dumps({"error": "sin_pillow"}))
    sys.exit(2)

ANCHOS = (360, 540, 800)
MINIMO = 800          # lado largo: menos se ve borroso en la ficha
Image.MAX_IMAGE_PIXELS = 100_000_000
warnings.simplefilter("error", Image.DecompressionBombWarning)


def falla(codigo):
    print(json.dumps({"error": codigo}))
    sys.exit(1)


def a_srgb(im):
    """Las fotos de iPhone vienen en Display P3: sin convertir, los colores de la obra se apagan."""
    perfil = im.info.get("icc_profile")
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        im = im.convert("RGBA")
        fondo = Image.new("RGB", im.size, "white")
        fondo.paste(im, mask=im.split()[-1])
        im = fondo
    if perfil and im.mode in ("RGB", "CMYK"):
        try:
            return ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(perfil)), ImageCms.createProfile("sRGB"), outputMode="RGB")
        except ImageCms.PyCMSError:
            pass
    return im.convert("RGB")


def reducida(im, lado):
    r = min(1, lado / max(im.size))
    return im if r == 1 else im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)


def guardar(im, ruta, formato, calidad):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    im.info = {}                                   # nada de EXIF, GPS, XMP ni comentarios
    extra = {"method": 4} if formato == "WEBP" else {"optimize": True, "progressive": True}
    with open(ruta, "xb") as f:                    # "x": si ya existe, falla en lugar de pisar
        im.save(f, formato, quality=calidad, **extra)


def main(origen, base, nombre):
    base = Path(base)
    try:
        with Image.open(origen, formats=("JPEG", "PNG", "WEBP", "MPO")) as cruda:
            cruda.load()
            im = a_srgb(ImageOps.exif_transpose(cruda))
    except Exception:
        falla("foto_ilegible")
    if max(im.size) < MINIMO:
        falla("foto_chica")
    zoom = reducida(im, 4096)
    w, h = zoom.size
    guardar(zoom.copy(), base / "zoom" / f"{nombre}.webp", "WEBP", 90)
    guardar(reducida(zoom, 1200).copy(), base / "web" / f"{nombre}.webp", "WEBP", 80)
    for carpeta, ancho, formato, ext in [(f"w{a}", a, "WEBP", "webp") for a in ANCHOS] + [("correo", 400, "JPEG", "jpg")]:
        a = min(ancho, w)
        guardar(zoom.resize((a, round(h * a / w)), Image.LANCZOS), base / carpeta / f"{nombre}.{ext}", formato, 80)
    print(json.dumps({"w": w, "h": h}))


if __name__ == "__main__":
    main(*sys.argv[1:4])
