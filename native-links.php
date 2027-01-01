<?php
defined('ABSPATH') || exit;

function luxureat_current_route() {
    $path = luxureat_static_current_path(); $aliases = luxureat_static_aliases();
    return $path === '' || $path === '__home' ? 'zh' : ($aliases[$path] ?? $path);
}
function luxureat_language_url($lang) {
    $catalog = luxureat_static_seo_catalog(false); $route = luxureat_current_route(); $meta = $catalog[$route] ?? null;
    if ($meta && $meta['lang'] === $lang && luxureat_content_route_available($route)) return luxureat_static_url($route);
    $peer_route = $meta['alternate'] ?? ''; $peer = $catalog[$peer_route] ?? null;
    return $peer && $peer['lang'] === $lang && luxureat_content_route_available($peer_route) ? luxureat_static_url($peer_route) : luxureat_public_page_url($lang, '');
}
function luxureat_header_logo($lang) {
    $logo = luxureat_shared_html('header-logo', $lang);
    if (trim($logo) === '') return '';
    $url = luxureat_public_page_url($lang, '');
    if (!$url) return '<span class="lux-brand">' . $logo . '</span>';
    return '<a class="lux-brand" href="' . esc_url($url) . '">' . $logo . '</a>';
}

// Menu order follows the page layout. All labels, sections and links come
// from published WordPress pages, the catalogue or an explicit editor choice.
function luxureat_page_navigation($lang, $footer = false) {
    $links = '';
    $current = luxureat_current_route();
    // Use the editor's page order. Only unconfigured sites use the base page table.
    $settings = get_option('luxureat_navigation', array())['current']['pages'] ?? null;
    if ($settings === null) $settings = array_fill_keys(array_keys(require __DIR__ . '/routes.php'), array());
    foreach ($settings as $route => $item) {
        if (!preg_match('~^' . preg_quote($lang, '~') . '(?:/[a-z0-9-]+)?$~D', $route)) continue;
        if (!$footer && $route === $lang . '/new') continue;
        $links .= luxureat_page_navigation_link($route, $item, $footer, $current);
    }
    return $links;
}

function luxureat_menu_title($id) {
    $title = preg_replace('/^(?:中文|English)\s*·\s*/u', '', trim(get_the_title($id)));
    return trim(preg_split('/[|｜]/u', $title, 2)[0]);
}

function luxureat_product_menu_sections($lang, $post) {
    $catalog = luxureat_static_seo_catalog(false);
    $links = array();
    $new = $lang . '/new';
    if (isset($catalog[$new]) && luxureat_content_route_available($new)) {
        $title = luxureat_menu_title($catalog[$new]['native_id']);
        if ($title !== '') $links[] = array($title, wp_parse_url(luxureat_static_url($new), PHP_URL_PATH));
    }
    luxureat_category_buttons($post->post_content, function ($match) use ($lang, $catalog, &$links) {
        $key = $match[1];
        $route = $key === 'all' ? $lang . '/product' : luxureat_category_route($lang, $key);
        if ($key !== 'all' && ($catalog[$route]['group'] ?? '') !== $key) return $match[0];
        $title = trim(html_entity_decode(wp_strip_all_tags($match[2]), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
        if ($title !== '' && luxureat_content_route_available($route)) {
            $links[] = array($title, wp_parse_url(luxureat_static_url($route), PHP_URL_PATH));
        }
        return $match[0];
    });
    return $links;
}

function luxureat_public_page_route($lang, $slug) {
    if (!in_array($lang, array('zh', 'en'), true)) return '';
    $route = $lang . ($slug === '' ? '' : '/' . $slug);
    $meta = luxureat_static_seo_catalog(false)[$route] ?? null;
    if (($meta['cms_kind'] ?? '') !== 'page' || ($meta['lang'] ?? '') !== $lang || !luxureat_content_route_available($route)) return '';
    return $route;
}

function luxureat_public_page_url($lang, $slug) {
    $route = luxureat_public_page_route($lang, $slug);
    return $route !== '' ? luxureat_static_url($route) : '';
}

function luxureat_public_page_label($lang, $slug) {
    $route = luxureat_public_page_route($lang, $slug);
    if ($route === '') return '';
    $settings = get_option('luxureat_navigation', array())['current']['pages'][$route] ?? array();
    $entry = luxureat_navigation_entry(luxureat_static_seo_catalog(false)[$route], $settings);
    return $entry['label'] ?? '';
}

// The same editor choices apply to menus, breadcrumb trails and client-side links.
function luxureat_navigation_entry($meta, $settings) {
    $title = luxureat_menu_title($meta['native_id']);
    if ($title === '') return array();
    $post = get_post($meta['native_id']);
    if (!$post) return array();
    $label = $settings['label'] ?? $title;
    $sections = null;
    if (strpos($post->post_content, 'data-lux-nav-') !== false) {
        $tags = new WP_HTML_Tag_Processor($post->post_content);
        if ($tags->next_tag('MAIN')) {
            $text = $tags->get_attribute('data-lux-nav-label');
            if (is_string($text)) $label = trim($text);
            $sections = $tags->get_attribute('data-lux-nav-sections');
        }
    }
    return $label === '' ? array() : compact('label', 'sections', 'post');
}

function luxureat_page_navigation_link($route, $settings = array(), $footer = false, $current = null) {
    $meta = luxureat_static_seo_catalog(false)[$route] ?? null;
    if (!$meta || $meta['cms_kind'] !== 'page' || !luxureat_content_route_available($route)) return '';
    $entry = luxureat_navigation_entry($meta, $settings);
    if (!$entry) return '';
    $label = $entry['label'];
    $sections = $entry['sections'];
    $post = $entry['post'];
    $attrs = ($current ?? luxureat_current_route()) === $route ? ' class="active" aria-current="page"' : '';
    if (!$footer) {
        if ($sections === null && isset($settings['sections'])) {
            $sections = wp_json_encode($settings['sections'], JSON_UNESCAPED_UNICODE);
        } elseif ($sections === null && in_array($route, array('zh/product', 'en/product'), true)) {
            $sections = wp_json_encode(luxureat_product_menu_sections($meta['lang'], $post), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }
        if (is_string($sections)) $attrs .= ' data-lux-nav-sections="' . esc_attr($sections) . '"';
    }
    return '<a data-lux-native-page' . $attrs . ' href="' . esc_url(luxureat_static_url($route)) . '">' . esc_html($label) . '</a>';
}

// Only the matching public page receives its localized presentation fields.
add_action('wp_head', function () {
    $route = luxureat_current_route();
    if (!preg_match('~^(zh|en)/(brand|gallery)$~D', $route) || !luxureat_content_route_available($route)) return;
    $panels = get_option('luxureat_navigation', array())['current']['panels'][$route] ?? array();
    if (!$panels) return;
    foreach ($panels as &$panel) {
        foreach (array('product', 'blog') as $type) {
            if (isset($panel[$type . 'Url']) && !luxureat_content_route_available(substr($route, 0, 3) . $type)) {
                unset($panel[$type . 'Url'], $panel[$type . 'Label']);
            }
        }
    }
    unset($panel);
    wp_print_inline_script_tag('window.LUXUREAT_PAGE_PANELS = ' . wp_json_encode($panels, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) . ';');
});

require_once __DIR__ . '/navigation-editor.php';

add_action('add_meta_boxes_page', function ($post) {
    $route = get_post_meta($post->ID, '_luxureat_migration_route', true);
    if (!in_array($route, array('zh/our-vision', 'en/our-vision'), true)) return;
    add_meta_box('luxureat-page-preview', 'LuxurEat 页面预览', function ($post) use ($route) {
        echo '<p><a class="button" target="_blank" rel="noopener" href="' . esc_url(luxureat_migration_preview_url($route, $post->ID)) . '">预览当前页面</a></p>';
    }, 'page', 'side');
});
function luxureat_native_post_url($post) {
    if (!$post || $post->post_type !== 'post' || $post->post_status !== 'publish' || $post->post_password !== '' || !in_array(get_post_meta($post->ID, '_luxureat_kind', true), array('blog','news','product','recipe','gallery','event','story'), true)) return '';
    $route = get_post_meta($post->ID, '_luxureat_route', true);
    if (!is_string($route) || !preg_match('~^[a-z0-9/-]+(?:#[a-zA-Z0-9_-]+)?$~D', $route) || strpos($route, '..') !== false) return '';
    $parts = explode('#', $route, 2);
    return luxureat_static_url(trim($parts[0], '/'), isset($parts[1]) ? '#' . $parts[1] : '');
}
add_filter('post_link', function ($url, $post) { return luxureat_native_post_url($post) ?: $url; }, 20, 2);
add_action('template_redirect', function () {
    if (!is_singular('post') || is_preview()) return;
    $url = luxureat_native_post_url(get_queried_object());
    if ($url !== '') { wp_safe_redirect($url, 301); exit; }
}, -30);
