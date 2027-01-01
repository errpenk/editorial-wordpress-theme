<!DOCTYPE html><html class="dark" lang="en" style=""><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<!-- lux:fonts:start -->
<?php luxureat_early_page_assets('cooperation'); luxureat_english_font_head(); ?>
<!-- lux:fonts:end -->
<?php echo luxureat_inline_style('tailwind-site'); ?>
<style>
        body { background-color: #131313; color: #e5e2e1; }

        /* Subtle image hover desaturation to full color */
        .img-reveal { filter: grayscale(80%) contrast(1.1); transition: filter 0.8s ease; }
        .img-reveal:hover { filter: grayscale(0%) contrast(1); }

        /* Minimal Input Styles */
        .minimal-input {
            background: transparent; border: none; border-bottom: 1px solid #3e4947;
            padding: 8px 0; border-radius: 0; outline: none; transition: border-color 0.3s;
        }
        .minimal-input:focus { border-bottom-color: #e9c349; box-shadow: none; }

        /* Custom scrollbar for elegance */
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #131313; }
        ::-webkit-scrollbar-thumb { background: #353535; }
    </style>

<?php echo luxureat_inline_style('newsletter'); ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('en')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="bg-background text-on-surface antialiased flex flex-col min-h-screen">
<!-- lux:header:start -->
<?php luxureat_site_header('en'); ?>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php luxureat_site_footer('en'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
