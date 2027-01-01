<?php
defined('ABSPATH') || exit;

function luxureat_static_aliases() {
    return array(
        'index.html' => 'zh',
        'zh/index.html' => 'zh',
        'en/index.html' => 'en',
        'zh/about-us' => 'zh/about-us',
        'zh/about-us.html' => 'zh/about-us',
        'zh/product' => 'zh/product',
        'zh/product.html' => 'zh/product',
        'zh/recipe' => 'zh/recipe',
        'zh/recipe.html' => 'zh/recipe',
        'zh/brand' => 'zh/brand',
        'zh/brand.html' => 'zh/brand',
        'zh/gallery' => 'zh/gallery',
        'zh/gallery.html' => 'zh/gallery',
        'zh/blog' => 'zh/blog',
        'zh/blog.html' => 'zh/blog',
        'zh/new' => 'zh/new',
        'zh/new.html' => 'zh/new',
        'zh/cooperation' => 'zh/cooperation',
        'zh/cooperation.html' => 'zh/cooperation',
        'zh/certification' => 'zh/certification',
        'zh/certification.html' => 'zh/certification',
        'zh/china-market-insights' => 'zh/china-market-insights',
        'zh/china-market-insights.html' => 'zh/china-market-insights',
        'zh/import-export-services' => 'zh/import-export-services',
        'zh/import-export-services.html' => 'zh/import-export-services',
        'zh/contact' => 'zh/contact',
        'zh/contact.html' => 'zh/contact',
        'en/about-us.html' => 'en/about-us',
        'en/product.html' => 'en/product',
        'en/recipe.html' => 'en/recipe',
        'en/brand.html' => 'en/brand',
        'en/gallery.html' => 'en/gallery',
        'en/blog.html' => 'en/blog',
        'en/cooperation.html' => 'en/cooperation',
        'en/certification.html' => 'en/certification',
        'en/contact.html' => 'en/contact',
        'our-vision' => 'zh/our-vision',
        'our-vision.html' => 'zh/our-vision',
        'zh/our-vision' => 'zh/our-vision',
        'zh/our-vision.html' => 'zh/our-vision',
        'en/our-vision.html' => 'en/our-vision',
        'about-us' => 'zh/about-us',
        'about-us.html' => 'zh/about-us',
        'journal' => 'zh/about-us',
        'journal.html' => 'zh/about-us',
        'product' => 'zh/product',
        'product.html' => 'zh/product',
        'caviar.html' => 'caviar',
        'recipe' => 'zh/recipe',
        'recipe.html' => 'zh/recipe',
        'rituals' => 'zh/recipe',
        'rituals.html' => 'zh/recipe',
        'brand' => 'zh/brand',
        'brand.html' => 'zh/brand',
        'gallery' => 'zh/gallery',
        'gallery.html' => 'zh/gallery',
        'news' => 'zh/brand',
        'news.html' => 'zh/brand',
        'blog' => 'zh/blog',
        'blog.html' => 'zh/blog',
        'new' => 'zh/new',
        'new.html' => 'zh/new',
        'cooperation' => 'zh/cooperation',
        'cooperation.html' => 'zh/cooperation',
        'gifting' => 'zh/cooperation',
        'gifting.html' => 'zh/cooperation',
        'china-market-insights' => 'zh/china-market-insights',
        'china-market-insights.html' => 'zh/china-market-insights',
        'import-export-services' => 'zh/import-export-services',
        'import-export-services.html' => 'zh/import-export-services',
        'certification' => 'zh/certification',
        'certification.html' => 'zh/certification',
        'contact' => 'zh/contact',
        'contact.html' => 'zh/contact',
        'en/journal' => 'en/about-us',
        'en/journal.html' => 'en/about-us',
        'en/products' => 'en/product',
        'en/products.html' => 'en/product',
        'en/caviar.html' => 'en/caviar',
        'en/rituals' => 'en/recipe',
        'en/rituals.html' => 'en/recipe',
        'en/news' => 'en/brand',
        'en/news.html' => 'en/brand',
        'en/new.html' => 'en/new',
        'en/gifting' => 'en/cooperation',
        'en/gifting.html' => 'en/cooperation',
        'en/private' => 'en/cooperation',
        'en/private.html' => 'en/cooperation',
        'en/china-market-insights.html' => 'en/china-market-insights',
        'en/import-export-services.html' => 'en/import-export-services',
        'private-selection' => 'en/cooperation',
        'private-selection.html' => 'en/cooperation',
        'product-imperial-beluga' => 'zh/product',
        'product-imperial-beluga.html' => 'zh/product',
    );
}

function luxureat_static_normalize_path($path) {
    $path = is_string($path) ? $path : '';
    $path = trim($path);
    $path = trim($path, '/');
    $path = preg_replace('#/+#', '/', $path);
    return $path ? $path : '';
}

function luxureat_static_pretty_paths() {
    return array(
        'zh' => '/',
        'zh/product' => '/product/',
        'zh/recipe' => '/recipe/',
        'zh/our-vision' => '/our-vision/',
        'en/our-vision' => '/en/our-vision/',
        'zh/about-us' => '/about-us/',
        'zh/brand' => '/brand/',
        'zh/gallery' => '/gallery/',
        'zh/blog' => '/blog/',
        'zh/new' => '/new/',
        'zh/cooperation' => '/cooperation/',
        'zh/certification' => '/certification/',
        'zh/china-market-insights' => '/china-market-insights/',
        'zh/import-export-services' => '/import-export-services/',
        'zh/contact' => '/contact/',
        'en' => '/en/',
        'en/product' => '/en/product/',
        'en/recipe' => '/en/recipe/',
        'en/about-us' => '/en/about-us/',
        'en/brand' => '/en/brand/',
        'en/gallery' => '/en/gallery/',
        'en/blog' => '/en/blog/',
        'en/new' => '/en/new/',
        'en/cooperation' => '/en/cooperation/',
        'en/certification' => '/en/certification/',
        'en/china-market-insights' => '/en/china-market-insights/',
        'en/import-export-services' => '/en/import-export-services/',
        'en/contact' => '/en/contact/',
    );
}

function luxureat_static_url($path = 'zh', $suffix = '') {
    $path = luxureat_static_normalize_path($path);
    $suffix = is_string($suffix) ? $suffix : '';
    $pretty_paths = luxureat_static_pretty_paths();
    $home = untrailingslashit((string) get_option('home'));

    $route = isset($pretty_paths[$path])
        ? $pretty_paths[$path]
        : '/' . $path . '/';
    $url = $home . $route;

    return $url . $suffix;
}

function luxureat_static_current_path() {
    $query_path = get_query_var('luxureat_path');
    if (is_string($query_path) && $query_path !== '') {
        return luxureat_static_normalize_path($query_path);
    }

    $request_uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '/';
    $request_path = parse_url($request_uri, PHP_URL_PATH);
    $home_path = parse_url((string) get_option('home'), PHP_URL_PATH);

    $request_path = is_string($request_path) ? $request_path : '/';
    $home_path = is_string($home_path) ? $home_path : '/';

    if ($home_path !== '/' && strpos($request_path, $home_path) === 0) {
        $request_path = substr($request_path, strlen($home_path));
    }

    return luxureat_static_normalize_path($request_path);
}

function luxureat_static_is_allowed_public_query($key, $route) {
    if (strpos($key, 'utm_') === 0 || strpos($key, 'attribute_') === 0) {
        return true;
    }

    if (in_array($key, array('gclid', 'dclid', 'fbclid', 'msclkid', '_gl'), true)) {
        return true;
    }

    return in_array($route, array('zh/product', 'en/product'), true) && in_array($key, array('category', 'brand'), true);
}

function luxureat_static_reject_noncanonical_requests() {
    if (
        is_admin()
        || is_user_logged_in()
        || (function_exists('wp_doing_ajax') && wp_doing_ajax())
        || (function_exists('wp_doing_cron') && wp_doing_cron())
    ) {
        return;
    }

    $method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper((string) $_SERVER['REQUEST_METHOD']) : 'GET';
    if (!in_array($method, array('GET', 'HEAD'), true)) {
        return;
    }

    $request_uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '/';
    $request_path = parse_url($request_uri, PHP_URL_PATH);
    $request_path = luxureat_static_normalize_path(is_string($request_path) ? $request_path : '');
    $gone_paths = array('product-category/uncategorized');
    $gone = in_array($request_path, $gone_paths, true);

    $route = $request_path === '' ? 'zh' : $request_path;
    $aliases = luxureat_static_aliases();
    if (isset($aliases[$route])) {
        $route = $aliases[$route];
    }
    $public_route = isset(luxureat_static_routes()[$route]);

    $raw_query = parse_url($request_uri, PHP_URL_QUERY);
    if (!$gone && $public_route && is_string($raw_query) && $raw_query !== '') {
        $decoded_query = rawurldecode($raw_query);
        $gone = preg_match('/^[A-Za-z]=[0-9]{7,}$/', $decoded_query) === 1
            || preg_match('#^[^=&]+/[^=&]+\.html(?:&.*)?$#i', $decoded_query) === 1;

        if (!$gone) {
            $query = array();
            wp_parse_str($raw_query, $query);
            foreach (array_keys($query) as $key) {
                if (!luxureat_static_is_allowed_public_query((string) $key, $route)) {
                    $gone = true;
                    break;
                }
            }
        }
    }

    if (!$gone) {
        return;
    }

    // WP Super Cache does not recognize 410 and can replay its cached body as HTTP 200.
    if (!defined('DONOTCACHEPAGE')) {
        define('DONOTCACHEPAGE', true);
    }
    status_header(410);
    nocache_headers();
    header('X-Robots-Tag: noindex, nofollow', true);
    header('Content-Type: text/html; charset=UTF-8');
    if ($method !== 'HEAD') {
        echo '<!doctype html><html><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Gone</title></head><body><h1>410 Gone</h1></body></html>';
    }
    exit;
}
add_action('template_redirect', 'luxureat_static_reject_noncanonical_requests', -200);

function luxureat_static_redirect_legacy_aliases() {
    if (is_admin() || (function_exists('wp_doing_ajax') && wp_doing_ajax())) {
        return;
    }

    $request_uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '/';
    $request_path = parse_url($request_uri, PHP_URL_PATH);
    $request_path = luxureat_static_normalize_path(is_string($request_path) ? $request_path : '');
    if (preg_match('#^(en/)?events/([a-z0-9-]+)$#', $request_path, $matches) && in_array($matches[2], array('sial-paris-2026', 'roma-bar-show-2026', 'fhc-shanghai-2026', 'cifie-changsha-2026', 'marca-china-2026', 'sial-guangzhou-2026'), true)) {
        $brand_route = empty($matches[1]) ? 'zh/brand' : 'en/brand';
        wp_safe_redirect(luxureat_static_url($brand_route, '#event-' . rawurlencode($matches[2])), 301);
        exit;
    }
    $aliases = luxureat_static_aliases();

    if (isset($aliases[$request_path])) {
        $target_path = $aliases[$request_path];
        $pretty_paths = luxureat_static_pretty_paths();
        $canonical_request_path = isset($pretty_paths[$target_path])
            ? trim($pretty_paths[$target_path], '/')
            : '';
        if ($canonical_request_path === $request_path) {
            return;
        }
        wp_safe_redirect(luxureat_static_url($target_path), 301);
        exit;
    }
}
add_action('template_redirect', 'luxureat_static_redirect_legacy_aliases', -150);

function luxureat_static_disable_consumer_commerce() {
    if (is_admin() || (function_exists('wp_doing_ajax') && wp_doing_ajax())) {
        return;
    }
    $path = luxureat_static_current_path();
    $is_consumer_page = in_array($path, array('cart', 'checkout', 'my-account', 'en/cart', 'en/checkout', 'en/my-account'), true)
        || (function_exists('is_cart') && is_cart())
        || (function_exists('is_checkout') && is_checkout())
        || (function_exists('is_account_page') && is_account_page());
    if (!$is_consumer_page) {
        return;
    }
    $language = $path === 'en' || strpos($path, 'en/') === 0 ? 'en' : 'zh';
    wp_safe_redirect(luxureat_static_url($language . '/product'), 301);
    exit;
}
add_action('template_redirect', 'luxureat_static_disable_consumer_commerce', -50);
