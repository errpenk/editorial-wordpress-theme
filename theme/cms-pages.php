<?php
defined('ABSPATH') || exit;

function luxureat_static_routes() {
    // Rebuilding the native catalog invalidates this request's derived layout map.
    $catalog = luxureat_static_seo_catalog(false);
    if (isset($GLOBALS['luxureat_resolved_routes'])) return $GLOBALS['luxureat_resolved_routes'];
    $routes = require get_template_directory() . '/routes.php';
    foreach ($catalog as $route => $meta) {
        if (isset($meta['group'])) {
            $routes[$route] = 'pages/' . $meta['lang'] . '/product.php';
            continue;
        }
        if (!in_array($meta['cms_kind'], array('blog', 'news', 'product', 'recipe'), true)) continue;
        $layout = $meta['product_layout'] ?? $meta['cms_kind'];
        $routes[$route] = 'layouts/' . $meta['lang'] . '/' . $layout . '.php';
    }
    $GLOBALS['luxureat_resolved_routes'] = $routes;
    return $routes;
}

function luxureat_cms_posts($kind) {
    $cache =& $GLOBALS['luxureat_cms_posts'];
    if (isset($cache[$kind])) return $cache[$kind];
    $posts = get_posts(array(
        'post_type' => 'post', 'post_status' => 'publish',
        'numberposts' => -1, 'has_password' => false, 'update_post_term_cache' => false,
        'meta_key' => '_luxureat_kind', 'meta_value' => $kind,
    ));
    $result = array();
    foreach ($posts as $post) {
        $source_id = get_post_meta($post->ID, '_luxureat_source_id', true);
        if (!$source_id) continue;
        $result[$source_id . ':' . get_post_meta($post->ID, '_luxureat_lang', true)] = $post;
    }
    return $cache[$kind] = $result;
}

function luxureat_cms_post($source_id, $lang, $kind) {
    $posts = luxureat_cms_posts($kind);
    return $posts[$source_id . ':' . $lang] ?? null;
}

function luxureat_news_suggestions($source_id, $lang) {
    $choices = array();
    foreach (luxureat_news_data($lang) as $story) {
        if (!empty($story['id']) && $story['id'] !== $source_id && !empty($story[$lang]['title']) && !empty($story['url'])) {
            $choices[$story['id']] = $story;
        }
    }
    if (!$choices) return;
    shuffle($choices);
    $heading = luxureat_copy($lang, 'recommended-reading');
    echo '<nav class="lux-brand-news-links"' . ($heading !== '' ? ' aria-label="' . esc_attr($heading) . '"' : '') . '>';
    if ($heading !== '') echo '<strong>' . esc_html($heading) . '</strong>';
    foreach (array_slice($choices, 0, 3) as $story) {
        echo '<a href="' . esc_url($story['url']) . '" data-news-open="' . esc_attr($story['id']) . '">';
        echo $story['cardImage'] ? '<img loading="lazy" decoding="async" src="' . esc_url($story['cardImage']) . '" alt="">' : '<span></span>';
        echo '<span><small>' . esc_html($story[$lang]['category'] ?? '') . '</small><strong>' . esc_html($story[$lang]['title']) . '</strong></span><span aria-hidden="true">→</span></a>';
    }
    echo '</nav>';
}

function luxureat_detail_content($post, $lang) {
    $content = luxureat_catalog_links(luxureat_origin_upload_images(apply_filters('the_content', $post->post_content)), $lang);
    // Only legacy controls embedded in the rendered body need client indexes.
    // The server-rendered recommendations already link to their public URLs.
    $indexes = array();
    if (preg_match('~\bdata-reader-(?:open|related|archive-item)\s*=~i', $content)) $indexes[] = 'journal-data';
    if (stripos($content, 'data-news-open') !== false) $indexes[] = 'brand-news-data';
    $GLOBALS['luxureat_detail_indexes'][$post->ID] = $indexes;
    return $content;
}

function luxureat_cms_detail($source_id, $lang, $kind) {
    $post = luxureat_cms_post($source_id, $lang, $kind);
    if (!$post) return false;
    $image = get_the_post_thumbnail_url($post->ID, 'full');
    $title = get_the_title($post);
    $parent = $kind === 'news' ? 'brand' : ($kind === 'recipe' ? 'recipe' : 'blog');
    $url = luxureat_public_page_url($lang, $parent);
    $label = luxureat_public_page_label($lang, $parent);
    $trail = '<nav class="lux-breadcrumb" aria-label="' . ($lang === 'zh' ? '面包屑导航' : 'Breadcrumb') . '">';
    if ($url && $label !== '') $trail .= '<a href="' . esc_url($url) . '">' . esc_html($label) . '</a><span aria-hidden="true">/</span>';
    $trail .= '<span aria-current="page">' . esc_html($title) . '</span></nav>';
    echo '<main class="lux-article-page" data-text-entry="' . esc_attr($source_id) . '" data-text-kind="' . esc_attr($kind) . '">';
    if ($kind === 'news') {
        $brand = luxureat_copy($lang, 'brand');
        $category = get_post_meta($post->ID, '_luxureat_news_category', true);
        echo '<article class="lux-brand-news-reader lux-brand-news-seo-page">';
        if ($image) echo '<figure class="lux-brand-news-hero">' . luxureat_origin_upload_images(wp_get_attachment_image(get_post_thumbnail_id($post->ID), 'large', false, array('alt' => get_post_meta(get_post_thumbnail_id($post->ID), '_wp_attachment_image_alt', true) ?: $title, 'loading' => 'eager', 'fetchpriority' => 'high', 'decoding' => 'async', 'sizes' => '(max-width: 760px) 100vw, 1100px'))) . '</figure>';
        echo '<div class="lux-brand-news-sheet"><header><p class="lux-brand-news-meta"><span>' . esc_html(luxureat_news_date($post, $lang)) . '</span><span>' . esc_html($category) . '</span>' . ($brand !== '' ? '<span>' . esc_html($brand) . '</span>' : '') . '</p><h1 id="lux-article-title">' . esc_html($title) . '</h1><p class="lux-brand-news-intro">' . esc_html(get_the_excerpt($post)) . '</p></header><div class="lux-brand-news-copy lux-cms-prose">' . luxureat_detail_content($post, $lang);
        luxureat_news_suggestions($source_id, $lang);
        echo '</div></div></article>' . $trail . '</main>';
        return true;
    }
    echo '<article class="lux-reader-layout lux-academy-reader"><section class="lux-reader-hero"><div class="lux-reader-hero-copy"><h1 id="lux-article-title">' . esc_html($title) . '</h1><p class="lux-reader-summary">' . esc_html(get_the_excerpt($post)) . '</p></div>';
    if ($image) {
        $cover = $kind === 'blog' ? luxureat_blog_metadata($post) : array();
        $attrs = array('loading' => 'eager', 'fetchpriority' => 'high', 'decoding' => 'async', 'sizes' => '(max-width: 708px) calc(100vw - 28px), (max-width: 840px) 680px, (max-width: 1220px) calc(42.5vw - 34px), 485px');
        if (isset($cover['coverAlt'])) $attrs['alt'] = $cover['coverAlt'];
        if ($kind === 'recipe') $attrs['alt'] = luxureat_recipe_alt($post, $lang);
        echo '<figure class="lux-reader-cover">' . luxureat_origin_upload_images(wp_get_attachment_image(get_post_thumbnail_id($post->ID), 'large', false, $attrs));
        echo '</figure>';
    }
    $content = luxureat_detail_content($post, $lang);
    if ($kind === 'recipe') $content = luxureat_cms_recipe_content($content, $source_id, $image);
    echo '</section><section class="lux-reader-content"><aside class="lux-reader-aside">';
    if ($url && $label !== '') echo '<a href="' . esc_url($url) . '">' . esc_html(($lang === 'zh' ? '返回' : 'Back to ') . $label) . '</a>';
    echo '</aside><div class="lux-reader-copy lux-cms-prose">' . $content . '</div></section></article>' . $trail . '</main>';
    return true;
}
