<?php
defined('ABSPATH') || exit;

function luxureat_static_trim_plugin_assets() {
    $path = luxureat_static_current_path();
    $aliases = luxureat_static_aliases();
    $path = isset($aliases[$path]) ? $aliases[$path] : ($path === '' ? 'zh' : $path);
    if (!isset(luxureat_static_routes()[$path])) {
        return;
    }

    foreach (array('woocommerce-layout', 'woocommerce-smallscreen', 'woocommerce-general', 'wc-blocks-style') as $handle) {
        wp_dequeue_style($handle);
    }
    foreach (array(
        'wc-jquery-blockui', 'wc-add-to-cart', 'wc-js-cookie', 'woocommerce',
        'woocommerce-analytics', 'woocommerce-analytics-client', 'sourcebuster-js',
        'wc-order-attribution', 'googlesitekit-events-provider-woocommerce',
        'jetpack-stats', 'jquery', 'jquery-core', 'jquery-migrate'
    ) as $handle) {
        wp_dequeue_script($handle);
    }
}
add_action('wp_enqueue_scripts', 'luxureat_static_trim_plugin_assets', 999);
add_action('wp_print_styles', 'luxureat_static_trim_plugin_assets', PHP_INT_MAX);
remove_action('wp_head', 'print_emoji_detection_script', 7);
remove_action('wp_print_styles', 'print_emoji_styles');
remove_action('wp_enqueue_scripts', 'wp_enqueue_emoji_styles');
add_filter('emoji_svg_url', '__return_false');

function luxureat_static_resource_hints($urls, $relation_type) {
    if ($relation_type !== 'preconnect') {
        return $urls;
    }
    return array_values(array_filter($urls, function ($url) {
        $href = is_array($url) && isset($url['href']) ? $url['href'] : $url;
        return !preg_match('#^(?:(?:https?:)?//)?[ic]0\.wp\.com/?$#i', (string) $href);
    }));
}
add_filter('wp_resource_hints', 'luxureat_static_resource_hints', PHP_INT_MAX, 2);

function luxureat_static_filter_plugin_style($html, $handle) {
    $path = luxureat_static_current_path();
    $aliases = luxureat_static_aliases();
    $path = isset($aliases[$path]) ? $aliases[$path] : ($path === '' ? 'zh' : $path);
    if (!empty($GLOBALS['luxureat_inline_blog'])) {
        if ($handle === 'luxureat-integration') return luxureat_blog_styles('reader');
        if (in_array($handle, array('luxureat-buttons', 'luxureat-reader-share'), true)) return '';
    }
    if (in_array($path, array('zh', 'en', '__home'), true) && is_readable(__DIR__ . '/style-index.json') &&
        in_array($handle, array('luxureat-integration', 'luxureat-buttons'), true)) return '';
    if ($handle === 'luxureat-integration' && isset($GLOBALS['luxureat_style_mask'])) return luxureat_inline_style('integration');
    if (in_array($handle, array('luxureat-buttons', 'luxureat-reader-share', 'luxureat-product-compare', 'luxureat-our-vision'), true)) {
        return luxureat_inline_style(substr($handle, strlen('luxureat-')));
    }
    if (isset(luxureat_static_routes()[$path]) && in_array($handle, array('wc-blocks-style', 'woocommerce-inline'), true)) {
        return '';
    }
    return $html;
}
add_filter('style_loader_tag', 'luxureat_static_filter_plugin_style', PHP_INT_MAX, 2);

function luxureat_static_delay_analytics($tag, $handle, $src) {
    $path = luxureat_static_current_path();
    $aliases = luxureat_static_aliases();
    $path = isset($aliases[$path]) ? $aliases[$path] : ($path === '' ? 'zh' : $path);
    if (in_array($handle, array('google_gtagjs', 'googlesitekit-events-provider-content-events'), true)
        && isset(luxureat_static_routes()[$path])) {
        return '<template data-lux-analytics-scripts>' . $tag . '</template>';
    }
    return $tag;
}
add_filter('script_loader_tag', 'luxureat_static_delay_analytics', PHP_INT_MAX, 3);
