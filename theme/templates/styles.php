<?php
defined('ABSPATH') || exit;

if ($home) {
    require __DIR__ . '/home-styles.php';
    return;
}

if ($blog) {
    if (!empty($GLOBALS['luxureat_inline_blog'])) {
        echo luxureat_blog_styles('base');
    } else {
        foreach (['tailwind-site', 'newsletter'] as $name) {
            echo '<link rel="stylesheet" href="' . esc_url(get_template_directory_uri() . '/assets/css/' . $name . '.css?v=20261205-soy-seo-performance2') . '">' . "\n";
        }
    }
    return;
}

echo luxureat_inline_style('tailwind-site');
require __DIR__ . '/inline.php';
if ($page === 'gallery') echo luxureat_inline_style('gallery-viewer');
echo luxureat_inline_style('newsletter');
if ($market || $services) echo luxureat_inline_style('market-services');
if ($services) echo luxureat_inline_style('import-export-catalogues');
if ($page === 'recipe') echo luxureat_inline_style('rituals');
if ($page === 'about-us') echo luxureat_inline_style('journal');
if ($page === 'certification') echo luxureat_inline_style('certification');
if ($page === 'new') echo luxureat_inline_style('new-arrivals');
if ($page === 'brand') echo '<style>.lux-news-page .lux-recent-events{margin-top:0}</style>';
