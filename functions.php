<?php
defined('ABSPATH') || exit;

require_once __DIR__ . '/repository-update.php';
require_once __DIR__ . '/responsive-images.php';
require_once __DIR__ . '/page-styles.php';
require_once __DIR__ . '/style-compat.php';
require_once __DIR__ . '/image-cdn.php';
add_action('wp_head', 'luxureat_image_cdn_head', 0);
require_once __DIR__ . '/page-migration.php';
require_once __DIR__ . '/product-hero.php';
require_once __DIR__ . '/chinese-fonts.php';
require_once __DIR__ . '/english-fonts.php';
require_once __DIR__ . '/detail-view.php';
require_once __DIR__ . '/content-runtime.php';
require_once __DIR__ . '/blog-intros.php';
require_once __DIR__ . '/product-detail.php';
require_once __DIR__ . '/editor-hooks.php';
require_once __DIR__ . '/product-editor.php';
require_once __DIR__ . '/media-review.php';
if (is_admin()) require_once __DIR__ . '/cover-editor.php';
require_once __DIR__ . '/recipe-runtime.php';
require_once __DIR__ . '/recipe-editor.php';
require_once __DIR__ . '/event-runtime.php';
require_once __DIR__ . '/event-editor.php';
require_once __DIR__ . '/story-runtime.php';
require_once __DIR__ . '/story-editor.php';
require_once __DIR__ . '/page-background.php';
require_once __DIR__ . '/purchase-guide.php';
require_once __DIR__ . '/display-copy.php';
require_once __DIR__ . '/shared-content.php';
require_once __DIR__ . '/footer-policies.php';
require_once __DIR__ . '/collection-pages.php';
require_once __DIR__ . '/product-categories.php';
require_once __DIR__ . '/native-seo.php';
require_once __DIR__ . '/legacy-media.php';
require_once __DIR__ . '/native-links.php';
require_once __DIR__ . '/root-metadata.php';
require_once __DIR__ . '/media-cache.php';
require_once __DIR__ . '/knowledge-feed.php';
require_once __DIR__ . '/search-submissions.php';
require_once __DIR__ . '/inquiry-log.php';
require_once __DIR__ . '/page-chrome.php';
require_once __DIR__ . '/inquiry-topics.php';
require_once __DIR__ . '/cms-pages.php';
require_once __DIR__ . '/public-routes.php';
require_once __DIR__ . '/search-metadata.php';
require_once __DIR__ . '/page-scripts.php';
require_once __DIR__ . '/plugin-assets.php';
require_once __DIR__ . '/newsletter.php';
require_once __DIR__ . '/contact.php';
require_once __DIR__ . '/http-headers.php';
require_once __DIR__ . '/rewrite-rules.php';

add_action('after_setup_theme', function () {
    add_theme_support('post-thumbnails');
    // Match --lux-sans. Do not fetch serif subsets before the first image.
    add_theme_support('luxureat-system-fonts');
});
// Site search uses the native page excerpt. Let editors maintain it alongside the page.
add_action('init', function () { add_post_type_support('page', 'excerpt'); });

// Let the publisher distinguish deployments even when JS and CSS are unchanged.
add_action('wp_head', function () {
    echo '<meta name="luxureat-build" content="23942ee755cbbddf37d7fc4b1908db03bfafffea">' . "\n";
}, 1);
