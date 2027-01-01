<?php
// Exercise the actual built styles and the same WordPress tag filter order.
$dir = dirname(__DIR__) . '/.deploy/luxureat-static';
$php = file_get_contents($dir . '/page-styles.php');
$php .= file_get_contents($dir . '/plugin-assets.php');
foreach (array('early_page_assets', 'inline_style', 'static_filter_plugin_style') as $name) {
    if (!preg_match('/function luxureat_' . $name . '\(.*?\n\}/s', $php, $match)) throw new RuntimeException($name);
    eval(str_replace('__DIR__', var_export($dir, true), $match[0]));
}
function luxureat_page_image_hint() { echo 'hero'; }
function get_template_directory() { return $GLOBALS['dir']; }
function get_template_directory_uri() { return 'https://example.test/theme'; }
function esc_url($s) { return $s; }
function esc_attr($s) { return htmlspecialchars($s); }
function luxureat_static_current_path() { return 'en/product'; }
function luxureat_static_aliases() { return array(); }
function luxureat_static_routes() { return array(); }
function check($ok) { if (!$ok) throw new RuntimeException('Unexpected stylesheet delivery'); }

foreach (array('product'=>'', 'contact'=>'<section class="lux-home-hero">', 'certification'=>'') as $route=>$view) {
    $GLOBALS['luxureat_font_view'] = $view;
    ob_start(); luxureat_early_page_assets($route); $hints = ob_get_clean();
    check($hints === 'hero');
    $html = luxureat_static_filter_plugin_style('<link>', 'luxureat-integration');
    check(str_contains($html, '<style data-lux-sheet="integration">'));
    check(str_contains($html, '.lux-product-gallery') && str_contains($html, '.lux-welcome-card'));
    check(str_contains($html, '.lux-home-hero{') === ($route !== 'product'));
    check(str_contains($html, 'url("https://example.test/theme/assets/fonts/') && !str_contains($html, 'url("assets/'));
    check(luxureat_static_filter_plugin_style('<link>', 'other-plugin') === '<link>');
}
$GLOBALS['luxureat_product_listing'] = true;
foreach (array('products-main'=>'product-list.css', 'recipe-topic'=>'inner.css', 'home-hero'=>'integration.css') as $name=>$sheet) {
    $GLOBALS['luxureat_font_view'] = '<main class="lux-' . $name . '">';
    ob_start(); luxureat_early_page_assets('product'); ob_end_clean();
    check($GLOBALS['luxureat_inner_sheet'] === $sheet);
}
unset($GLOBALS['luxureat_product_listing']);
foreach (array('recipe', 'blog', 'brand') as $route) {
    $entry = '<main data-text-entry="item" class="lux-article-page"><div class="lux-reader-copy lux-cms-prose">';
    foreach (array('lux-recipe-video'=>'article.css', 'lux-brand-news-media'=>'article.css',
                   'lux-product-gallery'=>'inner.css', 'lux-event-card'=>'inner.css',
                   'selected-products'=>'integration.css', 'lux-home-hero'=>'integration.css') as $token=>$expected) {
        ob_start(); luxureat_early_page_assets($route, $entry . '<aside class="' . $token . '"></aside></div></main>'); ob_end_clean();
        check($GLOBALS['luxureat_inner_sheet'] === $expected);
    }
    ob_start(); luxureat_early_page_assets($route, '<main class="lux-article-page"></main>'); ob_end_clean();
    check($GLOBALS['luxureat_inner_sheet'] === 'inner.css');
}
foreach (array('product', 'product-caviar') as $route) {
    foreach (array('recipe-product-link'=>'product-list.css', 'recipe-topic'=>'inner.css', 'home-hero'=>'integration.css') as $name=>$sheet) {
        $markup = '<main data-product-page-reader><a class="lux-' . $name . '"></a></main>';
        ob_start(); luxureat_early_page_assets($route, $markup); ob_end_clean();
        check($GLOBALS['luxureat_inner_sheet'] === $sheet);
    }
}
$reader = file_get_contents($dir . '/product-list.css');
foreach (array('.lux-product-gallery', '.lux-recipe-product-link', '.lux-welcome-card') as $required) check(str_contains($reader, $required));
foreach (array('reader-share', 'our-vision', 'buttons', 'product-compare') as $name) {
    check(str_contains(luxureat_static_filter_plugin_style('<link>', 'luxureat-' . $name), 'data-lux-sheet="' . $name . '"'));
}
$services = luxureat_inline_style('market-services');
check(!str_contains($services, 'url("../') && str_contains($services, 'url("https://example.test/theme/assets/'));
// Catalogue text now inherits the system typeface. The city symbols above
// still exercise relative asset rewriting in the same inline stylesheet path.
$catalogues = luxureat_inline_style('import-export-catalogues');
check(str_contains($catalogues, '.lux-catalogue-copy') && !str_contains($catalogues, 'url("../'));
check(!str_contains($catalogues, '@font-face') && !str_contains($catalogues, 'Lux Catalogue Latin'));
foreach (array('home','blog-reader','integration','inner','product-list','article') as $bundle) {
    $css = file_get_contents($dir . '/' . $bundle . '.css');
    // WebKit can paint a stroke on text after a list even with a computed width of zero.
    check(!preg_match('~\bpaint-order\s*:\s*stroke\b~i', $css));
    // A missing root token invalidates every spacing declaration using it.
    foreach (array('section-space','media-space','title-gap','action-gap','picture-gap','caption-gap','image-edge','copy-edge') as $space) {
        check(str_contains($css, '--lux-' . $space . ':'));
    }
    check(str_contains($css, '@layer lux-spacing') && str_contains($css, 'var(--lux-action-gap)'));
    check(str_contains($css, '@layer lux-spacing.sections') === in_array($bundle, array('integration','inner'), true));
    foreach (array('title','section','subhead','body','description','note','action') as $role) {
        check(str_contains($css, '--lux-text-' . $role . ':') && str_contains($css, 'var(--lux-text-' . $role . ')'));
    }
}
echo "PASS template asset URLs, hero-only hints, specialized blocks and control styles.\n";
