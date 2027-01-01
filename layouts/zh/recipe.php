<!DOCTYPE html><html class="dark" lang="zh-CN" style=""><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<!-- Fonts -->

<?php $lux_detail = luxureat_prepare_detail('zh'); ?>
<!-- lux:fonts:start -->
<?php luxureat_chinese_font_head('recipe', true, $lux_detail); ?>
<!-- lux:fonts:end -->
<?php echo luxureat_inline_style('tailwind-site'); ?>
<style>
        body {
            background-color: #000000;
            color: #e5e2e1;
            -webkit-font-smoothing: antialiased;
        }
        .material-symbols-outlined {
            font-variation-settings: 'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24;
        }
        .glass-nav {
            background: rgba(19, 19, 19, 0.8);
            backdrop-filter: blur(20px);
        }
        .hero-gradient {
            background: linear-gradient(to bottom, transparent 0%, #000000 100%);
        }
        .reveal-on-scroll {
            opacity: 0;
            transform: translateY(30px);
            transition: all 1s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .reveal-on-scroll.active {
            opacity: 1;
            transform: translateY(0);
        }
        .line-draw {
            width: 0;
            transition: width 1.5s ease-out;
        }
        .line-draw.active {
            width: 100px;
        }
    </style>

<?php echo luxureat_inline_style('newsletter'); ?>
<?php echo luxureat_inline_style('rituals'); ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('zh')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="lux-recipe-page bg-background text-on-background">
<!-- lux:header:start -->
<?php luxureat_site_header('zh'); ?>
<!-- lux:header:end -->
<?php echo $lux_detail; ?>
<!-- lux:footer:start -->
<?php luxureat_site_footer('zh'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
