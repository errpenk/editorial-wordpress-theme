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
        foreach (['tailwind', 'newsletter'] as $name) {
            echo '<link rel="stylesheet" href="' . esc_url(get_template_directory_uri() . '/assets/css/' . $name . '.css?v=20261205-soy-seo-performance2') . '">' . "\n";
        }
    }
    return;
}

echo luxureat_style_tag('tailwind-site');
require __DIR__ . '/inline.php';
if ($page === 'gallery') echo luxureat_style_tag('gallery-viewer');
echo luxureat_style_tag('newsletter');
if ($market || $services) echo luxureat_style_tag('market-services');
if ($services) echo luxureat_style_tag('import-export-catalogues');
if ($page === 'recipe') echo luxureat_style_tag('rituals');
if ($page === 'about-us') echo luxureat_style_tag('journal');
if ($page === 'certification') echo luxureat_style_tag('certification');
if ($page === 'new') echo luxureat_style_tag('new-arrivals');
if ($page === 'brand') echo '<style>.lux-news-page .lux-recent-events{margin-top:0}</style>';
