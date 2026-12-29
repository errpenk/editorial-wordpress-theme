<?php
if (!defined('ABSPATH')) {
    exit;
}

status_header(200);
$page_language = determine_locale() === 'en_US' ? 'en' : 'zh';
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
    <meta charset="<?php bloginfo('charset'); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?php echo esc_html(wp_get_document_title()); ?></title>
    <?php wp_head(); ?>
</head>
<body <?php body_class('lux-wp-page-shell'); ?>>
<?php wp_body_open(); ?>
<?php luxureat_shell_header($page_language); ?>
<main class="lux-wp-page-main">
<?php while (have_posts()) : the_post(); ?>
    <header class="lux-wp-page-title">
        <h1><?php echo esc_html(get_the_title()); ?></h1>
    </header>
    <div class="lux-wp-page-content"><?php the_content(); ?></div>
<?php endwhile; ?>
</main>
<?php wp_footer(); ?>
</body>
</html>
