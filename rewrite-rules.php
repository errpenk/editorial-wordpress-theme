<?php
defined('ABSPATH') || exit;

function luxureat_static_rewrite_rules() {
    $rules = array();
    foreach (array(luxureat_static_routes(), luxureat_static_aliases()) as $paths) {
        foreach ($paths as $path => $target) {
            $rules['^' . preg_quote($path, '/') . '/?$'] = 'index.php?luxureat_path=' . $path;
        }
    }
    $rules['^$'] = 'index.php?luxureat_path=__home';
    return $rules;
}

function luxureat_static_register_routes() {
    foreach (luxureat_static_rewrite_rules() as $pattern => $query) {
        add_rewrite_rule($pattern, $query, 'top');
    }
}
add_action('init', 'luxureat_static_register_routes');

function luxureat_static_query_vars($vars) {
    $vars[] = 'luxureat_path';
    return $vars;
}
add_filter('query_vars', 'luxureat_static_query_vars');

function luxureat_static_template_include($template) {
    $path = luxureat_static_current_path();
    $routes = luxureat_static_routes();
    $aliases = luxureat_static_aliases();

    if ($path === '' || $path === '__home' || isset($routes[$path]) || isset($aliases[$path])) {
        return get_template_directory() . '/index.php';
    }

    return $template;
}
add_filter('template_include', 'luxureat_static_template_include');

function luxureat_static_flush_rewrites() {
    luxureat_static_register_routes();
    flush_rewrite_rules();
}
add_action('after_switch_theme', 'luxureat_static_flush_rewrites');
add_action('switch_theme', 'flush_rewrite_rules');

function luxureat_static_refresh_changed_routes() {
    // Keep cache purges tied to deployments and routing changes. Only rebuild
    // WordPress permalinks when the actual ordered rewrite rules change.
    $previous = get_option('luxureat_static_route_version');
    $route_version = array(
        'build' => '__LUXUREAT_BUILD_ID__',
        'routes' => md5(wp_json_encode(array(luxureat_static_routes(), luxureat_static_aliases()))),
    );
    if (is_array($previous) && isset($previous['rules']) &&
        ($previous['build'] ?? null) === $route_version['build'] &&
        ($previous['routes'] ?? null) === $route_version['routes']) return;
    $route_version['rules'] = md5(wp_json_encode(luxureat_static_rewrite_rules()));
    // A legacy scalar version has no rule fingerprint. Refresh once on upgrade.
    if (!is_array($previous) || ($previous['rules'] ?? null) !== $route_version['rules']) {
        flush_rewrite_rules(false);
    }
    if (function_exists('wp_cache_clear_cache')) {
        wp_cache_clear_cache();
    }
    if (function_exists('opcache_invalidate')) {
        opcache_invalidate(get_template_directory() . '/pages/zh/index.php', true);
        opcache_invalidate(get_template_directory() . '/pages/en/index.php', true);
    }
    do_action('litespeed_purge_all');
    luxureat_queue_root_metadata();
    update_option('luxureat_static_route_version', $route_version, false);
}
add_action('init', 'luxureat_static_refresh_changed_routes', 20);
