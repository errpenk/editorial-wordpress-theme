<?php
defined('ABSPATH') || exit;

// Render the public entry once. Its head hint and body must agree even when
// WordPress changes the cover, reorders a gallery or removes an image.
function luxureat_prepare_detail($lang) {
    $route = luxureat_current_route();
    $meta = luxureat_static_seo_catalog(false)[$route] ?? null;
    if (!$meta || $meta['lang'] !== $lang || !luxureat_content_route_available($route)) {
        return '<main class="lux-article-page"><p role="status">' . esc_html($lang === 'zh' ? '内容暂时无法访问，请稍后重试。' : 'Content is unavailable. Please try again later.') . '</p></main>';
    }
    $kind = $meta['cms_kind'];
    $source = $meta['cms_source'];
    ob_start();
    $rendered = $kind === 'product'
        ? luxureat_render_product_detail($source, $lang)
        : luxureat_cms_detail($source, $lang, $kind);
    $view = ob_get_clean();
    if (!$rendered) return $view;
    $view = luxureat_cdn_images($view);
    echo luxureat_first_view_image_preload($view, $kind === 'product');

    // Reading now uses the server-rendered document. A second request for
    // the same story and the old dialog script is unnecessary.
    return $view;
}
