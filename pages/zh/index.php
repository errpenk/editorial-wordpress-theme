<!DOCTYPE html>

<html class="dark lux-home-root" lang="zh-CN"><head><meta charset="utf-8"/><meta content="width=device-width, initial-scale=1.0" name="viewport"/>
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->

<?php luxureat_page_image_hint(); luxureat_shared_head(); ?>
<!-- lux:fonts:start -->
<?php luxureat_chinese_font_head('index'); ?>
<!-- lux:fonts:end -->
<!-- lux:home-critical:start -->
<style data-lux-home-critical><?php echo file_get_contents(__DIR__ . '/../../assets/css/home-critical.css'); ?></style>
<!-- lux:home-critical:end -->
<?php if (!is_readable(__DIR__ . '/../../style-index.json')): ?>
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/tailwind-home.css?v=20261205-soy-seo-performance2'); ?>">
<?php endif; ?>
<style>
    .fade-in-up {
        animation: fadeInUp 1s ease-out forwards;
    }
    @keyframes fadeInUp {
        from { transform: translateY(20px); }
        to { transform: translateY(0); }
    }
    .img-reveal {
        transition: transform 1.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .group:hover .img-reveal {
        transform: scale(1.05);
    }
</style>

<?php if (is_readable(__DIR__ . '/../../style-index.json')): ?>
<?php luxureat_home_styles(); ?>
<?php else: ?>
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/home-watermarks-lock.css?v=20261205-soy-seo-performance2'); ?>">
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/newsletter.css?v=20261205-soy-seo-performance2'); ?>">
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/home-editorial.css?v=' . luxureat_asset_version(get_template_directory() . '/assets/css/home-editorial.css')); ?>">
<?php endif; ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('zh')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="lux-home-page antialiased bg-background text-on-background selection:bg-primary selection:text-on-primary">
<!-- lux:header:start -->
<?php luxureat_site_header('zh'); ?>
<?php if (is_file(__DIR__ . '/../../assets/js/home-consent.js')) {
    wp_print_inline_script_tag(file_get_contents(__DIR__ . '/../../assets/js/home-consent.js'), array('id' => 'lux-home-consent'));
} ?>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php luxureat_site_footer('zh', true); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
