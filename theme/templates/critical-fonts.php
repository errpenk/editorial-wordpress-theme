<?php
defined('ABSPATH') || exit;
if (current_theme_supports('luxureat-system-fonts')) return;

// Home and market use different subsets and preload only the first visible weights.
$faces = $home ? [
    ['Nyght Serif', 400, 'NyghtSerif-home-critical'],
    ['Spectral', 400, 'Spectral-home-critical'],
    ['Spectral', 600, 'Spectral-SemiBold-market'],
] : [
    ['Nyght Serif', 400, 'NyghtSerif-Regular-market'],
    ['Spectral', 400, 'Spectral-Regular-market'],
    ['Nyght Serif', 700, 'NyghtSerif-Bold-market'],
    ['Spectral', 300, 'Spectral-Light-market'],
    ['Spectral', 600, 'Spectral-SemiBold-market'],
];
$fonts = '';
foreach ($faces as [$family, $weight, $name]) {
    $url = esc_url(get_template_directory_uri() . '/assets/fonts/' . $name . '.woff2?v=20261205-soy-seo-performance2');
    if ($home || $weight === 400) {
        echo '<link rel="preload" href="' . $url . '" as="font" type="font/woff2" crossorigin>' . "\n";
    }
    $fonts .= '@font-face{font-family:"' . $family . '";src:url("' . $url . '") format("woff2");font-weight:' . $weight . ';font-style:normal;font-display:swap}';
}
echo '<style data-lux-critical-fonts>' . $fonts . '</style>' . "\n";
