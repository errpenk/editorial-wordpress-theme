<?php
defined('ABSPATH') || exit;

function luxureat_origin_upload_images($content) {
    return preg_replace('~https?://i[0-9]+\.wp\.com/luxureat\.cn/wp-content/uploads/~', 'https://luxureat.cn/wp-content/uploads/', $content);
}
add_filter('rest_json_encode_options', 'luxureat_index_encoding', 10, 2);
add_filter('the_content', 'luxureat_origin_upload_images', PHP_INT_MAX);

function luxureat_native_image_attributes($src, $attachment_id = 0) {
    static $cache = array();
    if (!is_string($src) || strpos($src, home_url('/wp-content/uploads/')) !== 0) return array();
    $url = strtok($src, '?');
    $key = $attachment_id . ':' . $url;
    if (isset($cache[$key])) return $cache[$key];
    $id = $attachment_id ?: attachment_url_to_postid($url);
    $meta = $id ? wp_get_attachment_metadata($id) : false;
    if (!$meta || empty($meta['width']) || empty($meta['height'])) return $cache[$key] = array();
    return $cache[$key] = array('id' => $id, 'width' => $meta['width'], 'height' => $meta['height'], 'srcset' => wp_get_attachment_image_srcset($id, 'full', $meta) ?: '');
}

function luxureat_cms_responsive_images($content) {
    $tags = new WP_HTML_Tag_Processor(luxureat_origin_upload_images($content));
    $portrait = false;
    while ($tags->next_tag()) {
        if ($tags->get_tag() === 'FIGURE') {
            $portrait = in_array('heritage-portrait', explode(' ', (string) $tags->get_attribute('class')), true);
        }
        if ($tags->get_tag() !== 'IMG') continue;
        if ($portrait) {
            $tags->set_attribute('sizes', '(max-width: 600px) calc(50vw - 27px), (max-width: 900px) 22vw, 285px');
            $portrait = false;
        }
        // A complete responsive image needs no attachment URL lookup or metadata read.
        $loading = $tags->get_attribute('loading');
        if ($loading && $tags->get_attribute('srcset') && $tags->get_attribute('width') &&
            $tags->get_attribute('height') && $tags->get_attribute('alt') !== null &&
            $tags->get_attribute('decoding') === 'async' &&
            ($loading !== 'lazy' || str_starts_with((string) $tags->get_attribute('sizes'), 'auto'))) continue;
        $src = $tags->get_attribute('src');
        $attributes = luxureat_native_image_attributes($src);
        if (!$attributes) continue;
        $id = $attributes['id'];
        if (!$tags->get_attribute('width')) $tags->set_attribute('width', $attributes['width']);
        if (!$tags->get_attribute('height')) $tags->set_attribute('height', $attributes['height']);
        if (!$tags->get_attribute('srcset')) {
            $srcset = $attributes['srcset'];
            if ($srcset) {
                $tags->set_attribute('srcset', $srcset);
                if (!$tags->get_attribute('sizes')) {
                    $cover = in_array('page-cover-image', preg_split('/\s+/', (string) $tags->get_attribute('class')), true);
                    $tags->set_attribute('sizes', $cover ? '100vw' : '(max-width: 767px) 100vw, 960px');
                }
            }
        }
        if ($tags->get_attribute('alt') === null) $tags->set_attribute('alt', get_post_meta($id, '_wp_attachment_image_alt', true));
        if (!$tags->get_attribute('loading')) $tags->set_attribute('loading', 'lazy');
        if ($tags->get_attribute('loading') === 'lazy' && $tags->get_attribute('srcset')) {
            $sizes = $tags->get_attribute('sizes') ?: '100vw';
            if (strpos($sizes, 'auto') !== 0) $tags->set_attribute('sizes', 'auto, ' . $sizes);
        }
        $tags->set_attribute('decoding', 'async');
    }
    $tags = new WP_HTML_Tag_Processor($tags->get_updated_html());
    $inline_background = 0;
    $mobile_backgrounds = '';
    while ($tags->next_tag()) {
        $poster = $tags->get_attribute('poster');
        if (is_string($poster) && $poster !== '' && ($tags->get_attribute('data-lux-autoplay') !== null || $tags->get_attribute('autoplay') !== null) && !preg_match('/(?:^|\s)lux-hero-video(?:\s|$)/', (string) $tags->get_attribute('class'))) {
            $tags->set_attribute('data-lux-poster', $poster);
            $attributes = luxureat_native_image_attributes($poster);
            if ($attributes) {
                foreach (array('width', 'height') as $dimension) if (!$tags->get_attribute($dimension)) $tags->set_attribute($dimension, $attributes[$dimension]);
                if ($attributes['srcset']) $tags->set_attribute('data-lux-poster-srcset', $attributes['srcset']);
                $tags->set_attribute('data-lux-poster-ratio', $attributes['width'] / $attributes['height']);
                $mobile = wp_get_attachment_image_url($attributes['id'], 'medium_large');
                if ($mobile) $tags->set_attribute('data-lux-poster-mobile', luxureat_origin_upload_images($mobile));
            }
            $tags->remove_attribute('poster');
        }
        $style = $tags->get_attribute('style');
        if (is_string($style) && preg_match('~(?:^|;)\s*background-image\s*:\s*url\((["\x27]?)(https?://[^)]+?)\1\)\s*(?:;|$)~i', $style, $match)) {
            $attributes = luxureat_native_image_attributes($match[2]);
            if ($attributes) {
                if ($inline_background++ === 0) {
                    $mobile = wp_get_attachment_image_url($attributes['id'], 'large');
                    if ($mobile && !$tags->get_attribute('data-lux-responsive-bg')) {
                        $large = luxureat_origin_upload_images($mobile);
                        $mobile = !empty($GLOBALS['luxureat_product_listing']) ? luxureat_product_phone_hero($attributes['id'], $large) : $large;
                        $background_id = substr(hash('sha256', $match[2]), 0, 16);
                        $tags->set_attribute('data-lux-responsive-bg', $background_id);
                        $tags->set_attribute('data-lux-bg-phone', $mobile);
                        $tags->set_attribute('data-lux-bg-full', $match[2]);
                        $quoted = str_replace('<', '\\3c ', wp_json_encode($mobile, JSON_UNESCAPED_SLASHES));
                        $selector = '[data-lux-responsive-bg="' . $background_id . '"]';
                        $mobile_backgrounds .= $selector . '{background-image:url(' . $quoted . ')!important}';
                        if ($mobile !== $large) {
                            $backup = str_replace('<', '\\3c ', wp_json_encode($large, JSON_UNESCAPED_SLASHES));
                            $mobile_backgrounds .= '.lux-hero-backup ' . $selector . '{background-image:url(' . $backup . ')!important}';
                        }
                    }
                } elseif (!$tags->get_attribute('data-lux-bg') && !$tags->get_attribute('data-lux-home-bg')) {
                    $tags->set_attribute('data-lux-bg', $match[2]);
                    $style = trim(str_replace($match[0], ';', $style), '; ');
                    if ($style === '') $tags->remove_attribute('style');
                    else $tags->set_attribute('style', $style);
                }
            }
        }
        foreach (array('data-lux-bg', 'data-lux-home-bg') as $attribute) {
            $attributes = luxureat_native_image_attributes($tags->get_attribute($attribute));
            if (!$attributes) continue;
            if (!$tags->get_attribute($attribute . '-srcset') && $attributes['srcset']) $tags->set_attribute($attribute . '-srcset', $attributes['srcset']);
            $tags->set_attribute($attribute . '-ratio', $attributes['width'] / $attributes['height']);
            if (!$tags->get_attribute($attribute . '-mobile')) {
                $mobile = wp_get_attachment_image_url($attributes['id'], 'medium_large');
                if ($mobile) $tags->set_attribute($attribute . '-mobile', luxureat_origin_upload_images($mobile));
            }
        }
    }
    $mobile_style = $mobile_backgrounds === '' ? '' : '<style>@media(max-width:767px){' . $mobile_backgrounds . '}</style>';
    return $mobile_style . $tags->get_updated_html();
}
add_filter('the_content', 'luxureat_cms_responsive_images', PHP_INT_MAX);

function luxureat_first_view_image_preload($content, $product = false) {
    $tags = new WP_HTML_Tag_Processor($content);
    while ($tags->next_tag()) {
        $tag = $tags->get_tag();
        if ($tag === 'PICTURE') {
            // Only mirror the home photo's single portrait source and landscape
            // fallback. Leave all other art direction to the picture element.
            if ($product || !preg_match('/(?:^|\s)lux-hero-photo(?:\s|$)/', (string) $tags->get_attribute('class'))) return '';
            $visit = array('tag_closers' => 'visit');
            if (!$tags->next_tag($visit) || $tags->get_tag() !== 'SOURCE') return '';
            $media = (string) $tags->get_attribute('media');
            if (!preg_match('~^\(max-aspect-ratio:\s*1\s*/\s*1\)$~iD', $media)) return '';
            // Without a fixed href, browsers lacking responsive preload support
            // wait for the picture instead of fetching a second image.
            $hint = static function ($query, $type = null) use ($tags) {
                $set = $tags->get_attribute('srcset');
                if (!is_string($set) || trim($set) === '') return '';
                $sizes = $tags->get_attribute('sizes');
                $link = '<link rel="preload" as="image" fetchpriority="high" media="' . esc_attr($query) . '" imagesrcset="' . esc_attr($set) . '"';
                if (is_string($sizes) && $sizes !== '') $link .= ' imagesizes="' . esc_attr($sizes) . '"';
                if (is_string($type) && $type !== '') $link .= ' type="' . esc_attr($type) . '"';
                return $link . '>';
            };
            $portrait = $hint($media, $tags->get_attribute('type'));
            if (!$portrait || !$tags->next_tag($visit) || $tags->get_tag() !== 'IMG') return '';
            if ($tags->get_attribute('loading') !== 'eager' || $tags->get_attribute('crossorigin') !== null) return '';
            $landscape = $hint('not all and ' . $media);
            return $landscape ? $portrait . $landscape : '';
        }
        if ($product && ($tag !== 'IMG' || $tags->get_attribute('data-product-main-image') === null)) continue;
        if ($tags->get_attribute('data-lux-responsive-bg')) {
            // Use the very same URLs and breakpoint as the generated CSS.
            $phone = $tags->get_attribute('data-lux-bg-phone');
            $full = $tags->get_attribute('data-lux-bg-full');
            if (!$phone || !$full) return '';
            // Keep the full-screen blog background discoverable, but let the
            // high-priority welcome photo get the first available bandwidth.
            $priority = !empty($GLOBALS['luxureat_inline_blog']) ? 'auto' : 'high';
            $hint = '<link rel="preload" as="image" fetchpriority="' . $priority . '"';
            $mobile_hint = $hint . (!empty($GLOBALS['luxureat_product_listing']) ? ' data-lux-product-hero' : '');
            if ($phone === $full) return $mobile_hint . ' href="' . esc_url($full) . '">';
            return $mobile_hint . ' media="(max-width:767px)" href="' . esc_url($phone) . '">'
                . $hint . ' media="not all and (max-width:767px)" href="' . esc_url($full) . '">';
        }
        if ($tag === 'VIDEO') {
            if (!$tags->get_attribute('poster') || !preg_match('/(?:^|\s)lux-hero-video(?:\s|$)/', (string) $tags->get_attribute('class'))) return '';
            return '<link rel="preload" as="image" fetchpriority="high" href="' . esc_url($tags->get_attribute('poster')) . '">';
        }
        if ($tag !== 'IMG') continue;
        if ($tags->get_attribute('loading') !== 'eager' && $tags->get_attribute('fetchpriority') !== 'high') return '';
        $src = $tags->get_attribute('src');
        if (!$src) return '';
        $link = '<link rel="preload" as="image" fetchpriority="high" href="' . esc_url($src) . '"';
        foreach (array('srcset'=>'imagesrcset', 'sizes'=>'imagesizes') as $from=>$to) {
            $value = $tags->get_attribute($from);
            if ($value) $link .= ' ' . $to . '="' . esc_attr($value) . '"';
        }
        return $link . '>';
    }
    return '';
}
function luxureat_page_image_hint() {
    static $done = false;
    if ($done || !isset($GLOBALS['luxureat_font_view'])) return;
    $done = true;
    // The below-fold event poster has a native responsive picture. Let it
    // load near the viewport without competing with the welcome and hero.
    $hint = luxureat_first_view_image_preload($GLOBALS['luxureat_font_view']);
    if (!empty($GLOBALS['luxureat_product_listing']) && strpos($hint, ' data-lux-product-hero') !== false) {
        wp_print_inline_script_tag(file_get_contents(__DIR__ . '/assets/js/product-first-view.js'));
    }
    echo $hint;
}
add_action('wp_head', 'luxureat_page_image_hint', 1);
