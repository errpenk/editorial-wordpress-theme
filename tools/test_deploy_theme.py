"""Simulate WordPress locally. No network or production endpoint required."""
import json
import unittest
from unittest.mock import patch
import deploy_theme as theme

URL = "https://luxureat.cn/?secret=fixture&type=theme&package=luxureat-wordpress-theme"


@patch.object(theme.urllib.request, "build_opener")
class Deployment(unittest.TestCase):
    def test_submit_once(self, build):
        reply = build.return_value.open.return_value.__enter__.return_value
        reply.status = 200
        reply.read.return_value = b'{"success":true,"package_type":"theme","package_slug":"luxureat-wordpress-theme"}'
        theme.deploy(URL)
        self.assertEqual(build.return_value.open.call_count, 1)
        self.assertEqual(build.return_value.open.call_args[0][0].get_method(), "POST")
        self.assertIsNone(theme.NoRedirect().redirect_request())

    def test_direct_repository(self, build):
        reply = build.return_value.open.return_value.__enter__.return_value
        reply.status = 200
        reply.read.return_value = b'{"success":true,"package_type":"theme","package_slug":"editorial-wordpress-theme"}'
        theme.deploy(URL)
        self.assertEqual(build.return_value.open.call_count, 1)

    def test_other_targets_rejected(self, build):
        for old, new in (("luxureat.cn", "example.invalid"), ("https:", "http:"),
                         ("secret", "missing"), ("type=theme","type=plugin"), ("wordpress-theme","other")):
            with self.assertRaises(ValueError):
                theme.deploy(URL.replace(old, new))
        build.assert_not_called()

    def test_reject_incomplete_or_failed_response(self, build):
        reply = build.return_value.open.return_value.__enter__.return_value
        for status, data in ((403, {}), (429, {}), (503, {}), (200, {"success":False}),
                             (200, {"success":True, "package_slug":"unexpected"})):
            reply.status, reply.read.return_value = status, json.dumps(data).encode()
            with self.assertRaises(RuntimeError):
                theme.deploy(URL)
        self.assertEqual(build.return_value.open.call_count, 5)


if __name__ == "__main__":
    unittest.main()
