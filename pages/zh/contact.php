<!DOCTYPE html><html class="dark" lang="zh-CN" style=""><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<!-- lux:fonts:start -->
<?php luxureat_chinese_font_head('contact'); ?>
<!-- lux:fonts:end -->
<?php echo luxureat_inline_style('tailwind-site'); ?>

<style>
        body {
            background-color: #131313;
            color: #e5e2e1;
            -webkit-font-smoothing: antialiased;
        }
        .glass-panel {
            background: rgba(255, 255, 255, 0.03);
            backdrop-filter: blur(20px);
            border: 0.5px solid rgba(157, 245, 236, 0.1);
        }
        input:focus, textarea:focus {
            outline: none;
            border-color: #9df5ec !important;
        }
        /* Custom scrollbar for a premium feel */
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #131313; }
        ::-webkit-scrollbar-thumb { background: #3e4947; }
        ::-webkit-scrollbar-thumb:hover { background: #9df5ec; }
    </style>

<?php echo luxureat_inline_style('newsletter'); ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('zh')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="font-body-md text-body-md selection:bg-primary/30 overflow-x-hidden">
<!-- lux:header:start -->
<?php luxureat_site_header('zh'); ?>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php luxureat_site_footer('zh'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
