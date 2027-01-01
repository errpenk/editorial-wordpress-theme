<?php
defined('ABSPATH') || exit;

// Choose component groups from the route and the rendered WordPress view.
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
        // A missing recipe renders a plain main element. Its spacing still
        // comes from the library sheet, just as on the collection page.
        if ($key === 'recipe-detail' && !str_contains($view, 'data-text-kind="recipe"')) {
            $active |= $index['optional']['rituals'] ?? 0;
        }
        $GLOBALS['luxureat_style_mask'] = $active;
        $GLOBALS['luxureat_style_files'] = $index['files'] ?? array();
        $GLOBALS['luxureat_optional_styles'] = $index['optional'] ?? array();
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

// Keep each link in the same position as its inline CSS. Normal stylesheet
// links block first paint, including when JavaScript is unavailable.
function luxureat_style_tag($name, $attribute = '') {
    $required = $GLOBALS['luxureat_optional_styles'][$name] ?? 0;
    if ($required && !(($GLOBALS['luxureat_style_mask'] ?? -1) & $required)) return '';
    $attribute = $attribute ?: 'data-lux-sheet="' . esc_attr($name) . '"';
    $file = '';
    $selected = null;
    if (isset($GLOBALS['luxureat_style_files']) && in_array($name, array(
        'tailwind-home', 'tailwind-site', 'newsletter', 'home-editorial', 'our-vision', 'new-arrivals', 'journal'
    ), true)) {
        $file = $name;
    } else {
        $css = luxureat_style_css($name);
        // Extra WordPress blocks may change the selected rules. Only reuse
        // a static variant if its content hash matches the complete selection.
        $cache = $GLOBALS['luxureat_style_files'][$name]['cache'] ?? array();
        if ($cache) {
            $selected = substr(hash('sha256', $css), 0, 12);
            $file = $cache[$selected] ?? '';
        }
    }
    if ($file) {
        $path = '/assets/css/' . $file . '.css';
        $version = is_readable(__DIR__ . $path) ? luxureat_asset_version(__DIR__ . $path) : null;
        if ($version && ($selected === null || $selected === $version)) {
            $href = get_template_directory_uri() . $path . '?ver=' . $version;
            return '<link rel="stylesheet" ' . $attribute . ' href="' . esc_url($href) . '">';
        }
        $css = $css ?? luxureat_style_css($name);
    }
    if (str_contains($css, 'url(')) {
        $css = str_replace(array('url("assets/', 'url("../'), 'url("' . esc_url(get_template_directory_uri()) . '/assets/', $css);
    }
    return '<style ' . $attribute . '>' . $css . '</style>';
}

// Preserve the first-paint cascade and the WordPress block styles between
// the two layers of the blog listing.
function luxureat_home_styles() {
    foreach (array('tailwind-home', 'home-watermarks-lock', 'newsletter', 'home-editorial', 'integration', 'buttons') as $name) {
        echo luxureat_style_tag($name, 'data-lux-home-styles');
    }
}

function luxureat_prepare_blog_styles() {
    $GLOBALS['luxureat_inline_blog'] = is_readable(__DIR__ . '/style-index.json');
}

function luxureat_blog_styles($layer) {
    $names = $layer === 'base' ? array('tailwind-site', 'newsletter') : array('integration', 'buttons', 'reader-share', 'blog-welcome');
    $html = '';
    foreach ($names as $name) $html .= luxureat_style_tag($name, 'data-lux-blog="' . $layer . '"');
    return $html;
}
