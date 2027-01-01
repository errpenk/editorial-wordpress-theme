<?php
/** Keep the active WordPress directory when Deployer for Git derives a folder from the repository name. */
defined('ABSPATH') || exit;

if (!defined('DFG_SLUG') || get_template() !== 'luxureat-wordpress-theme') return;

add_filter('upgrader_package_options', static function ($options) {
    $root = WP_CONTENT_DIR . '/themes/';
    if (($options['hook_extra']['type'] ?? '') === 'theme'
        && ($options['hook_extra']['action'] ?? '') === 'install'
        && ($options['package'] ?? '') === 'https://github.com/errpenk/editorial-wordpress-theme/archive/refs/heads/main.zip'
        && untrailingslashit($options['destination'] ?? '') === $root . 'editorial-wordpress-theme'
        && untrailingslashit(get_template_directory()) === $root . 'luxureat-wordpress-theme') {
        $options['destination'] = get_template_directory();
    }
    return $options;
}, 5);

// Migrate only this existing public main-branch registration. Preserve its webhook key and credentials.
add_action('after_setup_theme', static function () {
    $key = DFG_SLUG . '_themes_list';
    $themes = get_option($key, array());
    if (!is_array($themes)) return;
    foreach ($themes as $index => $theme) {
        if (($theme['slug'] ?? '') !== 'luxureat-wordpress-theme'
            || ($theme['provider'] ?? '') !== 'github'
            || ($theme['branch'] ?? '') !== 'main'
            || !empty($theme['is_private_repository'])
            || rtrim($theme['repo_url'] ?? '', '/') !== 'https://github.com/errpenk/luxureat-wordpress-theme') continue;
        $themes[$index]['repo_url'] = 'https://github.com/errpenk/editorial-wordpress-theme';
        update_option($key, $themes);
        break;
    }
});
