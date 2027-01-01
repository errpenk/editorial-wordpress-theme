<?php
// Run the built theme's selectors and URL handling without a WordPress install.
define('ABSPATH', __DIR__ . '/');
[, $dir, $route] = $argv;
$detail = $argv[3] ?? null;
function get_template_directory() { return $GLOBALS['dir']; }
function get_template_directory_uri() { return 'https://example.test/theme'; }
function esc_url($url) { return $url; }
function esc_attr($value) { return htmlspecialchars($value); }
function luxureat_page_image_hint() {}

require $dir . '/page-styles.php';
require $dir . '/chinese-fonts.php';
$GLOBALS['luxureat_font_view'] = '<main></main>';
unset($GLOBALS['luxureat_inline_blog']);
$archive = $route === 'blog' && $detail === null;
if ($archive) luxureat_prepare_blog_styles();
ob_start();
luxureat_early_page_assets($route, $detail);
ob_end_clean();

$styles = ['integration' => luxureat_style_css('integration')];
if ($route === 'index') {
    ob_start();
    luxureat_home_styles();
    $styles['home'] = ob_get_clean();
} elseif ($archive) {
    foreach (['base', 'reader'] as $name) $styles[$name] = luxureat_blog_styles($name);
}
echo json_encode($styles, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
