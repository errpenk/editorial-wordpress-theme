"""Warm anonymous WordPress pages once after a theme publish. No redirects or cookies."""
from pathlib import Path
import json
import re
import time

from check_public_seo import fetch, inspect

PAGES = ("/", "/product/", "/blog/", "/recipe/", "/en/", "/en/product/", "/en/blog/", "/en/recipe/")
THEME = Path(".deploy/luxureat-static")


def check_product_hero(path, body):
    """Report the selected phone rendition without exposing page content."""
    link = re.search(rb'<link\b[^>]* data-lux-product-hero\b[^>]* href="([^"]+)"', body)
    if not link:
        # A WordPress editor can remove the background or use a picture instead.
        print(f"No responsive product background at {path}", flush=True)
        return
    url = link[1]
    if b'data-lux-bg-phone="' + url + b'"' not in body or b'background-image:url("' + url + b'")' not in body:
        raise ValueError(f"Product preload does not match phone background at {path}")
    webp = bool(re.fullmatch(rb'https://luxureat\.cn/wp-content/uploads/\d{4}/\d{2}/lux-phone-\d+-q\d+-[a-f0-9]{16}\.webp', url))
    fonts = b'<template data-lux-product-font-links>' in body
    print(f"Verified product preload at {path} (WebP={webp}, deferred fonts={fonts}, HTML bytes={len(body)})", flush=True)


class StaleTheme(ValueError):
    """The site is responding but still serving the previous release."""


def check_display(path, body):
    """Reuse the HTML already in memory. Never log text, links or editor data."""
    marker = re.search(rb"window\.LUXUREAT_SHARED\s*=\s*", body)
    if not marker:
        raise ValueError(f"Missing WordPress display settings at {path}")
    payload, _ = json.JSONDecoder().raw_decode(body[marker.end():].decode("utf-8"))
    copy = payload.get("copy")
    pages = payload.get("pages")
    if not isinstance(copy, dict) or not isinstance(pages, dict) or any(
        key.endswith("-id") or not isinstance(value, str) for key, value in copy.items()
    ):
        raise ValueError(f"Unexpected display fields at {path}")
    print(f"Verified WordPress display at {path} (fields={len(copy)}, destinations={len(pages)})", flush=True)


def check_listing(path, body):
    """Validate embedded WordPress cards without issuing another request."""
    if path.endswith("/product/"):
        marker = rb"window\.LUXUREAT_PRODUCT_DATA\s*=\s*"
    elif path.endswith("/recipe/"):
        marker = rb"window\.LUXUREAT_ARTICLE_DATA\s*=\s*\{\s*articles:\s*"
    else:
        return
    match = re.search(marker, body)
    if not match:
        raise ValueError(f"Missing WordPress listing at {path}")
    data, _ = json.JSONDecoder().raw_decode(body[match.end():].decode("utf-8"))
    if path.endswith("/product/"):
        products = data["products"]
        if not isinstance(products, dict) or any(not item.get("url") for item in products.values()):
            raise ValueError(f"Missing product permalink at {path}")
        print(f"Verified product permalinks at {path} (cards={len(products)})", flush=True)
    else:
        filters = [item["recipe"] for item in data.values() if item.get("type") == "recipe"]
        if any(not isinstance(row.get(key), list) for row in filters for key in ("regionIds", "ingredientIds")):
            raise ValueError(f"Missing recipe filter arrays at {path}")
        assigned = sum(bool(row["regionIds"] or row["ingredientIds"]) for row in filters)
        print(f"Verified recipe filters at {path} (cards={len(filters)}, assigned={assigned})", flush=True)


def check_styles(path, body, versions):
    """Check links in the existing response, without fetching static assets."""
    home = path in ("/", "/en/")
    required = [b"tailwind-home" if home else b"tailwind-site", b"newsletter"]
    if home:
        required.append(b"home-editorial")
    head = body.partition(b'</head>')[0]
    links = re.findall(rb'<link\b[^>]*\brel=["\']stylesheet["\'][^>]*>', head, re.I)
    sheets = re.findall(rb'/assets/css/([\w-]+)\.css\?ver=([a-f0-9]{12})\b', b' '.join(links))
    sheets = [(name, version) for name, version in sheets if name in versions]
    if [name for name, _ in sheets if name in required] != required or any(
        versions.get(name) != version for name, version in sheets
    ):
        raise ValueError(f"Unexpected stylesheet order or version at {path}")
    print(f"Verified stylesheet links at {path} (files={len(sheets)})", flush=True)


def check_page(path, body, headers, runtime, revision, styles):
    if b'<meta name="luxureat-build" content="' + revision + b'"' not in body:
        raise StaleTheme(f"Waiting for the new theme at {path}")
    inspect(path, {}, body, headers)
    check_display(path, body)
    check_listing(path, body)
    check_styles(path, body, styles)
    if re.search(r"^set-cookie:", headers, re.I | re.M) or b"</html>" not in body.lower():
        raise ValueError(f"Unexpected anonymous response at {path}")
    if b"assets/js/core.js?ver=" + runtime not in body:
        raise ValueError(f"Waiting for the new theme at {path}")
    # Check actual image candidates and preloads, not the recovery script or
    # secondary font URLs. Some card HTML is embedded in a JavaScript string.
    if (b"image/fetch/f_auto/q_auto:good/https://" in body.replace(b"\\/", b"/") or
            re.search(rb'<link\b[^>]*(?:href|imagesrcset)="https://res\.cloudinary\.com/', body, re.I) or
            re.search(rb'@font-face\s*\{[^}]*src:\s*url\("https://res\.cloudinary\.com/', body, re.I)):
        raise ValueError(f"External primary image or font at {path}")
    if b"Cached page generated by WP-Super-Cache" not in body:
        raise ValueError(f"No public page cache marker at {path}")
    if path in ("/product/", "/en/product/"):
        check_product_hero(path, body)
    print(f"Verified theme, primary resources and page cache at {path}", flush=True)


def warm(runtime, revision, styles):
    # The theme repository webhook is asynchronous. Let a read-only, uncached
    # public route run the existing version check before requesting cached HTML.
    for pause in (18, 30):
        time.sleep(pause)
        try:
            # No browser cache or cookies. Only use this as a WordPress init
            # request, never read or save the document it returns.
            fetch("/wp-json/luxureat/v1/shared/zh/privacy")
            body, headers, _ = fetch("/")
            check_page("/", body, headers, runtime, revision, styles)
            break
        except StaleTheme as error:
            print(error, flush=True)
    else:
        raise ValueError("New homepage unconfirmed, skipping remaining requests")

    # Give the origin time between requests. A cache marker and the release
    # ID on each page suffice without a second fetch of busy pages.
    for path in PAGES[1:]:
        time.sleep(3)
        body, headers, _ = fetch(path)
        check_page(path, body, headers, runtime, revision, styles)


if __name__ == "__main__":
    versions = (THEME / "asset-versions.php").read_bytes()
    version = re.search(rb"'assets/js/core\.js' => '([0-9a-f]{12})'", versions)
    if not version:
        raise SystemExit("Missing built theme version")
    theme = (THEME / "functions.php").read_bytes()
    marker = re.search(rb'<meta name="luxureat-build" content="([a-f0-9]{40})">', theme)
    if not marker:
        raise SystemExit("Missing source commit in the built theme")
    print("Checking deployed source " + marker[1].decode(), flush=True)
    styles = dict(re.findall(rb"'assets/css/([\w-]+)\.css' => '([0-9a-f]{12})'", versions))
    warm(version[1], marker[1], styles)
