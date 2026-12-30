<?php
defined('ABSPATH') || exit;

// Re-encode the exact WordPress large rendition. Leave the framing to the
// existing background-size:cover rules, including landscape phone rotation.
function luxureat_product_phone_hero($attachment_id, $fallback_url) {
    $id = (int) $attachment_id;
    if ($id <= 0 || !$fallback_url || is_admin() || isset($_GET['preview']) || isset($_GET['luxureat_migration_preview'])) return $fallback_url;

    $uploads = wp_get_upload_dir();
    $meta = wp_get_attachment_metadata($id);
    if (!empty($uploads['error']) || empty($meta['file']) || empty($meta['sizes']['large']['file'])) return $fallback_url;
    $original = $meta['file'];
    $large = $meta['sizes']['large']['file'];
    if (!preg_match('~^\d{4}/\d{2}/[\w.-]+\.(?:jpe?g|png|webp)$~iD', $original) ||
        !preg_match('~^[\w.-]+\.(?:jpe?g|png)$~iD', $large)) return $fallback_url;

    $relative = dirname($original) . '/';
    $url = $uploads['baseurl'] . '/' . $relative;
    if ($url . $large !== luxureat_origin_upload_images($fallback_url)) return $fallback_url;
    $root = realpath($uploads['basedir']);
    if (!$root || !is_file($root . '/' . $original)) return $fallback_url;
    $variant = luxureat_webp_variant($root . '/' . $relative . $large, 'lux-phone-' . $id, 68);
    return $variant ? $url . $variant['name'] : $fallback_url;
}

// Both the head hint and the header use this same local upload. No attachment
// query or new metadata is needed for a small rendition of the published PNG.
function luxureat_header_logo_candidates($src) {
    if (!is_string($src) || !preg_match('~\.png$~iD', $src) || is_admin() ||
        isset($_GET['preview']) || isset($_GET['luxureat_migration_preview'])) return array();
    $uploads = wp_get_upload_dir();
    if (!empty($uploads['error']) || $uploads['baseurl'] !== home_url('/wp-content/uploads')) return array();
    $base = $uploads['baseurl'] . '/';
    if (!str_starts_with($src, $base)) return array();
    $relative = substr($src, strlen($base));
    if (!preg_match('~^\d{4}/\d{2}/[\w-][\w.-]*\.png$~iD', $relative)) return array();
    $root = realpath($uploads['basedir']);
    if (!$root || is_link($uploads['basedir'])) return array();
    $variant = luxureat_webp_variant($root . '/' . $relative, 'lux-logo-96', 90, 96);
    if (!$variant) return array();

    $small = $base . dirname($relative) . '/' . $variant['name'];
    $ratio = $variant['width'] / $variant['height'];
    // buttons.css fixes the masthead image height at 44px / 60px.
    return array(
        'srcset' => luxureat_image_candidates($small . ' 96w, ' . $src . ' ' . $variant['width'] . 'w'),
        'sizes' => '(max-width: 767px) ' . ceil(44 * $ratio) . 'px, ' . ceil(60 * $ratio) . 'px',
    );
}

// Preserve the source aspect ratio and alpha in the WordPress image editor.
// Phone heroes retain their original dimensions and existing cache names.
function luxureat_webp_variant($source, $prefix, $quality, $width = 0) {
    if (realpath($source) !== $source || !is_file($source) || !is_readable($source)) return false;

    $size = @getimagesize($source);
    $bytes = @filesize($source);
    if (!$size || !$bytes || $size[0] > 1600 || $size[1] > 1600 || !in_array($size[2], array(IMAGETYPE_JPEG, IMAGETYPE_PNG), true)) return false;
    if (!$size[0] || !$size[1] || ($width && ($size[2] !== IMAGETYPE_PNG || $size[0] <= $width))) return false;
    $hash = @hash_file('sha256', $source);
    if (!$hash) return false;
    $name = $prefix . '-q' . $quality . '-' . substr($hash, 0, 16) . '.webp';
    $variant = array('name'=>$name, 'width'=>$size[0], 'height'=>$size[1]);
    $directory = dirname($source) . '/';
    $target = $directory . $name;
    $expected_width = $width ?: $size[0];
    $expected_height = (int) round($size[1] * $expected_width / $size[0]);
    $usable = static function ($file) use ($expected_width, $expected_height, $bytes) {
        if (is_link($file) || !is_file($file) || !is_readable($file)) return false;
        $actual = @getimagesize($file);
        return $actual && $actual[2] === IMAGETYPE_WEBP && $actual[0] === $expected_width &&
            $actual[1] === $expected_height && (@filesize($file) ?: PHP_INT_MAX) < $bytes;
    };
    if ($usable($target)) return $variant;
    if (file_exists($target) || is_link($target) || !is_writable($directory)) return false;

    // Lock the input read-only. A competing render can serve the original
    // immediately. Never publish a partial file or alter attachment metadata.
    $lock = @fopen($source, 'rb');
    if (!$lock) return false;
    $temporary = null;
    try {
        if (!flock($lock, LOCK_EX | LOCK_NB)) return false;
        clearstatcache(true, $target);
        if ($usable($target)) return $variant;
        $editor = wp_get_image_editor($source, array('output_mime_type' => 'image/webp'));
        if (is_wp_error($editor) || !$editor->supports_mime_type('image/webp')) return false;
        if ($width && is_wp_error($editor->resize($width, null, false))) return false;
        if (is_wp_error($editor->set_quality($quality))) return false;
        $temporary = $directory . 'lux-tmp-' . bin2hex(random_bytes(12)) . '.webp';
        $result = $editor->save($temporary, 'image/webp');
        if (is_wp_error($result) || ($result['path'] ?? '') !== $temporary || !$usable($temporary) ||
            @hash_file('sha256', $source) !== $hash || !@rename($temporary, $target)) return false;
        return $variant;
    } catch (Throwable $e) {
        return false;
    } finally {
        if ($temporary && is_file($temporary)) @unlink($temporary);
        fclose($lock);
    }
}
