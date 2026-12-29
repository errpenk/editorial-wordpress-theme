<?php
// Synthetic uploads only. No WordPress installation, network, or GD required.
define('ABSPATH', __DIR__);
require __DIR__ . '/../theme/product-hero.php';

function check_hero($ok, $message) {
    if (!$ok) throw new RuntimeException($message);
}
require __DIR__ . '/../theme/image-cdn.php';
function home_url($path) { return 'https://example.test' . $path; }
function is_admin() { return false; }
function wp_get_upload_dir() { return $GLOBALS['uploads']; }
function wp_get_attachment_metadata($id) { return $id === 72 ? $GLOBALS['metadata'] : false; }
function luxureat_origin_upload_images($url) { return $url; }
class HeroEditorError {}
function is_wp_error($result) { return $result instanceof HeroEditorError; }
function wp_get_image_editor($path, $options) {
    $GLOBALS['calls']++;
    if ($path !== $GLOBALS['input'] || $options['output_mime_type'] !== 'image/webp') return new HeroEditorError();
    return new class {
        public function supports_mime_type($type) {
            return $type === 'image/webp' && $GLOBALS['mode'] !== 'unsupported';
        }
        private $resized = false;
        public function set_quality($quality) {
            return $quality === ($this->resized ? 90 : 68) ? true : new HeroEditorError();
        }
        public function resize($width, $height, $crop) {
            if ($width !== 96 || $height !== null || $crop || $GLOBALS['mode'] === 'resize-error') return new HeroEditorError();
            return $this->resized = true;
        }
        public function save($path, $mime) {
            if ($mime !== 'image/webp' || dirname($path) !== dirname($GLOBALS['input'])) return new HeroEditorError();
            $mode = $GLOBALS['mode'];
            $webp = base64_decode('UklGRjAAAABXRUJQVlA4ICQAAABwAQCdASoQAAoAAkA6JaACdAFAAAD+9Vit37f+4/sj+cp0AAA=');
            // Synthetic 96 by 92 WebP with alpha.
            if ($this->resized) $webp = base64_decode('UklGRn4AAABXRUJQVlA4WAoAAAAQAAAAXwAAWwAAQUxQSB8AAAABDzD/ERFCSQA0DA3o344mOPbkTET/JwCn5ZB/DesBAFZQOCA4AAAAkAQAnQEqYABcAD4xGItEIiGhEHQAIAMEtIAAA7sqvl7jT3k306dOnTp06b4AAP7+fJQAAAAAAAA=');
            if ($mode === 'large') $webp .= str_repeat('x', 500);
            if ($mode === 'broken') $webp = 'not an image';
            if ($mode === 'wrong-size') $webp[26] = chr(17);
            if ($mode === 'changed') file_put_contents($GLOBALS['input'], 'changed', FILE_APPEND);
            file_put_contents($path, $webp);
            if ($mode === 'throw') throw new RuntimeException('fixture encoder exception');
            if ($mode === 'failed') return new HeroEditorError();
            return array('path' => $path);
        }
    };
}

$root = realpath(sys_get_temp_dir()) . '/lux-hero-' . bin2hex(random_bytes(8));
$directory = $root . '/2026/01';
$uploads = array('basedir' => $root, 'baseurl' => 'https://example.test/wp-content/uploads');
$metadata = array('file'=>'2026/01/scene.png', 'sizes'=>array('large'=>array('file'=>'scene-large.png')));
$base = $uploads['baseurl'] . '/2026/01/';
$fallback = $base . 'scene-large.png';
$input = $directory . '/scene-large.png';
$original = $directory . '/scene.png';
$png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAABAAAAAKCAIAAAAy3EnLAAAACXBIWXMAAA7EAAAOxAGVKw4bAAAAeElEQVQYlWNkYGBgNbvFag5FbBCGGSoXJshmfosxOHcBAaVmKFzGZbcd2JDU4VEKYTP+8nhAjHvYYIKMvtsaiFQK1bBQRQGXe1B8DJEyu8X4ZeIBwkqRTGR0/5+A7B48SqGenp3LgEUpDvewmt9ifHdrAQGlqD4EAICDsf9Sce8kAAAAAElFTkSuQmCC');
$mode = 'ok';
$calls = 0;
$hero = static function () use ($fallback) { return luxureat_product_phone_hero(72, $fallback); };
mkdir($directory, 0700, true);
try {
    file_put_contents($original, $png);
    check_hero($hero() === $fallback, 'No large rendition');
    file_put_contents($input, $png);
    check_hero(luxureat_product_phone_hero(73, $fallback) === $fallback, 'Wrong attachment');
    foreach (array('https://outside.test/scene-large.png', $base . 'different.png') as $other) {
        check_hero(luxureat_product_phone_hero(72, $other) === $other, 'Foreign or different URL');
    }
    $_GET['preview'] = '1';
    check_hero($hero() === $fallback, 'No preview writes');
    unset($_GET['preview']);
    $lock = fopen($input, 'rb');
    check_hero(flock($lock, LOCK_EX | LOCK_NB) && $hero() === $fallback && !$calls, 'Concurrent reader never waits or encodes');
    fclose($lock);
    foreach (array('unsupported', 'failed', 'throw', 'broken', 'wrong-size', 'large', 'changed') as $mode) {
        check_hero($hero() === $fallback && !glob($directory . '/lux-*'), 'No invalid or partial result: ' . $mode);
    }
    file_put_contents($input, $png);
    $mode = 'ok';
    $first = $hero();
    check_hero(str_starts_with($first, $base . 'lux-phone-') && str_ends_with($first, '.webp'), 'Expected local versioned WebP');
    $file = $directory . '/' . basename($first);
    $size = getimagesize($file);
    check_hero($size[0] === 16 && $size[1] === 10 && $size[2] === IMAGETYPE_WEBP && filesize($file) < strlen($png), 'Smaller, matching dimensions');
    $before = $calls;
    check_hero($hero() === $first && $calls === $before, 'Cache hit must not invoke editor');
    unlink($file);
    check_hero($hero() === $first && $calls === $before + 1, 'Rebuild missing cache file');
    file_put_contents($input, $png . 'v2');
    $new = $hero();
    check_hero($new !== $fallback && $new !== $first, 'Replaced rendition changes URL');
    check_hero(file_get_contents($original) === $png && file_get_contents($input) === $png . 'v2', 'Sources unchanged');
    unlink($original);
    check_hero($hero() === $fallback, 'Missing attachment must never reuse stale cached variant');
    echo "PASS phone hero source isolation, sizing, WebP checks, cache reuse, source updates, concurrent reads and failure cleanup.\n";

    $logo = $base . 'mark.png';
    $input = $directory . '/mark.png';
    $mark = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAMAAAAC4AQMAAACPY3HoAAAABlBMVEUAAAD///+l2Z/dAAAAAXRSTlMAQObYZgAAAAlwSFlzAAAOxAAADsQBlSsOGwAAACxJREFUWMPtybENAAAEADCb/z/0CQ/YJdKujbiUvSohhBBCCCGEEEKIH3FpABGhgvA3jn+wAAAAAElFTkSuQmCC');
    $before = $calls;
    file_put_contents($input, $png);
    check_hero(!luxureat_header_logo_candidates($logo), 'Never upscale a small logo');
    file_put_contents($input, $mark);
    symlink($input, $directory . '/symlink.png');
    foreach (array('https://outside.test/mark.png', $base . 'symlink.png', $base . '../01/mark.png', $logo . '?v=12', $base . 'missing.png') as $other) {
        check_hero(!luxureat_header_logo_candidates($other), 'Only verified plain local PNGs');
    }
    $_GET['preview'] = '1';
    check_hero(!luxureat_header_logo_candidates($logo) && $before === $calls, 'No editor for previews or unsupported logos');
    unset($_GET['preview']);
    foreach (array('resize-error', 'failed', 'large') as $mode) {
        check_hero(!luxureat_header_logo_candidates($logo) && !glob($directory . '/lux-logo-*'), 'Original on logo failure: ' . $mode);
    }
    $mode = 'ok';
    $set = luxureat_header_logo_candidates($logo);
    check_hero(str_starts_with($set['srcset'], $base . 'lux-logo-96-') && str_ends_with($set['srcset'], '.webp 96w, ' . $logo . ' 192w'), 'Responsive logo with original high-density candidate');
    check_hero($set['sizes'] === '(max-width: 767px) 46px, 63px', 'Responsive widths track the original aspect ratio');
    $before = $calls;
    check_hero($set === luxureat_header_logo_candidates($logo) && $before === $calls && file_get_contents($input) === $mark, 'Reuse logo without changing the upload');
    unlink($input);
    check_hero(!luxureat_header_logo_candidates($logo), 'Removed logo cannot reuse a derived image');
    echo "PASS responsive header logo, source checks, smaller WebP validation, fallback and reuse.\n";
} finally {
    foreach (glob($directory . '/*') as $file) unlink($file);
    rmdir($directory);
    rmdir(dirname($directory));
    rmdir($root);
}
