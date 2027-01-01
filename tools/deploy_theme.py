"""Notify the existing WordPress installer once, after publishing the theme."""
import json
import os
import sys
import urllib.parse
import urllib.request

SLUG = "luxureat-wordpress-theme"
REPOSITORY = "editorial-wordpress-theme"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def deploy(endpoint):
    url = urllib.parse.urlsplit(endpoint)
    query = urllib.parse.parse_qs(url.query)
    if not (url.scheme == "https" and url.netloc == "luxureat.cn"
            and query.get("type") == ["theme"] and query.get("package") == [SLUG]
            and len(query.get("secret", [])) == 1):
        raise ValueError("Invalid WordPress theme endpoint")
    # Keep the authenticated URL and the full response out of the workflow log.
    request = urllib.request.Request(endpoint, data=b"", method="POST")
    with urllib.request.build_opener(NoRedirect).open(request, timeout=100) as response:
        payload = json.loads(response.read(65536))
        if response.status != 200 or payload.get("success") is not True:
            raise RuntimeError("Deployment could not be confirmed")
        if payload.get("package_type", "theme") != "theme" or payload.get("package_slug") not in (SLUG, REPOSITORY):
            raise RuntimeError("Unexpected deployment target")
        print("Installer confirmed direct repository." if payload["package_slug"] == REPOSITORY else "Installer confirmed migration package.")


if __name__ == "__main__":
    try:
        deploy(os.environ["WORDPRESS_DEPLOY_URL"])
    except Exception:
        sys.exit("WordPress did not confirm the requested deployment. Check its deployment log before retrying.")
    print("WordPress confirmed the theme installation.")
