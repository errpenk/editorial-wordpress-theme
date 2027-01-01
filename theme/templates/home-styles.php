<?php defined('ABSPATH') || exit; ?>
<!-- lux:home-critical:start -->
<style data-lux-home-critical><?php echo file_get_contents(__DIR__ . '/../assets/css/home-critical.css'); ?></style>
<!-- lux:home-critical:end -->
<?php if (!is_readable(__DIR__ . '/../style-index.json')): ?>
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/tailwind-home.css?v=20261205-soy-seo-performance2'); ?>">
<?php endif; ?>
<?php if ($zh) : ?>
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
<?php else : ?>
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
<?php endif; ?>

<?php if (is_readable(__DIR__ . '/../style-index.json')): ?>
<?php luxureat_home_styles(); ?>
<?php else: ?>
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/home-watermarks-lock.css?v=20261205-soy-seo-performance2'); ?>">
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/newsletter.css?v=20261205-soy-seo-performance2'); ?>">
<link rel="stylesheet" href="<?php echo esc_url(get_template_directory_uri() . '/assets/css/home-editorial.css?v=' . luxureat_asset_version(get_template_directory() . '/assets/css/home-editorial.css')); ?>">
<?php endif; ?>
