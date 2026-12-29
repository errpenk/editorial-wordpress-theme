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
<header class="lux-header">
  <?php echo luxureat_header_logo('zh'); ?>
  <nav class="lux-nav" aria-label="navigation"><?php echo luxureat_page_navigation('zh'); ?></nav>
  <div class="lux-actions">
    <button class="lux-icon-action lux-global-search-trigger" type="button" data-global-search-open aria-label="全站搜索" aria-haspopup="dialog"><svg class="lux-lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg></button>
    <?php if (($lux_zh_url = luxureat_language_url('zh')) && ($lux_en_url = luxureat_language_url('en'))) : ?>
    <span class="lux-lang"><a class="active" href="<?php echo esc_url($lux_zh_url); ?>">ZH</a><span>/</span><a href="<?php echo esc_url($lux_en_url); ?>">EN</a></span>
    <?php endif; ?>
    <button class="lux-menu" type="button" data-open="关闭" data-closed="菜单" aria-expanded="false">菜单</button>
  </div>
</header>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php echo luxureat_shared_html('newsletter', 'zh'); ?>
<footer class="lux-footer">
  <div class="lux-footer-grid">
    <div class="lux-footer-brand"><?php echo luxureat_shared_html('footer-brand', 'zh'); ?><?php echo luxureat_footer_policies('zh'); ?></div>
    <nav><?php echo luxureat_page_navigation('zh', true); ?></nav>
    <?php echo luxureat_shared_html('footer-social', 'zh'); ?>
    <?php echo luxureat_shared_html('footer-contact', 'zh'); ?>
  </div>
  <?php echo luxureat_shared_html('footer-bottom', 'zh'); ?>
</footer>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->







<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
