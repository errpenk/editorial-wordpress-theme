<?php
defined('ABSPATH') || exit;

function luxureat_static_defer_scripts($tag, $handle) {
    if (strpos($handle, 'luxureat-') !== 0) {
        return $tag;
    }
    $scripts = new WP_HTML_Tag_Processor($tag);
    while ($scripts->next_tag('SCRIPT')) {
        if ($scripts->get_attribute('src') !== null && $scripts->get_attribute('defer') === null) $scripts->set_attribute('defer', true);
    }
    return $scripts->get_updated_html();
}
add_filter('script_loader_tag', 'luxureat_static_defer_scripts', 10, 2);

function luxureat_static_cache_headers($headers) {
    $headers['Content-Security-Policy'] = "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests";
    $headers['Content-Security-Policy-Report-Only'] = "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://www.google-analytics.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.openstreetmap.org https://*.wp.com https://res.cloudinary.com/nxrm8igf/image/fetch/; font-src 'self' data: https://res.cloudinary.com/nxrm8igf/raw/upload/; connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.wp.com; frame-src 'self' https://trufflebar.com https://*.google.com; media-src 'self'; upgrade-insecure-requests";
    $headers['X-Frame-Options'] = 'SAMEORIGIN';
    $headers['X-Content-Type-Options'] = 'nosniff';
    $headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
    $headers['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()';
    $headers['Cross-Origin-Opener-Policy'] = 'same-origin-allow-popups';
    if (!is_admin() && !is_user_logged_in()) {
        $headers['Cache-Control'] = 'public, max-age=300, stale-while-revalidate=300';
    }

    return $headers;
}
add_filter('wp_headers', 'luxureat_static_cache_headers');

function luxureat_static_hide_server_version() {
    header_remove('X-Powered-By');
    if (!is_admin() && !is_user_logged_in()) {
        header('Cache-Control: public, max-age=300, s-maxage=300, stale-while-revalidate=300', true);
    }
}
add_action('send_headers', 'luxureat_static_hide_server_version', PHP_INT_MAX);
remove_action('wp_head', 'wp_generator');
remove_action('wp_head', 'rsd_link');
add_filter('the_generator', '__return_empty_string');

function luxureat_static_remove_xmlrpc_pingbacks($methods) {
    foreach (array('pingback.ping', 'pingback.extensions.getPingbacks') as $method) {
        unset($methods[$method]);
    }
    return $methods;
}
add_filter('xmlrpc_methods', 'luxureat_static_remove_xmlrpc_pingbacks', 999);

function luxureat_static_restrict_xmlrpc_request() {
    if (defined('XMLRPC_REQUEST') && XMLRPC_REQUEST && (!isset($_GET['for']) || $_GET['for'] !== 'jetpack')) {
        status_header(403);
        nocache_headers();
        exit('XML-RPC is available only for Jetpack.');
    }
}
add_action('init', 'luxureat_static_restrict_xmlrpc_request', 0);

function luxureat_static_cookie_samesite_headers() {
    $cookies = array_values(array_filter(headers_list(), function ($header) {
        return stripos($header, 'Set-Cookie:') === 0;
    }));
    if (!$cookies) {
        return;
    }

    header_remove('Set-Cookie');
    foreach ($cookies as $cookie) {
        if (
            stripos($cookie, 'Set-Cookie: wordpress_') === 0 &&
            stripos($cookie, 'samesite=') === false
        ) {
            $cookie .= '; SameSite=Lax';
        }
        header($cookie, false);
    }
}

function luxureat_static_register_cookie_header_callback() {
    if (function_exists('header_register_callback')) {
        header_register_callback('luxureat_static_cookie_samesite_headers');
    }
}
add_action('init', 'luxureat_static_register_cookie_header_callback', 0);
