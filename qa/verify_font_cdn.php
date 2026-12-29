<?php
// The production package cannot fall back to any Chinese font file or CDN.
define('ABSPATH', __DIR__);
$theme = dirname(__DIR__) . '/.deploy/luxureat-static';
require $theme . '/chinese-fonts.php';
$versions = require $theme . '/asset-versions.php';
if (is_dir($theme . '/assets/fonts/chinese') || glob($theme . '/assets/fonts/*Song*')) throw new RuntimeException('Retired Chinese font in the packaged theme.');
foreach ($versions as $path => $version) {
    if (preg_match('~(?:/chinese/|KingHwa|ZhiSong)~i', $path)) throw new RuntimeException('Retired font in version manifest.');
    if (str_ends_with($path, '.woff2') && $version !== substr(hash_file('sha256', $theme . '/' . $path), 0, 12)) {
        throw new RuntimeException('Version mismatch for ' . $path);
    }
}
$assets = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($theme, FilesystemIterator::SKIP_DOTS));
foreach ($assets as $file) {
    if (!in_array($file->getExtension(), array('css', 'php', 'js'), true)) continue;
    $content = file_get_contents($file->getPathname());
    if (preg_match('~lux-web-(?:body|heading)|(?:/fonts/chinese/|KingHwa|ZhiSong)|data-lux-product-font-(?:links|faces)~i', $content)) {
        throw new RuntimeException('Retired font or remote fallback: ' . $file->getPathname());
    }
}
echo "PASS no packaged local or CDN Chinese fonts, retired range loaders or deferred font links.\n";
