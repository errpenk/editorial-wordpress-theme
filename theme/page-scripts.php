<?php
defined('ABSPATH') || exit;

// These cards are built by deferred scripts. Use the same WP candidates in
// the head so the first phone rows can load while the scripts are in flight.
function luxureat_phone_card_hint($src, $srcset = '', $sizes = 'calc(100vw - 48px)') {
    if (!$src) return;
    add_action('wp_head', function () use ($src, $srcset, $sizes) {
        echo '<link rel="preload" as="image" media="(max-width: 480px)" href="' . esc_url($src) . '"';
        if ($srcset) echo ' imagesrcset="' . esc_attr($srcset) . '" imagesizes="' . esc_attr($sizes) . '"';
        echo '>';
    }, 2);
}

// Match the images inserted by the deferred catalogue scripts. Avoid
// preloading a fixed first row when the URL selects a different list.
function luxureat_desktop_card_hint($src, $srcset = '', $sizes = 'max(380px, 33vw)') {
    if (!$src) return;
    add_action('wp_head', function () use ($src, $srcset, $sizes) {
        echo '<link rel="preload" as="image" media="(min-width: 1024px)" href="' . esc_url($src) . '"';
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
        'event-data' => array('src' => false, 'dependencies' => array()),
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
    $assets_by_path = array();
    foreach ($extras as $suffix => $handles) {
        $assets_by_path['zh' . $suffix] = $assets_by_path['en' . $suffix] = array_merge($common, $handles);
    }
    $assets_by_path['blog/tartare'] = $assets_by_path['en/blog/tartare'] = $assets_by_path['zh/blog'];
    if (in_array($path, array('zh', 'en'), true) && strpos($GLOBALS['luxureat_font_view'] ?? '', 'data-event-carousel-step') !== false) {
        $assets_by_path[$path][] = 'events';
    }
    $native = luxureat_static_seo_catalog(false)[$path] ?? null;
    if (isset($native['group'])) $path = $native['cms_source'];
    if ($native && $native['cms_kind'] !== 'page') {
        $assets_by_path[$path] = $common;
        if ($native['cms_kind'] === 'product') {
            // Permalinks render their own product. The full index belongs to the catalogue.
            $catalog['products']['dependencies'] = array('reader-share');
            array_push($assets_by_path[$path], 'buy-soon', 'reader-share', 'products');
        } elseif ($native['cms_kind'] === 'blog') {
            array_push($assets_by_path[$path], 'academy-index', 'reader-share', 'academy');
        } elseif (in_array($native['cms_kind'], array('recipe', 'news'), true)) {
            // The body is ready before wp_head. Keep sharing and native links,
            // without rendering an unrelated archive or loading a second reader.
            $indexes = $GLOBALS['luxureat_detail_indexes'][$native['native_id']] ?? array();
            $assets_by_path[$path] = array_merge($assets_by_path[$path], $indexes);
        }
    }
    if (is_category()) $assets_by_path[$path] = $common;
    // Page leads and standalone readers share the same controls. The home
    // page loads the reader on demand with its other editorial scripts.
    if (isset($assets_by_path[$path]) && !in_array($path, array('zh', 'en'), true)
        && !in_array('reader-share', $assets_by_path[$path], true)) {
        $assets_by_path[$path][] = 'reader-share';
    }
    if (in_array('reader-share', $assets_by_path[$path] ?? array(), true)) {
        wp_enqueue_style('luxureat-reader-share', $theme_uri . '/assets/css/reader-share.css', array('luxureat-integration'), luxureat_asset_version($theme_dir . '/assets/css/reader-share.css'));
    }
    if (in_array($path, array('zh/product', 'en/product'), true) || ($native['cms_kind'] ?? '') === 'product') {
        $assets_by_path[$path][] = 'product-compare';
        wp_enqueue_style('luxureat-product-compare', $theme_uri . '/assets/css/product-compare.css', array('luxureat-integration'), luxureat_asset_version($theme_dir . '/assets/css/product-compare.css'));
    }


    // A slow search or chat download must not hold up the catalogue scripts
    // in the browser's ordered defer queue. Preserve their own dependencies.
    $handles = $assets_by_path[$path] ?? array('core', 'content-links', 'chat');
    $utilities = array('search', 'chat');
    $handles = array_merge(array_diff($handles, $utilities), array_intersect($handles, $utilities));
    foreach ($handles as $handle) {
        if (!isset($catalog[$handle])) {
            continue;
        }
        if ($handle === 'event-data') {
            wp_register_script('luxureat-event-utils', $theme_uri . '/assets/js/event-utils.js', array(), luxureat_asset_version($theme_dir . '/assets/js/event-utils.js'), true);
            wp_register_script('luxureat-event-data', false, array('luxureat-event-utils'), null, true);
            wp_enqueue_script('luxureat-event-data');
            $events = luxureat_event_data(strpos($path, 'en') === 0 ? 'en' : 'zh');
            foreach ($events['events'] as &$event) {
                $event['cardImageHtml'] = luxureat_cdn_images($event['cardImageHtml']);
            }
            unset($event);
            if (in_array($path, array('zh/brand', 'en/brand'), true)) {
                $today = (new DateTimeImmutable('now', new DateTimeZone('Asia/Shanghai')))->format('Y-m-d');
                $active = luxureat_home_active_events($events['events'], $today);
                $first = end($active);
                if (!empty($first['cardImageHtml'])) luxureat_phone_card_hint($first['cardImageMobile']);
            }
            wp_add_inline_script('luxureat-event-data', 'window.LUXUREAT_EVENT_DATA = ' . wp_json_encode($events, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ';');
            continue;
        }
        if ($handle === 'product-data') {
            wp_register_script('luxureat-product-data', false, array(), null, true);
            wp_enqueue_script('luxureat-product-data');
            $products = luxureat_product_data(strpos($path, 'en') === 0 ? 'en' : 'zh');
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
                    if ($phone) luxureat_phone_card_hint($src, $card['imageSrcset'], $sizes);
                    luxureat_desktop_card_hint($src, $card['imageSrcset'], $sizes);
                    $products['products']->{$key}['preloadSizes'] = $sizes;
                    $products['products']->{$key}['preloadMedia'] = ($phone ? '(max-width: 480px), ' : '') . '(min-width: 1024px)';
                }
            }
            wp_add_inline_script('luxureat-product-data', 'window.LUXUREAT_PRODUCT_DATA = ' . wp_json_encode($products, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ';');
            continue;
        }
        if ($handle === 'brand-news-data') {
            wp_register_script('luxureat-brand-news-data', false, array(), null, true);
            wp_enqueue_script('luxureat-brand-news-data');
            wp_add_inline_script('luxureat-brand-news-data', 'window.LUXUREAT_BRAND_NEWS = ' . wp_json_encode(luxureat_news_data(strpos($path, 'en') === 0 ? 'en' : 'zh'), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ';');
            continue;
        }
        if ($handle === 'gallery-data') {
            wp_register_script('luxureat-gallery-data', false, array(), null, true);
            wp_enqueue_script('luxureat-gallery-data');
            $gallery = luxureat_gallery_data(strpos($path, 'en') === 0 ? 'en' : 'zh');
            if (in_array($path, array('zh/gallery', 'en/gallery'), true)) {
                foreach (array_slice($gallery, 0, 4) as $item) luxureat_phone_card_hint($item['phoneThumbnail'], $item['imageSrcset'], 'calc(50vw - 24px)');
            }
            wp_add_inline_script('luxureat-gallery-data', 'window.LUXUREAT_GALLERY_DATA = ' . wp_json_encode($gallery, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . ';');
            continue;
        }
        if ($handle === 'journal-data') {
            wp_register_script('luxureat-journal-data', false, array(), null, true);
            wp_enqueue_script('luxureat-journal-data');
            $language = strpos($path, 'en') === 0 ? 'en' : 'zh';
            $articles = array_merge((array) luxureat_story_data($language)['articles'], (array) luxureat_recipe_data($language)['articles']);
            wp_add_inline_script('luxureat-journal-data', 'window.LUXUREAT_ARTICLE_DATA = {articles:' . wp_json_encode((object) $articles, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . '};');
            continue;
        }
        if ($handle === 'academy-index') {
            wp_register_script('luxureat-academy-index', false, array(), null, true);
            wp_enqueue_script('luxureat-academy-index');
            $academy_lang = strpos($path, 'en') === 0 ? 'en' : 'zh';
            // Standalone articles already render their title, lead and body on the server.
            // Keep listing pages self-contained for immediate search and filtering.
            if (($native['cms_kind'] ?? '') === 'blog') {
                wp_add_inline_script('luxureat-academy-index', 'window.LUXUREAT_ACADEMY_URL = ' . wp_json_encode(rest_url('luxureat/v1/academy/' . $academy_lang)) . ';');
                continue;
            }
            $academy = luxureat_academy_data($academy_lang);
            if (in_array($path, array('zh/blog', 'en/blog'), true) && !isset($_GET['topic']) && !isset($_GET['q']) && !isset($_GET['article'])) {
                $cards = (array) $academy['articles'];
                $first = reset($cards);
                $cover = $first['image'] ?? '';
                $srcset = $first['imageSrcset'] ?? '';
                luxureat_desktop_card_hint($cover, $srcset);
                // Share the first card with the latest rail, behind the welcome and hero.
                if ($cover) add_action('wp_head', function () use ($cover, $srcset) {
                    echo '<link rel="preload" as="image" media="(max-width: 767px)" fetchpriority="low" href="' . esc_url($cover) . '"';
                    if ($srcset) echo ' imagesrcset="' . esc_attr($srcset) . '" imagesizes="calc(100vw - 48px)"';
                    echo '>';
                }, 2);
            }
            $academy['topicIntros'] = luxureat_blog_index_intros($academy_lang);
            wp_add_inline_script('luxureat-academy-index', 'window.LUXUREAT_ACADEMY_DATA = ' . wp_json_encode($academy, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . '; window.LUXUREAT_ARTICLE_DATA = window.LUXUREAT_ARTICLE_DATA || {articles:{}}; Object.assign(window.LUXUREAT_ARTICLE_DATA.articles, window.LUXUREAT_ACADEMY_DATA.articles);');
            continue;
        }
        $script = $catalog[$handle];
        $source = $theme_dir . '/' . $script['src'];
        if (!is_file($source)) {
            continue;
        }
        $dependencies = array_map(function ($dependency) {
            return 'luxureat-' . $dependency;
        }, $script['dependencies']);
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
        if (in_array($handle, array('journal', 'core'), true)) {
            wp_add_inline_script('luxureat-' . $handle, 'window.LUXUREAT_WP_RECIPE_INDEX = ' . wp_json_encode(rest_url('luxureat/v1/recipes/' . (strpos($path, 'en') === 0 ? 'en' : 'zh'))) . ';', 'before');
        }
        if ($handle === 'search') {
            wp_add_inline_script('luxureat-search', 'window.LUXUREAT_WP_SEARCH = ' . wp_json_encode(rest_url('luxureat/v1/search/' . (strpos($path, 'en') === 0 ? 'en' : 'zh'))) . ';', 'before');
        }
        if (in_array($handle, array('academy', 'journal', 'products', 'core'), true)) {
            wp_add_inline_script('luxureat-' . $handle, 'window.LUXUREAT_WP_CONTENT = ' . wp_json_encode(rest_url('luxureat/v1/content/')) . ';', 'before');
        }
        if ($handle === 'core') {
            $paths = array();
            foreach (luxureat_static_seo_catalog(false) as $key=>$entry) {
                if (isset($entry['group']) && $entry['lang'] === (strpos($path,'en/') === 0 || $path === 'en' ? 'en':'zh')) {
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
