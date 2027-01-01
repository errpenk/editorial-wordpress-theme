<!DOCTYPE html><html class="dark" lang="en" style=""><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<?php $lux_detail = luxureat_prepare_detail('en'); ?>
<!-- lux:fonts:start -->
<?php luxureat_early_page_assets('recipe', $lux_detail); luxureat_english_font_head(); ?>
<!-- lux:fonts:end -->
<?php echo luxureat_inline_style('tailwind-site'); ?>
<style>
        body { background-color: theme('colors.background'); color: theme('colors.on-background'); }
        .ghost-border { border: 0.5px solid rgba(233, 195, 73, 0.3); } /* secondary with opacity */
        .glass-panel { background: rgba(26, 26, 26, 0.4); backdrop-filter: blur(24px); border: 1px solid rgba(255, 255, 255, 0.05); }
    </style>

<?php echo luxureat_inline_style('newsletter'); ?>
<?php echo luxureat_inline_style('rituals'); ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('en')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="lux-recipe-page antialiased min-h-screen flex flex-col">
<!-- lux:header:start -->
<?php luxureat_site_header('en'); ?>
<!-- lux:header:end -->
<?php echo $lux_detail; ?>
<!-- lux:footer:start -->
<?php luxureat_site_footer('en'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
