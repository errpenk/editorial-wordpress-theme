<?php
defined('ABSPATH') || exit;

// Keep the full text searchable, but never concatenate separate blocks for a preview.
function luxureat_search_summary($post) {
    $plain = static function ($html) {
        return trim(html_entity_decode(wp_strip_all_tags($html, true), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    };
    $excerpt = $plain($post->post_excerpt ?? '');
    if ($excerpt !== '') return $excerpt;
    $description = get_post_meta($post->ID, '_yoast_wpseo_metadesc', true);
    if ($description && strpos($description, '%%') === false) return $plain($description);

    $body = preg_replace('~<(nav|aside|footer|table|figure|form|script|style)\b[^>]*>.*?</\1>~is', '', $post->post_content);
    preg_match_all('~<p\b[^>]*>(.*?)</p>~is', $body, $paragraphs);
    foreach ($paragraphs[1] as $paragraph) {
        $text = $plain($paragraph);
        if (preg_match('~^(?:延伸阅读|相关阅读|Further reading|Read more)\s*[:：]?~iu', $text)) continue;
        if (preg_match('~[。！？.!?]~u', $text) && preg_match('~.{10}~us', $text)) return $text;
    }
    return '';
}

// Revalidate against live, public WordPress records on every visit. No stale
// fallback after an unpublish, password change, translation edit or media change.
function luxureat_index_response($records, $request) {
    $response = new WP_REST_Response($records);
    if (!is_object($request) || !empty($request['knowledge']) || is_user_logged_in()) {
        $response->header('Cache-Control', 'no-store');
        return $response;
    }
    $etag = 'W/"' . hash('sha256', wp_json_encode($records, JSON_UNESCAPED_UNICODE)) . '"';
    $response->header('ETag', $etag);
    $response->header('Cache-Control', 'private, no-cache, must-revalidate');
    if ($request->get_header('if-none-match') === $etag) {
        $response->set_status(304);
        $response->set_data(null);
    }
    return $response;
}

function luxureat_index_encoding($options, $request) {
    return preg_match('~^/luxureat/v1/(search|academy)/(zh|en)$~D', $request->get_route())
        ? $options | JSON_UNESCAPED_UNICODE : $options;
}


function luxureat_product_search_names($lang) {
    $names = array();
    $other = $lang === 'zh' ? 'en' : 'zh';
    foreach (luxureat_cms_posts('product') as $post) {
        $data = luxureat_public_product($post, $other);
        if (!empty($data['id'])) $names[$data['id']] = html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    }
    return $names;
}

function luxureat_content_search($request) {
    $lang = $request['lang'];
    $quick = empty($request['knowledge']) && ($request['view'] ?? '') === 'quick';
    $names = empty($request['knowledge']) ? luxureat_product_search_names($lang) : array();
    $catalogue = empty($request['knowledge']) ? luxureat_public_page_url($lang, 'product') : '';
    $items = array();
    foreach (array('blog', 'recipe', 'news', 'product', 'gallery', 'event', 'story') as $kind) {
        // Only product results display thumbnails. Knowledge exports use no images.
        $posts = $kind === 'product' && empty($request['knowledge']) ? luxureat_card_posts($kind, $lang) : luxureat_cms_posts($kind);
        foreach ($posts as $post) {
            if ($post->post_status !== 'publish' || $post->post_password !== '' || get_post_meta($post->ID, '_luxureat_lang', true) !== $lang) continue;
            $product = $kind === 'product' ? luxureat_public_product($post, $lang) : null;
            $href = $kind === 'product' ? ($product['url'] ?? '') : luxureat_native_post_url($post);
            if ($href === '') continue;
            $search_content = $post->post_content;
            // Knowledge imports use the authored recap once; site search retains the full body.
            if ($kind === 'product' && !empty($request['knowledge'])) {
                $slots = luxureat_product_body_slots($search_content, array());
                if (!is_wp_error($slots) && !empty($slots['summaryHtml'])) $search_content = $slots['summaryHtml'];
            }
            $item = array(
                'type' => $kind === 'story' ? 'article' : $kind,
                'title' => html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                'href' => $href,
                'date' => in_array($kind, array('blog', 'news'), true) ? get_the_date('Y-m-d', $post) : '',
                'sortDate' => in_array($kind, array('blog', 'news'), true) ? get_the_date('Y-m-d H:i:s', $post) : '',
                'text' => $quick ? '' : html_entity_decode(wp_strip_all_tags($post->post_excerpt . ' ' . preg_replace('~>~', '> ', $search_content), true), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            );
            if (empty($request['knowledge'])) {
                $item['summary'] = luxureat_search_summary($post);
                if ($kind === 'product') {
                    // Reuse the published cover for the image grid without loading the product catalogue.
                    $item['image'] = luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium_large') ?: '');
                    $item['imageSmall'] = luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium') ?: '');
                    foreach (array('sku', 'brand', 'unit', 'eyebrow', 'category') as $field) {
                        if (is_string($product[$field] ?? null)) $item[$field] = $product[$field];
                    }
                    $item['alias'] = $names[$product['id']] ?? '';
                    if (!empty($product['formats'])) $item['formatLabels'] = array_column($product['formats'], 'label');
                    $source = get_post_meta($post->ID, '_luxureat_source_id', true);
                    if ($catalogue !== '' && preg_match('/^' . preg_quote($lang, '/') . '-[a-z0-9-]+$/D', $source)) {
                        $item['readerHref'] = $catalogue . '#product-' . $source;
                    }
                }
            }
            $items[] = $item;
        }
    }
    $enabled = get_option('luxureat_migration_enabled', array());
    foreach (luxureat_migration_pages() as $route => $post) {
        if (!in_array($route, $enabled, true) || $post->post_status !== 'publish' || $post->post_password !== '' || strpos($post->post_content, '<?') !== false || (strpos($route, 'en') === 0 ? 'en' : 'zh') !== $lang) continue;
        $title = get_post_meta($post->ID, '_yoast_wpseo_title', true);
        if ($title && function_exists('wpseo_replace_vars')) $title = wpseo_replace_vars($title, $post);
        $items[] = array(
            'type' => 'page',
            'summary' => empty($request['knowledge']) ? luxureat_search_summary($post) : '',
            'title' => html_entity_decode($title ?: preg_replace('~^(?:中文|English) · ~u', '', get_the_title($post)), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'href' => luxureat_static_url($route),
            'date' => '',
            'text' => $quick ? '' : html_entity_decode(wp_strip_all_tags(preg_replace('~>~', '> ', $post->post_content), true), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
        );
    }
    if (function_exists('luxureat_category_slugs') && empty($request['knowledge'])) {
        foreach (luxureat_static_seo_catalog(false) as $route=>$meta) {
            if (!isset($meta['group']) || $meta['lang'] !== $lang || !$meta['indexable'] || !luxureat_content_route_available($route)) continue;
            $fields = luxureat_route_seo_text($route);
            $items[] = array('type'=>'page','title'=>$meta['label'],'href'=>luxureat_static_url($route),
                'summary'=>$fields['description'],'date'=>'','text'=>$quick ? '' : $fields['description']);
        }
    }
    return luxureat_index_response($items, $request);
}
