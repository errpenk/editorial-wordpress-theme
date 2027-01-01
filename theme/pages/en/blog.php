<!DOCTYPE html>
<html class="dark" lang="en">
<head>
  <meta charset="utf-8">
  <meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<?php luxureat_prepare_blog_styles(); luxureat_page_image_hint(); luxureat_shared_head(); ?>
<!-- lux:fonts:start -->
<?php luxureat_early_page_assets('blog'); luxureat_english_font_head(); ?>
<!-- lux:fonts:end -->
<?php if (!empty($GLOBALS['luxureat_inline_blog'])) : ?>
<?php echo luxureat_blog_styles('base'); ?>
<?php else : ?>
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/tailwind-site.css?v=20261205-soy-seo-performance2'); ?>">

<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/newsletter.css?v=20261205-soy-seo-performance2'); ?>">
<?php endif; ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('en')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="lux-academy-page">
<!-- lux:header:start -->
<?php luxureat_site_header('en'); ?>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php if (is_readable(__DIR__ . '/../../blog-hero-links.js')) : ?>
<script data-lux-blog-links><?php readfile(__DIR__ . '/../../blog-hero-links.js'); ?></script>
<?php endif; ?>
<?php luxureat_site_footer('en'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end -->
<?php wp_footer(); ?>
</body>
</html>
