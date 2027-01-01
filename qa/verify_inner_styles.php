<?php
// Exercise the actual built styles and the same WordPress tag filter order.
$dir = dirname(__DIR__) . '/.deploy/luxureat-static';
define('ABSPATH', __DIR__);
require $dir . '/page-styles.php';
require $dir . '/chinese-fonts.php';
$php = file_get_contents($dir . '/plugin-assets.php');
preg_match('/function luxureat_static_filter_plugin_style\(.*?\n\}/s', $php, $match);
eval(str_replace('__DIR__', var_export($dir, true), $match[0]));
function luxureat_page_image_hint() { echo 'hero'; }
function get_template_directory() { return $GLOBALS['dir']; }
function get_template_directory_uri() { return 'https://example.test/theme'; }
function esc_url($s) { return $s; }
function esc_attr($s) { return htmlspecialchars($s); }
function luxureat_static_current_path() { return 'en/product'; }
function luxureat_static_aliases() { return array(); }
function luxureat_static_routes() { return array(); }
function check($ok) { if (!$ok) throw new RuntimeException('Unexpected stylesheet delivery'); }

function styles_for($route, $view = '<main></main>', $detail = false) {
    $GLOBALS['luxureat_font_view'] = $view;
    unset($GLOBALS['luxureat_inline_blog']);
    if ($route === 'blog' && !$detail) luxureat_prepare_blog_styles();
    ob_start();
    luxureat_early_page_assets($route, $detail ? $view : null);
    check(ob_get_clean() === 'hero');
    return luxureat_style_css('integration');
}

$listing = styles_for('product');
$html = luxureat_static_filter_plugin_style('<link>', 'luxureat-integration');
check(str_contains($html, '<style data-lux-sheet="integration">'));
check(str_contains($html, 'url("https://example.test/theme/assets/fonts/') && !str_contains($html, 'url("assets/'));
check(luxureat_static_filter_plugin_style('<link>', 'other-plugin') === '<link>');
check(str_contains($listing, '.lux-products-main') && !str_contains($listing, '.lux-product-storage-gallery{'));
check(str_contains(luxureat_style_css('product-compare'), '#lux-catalogue-filters #product-filters{'));

foreach (array('product', 'product-caviar') as $route) {
    $reader = styles_for($route, '<main data-product-page-reader><a class="lux-recipe-product-link" href="#inquiry"></a></main>', true);
    foreach (array('.lux-product-gallery', '.lux-recipe-product-link', '.lux-welcome-card', '.lux-product-storage-gallery') as $required) {
        check(str_contains($reader, $required));
    }
    check(!str_contains($reader, '.lux-recipe-topic-grid{'));
    $compare = luxureat_style_css('product-compare');
    check(!str_contains($compare, '#lux-catalogue-filters #product-filters{') && str_contains($compare, '.lux-compare-dialog'));
}

// A link to another route must not ship the destination's layout. A real
// editor block, including one inside a reader, must restore its styles.
$plain = styles_for('contact');
check($plain === styles_for('contact', '<a href="/blog/private-label/#product-catalogue" class="lux-about-program-media">Link</a>'));
foreach (array('contact', 'product', 'recipe', 'blog', 'brand') as $route) {
    $detail = $route !== 'contact';
    $markup = '<main data-text-entry="item" class="lux-article-page"><div id="selected-products" class="lux-recipe-topic-grid lux-gallery-hero lux-cert-card lux-event-card lux-product-gallery"></div></main>';
    $css = styles_for($route, $markup, $detail);
    foreach (array('.lux-home-hero{', '.lux-recipe-topic-grid{', '.lux-gallery-hero', '.lux-cert-card', '.lux-event-card', '.lux-product-gallery') as $selector) {
        check(str_contains($css, $selector));
    }
}
// The installable sheets must be exactly the selected bytes. A stale
// version, missing file or extra editor block keeps the original inline path.
foreach (array('product' => ['reader-share', 'product-compare'], 'blog' => ['reader-share']) as $route => $sheets) {
    styles_for($route, '<main></main>', true);
    foreach ($sheets as $name) {
        $css = luxureat_style_css($name);
        $version = substr(hash('sha256', $css), 0, 12);
        $file = $route . '-detail-' . $name . '.css';
        check(file_get_contents($dir . '/assets/css/' . $file) === $css);
        $tag = luxureat_style_tag($name);
        check(str_contains($tag, '<link rel="stylesheet"') && str_contains($tag, '/' . $file . '?ver=' . $version));
        foreach (array('missing-sheet', 'newsletter') as $other) {
            $GLOBALS['luxureat_style_files'][$name]['cache'][$version] = $other;
            check(str_contains(luxureat_style_tag($name), '>' . $css . '</style>'));
        }
    }
}
$article = '<main data-text-kind="recipe"></main>';
$detail = styles_for('recipe', $article, true);
check(!str_contains($detail, '.lux-recipe-topic-grid{') && luxureat_style_tag('rituals') === '');
foreach (array('<main></main>', '<main data-text-kind="recipe"><div data-recipe-library-app></div></main>',
    '<main data-text-kind="recipe"><div class="lux-recipe-library-grid"></div></main>') as $view) {
    styles_for('recipe', $view, true);
    check(str_contains(luxureat_style_tag('rituals'), '.lux-recipe-library-grid'));
}
check(!str_contains(styles_for('blog', '<main></main>', true), '.lux-academy-hero{'));
check(str_contains(styles_for('blog', '<main data-academy-list></main>', true), '.lux-academy-hero{'));
check(!str_contains(styles_for('gallery'), '.lux-map-reset{'));
check(str_contains(styles_for('gallery', '<div data-exhibition-map></div>'), '.lux-map-reset{'));
check(!str_contains(styles_for('brand'), '.lux-gallery-filters{'));
check(str_contains(styles_for('brand', '<form data-gallery-filters></form>'), '.lux-gallery-filters{'));
styles_for('product', '<main data-product-page-reader><div data-caviar-grid></div></main>', true);
check(str_contains(luxureat_style_tag('product-compare'), '#lux-catalogue-filters #product-filters{'));

check(styles_for('unknown') === file_get_contents($dir . '/integration.css'));
styles_for('contact');
$GLOBALS['luxureat_style_files']['integration']['checksum'] = 'mismatched file';
check(luxureat_style_css('integration') === file_get_contents($dir . '/integration.css'));
styles_for('import-export-services');
check(!str_contains(luxureat_style_tag('market-services'), 'media/market-cities/'));
styles_for('china-market-insights');
foreach (array('reader-share', 'our-vision', 'buttons', 'product-compare') as $name) {
    check(str_contains(luxureat_static_filter_plugin_style('<link>', 'luxureat-' . $name), 'data-lux-sheet="' . $name . '"'));
}
$services = luxureat_style_tag('market-services');
check(!str_contains($services, 'url("../') && str_contains($services, 'url("https://example.test/theme/assets/'));
// Catalogue text now inherits the system typeface. The city symbols above
// still exercise relative asset rewriting in the same inline stylesheet path.
$catalogues = luxureat_style_tag('import-export-catalogues');
check(str_contains($catalogues, '.lux-catalogue-copy') && !str_contains($catalogues, 'url("../'));
check(!str_contains($catalogues, '@font-face') && !str_contains($catalogues, 'Lux Catalogue Latin'));
foreach (array('index','blog','unknown','contact','product','recipe') as $route) {
    $css = styles_for($route, '<main data-text-entry="example"></main>', $route === 'recipe');
    // WebKit can paint a stroke on text after a list even with a computed width of zero.
    check(!preg_match('~\bpaint-order\s*:\s*stroke\b~i', $css));
    // A missing root token invalidates every spacing declaration using it.
    foreach (array('section-space','media-space','title-gap','action-gap','picture-gap','caption-gap','image-edge','copy-edge') as $space) {
        check(str_contains($css, '--lux-' . $space . ':'));
    }
    check(str_contains($css, '@layer lux-spacing') && str_contains($css, 'var(--lux-action-gap)'));
    check(str_contains($css, '@layer lux-spacing.sections') === in_array($route, array('unknown','contact'), true));
    foreach (array('title','section','subhead','body','description','note','action') as $role) {
        check(str_contains($css, '--lux-text-' . $role . ':') && str_contains($css, 'var(--lux-text-' . $role . ')'));
    }
}
echo "PASS template asset URLs, hero-only hints, specialized blocks and control styles.\n";
