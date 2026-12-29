<?php
defined('ABSPATH') || exit;

function luxureat_asset_version($file) {
    static $versions;
    if (!isset($versions)) {
        $manifest = __DIR__ . '/asset-versions.php';
        $versions = is_file($manifest) ? require $manifest : array();
    }
    $key = substr($file, strlen(__DIR__) + 1);
    return $versions[$key] ?? filemtime($file);
}

// Preserve the page and reader stylesheet choices without a webfont dependency.
function luxureat_chinese_font_head($route, $detail = false, $view = null) {
    $product_view = $detail && in_array($route, array('product', 'product-caviar'), true) ? $view : null;
    luxureat_early_page_assets($route, $product_view);
}
