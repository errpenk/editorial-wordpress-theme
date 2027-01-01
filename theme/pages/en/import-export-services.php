<!DOCTYPE html>
<html class="dark" lang="en"><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<?php luxureat_page_background_head(); ?>
<!-- lux:fonts:start -->
<?php luxureat_early_page_assets('import-export-services'); luxureat_english_font_head(); ?>
<!-- lux:fonts:end -->
<?php echo luxureat_inline_style('tailwind-site'); ?>

<?php echo luxureat_inline_style('newsletter'); ?>
<?php echo luxureat_inline_style('market-services'); ?>
<?php echo luxureat_inline_style('import-export-catalogues'); ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('en')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="lux-market-services-page lux-import-export-page">
<!-- lux:header:start -->
<?php luxureat_site_header('en'); ?>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php luxureat_site_footer('en'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end -->
<?php wp_footer(); ?>
</body></html>
