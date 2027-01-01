<!DOCTYPE html><html class="dark" lang="en" style=""><head>
<meta charset="utf-8">
<meta content="width=device-width, initial-scale=1.0" name="viewport">
<!-- lux:seo:start -->
<title><?php echo esc_html(luxureat_static_seo_value('title')); ?></title>
<meta name="description" content="<?php echo esc_attr(luxureat_static_seo_value('description')); ?>">
<!-- lux:seo:end -->
<!-- lux:fonts:start -->
<?php luxureat_early_page_assets('contact'); luxureat_english_font_head(); ?>
<!-- lux:fonts:end -->
<?php echo luxureat_inline_style('tailwind-site'); ?>
<style>
        body { background-color: #000000; color: #e5e2e1; }
        .glass-panel {
            background: rgba(10, 10, 10, 0.6);
            backdrop-filter: blur(20px);
            -webkit-backdrop-filter: blur(20px);
            border: 0.5px solid rgba(255, 255, 255, 0.05);
        }
        .input-minimal {
            background: transparent;
            border: none;
            border-bottom: 0.5px solid rgba(233, 195, 73, 0.3); /* Gold/Secondary tint */
            color: #e5e2e1;
            padding: 12px 0;
            transition: all 0.3s ease;
        }
        .input-minimal:focus {
            outline: none;
            border-bottom-color: #81d8d0; /* Tiffany Blue / Primary Container */
            box-shadow: 0 1px 0 0 #81d8d0;
        }
        .input-label {
            position: absolute;
            top: 12px;
            left: 0;
            pointer-events: none;
            transition: 0.3s ease all;
            color: #889391; /* outline */
        }
        .input-minimal:focus ~ .input-label,
        .input-minimal:not(:placeholder-shown) ~ .input-label {
            top: -20px;
            font-size: 10px;
            color: #81d8d0;
            letter-spacing: 0.1em;
            text-transform: uppercase;
        }

        .btn-outline {
            border: 1px solid #81d8d0;
            color: #81d8d0;
            background: transparent;
            transition: all 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
        }
        .btn-outline:hover {
            background: #81d8d0;
            color: #00201e;
        }
    </style>

<?php echo luxureat_inline_style('newsletter'); ?>
<?php if (!has_site_icon()) : ?><link rel="icon" type="image/png" href="<?php echo esc_url(luxureat_shared_logo_url('en')); ?>"><?php endif; ?>
<link rel="ard" href="<?php echo esc_url(home_url('/.well-known/ard.json')); ?>">
<?php wp_head(); ?>
</head>
<body class="antialiased min-h-screen flex flex-col selection:bg-primary-container selection:text-on-primary-container">
<!-- lux:header:start -->
<?php luxureat_site_header('en'); ?>
<!-- lux:header:end -->

<!-- lux:footer:start -->
<?php luxureat_site_footer('en'); ?>
<!-- lux:footer:end -->
<!-- lux:scripts:start -->

<!-- lux:scripts:end --><?php wp_footer(); ?>
</body></html>
