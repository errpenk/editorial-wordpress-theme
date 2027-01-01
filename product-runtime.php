<?php
defined('ABSPATH') || exit;

function luxureat_product_media_roles($data) {
    $roles = array();
    foreach ($data['gallery'] ?? array() as $index => $url) if (is_string($url) && $url !== '') $roles['gallery/' . $index] = array('url' => $url, 'type' => 'image');
    foreach (array('showcaseMedia', 'storyMedia', 'storageImages') as $group) foreach ($data[$group] ?? array() as $index => $item) {
        foreach (array('src', 'poster', 'mobileSrc', 'thumbSrc') as $key) if (!empty($item[$key]) && is_string($item[$key])) $roles[$group . '/' . $index . '/' . $key] = array('url' => $item[$key], 'type' => $key === 'src' && ($item['type'] ?? '') === 'video' ? 'video' : 'image');
    }
    foreach (array('videoUrls', 'showcaseVideoUrls') as $group) foreach ($data[$group] ?? array() as $index => $url) if (is_string($url) && $url !== '') $roles[$group . '/' . $index] = array('url' => $url, 'type' => 'video');
    if (!empty($data['storageLogo']) && is_string($data['storageLogo'])) $roles['storageLogo'] = array('url' => $data['storageLogo'], 'type' => 'image');
    foreach (array('brochure', 'cataloguePdf', 'specificationPdf') as $key) if (!empty($data[$key]) && is_string($data[$key])) $roles[$key] = array('url' => $data[$key], 'type' => 'application/pdf');
    return $roles;
}

function luxureat_content_attachment_id($post, $url) {
    $url = strtok(luxureat_origin_upload_images($url), '?');
    $id = attachment_url_to_postid($url);
    if ($id) return (int) $id;
    $owned = get_post_meta($post->ID, '_luxureat_media_ids', true);
    foreach (is_array($owned) ? $owned : array() as $candidate) {
        foreach (array(wp_get_attachment_url($candidate), wp_get_original_image_url($candidate)) as $known) if ($known && luxureat_origin_upload_images($known) === $url) return (int) $candidate;
    }
    return 0;
}

function luxureat_product_attachment_url($id, $type) {
    if ((!is_int($id) && !(is_string($id) && ctype_digit($id))) || (int) $id < 1) return new WP_Error('luxureat_product_media', 'Invalid media attachment ID.');
    $attachment = get_post((int) $id);
    if (!$attachment || $attachment->post_type !== 'attachment' || !in_array($attachment->post_status, array('inherit', 'publish'), true) || $attachment->post_password !== '') return new WP_Error('luxureat_product_media', 'Media attachment unavailable.');
    $mime = get_post_mime_type($attachment);
    if (in_array($type, array('image', 'video'), true) ? strpos($mime, $type . '/') !== 0 : $mime !== $type) return new WP_Error('luxureat_product_media', 'Media type does not match its role.');
    $url = ($type === 'image' ? wp_get_original_image_url($attachment->ID) : false) ?: wp_get_attachment_url($attachment->ID);
    return $url ? luxureat_origin_upload_images($url) : new WP_Error('luxureat_product_media', 'Media URL unavailable.');
}

function luxureat_product_media_ids($post, $data) {
    $ids = array();
    foreach (luxureat_product_media_roles($data) as $path => $role) {
        $id = luxureat_content_attachment_id($post, $role['url']);
        if (!$id) return new WP_Error('luxureat_product_media', 'Unresolved WordPress media role: ' . $path);
        $url = luxureat_product_attachment_url($id, $role['type']);
        if (is_wp_error($url)) return $url;
        $ids[$path] = $id;
    }
    return $ids;
}

function luxureat_product_resolve_media($post, $data, &$image_ids = array()) {
    $stored = json_decode(get_post_meta($post->ID, '_luxureat_product_data', true), true);
    $linked_cover = !isset($stored['galleryIds']) && isset($stored['gallery'][0]) && $stored['gallery'][0] === ($stored['image'] ?? null);
    $roles = luxureat_product_media_roles($data);
    $data['videoPosters'] = array();
    $data['documentLanguages'] = array();
    // Prime the media for this product in one round trip. Every attachment
    // still goes through the normal visibility, password and type checks.
    $image_ids = array();
    $media = $data['mediaAttachmentIds'] ?? array();
    if (is_array($media) && function_exists('_prime_post_caches')) {
        $ids = array();
        foreach (array_intersect_key($media, $roles) as $id) {
            if (is_numeric($id) && (int) $id > 0) $ids[(int) $id] = (int) $id;
        }
        if (count($ids) > 1) _prime_post_caches(array_values($ids), false, true);
    }
    foreach ($data['mediaAttachmentIds'] ?? array() as $path => $id) {
        if (!isset($roles[$path]) || ($path === 'gallery/0' && $linked_cover)) continue;
        $url = luxureat_product_attachment_url($id, $roles[$path]['type']);
        // A removed decorative mark must not take the entire product offline.
        if ($path === 'storageLogo' && is_wp_error($url)) {
            unset($data[$path], $data['mediaAttachmentIds'][$path]);
            continue;
        }
        if (is_wp_error($url)) return $url;
        $value = &$data;
        foreach (explode('/', $path) as $key) $value = &$value[$key];
        $value = $url;
        unset($value);
        if ($roles[$path]['type'] === 'image') $image_ids[$url] = (int) $id;
        if ($roles[$path]['type'] === 'application/pdf') {
            $language = get_post_meta((int) $id, '_luxureat_document_language', true);
            if (in_array($language, array('zh', 'en'), true)) $data['documentLanguages'][$path] = $language;
        }
        if ($roles[$path]['type'] === 'video') {
            $data['mediaMimeTypes'][$url] = get_post_mime_type((int) $id);
            $poster_id = get_post_thumbnail_id((int) $id);
            if ($poster_id) {
                $poster = luxureat_product_attachment_url($poster_id, 'image');
                if (!is_wp_error($poster)) {
                    $data['videoPosters'][$url] = $poster;
                    $image_ids[$poster] = (int) $poster_id;
                }
            }
        }
    }
    return $data;
}

function luxureat_product_body_slots($content, $summaries, $references = array()) {
    $result = array('proseHtml' => '', 'facts' => array());
    if (trim($content) === '') return $result;
    if (!class_exists('DOMDocument')) return new WP_Error('luxureat_product_parser', 'Product content unavailable.', array('status' => 503));
    $document = new DOMDocument();
    $previous = libxml_use_internal_errors(true);
    try { $loaded = $document->loadHTML('<?xml encoding="UTF-8">' . $content, LIBXML_NONET); }
    finally { libxml_clear_errors(); libxml_use_internal_errors($previous); }
    if (!$loaded) return new WP_Error('luxureat_product_parser', 'Product content unavailable.', array('status' => 503));
    $body = $document->getElementsByTagName('body')->item(0);
    if (!$body) return $result;
    $first = true; $after_facts = false;
    $inner = function ($node) use ($document) {
        $html = '';
        foreach ($node->childNodes as $child) $html .= $document->saveHTML($child);
        return $html;
    };
    foreach ($body->childNodes as $node) {
        if ($node->nodeType !== XML_ELEMENT_NODE) {
            if ($node->nodeType === XML_TEXT_NODE && trim($node->textContent) !== '') $result['proseHtml'] .= $document->saveHTML($node);
            continue;
        }
        if ($node->nodeName === 'section') {
            $classes = preg_split('/\s+/', $node->getAttribute('class'));
            if (in_array('lux-product-summary-table', $classes, true)) {
                $node->setAttribute('id', 'lux-product-information');
                $node->setAttribute('tabindex', '-1');
                $result['summaryHtml'] = ($result['summaryHtml'] ?? '') . $document->saveHTML($node);
                continue;
            }
            if (in_array('lux-product-faq', $classes, true)) {
                if ($node->getElementsByTagName('summary')->length) {
                    $node->setAttribute('id', 'lux-product-faq');
                    $node->setAttribute('tabindex', '-1');
                    $result['faqHtml'] = $document->saveHTML($node);
                }
                continue;
            }
        }
        // The imported leading paragraph duplicates the separately editable native summary.
        if ($first && $node->nodeName === 'p' && in_array($node->textContent, $summaries, true)) { $first = false; continue; }
        $first = false;
        if ($node->nodeName === 'dl' && !$after_facts) {
            $label = null;
            foreach ($node->childNodes as $fact) {
                if ($fact->nodeName === 'dt') $label = $inner($fact);
                if ($fact->nodeName === 'dd' && $label !== null) {
                    $row = array('labelHtml' => $label, 'valueHtml' => $inner($fact));
                    if ($fact->getAttribute('data-luxureat-nutrition') === '1') $row['nutrition'] = true;
                    $result['facts'][] = $row; $label = null;
                }
            }
            $after_facts = true;
            continue;
        }
        if ($after_facts) {
            $images = $node->getElementsByTagName('img');
            $videos = $node->getElementsByTagName('video');
            $video = $node->nodeName === 'video' ? $node : ($videos->length === 1 ? $videos->item(0) : null);
            if ($node->nodeName === 'figure' && $node->getAttribute('class') === '' && $images->length === 1 && !$video && trim($node->textContent) === '') {
                $src = $images->item(0)->getAttribute('src');
                $src = $references['originals'][$src] ?? $src;
                if (in_array($src, $references['media'] ?? array(), true)) continue;
            }
            if ($node->getAttribute('class') === '' && $video && !$images->length && trim($node->textContent) === '') {
                $src = $video->getAttribute('src');
                if (!$src && $video->getElementsByTagName('source')->length) $src = $video->getElementsByTagName('source')->item(0)->getAttribute('src') ?: $video->getElementsByTagName('source')->item(0)->getAttribute('data-src');
                if (in_array($src, $references['media'] ?? array(), true)) continue;
            }
            $links = $node->getElementsByTagName('a');
            if ($node->nodeName === 'p' && $node->getAttribute('class') === '' && $links->length === 1 && !$links->item(0)->hasAttribute('target') && !$links->item(0)->hasAttribute('rel') && trim($node->textContent) === trim($links->item(0)->textContent)) {
                $href = $links->item(0)->getAttribute('href'); $label = trim($links->item(0)->textContent);
                if (in_array(array('href' => $href, 'label' => $label), $references['links'] ?? array(), true)) continue;
                if (in_array($href, $references['media'] ?? array(), true) && $label === basename(parse_url($href, PHP_URL_PATH))) continue;
            }
        }
        $result['proseHtml'] .= $document->saveHTML($node);
    }
    return $result;
}

// Resolve old reader links against the destination's current WordPress route.
// Keep editorial links in place and omit their duplicates from both reader menus.
function luxureat_product_filter_recommendations(&$product, $slots, $lang) {
    $tags = new WP_HTML_Tag_Processor($slots['proseHtml'] . ($slots['summaryHtml'] ?? '') . ($slots['faqHtml'] ?? ''));
    $body_links = array();
    $origin = rtrim(home_url('/'), '/');
    $key = static function ($href) use ($origin) {
        return strpos($href, $origin . '/') === 0 ? substr($href, strlen($origin)) : $href;
    };
    while ($tags->next_tag('A')) {
        $href = $tags->get_attribute('href');
        if (is_string($href) && $href !== '') $body_links[$key($href)] = true;
    }
    if (isset($product['brochureGuide']['href']) && isset($body_links[$key($product['brochureGuide']['href'])])) unset($product['brochureGuide']);
    if (!empty($product['relatedContent']['links'])) {
        $keep = array();
        foreach ($product['relatedContent']['links'] as $link) {
            $link[1] = luxureat_product_guide_href($link[1] ?? '', $lang);
            if ($link[1] !== '' && !isset($body_links[$key($link[1])])) $keep[] = $link;
        }
        if ($keep) $product['relatedContent']['links'] = $keep;
        else unset($product['relatedContent']);
    }
    if (!empty($product['relatedLinks'])) {
        $keep = array();
        foreach ($product['relatedLinks'] as $link) {
            $link['href'] = luxureat_product_guide_href($link['href'] ?? '', $lang);
            if ($link['href'] !== '' && !isset($body_links[$key($link['href'])])) $keep[] = $link;
        }
        if ($keep) $product['relatedLinks'] = $keep;
        else unset($product['relatedLinks']);
    }
}

function luxureat_product_guide_href($href, $lang) {
    if (!is_string($href) || trim($href) === '') return '';
    $origin = rtrim(home_url('/'), '/');
    $local = str_starts_with($href, $origin . '/') ? substr($href, strlen($origin)) : $href;
    // Keep custom destinations intact. Only validate managed detail links.
    if (preg_match('~^/((?:en/)?(?:blog|recipe|news|product)/[a-z0-9-]+)/?(?:[?#].*)?$~D', $local, $match)) {
        return luxureat_content_route_available($match[1]) ? $href : '';
    }
    if (preg_match('~^/(en/)?brand/#news-([a-z0-9-]+)$~D', $local, $match)) {
        return luxureat_native_post_url(luxureat_cms_post($match[2], $match[1] ? 'en' : 'zh', 'news'));
    }
    if (!preg_match('~^/(en/)?(blog|recipe)/#reader-((zh|en)-(academy|recipe)-[a-z0-9-]+)$~D', $local, $match)) return $href;
    list(, $prefix, $kind, $source, $source_lang, $collection) = $match;
    if ($lang !== $source_lang || ($prefix === 'en/' ? 'en' : 'zh') !== $lang || ($kind === 'blog' ? 'academy' : 'recipe') !== $collection) return $href;
    $post = luxureat_cms_post($source, $lang, $kind);
    if (!$post) return '';
    $route = get_post_meta($post->ID, '_luxureat_route', true);
    $meta = luxureat_static_seo_catalog(false)[$route] ?? array();
    if (($meta['cms_source'] ?? '') !== $source || $meta['lang'] !== $lang || $meta['cms_kind'] !== $kind || !luxureat_content_route_available($route)) return '';
    return luxureat_static_url($route);
}

function luxureat_product_brochure_guide($lang) {
    $id = luxureat_copy($lang, 'product-brochure-guide-id');
    if (!preg_match('/^[1-9][0-9]*$/D', $id)) return null;
    $post = get_post((int) $id);
    if (!$post || $post->post_status !== 'publish' || $post->post_password !== '') return null;
    $route = get_post_meta($post->ID, '_luxureat_route', true);
    $meta = luxureat_static_seo_catalog(false)[$route] ?? array();
    if (($meta['native_id'] ?? 0) !== $post->ID || $meta['cms_kind'] !== 'blog' ||
        $meta['lang'] !== $lang || !luxureat_content_route_available($route)) return null;
    $label = trim(html_entity_decode(wp_strip_all_tags(get_the_title($post)), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    return $label === '' ? null : array('label' => $label, 'href' => luxureat_static_url($route));
}

function luxureat_validated_product_data($post) {
    $data = json_decode(get_post_meta($post->ID, '_luxureat_product_data', true), true);
    if (!is_array($data)) return array();
    $lang = get_post_meta($post->ID, '_luxureat_lang', true);
    if (!is_string($data['id'] ?? null) || !preg_match('/^[a-z0-9-]+$/', $data['id']) || get_post_meta($post->ID, '_luxureat_source_id', true) !== $lang . '-' . $data['id']) return array();
    foreach (array('showcaseMedia', 'storyMedia') as $key) foreach ($data[$key] ?? array() as $index => $media) {
        if (!is_numeric($media['ratio'] ?? null) || (float) $media['ratio'] <= 0 || !is_finite((float) $media['ratio'])) return array();
        $data[$key][$index]['ratio'] = (float) $media['ratio'];
    }
    foreach ($data['showcaseVideoRatios'] ?? array() as $index => $ratio) {
        if (!is_numeric($ratio) || (float) $ratio <= 0 || !is_finite((float) $ratio)) return array();
        $data['showcaseVideoRatios'][$index] = (float) $ratio;
    }
    // The media editor stores individual ratios, but new strips may have
    // no legacy layout field. Use the same layout in the native gallery.
    if (!isset($data['showcaseLayout']) && !empty($data['showcaseVideoUrls']) && is_array($data['showcaseVideoUrls'])) {
        $ratios = $data['showcaseVideoRatios'] ?? array();
        if (is_array($ratios) && count($ratios) === count($data['showcaseVideoUrls']) &&
            count(array_filter($ratios, static fn($ratio) => $ratio < 1)) > count($ratios) / 2) {
            $data['showcaseLayout'] = 'portrait';
        }
    }
    if (isset($data['formats'])) {
        if (!$data['formats']) unset($data['formats']);
        else {
            foreach ($data['formats'] as $format) if (!preg_match('/^[a-z0-9-]+$/', (string) ($format['id'] ?? ''))) return array();
            if (!in_array($data['defaultFormat'] ?? null, array_column($data['formats'], 'id'), true)) return array();
        }
    }
    return $data;
}

// The public URL belongs to the published WordPress record. Its slug
// need not match the stable product ID used for translations and comparisons.
function luxureat_public_product($post, $lang) {
    if (!class_exists('DOMDocument') || $post->post_status !== 'publish' || $post->post_password !== '' ||
        get_post_meta($post->ID, '_luxureat_lang', true) !== $lang) return array();
    $route = get_post_meta($post->ID, '_luxureat_route', true);
    $meta = is_string($route) ? (luxureat_static_seo_catalog(false)[$route] ?? array()) : array();
    if (($meta['native_id'] ?? 0) !== $post->ID || $meta['cms_kind'] !== 'product' || $meta['lang'] !== $lang) return array();
    $data = luxureat_validated_product_data($post);
    if (!$data || ($meta['cms_source'] ?? '') !== $lang . '-' . $data['id']) return array();
    $data['url'] = luxureat_native_post_url($post);
    return $data['url'] !== '' ? $data : array();
}

function luxureat_product_price_text($data) {
    if (!empty($data['catalogOnly']) || !empty($data['formats'])) return '';
    $price = trim((string) ($data['priceLabel'] ?? ''));
    if ($price === '') {
        $amount = $data['amount'] ?? '';
        if (!is_numeric($amount) || !is_finite((float) $amount) || $amount < 0) return '';
        $price = ($data['currency'] ?? '') . $amount;
    }
    $unit = trim((string) ($data['unit'] ?? ''));
    return $unit === '' ? $price : $price . ' / ' . $unit;
}

function luxureat_product_record($post, $data = null) {
    $data = $data ?? luxureat_validated_product_data($post);
    if (!$data) return array();
    $image = luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'full') ?: '');
    if (!isset($data['galleryIds']) && isset($data['gallery'][0]) && $data['gallery'][0] === ($data['image'] ?? '')) $data['gallery'][0] = $image;
    $excerpt = html_entity_decode(get_the_excerpt($post), ENT_QUOTES | ENT_HTML5, 'UTF-8');
    $summary = trim((string) ($data['cardDesc'] ?? ''));
    return array_merge($data, array(
        'title' => html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
        'desc' => $excerpt,
        'cardDesc' => !empty($data['hideCardDesc']) ? '' : ($summary === '' ? $excerpt : $summary),
        'priceText' => luxureat_product_price_text($data),
        'image' => $image,
        'imageAlt' => (string) get_post_meta(get_post_thumbnail_id($post->ID), '_wp_attachment_image_alt', true),
        'thumbnail' => luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium_large') ?: ''),
    ));
}

// Match product-covers.js before the browser chooses a candidate. The
// detail and its preload all use the same resolved gallery URL.
function luxureat_product_image_sizes($src, $layout = 'detail') {
    $path = rawurldecode((string) parse_url($src, PHP_URL_PATH));
    $frames = get_option('luxureat_cover_frames', array());
    $frame = $frames[$path] ?? $frames[preg_replace('/-\d+x\d+(?=\.[a-z]+$)/i', '', $path)] ?? null;
    $x = $y = 1;
    if (is_array($frame) && isset($frame[9]) && is_int($frame[9]) && $frame[9] >= 240 && $frame[9] <= 255) unset($frame[9]);
    if (is_array($frame) && array_keys($frame) === range(0, 8) && count(array_filter($frame, 'is_numeric')) === 9) {
        list($w, $h, $l, $t, $r, $b, $mw, $mh, $angle) = $frame;
        if ($w > 0 && $h > 0 && $l >= 0 && $t >= 0 && $r <= 100 && $b <= 100 &&
            $r > $l && $b > $t && $mw > 0 && $mh > 0 && abs($angle) <= 360) {
            $x = $mw / ($r - $l);
            $y = abs($angle) > 3 ? .96 : $mh * ($w / $h) / ($b - $t);
        }
    }
    // The full-width phone frame is at most 115vw tall. Desktop and
    // regular catalogue tiles use 4:5, a one-item category uses 4:3.
    $scale = max(1, min($x, $y * ($layout === 'single' ? .75 : 1.25)));
    $vw = static function ($value) { return round($value, 3) . 'vw'; };
    if ($layout === 'grid') {
        return '(max-width: 767px) ' . $vw(50 * $scale) . ', (max-width: 1023px) ' . $vw(100 * $scale / 3) . ', ' . $vw(25 * $scale);
    }
    if ($layout === 'single') return '(max-width: 767px) ' . $vw(100 * $scale) . ', ' . $vw(50 * $scale);
    return '(max-width: 1023px) ' . $vw(100 * max(1, min($x, $y * 1.15))) . ', ' . $vw(50 * $scale);
}

function luxureat_product_data($language) {
    $rows = array();
    $quote_url = luxureat_public_page_url($language, 'cooperation');
    foreach (luxureat_card_posts('product', $language) as $post) {
        $data = luxureat_public_product($post, $language);
        if (!isset($data['order']) || !is_numeric($data['order'])) continue;
        $data = luxureat_product_record($post, $data);
        $data['catalogOnly'] = !empty($data['catalogOnly']) || !empty($data['formats']);
        $data['imageSrcset'] = luxureat_card_srcset($post->ID, 1536);
        $rows[] = array('id' => get_post_meta($post->ID, '_luxureat_source_id', true), 'order' => (int) $data['order'], 'data' => array_intersect_key($data, array_flip(array('id', 'url', 'sku', 'title', 'desc', 'cardDesc', 'priceText', 'eyebrow', 'brand', 'mainIngredients', 'unit', 'categories', 'category', 'typeKey', 'series', 'amount', 'currency', 'priceLabel', 'catalogOnly', 'available', 'stockQuantity', 'image', 'thumbnail', 'imageSrcset', 'imageAlt'))));
    }
    usort($rows, function ($a, $b) { return ($a['order'] <=> $b['order']) ?: strcmp($a['id'], $b['id']); });
    $products = array();
    foreach ($rows as $row) $products[$row['id']] = $row['data'] + array('quoteUrl' => $quote_url);
    return array('products' => (object) $products);
}

function luxureat_product_body($post, $content, $originals, $lang) {
    $product = luxureat_validated_product_data($post);
    if (!$product) return new WP_Error('luxureat_product_missing', 'Product content unavailable.', array('status' => 404));
    $references = array('media' => array_column(luxureat_product_media_roles($product), 'url'), 'links' => array(), 'originals' => (array) $originals);
    $owned = get_post_meta($post->ID, '_luxureat_media_ids', true);
    foreach (is_array($owned) ? $owned : array() as $attachment) {
        $url = wp_get_original_image_url($attachment) ?: wp_get_attachment_url($attachment);
        if ($url) $references['media'][] = luxureat_origin_upload_images($url);
    }
    foreach ($product['relatedLinks'] ?? array() as $link) $references['links'][] = array('href' => $link['href'], 'label' => $link['label']);
    $slots = luxureat_product_body_slots($content, array($product['desc'] ?? '', html_entity_decode(get_the_excerpt($post), ENT_QUOTES | ENT_HTML5, 'UTF-8')), $references);
    if (is_wp_error($slots)) return $slots;
    $current = luxureat_product_record($post, $product);
    $resolved = luxureat_product_resolve_media($post, $current, $image_ids);
    if (is_wp_error($resolved)) return $resolved;
    $gallery = array_filter($resolved['gallery'] ?? array());
    $resolved['mainImageSizes'] = luxureat_product_image_sizes(reset($gallery) ?: $resolved['image']);
    $resolved['quoteUrl'] = luxureat_public_page_url($lang, 'cooperation');
    unset($resolved['brochureGuide'], $resolved['brochureLabel'], $resolved['catalogueLabel']);
    if (!empty($resolved['brochure'])) {
        $resolved['brochureLabel'] = luxureat_copy($lang, 'product-brochure-label');
        $guide = luxureat_product_brochure_guide($lang);
        if ($guide) $resolved['brochureGuide'] = $guide;
    }
    if (!empty($resolved['specificationPdf']) && !empty($resolved['cataloguePdf'])) {
        $resolved['catalogueLabel'] = luxureat_copy($lang, 'product-catalogue-label');
    }
    luxureat_product_filter_recommendations($resolved, $slots, $lang);
    $resolved['responsiveImages'] = array();
    if ($resolved['image']) $image_ids[$resolved['image']] = (int) get_post_thumbnail_id($post->ID);
    $images = array_merge(array($resolved['image']), array_values($resolved['videoPosters']));
    foreach (luxureat_product_media_roles($resolved) as $role) if ($role['type'] === 'image') $images[] = $role['url'];
    foreach (array_unique($images) as $url) {
        $attributes = luxureat_native_image_attributes($url, $image_ids[$url] ?? 0);
        if (!$attributes) continue;
        if (!in_array($url, $resolved['videoPosters'], true)) {
            $attributes['srcset'] = luxureat_image_candidates($attributes['srcset'] ?? '');
        }
        $resolved['responsiveImages'][$url] = array_intersect_key($attributes, array_flip(array('width', 'height', 'srcset')));
    }
    foreach (array('details', 'descriptionSections', 'detailDescription', 'videoIds', 'showcaseVideoIds') as $unused) unset($resolved[$unused]);
    $route = get_post_meta($post->ID, '_luxureat_route', true);
    $resolved['trailHtml'] = is_string($route) && $route !== '' ? luxureat_catalogue_trail_html($route) : '';
    if (function_exists('luxureat_collection_film')) {
        $film = luxureat_collection_film($resolved['category'] ?? '', $resolved['id']);
        if ($film) $resolved['collectionFilm'] = $film;
    }
    return array_merge($resolved, array('bodySlots' => $slots));
}
