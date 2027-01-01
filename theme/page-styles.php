<?php
defined('ABSPATH') || exit;

// Built pages ship the complete applicable cascade with the HTML. Source
// themes still discover their external stylesheet before starting fonts.
function luxureat_early_page_assets($route, $detail_view = null) {
    luxureat_page_image_hint();
    $directory = get_template_directory();
    if (is_readable($directory . '/style-index.json')) {
        $index = json_decode(file_get_contents($directory . '/style-index.json'), true);
        $key = $route === 'product-caviar' ? 'product' : $route;
        if ($detail_view !== null) $key .= '-detail';
        $active = $index['routes'][$key] ?? -1;
        if ($detail_view === null && $route !== 'index' && $route !== 'product' && empty($GLOBALS['luxureat_inline_blog'])) {
            $active |= $index['sections'] ?? 0;
        }
        // The rendered block and shortcode output may include components
        // normally used by other pages. Extra matches only keep more CSS.
        $view = $detail_view ?? $GLOBALS['luxureat_font_view'] ?? '';
        preg_match_all('~\s(?:(?:class|id)\s*=\s*(?:"[^"]*"|\'[^\']*\'|[^\s>]+)|data-[\w-]+)~i', $view, $attrs);
        foreach (preg_split('~[^\w-]+~', implode(' ', $attrs[0])) as $token) {
            $active |= $index['markup'][$token] ?? 0;
        }
        $GLOBALS['luxureat_style_mask'] = $active;
        $GLOBALS['luxureat_style_files'] = $index['files'] ?? array();
        return;
    }
    $base = get_template_directory_uri();
    $styles = array('/integration.css?ver=' . luxureat_asset_version($directory . '/integration.css'));
    if ($route === 'index' || ($route === 'blog' && isset($GLOBALS['luxureat_inline_blog']))) {
        // Source theme fallback when the build index is absent.
        $styles[] = '/assets/css/tailwind.css?v=20261205-soy-seo-performance2';
        $styles[] = '/assets/css/newsletter.css?v=20261205-soy-seo-performance2';
        if ($route === 'index') $styles[] = '/assets/css/home-editorial.css?v=' . luxureat_asset_version($directory . '/assets/css/home-editorial.css');
    }
    foreach ($styles as $path) echo '<link rel="preload" as="style" href="' . esc_url($base . $path) . '">';
}

// Work on ordered byte ranges, never parse CSS in a WordPress request.
// If the index is missing or stale, keep the full cascade.
function luxureat_style_css($name) {
    $file = $name === 'integration' ? '/integration.css' : '/assets/css/' . $name . '.css';
    if ($name === 'tailwind-site' && !is_file(__DIR__ . $file)) $file = '/assets/css/tailwind.css';
    $css = file_get_contents(__DIR__ . $file);
    $index = $GLOBALS['luxureat_style_files'][$name] ?? null;
    $mask = $GLOBALS['luxureat_style_mask'] ?? -1;
    if (!$index || $mask === -1 || $index['checksum'] !== hash('crc32b', $css)) return $css;
    $parts = array();
    $cursor = 0;
    foreach ($index['spans'] as [$start, $end, $flags]) {
        if ($mask & $flags) continue;
        $parts[] = substr($css, $cursor, $start - $cursor);
        $cursor = $end;
    }
    $parts[] = substr($css, $cursor);
    return implode('', $parts);
}

function luxureat_inline_css($names) {
    $css = implode('', array_map('luxureat_style_css', $names));
    if (!str_contains($css, 'url(')) return $css;
    return str_replace(array('url("assets/', 'url("../'), 'url("' . esc_url(get_template_directory_uri()) . '/assets/', $css);
}

function luxureat_inline_style($name) {
    return '<style data-lux-sheet="' . esc_attr($name) . '">' . luxureat_inline_css(array($name)) . '</style>';
}

// Preserve the first-paint cascade and the WordPress block styles between
// the two layers of the blog listing.
function luxureat_home_styles() {
    $names = array('tailwind-home', 'home-watermarks-lock', 'newsletter', 'home-editorial', 'integration', 'buttons');
    echo '<style data-lux-home-styles>' . luxureat_inline_css($names) . '</style>';
}

function luxureat_prepare_blog_styles() {
    $GLOBALS['luxureat_inline_blog'] = is_readable(__DIR__ . '/style-index.json');
}

function luxureat_blog_styles($layer) {
    $names = $layer === 'base' ? array('tailwind-site', 'newsletter') : array('integration', 'buttons', 'reader-share', 'blog-welcome');
    return '<style data-lux-blog="' . $layer . '">' . luxureat_inline_css($names) . '</style>';
}
