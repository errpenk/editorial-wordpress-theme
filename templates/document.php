<?php
defined('ABSPATH') || exit;

function luxureat_render_template($lang, $page, $reader = false) {
    $zh = $lang === 'zh';
    $home = $page === 'index';
    $blog = $page === 'blog' && !$reader;
    $route = $page === 'blog/tartare' ? 'blog' : $page;
    $classes = [
        'index' => $zh
            ? 'lux-home-page antialiased bg-background text-on-background selection:bg-primary selection:text-on-primary'
            : 'lux-home-page antialiased selection:bg-primary selection:text-on-primary',
        'blog' => 'lux-academy-page',
        'brand' => 'lux-news-page bg-[#131313] text-[#e5e2e1]',
        'about-us' => 'font-body-md',
        'our-vision' => 'lux-vision-site ' . ($zh ? 'bg-background text-on-background' : 'antialiased min-h-screen flex flex-col'),
        'contact' => $zh
            ? 'font-body-md text-body-md selection:bg-primary/30 overflow-x-hidden'
            : 'antialiased min-h-screen flex flex-col selection:bg-primary-container selection:text-on-primary-container',
        'cooperation' => 'bg-background text-on-surface antialiased flex flex-col min-h-screen',
        'gallery' => 'lux-gallery-page',
        'new' => 'lux-new-page',
        'recipe' => 'lux-recipe-page ' . ($zh ? 'bg-background text-on-background' : 'antialiased min-h-screen flex flex-col'),
        'certification' => 'text-on-surface',
        'china-market-insights' => 'lux-market-services-page lux-market-insights-page',
        'import-export-services' => 'lux-market-services-page lux-import-export-page',
        'product' => 'bg-background text-on-surface font-body-md antialiased selection:bg-primary-container selection:text-on-primary-container flex flex-col min-h-screen',
    ];
    $layout = $route === 'product-caviar' ? 'product' : $route;
    $gallery = $page === 'gallery';
    $styled = in_array($layout, ['about-us', 'contact', 'our-vision', 'product', 'recipe'], true)
        || ($page === 'cooperation' && !$zh);
    $market = $page === 'china-market-insights';
    $services = $page === 'import-export-services';
    echo $gallery ? '<!doctype html>' : '<!DOCTYPE html>';
?>
<html<?php if (!$gallery) echo $home ? ' class="dark lux-home-root"' : ' class="dark"'; ?> lang="<?php echo $zh ? 'zh-CN' : 'en'; ?>"<?php if ($styled) echo ' style=""'; ?>>
<head>
<meta charset="utf-8">
<?php if ($gallery) : ?>
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php else : ?>
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<?php endif; ?>
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<?php
    // Keep the hero ahead of the fonts and reuse the reader HTML for asset selection.
    if ($blog) luxureat_prepare_blog_styles();
    if ($home || $blog || ($page === 'product' && !$reader)) {
        luxureat_page_image_hint();
        luxureat_shared_head();
    }
    if ($market || $services) luxureat_page_background_head();
    if ($zh && ($page === 'recipe' || $page === 'our-vision')) echo "<!-- Fonts -->\n";
    $lux_detail = $reader ? luxureat_prepare_detail($lang) : null;
    if ($home && !$zh) luxureat_early_page_assets($route);
?>
<!-- lux:fonts:start -->
<?php
    if ($zh) {
        luxureat_chinese_font_head($route, $reader, $lux_detail);
    } else {
        if (!$home) luxureat_early_page_assets($route, $lux_detail);
        if ($home || $market) require __DIR__ . '/critical-fonts.php';
        else luxureat_english_font_head();
    }
?>
<!-- lux:fonts:end -->
<?php require __DIR__ . '/styles.php'; ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url($lang)); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="<?php echo esc_attr($classes[$layout]); ?>">
<!-- lux:header:start -->
<?php
    luxureat_site_header($lang);
    if ($home && is_file(__DIR__ . '/../assets/js/home-consent.js')) {
        wp_print_inline_script_tag(file_get_contents(__DIR__ . '/../assets/js/home-consent.js'), ['id' => 'lux-home-consent']);
    }
?>
<!-- lux:header:end -->
<?php echo $lux_detail; ?>
<!-- lux:footer:start -->
<?php if ($blog && is_readable(__DIR__ . '/../blog-hero-links.js')) : ?>
<script data-lux-blog-links><?php readfile(__DIR__ . '/../blog-hero-links.js'); ?></script>
<?php endif; ?>
<?php luxureat_site_footer($lang, $zh && $home); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end -->
<?php wp_footer(); ?>
</body>
</html>
<?php
}
