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
<style data-lux-home-critical>/* First viewport of the bilingual homepage while the full stylesheets load. */
*,*::before,*::after{box-sizing:border-box}
html{line-height:1.5;-webkit-text-size-adjust:100%}
body{margin:0;background:#131313;color:#e5e2e1}
html[lang^="zh"] body{font-family:var(--lux-zh-body)}
html[lang^="en"] body{font-family:"Spectral"}
button{font:inherit;cursor:pointer}
a{color:inherit;text-decoration:none}
img,video{display:block;max-width:100%}
[hidden]{display:none!important}
.lux-header{position:fixed;z-index:9999;top:0;left:0;width:100%;min-height:78px;padding:12px clamp(22px,5vw,80px);display:grid;grid-template-columns:auto 1fr auto;gap:24px;align-items:center;background:transparent;color:#e5e2e1;font-family:var(--lux-page-heading)}
.lux-brand{display:inline-flex;align-items:center;width:72px;height:54px}
.lux-brand img{width:64px;height:64px;object-fit:contain;filter:invert(1) brightness(1.35)}
.lux-nav,.lux-actions{display:flex;align-items:center;gap:clamp(10px,1.25vw,22px)}
.lux-nav{justify-content:center}
.lux-actions{justify-content:flex-end}
.lux-nav a,.lux-actions a,.lux-lang{color:#fff;font-size:11px;line-height:1.2;letter-spacing:.2em;text-transform:uppercase;font-weight:600;white-space:nowrap}
.lux-lang{display:inline-flex;align-items:center;gap:7px}
.lux-lang a.active{color:#9df5ec}
.lux-menu{display:none;border:1px solid rgba(233,195,73,.35);background:transparent;color:#e5e2e1;padding:9px 12px;font-size:11px;letter-spacing:.18em;text-transform:uppercase}
.lux-home-hero{position:relative;display:flex;align-items:center;justify-content:center;width:100%;height:auto!important;min-height:90svh;padding-block:clamp(60px,8vh,96px);overflow:hidden;text-align:center}
.lux-home-hero>.absolute{position:absolute;inset:0;z-index:0}
.lux-home-hero .lux-hero-video{width:100%;height:100%;object-fit:cover;object-position:center;filter:grayscale(.28) contrast(1.06) brightness(.78);transform:scale(1.015)}
.lux-hero-video-shade{position:absolute;inset:0;background:linear-gradient(to bottom,rgba(19,19,19,.76),rgba(19,19,19,.34) 42%,rgba(19,19,19,.88)),rgba(0,0,0,.26)}
.lux-home-hero-content{position:relative;z-index:10;top:clamp(20px,3vh,38px);width:100%;max-width:1024px;padding-inline:24px}
.lux-home-hero-mark{width:clamp(82px,8vw,112px);height:auto;margin:0 auto 22px;filter:invert(1);opacity:.88}
.lux-hero-kicker{display:block;margin-bottom:24px;color:#9df5ec;font-size:14px;line-height:20px;letter-spacing:4.2px;text-transform:uppercase}
.lux-home-hero h1{margin:0 0 32px;font-family:var(--lux-zh-headline,var(--lux-page-heading));font-size:clamp(64px,8.4vw,120px);font-weight:700;line-height:.92}
.lux-home-hero h1 .lux-hero-brand-name{display:block;margin-bottom:18px;color:#fff;font-family:var(--lux-en-body);font-size:clamp(16px,1.5vw,20px);font-weight:500;letter-spacing:.08em;line-height:1.3}
.lux-home-hero h1 .text-secondary{color:#9df5ec}
.lux-hero-support{max-width:672px;margin:0 auto 36px;color:#fff;font-family:var(--lux-zh-body,var(--lux-en-body));font-size:18px;line-height:1.5;font-weight:700}
.lux-home-hero-actions{display:flex;align-items:center;justify-content:center;gap:40px}
.lux-home-hero-action{display:block;min-height:44px;padding:10px 0 8px!important;border:0;border-bottom:1px solid currentColor;background:transparent;color:#9df5ec;font-family:var(--lux-page-heading);font-size:18px!important;line-height:27px;letter-spacing:.3em;text-transform:uppercase}
html[lang^="en"] .lux-home-hero h1{font-family:"Nyght Serif";font-size:clamp(56px,7vw,96px);font-weight:300;line-height:1.05;letter-spacing:-.035em}
html[lang^="en"] .lux-hero-support{font-family:"Spectral";font-weight:400;line-height:1.65}
@media(min-width:1280px) and (max-width:1550px){.lux-header{padding-inline:clamp(16px,1.8vw,28px);gap:clamp(10px,1vw,16px)}.lux-brand{width:58px}.lux-nav,.lux-actions{gap:clamp(5px,.5vw,8px)}.lux-nav a,.lux-lang{font-size:10px;letter-spacing:.06em}html[lang^="en"] .lux-nav{gap:clamp(6px,.55vw,10px)}}
@media(max-width:1279px){.lux-header{grid-template-columns:auto 1fr}.lux-nav{grid-column:1/-1;display:none}.lux-menu{display:inline-flex}}
@media(max-width:720px){.lux-header{padding-inline:18px}.lux-brand{width:58px}.lux-brand img{width:54px;height:54px}.lux-menu{width:72px;height:38px;align-items:center;justify-content:center;padding:0;font-size:12px;font-weight:700}.lux-home-hero{min-height:100svh;padding-block:32px}.lux-home-hero-content{top:0}.lux-home-hero-actions{flex-direction:row!important;align-items:stretch;gap:12px!important;flex-wrap:wrap}.lux-home-hero-action{flex:0 0 auto!important;width:auto!important}}

.lux-hero-kicker{display:none!important}
</style>
<!-- lux:home-critical:end -->
<?php if (!is_file(__DIR__ . '/../../home.css')): ?>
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


<?php if (is_file(__DIR__ . '/../../home.css')): ?>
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
<?php if (is_file(__DIR__ . '/../../assets/js/home-consent.js')) {
    wp_print_inline_script_tag(file_get_contents(__DIR__ . '/../../assets/js/home-consent.js'), array('id' => 'lux-home-consent'));
} ?>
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







<script type="application/json" data-lux-deferred-scripts></script>
<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
