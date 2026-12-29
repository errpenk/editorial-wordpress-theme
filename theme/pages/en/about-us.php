<!DOCTYPE html><html class="dark" lang="en" style=""><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<!-- lux:fonts:start -->
<?php luxureat_early_page_assets('about-us'); luxureat_english_font_head(); ?>
<!-- lux:fonts:end -->
<?php echo luxureat_inline_style('tailwind-site'); ?>
<style>
        body {
            background-color: #000000;
            color: #e5e2e1;
            scroll-behavior: smooth;
        }
        .material-symbols-outlined {
            font-variation-settings: 'FILL' 0, 'wght' 300, 'GRAD' 0, 'opsz' 24;
        }
        .glass-nav {
            backdrop-filter: blur(20px);
            background-color: rgba(19, 19, 19, 0.8);
        }
        .article-card:hover img {
            filter: none;
            transform: scale(1.05);
        }
        .article-card img {
            filter: none;
            transition: all 0.7s cubic-bezier(0.4, 0, 0.2, 1);
        }
        .reveal-line {
            position: relative;
            overflow: hidden;
        }
        .reveal-line::after {
            content: '';
            position: absolute;
            bottom: 0;
            left: 0;
            width: 100%;
            height: 1px;
            background: #9df5ec;
            transform: scaleX(0);
            transform-origin: right;
            transition: transform 0.5s ease;
        }
        .reveal-line:hover::after {
            transform: scaleX(1);
            transform-origin: left;
        }
    </style>


<?php echo luxureat_inline_style('newsletter'); ?>
<?php echo luxureat_inline_style('journal'); ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('en')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="font-body-md">
<!-- lux:header:start -->
<header class="lux-header">
  <?php echo luxureat_header_logo('en'); ?>
  <nav class="lux-nav" aria-label="navigation"><?php echo luxureat_page_navigation('en'); ?></nav>
  <div class="lux-actions">
    <button class="lux-icon-action lux-global-search-trigger" type="button" data-global-search-open aria-label="Search site" aria-haspopup="dialog"><svg class="lux-lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg></button>
    <?php if (($lux_zh_url = luxureat_language_url('zh')) && ($lux_en_url = luxureat_language_url('en'))) : ?>
    <span class="lux-lang"><a href="<?php echo esc_url($lux_zh_url); ?>">ZH</a><span>/</span><a class="active" href="<?php echo esc_url($lux_en_url); ?>">EN</a></span>
    <?php endif; ?>
    <button class="lux-menu" type="button" data-open="Close" data-closed="Menu" aria-expanded="false">Menu</button>
  </div>
</header>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php echo luxureat_shared_html('newsletter', 'en'); ?>
<footer class="lux-footer">
  <div class="lux-footer-grid">
    <div class="lux-footer-brand"><?php echo luxureat_shared_html('footer-brand', 'en'); ?><?php echo luxureat_footer_policies('en'); ?></div>
    <nav><?php echo luxureat_page_navigation('en', true); ?></nav>
    <?php echo luxureat_shared_html('footer-social', 'en'); ?>
    <?php echo luxureat_shared_html('footer-contact', 'en'); ?>
  </div>
  <?php echo luxureat_shared_html('footer-bottom', 'en'); ?>
</footer>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->








<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
