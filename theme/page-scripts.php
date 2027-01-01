<?php
defined('ABSPATH') || exit;

// These cards are built by deferred scripts. Use the same WP candidates in
// the head so the first phone rows can load while the scripts are in flight.
function luxureat_card_hint($media, $src, $srcset, $sizes, $low = false) {
    if (!$src) return;
    add_action('wp_head', function () use ($media, $src, $srcset, $sizes, $low) {
        echo '<link rel="preload" as="image" media="' . esc_attr($media) . '"';
        if ($low) echo ' fetchpriority="low"';
        echo ' href="' . esc_url($src) . '"';
        if ($srcset) echo ' imagesrcset="' . esc_attr($srcset) . '" imagesizes="' . esc_attr($sizes) . '"';
        echo '>';
    }, 2);
}

function luxureat_static_assets() {
    $theme_dir = get_template_directory();
    $theme_uri = get_template_directory_uri();
    $path = luxureat_static_current_path();
    $path = $path === '' || $path === '__home' ? 'zh' : $path;
    $aliases = luxureat_static_aliases();
    $path = isset($aliases[$path]) ? $aliases[$path] : $path;

    wp_enqueue_style(
        'luxureat-integration',
        $theme_uri . '/integration.css',
        array(),
        luxureat_asset_version($theme_dir . '/integration.css')
    );
    if (in_array($path, array('zh/our-vision', 'en/our-vision'), true)) {
        wp_enqueue_style('luxureat-our-vision', $theme_uri . '/assets/css/our-vision.css', array('luxureat-integration'), luxureat_asset_version($theme_dir . '/assets/css/our-vision.css'));
    }

    wp_enqueue_style('luxureat-buttons', $theme_uri . '/assets/css/buttons.css', array('luxureat-integration'), luxureat_asset_version($theme_dir . '/assets/css/buttons.css'));

    $catalog = array(
        'certification-ui' => array('src' => 'assets/js/certification-ui.js', 'dependencies' => array()),
        'market-insights-ui' => array('src' => 'assets/js/market-insights.js', 'dependencies' => array()),
        'import-export-ui' => array('src' => 'assets/js/import-export.js', 'dependencies' => array()),
        'product-data' => array('src' => false, 'dependencies' => array()),
        'event-data' => array('src' => false, 'dependencies' => array('event-utils')),
        'gallery-data' => array('src' => false, 'dependencies' => array()),
        'brand-news-data' => array('src' => false, 'dependencies' => array()),
        'journal-data' => array('src' => false, 'dependencies' => array()),
        'academy-index' => array('src' => false, 'dependencies' => array()),
        'core' => array('src' => 'assets/js/core.js', 'dependencies' => array()),
        'content-links' => array('src' => 'assets/js/content-links.js', 'dependencies' => array()),
        'search' => array('src' => 'assets/js/search.js', 'dependencies' => array()),
        'chat' => array('src' => 'assets/js/chat.js', 'dependencies' => array('core')),
        'home-interactions' => array('src' => 'assets/js/home-interactions.js', 'dependencies' => array()),
        'new-arrivals' => array('src' => 'assets/js/new-arrivals.js', 'dependencies' => array()),
        'reader-share' => array('src' => 'assets/js/reader-share.js', 'dependencies' => array('core', 'content-links')),
        'products' => array('src' => 'assets/js/products.js', 'dependencies' => array('product-data', 'reader-share')),
        'product-compare' => array('src' => 'assets/js/product-compare.js', 'dependencies' => array('reader-share')),
        'buy-soon' => array('src' => 'assets/js/buy-soon.js', 'dependencies' => array()),
        'events' => array('src' => 'assets/js/events.js', 'dependencies' => array()),
        'gallery' => array('src' => 'assets/js/gallery.js', 'dependencies' => array('event-data', 'gallery-data')),
        'journal' => array('src' => 'assets/js/journal.js', 'dependencies' => array('journal-data', 'reader-share')),
        'academy' => array('src' => 'assets/js/academy.js', 'dependencies' => array('academy-index', 'reader-share')),
        'brand' => array('src' => 'assets/js/brand.js', 'dependencies' => array()),
    );
    $common = array('core', 'content-links', 'search', 'chat');
    $extras = array(
        '' => array('home-interactions', 'buy-soon'),
        '/our-vision' => array(),
        '/about-us' => array('journal-data', 'reader-share', 'journal'),
        '/product' => array('product-data', 'reader-share', 'products', 'buy-soon'),
        '/new' => array('journal-data', 'reader-share', 'journal', 'new-arrivals'),
        '/recipe' => array('journal-data', 'reader-share', 'journal'),
        '/brand' => array('event-data', 'gallery-data', 'brand-news-data', 'journal-data', 'reader-share', 'journal'),
        '/gallery' => array('event-data', 'gallery-data', 'brand-news-data', 'journal-data', 'gallery', 'reader-share', 'journal'),
        '/blog' => array('academy-index', 'reader-share', 'academy'),
        '/certification' => array('certification-ui'),
        '/cooperation' => array('brand'),
        '/china-market-insights' => array('market-insights-ui'),
        '/import-export-services' => array('import-export-ui'),
        '/contact' => array('brand'),
    );
    $native = luxureat_static_seo_catalog(false)[$path] ?? null;
    if (isset($native['group'])) $path = $native['cms_source'];
    $lang = str_starts_with($path, 'en') ? 'en' : 'zh';
    $suffix = in_array($path, array('blog/tartare', 'en/blog/tartare'), true) ? '/blog' : (str_starts_with($path, $lang) ? substr($path, 2) : null);
    $home = in_array($path, array('zh', 'en'), true);
    $handles = null;
    if (is_category()) {
        $handles = $common;
    } elseif ($native && $native['cms_kind'] !== 'page') {
        $handles = $common;
        if ($native['cms_kind'] === 'product') {
            // Permalinks render their own product. The full index belongs to the catalogue.
            $catalog['products']['dependencies'] = array('reader-share');
            array_push($handles, 'buy-soon', 'reader-share', 'products');
        } elseif ($native['cms_kind'] === 'blog') {
            array_push($handles, 'academy-index', 'reader-share', 'academy');
        } elseif (in_array($native['cms_kind'], array('recipe', 'news'), true)) {
            $handles = array_merge($handles, $GLOBALS['luxureat_detail_indexes'][$native['native_id']] ?? array());
        }
    } elseif ($suffix !== null && isset($extras[$suffix])) {
        $handles = array_merge($common, $extras[$suffix]);
        if ($home && str_contains($GLOBALS['luxureat_font_view'] ?? '', 'data-event-carousel-step')) $handles[] = 'events';
    }
    // Page leads and standalone readers share these controls. Home loads
    // the reader on demand, and ordinary WordPress routes use the fallback.
    if ($handles !== null && !$home && !in_array('reader-share', $handles, true)) $handles[] = 'reader-share';
    $handles ??= array('core', 'content-links', 'chat');
    if (in_array('reader-share', $handles, true)) {
        wp_enqueue_style('luxureat-reader-share', $theme_uri . '/assets/css/reader-share.css', array('luxureat-integration'), luxureat_asset_version($theme_dir . '/assets/css/reader-share.css'));
    }
    if (in_array($path, array('zh/product', 'en/product'), true) || ($native['cms_kind'] ?? '') === 'product') {
        $handles[] = 'product-compare';
        wp_enqueue_style('luxureat-product-compare', $theme_uri . '/assets/css/product-compare.css', array('luxureat-integration'), luxureat_asset_version($theme_dir . '/assets/css/product-compare.css'));
    }

    // A slow search or chat download must not hold up the catalogue scripts
    // in the browser's ordered defer queue. Preserve their own dependencies.
    $utilities = array('search', 'chat');
    $handles = array_merge(array_diff($handles, $utilities), array_intersect($handles, $utilities));
    foreach ($handles as $handle) {
        if (!isset($catalog[$handle])) {
            continue;
        }
        $script = $catalog[$handle];
        $dependencies = array_map(function ($dependency) {
            return 'luxureat-' . $dependency;
        }, $script['dependencies']);
        if ($handle === 'event-data') {
            wp_register_script('luxureat-event-utils', $theme_uri . '/assets/js/event-utils.js', array(), luxureat_asset_version($theme_dir . '/assets/js/event-utils.js'), true);
        }
        if (!$script['src']) {
            wp_register_script('luxureat-' . $handle, false, $dependencies, null, true);
            wp_enqueue_script('luxureat-' . $handle);
        }
        if ($handle === 'event-data') {
            $events = luxureat_event_data($lang);
            foreach ($events['events'] as &$event) {
                $event['cardImageHtml'] = luxureat_cdn_images($event['cardImageHtml']);
            }
            unset($event);
            if (in_array($path, array('zh/brand', 'en/brand'), true)) {
                $today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Shanghai')))->format('Y-m-d');
                $active = luxureat_home_active_events($events['events'], $today);
                $first = end($active);
                if (!empty($first['cardImageHtml'])) luxureat_card_hint('(max-width: 480px)', $first['cardImageMobile'], '', '');
            }
            wp_add_inline_script('luxureat-event-data', 'window.LUXUREAT_EVENT_DATA = ' . luxureat_inline_json($events) . ';');
            continue;
        }
        if ($handle === 'product-data') {
            $products = luxureat_product_data($lang);
            if (in_array($path, array('zh/product', 'en/product'), true) && !isset($_GET['category']) && !isset($_GET['brand']) && !isset($_GET['product'])) {
                $group = $native['group'] ?? 'all';
                $first = array();
                foreach ($products['products'] as $key => $card) {
                    if ($group !== 'all' && !in_array($group, $card['categories'] ?? array($card['category'] ?? ''), true)) continue;
                    $first[$key] = $card;
                    if (count($first) === 2) break;
                }
                $phone = $group === 'all' && empty($GLOBALS['luxureat_product_listing']);
                foreach ($first as $key => $card) {
                    $src = $card['thumbnail'] ?: $card['image'];
                    $sizes = luxureat_product_image_sizes($card['image'] ?: $src, count($first) === 1 ? 'single' : 'grid');
                    if ($phone) luxureat_card_hint('(max-width: 480px)', $src, $card['imageSrcset'], $sizes);
                    luxureat_card_hint('(min-width: 1024px)', $src, $card['imageSrcset'], $sizes);
                    $products['products']->{$key}['preloadSizes'] = $sizes;
                    $products['products']->{$key}['preloadMedia'] = ($phone ? '(max-width: 480px), ' : '') . '(min-width: 1024px)';
                }
            }
            wp_add_inline_script('luxureat-product-data', 'window.LUXUREAT_PRODUCT_DATA = ' . luxureat_inline_json($products) . ';');
            continue;
        }
        if ($handle === 'brand-news-data') {
            wp_add_inline_script('luxureat-brand-news-data', 'window.LUXUREAT_BRAND_NEWS = ' . luxureat_inline_json(luxureat_news_data($lang)) . ';');
            continue;
        }
        if ($handle === 'gallery-data') {
            $gallery = luxureat_gallery_data($lang);
            if (in_array($path, array('zh/gallery', 'en/gallery'), true)) {
                foreach (array_slice($gallery, 0, 4) as $item) luxureat_card_hint('(max-width: 480px)', $item['phoneThumbnail'], $item['imageSrcset'], 'calc(50vw - 24px)');
            }
            wp_add_inline_script('luxureat-gallery-data', 'window.LUXUREAT_GALLERY_DATA = ' . luxureat_inline_json($gallery) . ';');
            continue;
        }
        if ($handle === 'journal-data') {
            $articles = array_merge((array) luxureat_story_data($lang)['articles'], (array) luxureat_recipe_data($lang)['articles']);
            wp_add_inline_script('luxureat-journal-data', 'window.LUXUREAT_ARTICLE_DATA = {articles:' . luxureat_inline_json((object) $articles) . '};');
            continue;
        }
        if ($handle === 'academy-index') {
            // Standalone articles already render their title, lead and body on the server.
            // Keep listing pages self-contained for immediate search and filtering.
            if (($native['cms_kind'] ?? '') === 'blog') {
                wp_add_inline_script('luxureat-academy-index', 'window.LUXUREAT_ACADEMY_URL = ' . wp_json_encode(rest_url('luxureat/v1/academy/' . $lang)) . ';');
                continue;
            }
            $academy = luxureat_academy_data($lang);
            if (in_array($path, array('zh/blog', 'en/blog'), true) && !isset($_GET['topic']) && !isset($_GET['q']) && !isset($_GET['article'])) {
                $cards = (array) $academy['articles'];
                $first = reset($cards);
                $cover = $first['image'] ?? '';
                $srcset = $first['imageSrcset'] ?? '';
                luxureat_card_hint('(min-width: 1024px)', $cover, $srcset, 'max(380px, 33vw)');
                luxureat_card_hint('(max-width: 767px)', $cover, $srcset, 'calc(100vw - 48px)', true);
            }
            $academy['topicIntros'] = luxureat_blog_index_intros($lang);
            wp_add_inline_script('luxureat-academy-index', 'window.LUXUREAT_ACADEMY_DATA = ' . luxureat_inline_json($academy) . '; window.LUXUREAT_ARTICLE_DATA = window.LUXUREAT_ARTICLE_DATA || {articles:{}}; Object.assign(window.LUXUREAT_ARTICLE_DATA.articles, window.LUXUREAT_ACADEMY_DATA.articles);');
            continue;
        }
        $source = $theme_dir . '/' . $script['src'];
        if (!is_file($source)) {
            continue;
        }
        $version = luxureat_asset_version($source);
        if (in_array($path, array('zh/product', 'en/product', 'zh/blog', 'en/blog'), true) && in_array($handle, array('core', 'content-links', 'reader-share', 'products', 'academy'), true)) {
            $url = $theme_uri . '/' . $script['src'] . '?ver=' . $version;
            // The catalog is below the phone hero. Keep its deferred script
            // in the original order, but only preload it for wider layouts.
            $wide_only = !empty($GLOBALS['luxureat_product_listing']) && $handle !== 'core';
            add_action('wp_head', function () use ($url, $wide_only) {
                $media = $wide_only ? ' media="(min-width:768px)"' : '';
                echo '<link rel="preload" as="script"' . $media . ' href="' . esc_url($url) . '">';
            }, 2);
        }
        wp_enqueue_script(
            'luxureat-' . $handle,
            $theme_uri . '/' . $script['src'],
            $dependencies,
            $version,
            true
        );
        if ($handle === 'search') {
            wp_add_inline_script('luxureat-search', 'window.LUXUREAT_WP_SEARCH = ' . wp_json_encode(rest_url('luxureat/v1/search/' . $lang)) . ';', 'before');
        }
        if ($handle === 'core') {
            // Core precedes its consumers on every page, including native readers.
            wp_add_inline_script('luxureat-core', 'window.LUXUREAT_WP_RECIPE_INDEX = ' . wp_json_encode(rest_url('luxureat/v1/recipes/' . $lang)) . ';', 'before');
            wp_add_inline_script('luxureat-core', 'window.LUXUREAT_WP_CONTENT = ' . wp_json_encode(rest_url('luxureat/v1/content/')) . ';', 'before');
            $paths = array();
            foreach (luxureat_static_seo_catalog(false) as $key=>$entry) {
                if (isset($entry['group']) && $entry['lang'] === $lang) {
                    $paths[$entry['group']] = wp_parse_url(luxureat_static_url($key), PHP_URL_PATH);
                }
            }
            // Search, comparisons and catalogue cards share the same WordPress
            // framing data. These values never choose which media are shown.
            $frames = get_option('luxureat_cover_frames', array());
            if ($frames) wp_add_inline_script('luxureat-core', 'window.LUXUREAT_COVER_FRAMES = ' .
                wp_json_encode($frames, JSON_HEX_TAG | JSON_UNESCAPED_SLASHES) . ';', 'before');
            $sides = get_option('luxureat_cover_sides', array());
            if ($sides && is_array($sides) && is_array($frames)) {
                wp_add_inline_script('luxureat-core', 'window.LUXUREAT_COVER_SIDES = ' .
                    wp_json_encode(array_intersect_key($sides, $frames), JSON_HEX_TAG | JSON_UNESCAPED_SLASHES) . ';', 'before');
            }
            wp_add_inline_script('luxureat-core', 'window.LUXUREAT_CATEGORY_PATHS = ' . wp_json_encode($paths, JSON_HEX_TAG) . ';', 'before');
            wp_localize_script('luxureat-core', 'LuxureatNewsletter', array(
                'ajaxUrl' => admin_url('admin-ajax.php'),
            ));
        }
        if ($handle === 'brand' && in_array($path, array('zh/contact', 'en/contact', 'zh/cooperation', 'en/cooperation'), true)) {
            wp_localize_script('luxureat-brand', 'LuxureatContact', array(
                'ajaxUrl' => admin_url('admin-ajax.php'),
                'nonce' => wp_create_nonce('luxureat_contact'),
            ));
        }
    }
}
add_action('wp_enqueue_scripts', 'luxureat_static_assets');
// Use ordinary document navigation while investigating refresh-only blank pages.
add_filter('wp_speculation_rules_configuration', '__return_null');
