<?php
defined('ABSPATH') || exit;

// Built pages ship the complete applicable cascade with the HTML. Source
// themes still discover their external stylesheet before starting fonts.
function luxureat_early_page_assets($route, $detail_view = null) {
    luxureat_page_image_hint();
    $directory = get_template_directory();
    $base = get_template_directory_uri();
    if ($route === 'index' && is_file($directory . '/home.css')) return;
    if ($route === 'blog' && !empty($GLOBALS['luxureat_inline_blog'])) return;
    if ($route !== 'index' && is_readable($directory . '/inner.css')) {
        // Preserve the full cascade if an editor reused a specialized block.
        $view = $detail_view ?? $GLOBALS['luxureat_font_view'] ?? '';
        $full = $route === 'certification' || strpos($view, 'lux-home-') !== false || strpos($view, 'selected-products') !== false || strpos($view, 'lux-cert-') !== false;
        $GLOBALS['luxureat_inner_sheet'] = $full ? 'integration.css' : 'inner.css';
        // Inspect the same rendered markup we send to the visitor, including
        // any editor blocks and shortcode output. Listings have no detail view.
        if (!$full && $detail_view !== null && strpos($view, 'data-text-entry=') !== false &&
            is_readable($directory . '/article.css') &&
            !preg_match('~\blux-(?:products?|caviar|catalogue|about|channel|collab|collection|event|footprint|gallery|importer|market|vision)-~i', $view)) {
            $GLOBALS['luxureat_inner_sheet'] = 'article.css';
            return;
        }
        // The catalogue bundle includes the full product reader and its dialogs.
        $catalogue = $route === 'product' && !empty($GLOBALS['luxureat_product_listing']);
        $reader = $detail_view !== null && strpos($view, 'data-product-page-reader') !== false;
        if (!$full && ($catalogue || $reader) && $view !== '' &&
            is_readable($directory . '/product-list.css') &&
            !preg_match('~\blux-(?:about|academy|blog|brand|channel|collab|contact|event|footprint|gallery|importer|journal|market|new|news|olive|partnership|recipe(?!-product-link\b)|recent|topic|vision)-~i', $view)) {
            $GLOBALS['luxureat_inner_sheet'] = 'product-list.css';
        }
        return;
    }
    $styles = array('/integration.css?ver=' . luxureat_asset_version($directory . '/integration.css'));
    if ($route === 'index' || ($route === 'blog' && isset($GLOBALS['luxureat_inline_blog']))) {
        // Source theme fallback when the two listing bundles are absent.
        $styles[] = '/assets/css/tailwind-' . ($route === 'index' ? 'home' : 'site') . '.css?v=20261205-soy-seo-performance2';
        $styles[] = '/assets/css/newsletter.css?v=20261205-soy-seo-performance2';
        if ($route === 'index') $styles[] = '/assets/css/home-editorial.css?v=' . luxureat_asset_version($directory . '/assets/css/home-editorial.css');
    }
    foreach ($styles as $path) echo '<link rel="preload" as="style" href="' . esc_url($base . $path) . '">';
}

function luxureat_inline_style($name) {
    // Only fixed theme files are inlined. Keep their original URL bases.
    if ($name === 'integration') {
        $css = file_get_contents(__DIR__ . '/' . $GLOBALS['luxureat_inner_sheet']);
        $css = str_replace('url("assets/', 'url("' . esc_url(get_template_directory_uri()) . '/assets/', $css);
    } else {
        $css = file_get_contents(__DIR__ . '/assets/css/' . $name . '.css');
        if (strpos($css, 'url("../') !== false) {
            $css = str_replace('url("../', 'url("' . esc_url(get_template_directory_uri()) . '/assets/', $css);
        }
    }
    return '<style data-lux-sheet="' . esc_attr($name) . '">' . $css . '</style>';
}

// Apply one complete cascade before first paint. If the range font sheet
// wins a race against a partial layout, hidden text requests dozens of shards.
function luxureat_home_styles() {
    $css = file_get_contents(__DIR__ . '/home.css');
    echo '<style data-lux-home-styles>' . str_replace('__THEME__', esc_url(get_template_directory_uri()), $css) . '</style>';
}

// Only the two listing templates opt in. Never suppress the detail page
// sheets, or the source theme's styles when built files aren't present.
function luxureat_prepare_blog_styles() {
    $GLOBALS['luxureat_inline_blog'] = is_readable(__DIR__ . '/blog-base.css') && is_readable(__DIR__ . '/blog-reader.css');
}

function luxureat_blog_styles($layer) {
    $file = $layer === 'base' ? '/blog-base.css' : '/blog-reader.css';
    $styles = str_replace('__THEME__', esc_url(get_template_directory_uri()), file_get_contents(__DIR__ . $file));
    return '<style data-lux-blog="' . $layer . '">' . $styles . '</style>';
}
