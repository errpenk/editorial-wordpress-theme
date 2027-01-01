<!DOCTYPE html><html class="dark lux-home-root" lang="en"><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->

<?php luxureat_page_image_hint(); luxureat_shared_head(); luxureat_early_page_assets('index'); ?>
<!-- lux:fonts:start -->
<?php if (!current_theme_supports('luxureat-system-fonts')) : ?>
<link rel="preload" href="<?php echo esc_url(get_template_directory_uri() . '/assets/fonts/NyghtSerif-home-critical.woff2?v=20261205-soy-seo-performance2'); ?>" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="<?php echo esc_url(get_template_directory_uri() . '/assets/fonts/Spectral-home-critical.woff2?v=20261205-soy-seo-performance2'); ?>" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="<?php echo esc_url(get_template_directory_uri() . '/assets/fonts/Spectral-SemiBold-market.woff2?v=20261205-soy-seo-performance2'); ?>" as="font" type="font/woff2" crossorigin>
<style data-lux-critical-fonts>@font-face{font-family:"Nyght Serif";src:url("<?php echo esc_url(get_template_directory_uri() . '/assets/fonts/NyghtSerif-home-critical.woff2?v=20261205-soy-seo-performance2'); ?>") format("woff2");font-weight:400;font-style:normal;font-display:swap}@font-face{font-family:"Spectral";src:url("<?php echo esc_url(get_template_directory_uri() . '/assets/fonts/Spectral-home-critical.woff2?v=20261205-soy-seo-performance2'); ?>") format("woff2");font-weight:400;font-style:normal;font-display:swap}@font-face{font-family:"Spectral";src:url("<?php echo esc_url(get_template_directory_uri() . '/assets/fonts/Spectral-SemiBold-market.woff2?v=20261205-soy-seo-performance2'); ?>") format("woff2");font-weight:600;font-style:normal;font-display:swap}</style>
<?php endif; ?>
<!-- lux:fonts:end -->
<!-- lux:home-critical:start -->
<style data-lux-home-critical><?php echo file_get_contents(__DIR__ . '/../../assets/css/home-critical.css'); ?></style>
<!-- lux:home-critical:end -->
<?php if (!is_readable(__DIR__ . '/../../style-index.json')): ?>
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/tailwind-home.css?v=20261205-soy-seo-performance2'); ?>">
<?php endif; ?>
<style>
        body {
            background-color: #131313;
            color: #e5e2e1;
        }

        .font-display,
        .font-headline { font-style: normal; }

        .img-reveal {
            filter: grayscale(40%) brightness(0.8);
            transition: filter 0.8s ease, transform 1.2s ease;
        }
        .group:hover .img-reveal {
            filter: grayscale(0%) brightness(1);
            transform: scale(1.05);
        }

        .fade-in-up {
            animation: fadeInUp 1.2s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            transform: translateY(30px);
        }

        @keyframes fadeInUp {
            to {
                transform: translateY(0);
            }
        }

        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #131313; }
        ::-webkit-scrollbar-thumb { background: #353535; }
    </style>

<?php if (is_readable(__DIR__ . '/../../style-index.json')): ?>
<?php luxureat_home_styles(); ?>
<?php else: ?>
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/home-watermarks-lock.css?v=20261205-soy-seo-performance2'); ?>">
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/newsletter.css?v=20261205-soy-seo-performance2'); ?>">
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/home-editorial.css?v=' . luxureat_asset_version(get_template_directory() . '/assets/css/home-editorial.css')); ?>">
<?php endif; ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('en')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="lux-home-page antialiased selection:bg-primary selection:text-on-primary">
<!-- lux:header:start -->
<?php luxureat_site_header('en'); ?>
<?php if (is_file(__DIR__ . '/../../assets/js/home-consent.js')) {
    wp_print_inline_script_tag(file_get_contents(__DIR__ . '/../../assets/js/home-consent.js'), array('id' => 'lux-home-consent'));
} ?>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php luxureat_site_footer('en'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
