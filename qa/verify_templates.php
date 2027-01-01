<?php
// Exercise both the unpacked source theme and the release templates without WordPress.
define('ABSPATH', __DIR__);
$theme = realpath($argv[1] ?? __DIR__ . '/../theme');
$built = is_file($theme . '/style-index.json');
function get_template_directory() { return $GLOBALS['theme']; }
function get_template_directory_uri() { return 'https://example.test/theme'; }
function home_url($path) { return 'https://example.test' . $path; }
function esc_html($text) { return htmlspecialchars($text, ENT_QUOTES); }
function esc_attr($text) { return esc_html($text); }
function esc_url($text) { return esc_attr($text); }
function current_theme_supports($name) { return $name === 'luxureat-system-fonts' && $GLOBALS['system']; }
function has_site_icon() { return $GLOBALS['icon']; }
function wp_head() { echo '<wp-head>'; }
function wp_footer() { echo '<wp-footer>'; }
function wp_print_inline_script_tag($script, $attrs) { echo '<script id="' . $attrs['id'] . '">' . $script . '</script>'; }
function luxureat_static_seo_value($name) { return $name . ' & "' . $name . '"'; }
function luxureat_shared_logo_url($lang) { return home_url('/' . $lang . '.png'); }
function luxureat_site_header($lang) { echo "<header>$lang</header>"; }
function luxureat_site_footer($lang, $friends = false) { echo '<footer>' . $lang . ($friends ? '-friends' : '') . '</footer>'; }
function luxureat_page_image_hint() { echo '<image-hint>'; }
function luxureat_page_background_head() { echo '<background-hint>'; }
function luxureat_shared_head() { echo '<shared-head>'; }
function luxureat_prepare_detail($lang) { echo '<detail-hint>'; return "<main>$lang</main>"; }
function luxureat_early_page_assets($page, $content = null) {
    $GLOBALS['assets'][] = [$page, $content];
    echo '<page-assets>';
}
function luxureat_prepare_blog_styles() {
    $GLOBALS['luxureat_inline_blog'] = $GLOBALS['built'];
    echo '<blog-prep>';
}
function luxureat_blog_styles($layer) { return "<blog-$layer>"; }
function luxureat_style_tag($name) { return "<sheet-$name>"; }
function luxureat_home_styles() { echo '<home-styles>'; }
require $theme . '/chinese-fonts.php';
require $theme . '/english-fonts.php';
require $theme . '/templates/document.php';

function render_template($file) {
    $GLOBALS['assets'] = [];
    unset($GLOBALS['luxureat_inline_blog']);
    ob_start();
    include $file;
    return ob_get_clean();
}

$files = array_merge(glob("$theme/pages/*/*.php"), glob("$theme/pages/*/*/*.php"), glob("$theme/layouts/*/*.php"));

function verify($condition, $message) {
    if (!$condition) throw new RuntimeException($GLOBALS['file'] . ': ' . $message);
}
function in_order($html, ...$markers) {
    $from = 0;
    foreach ($markers as $marker) {
        $offset = strpos($html, $marker, $from);
        verify($offset !== false, 'Missing or misplaced ' . $marker);
        $from = $offset + strlen($marker);
    }
}

foreach ($files as $file) {
    $reader = str_contains($file, '/layouts/');
    $lang = str_contains($file, '/zh/') ? 'zh' : 'en';
    $page = basename($file, '.php');
    $route = ['tartare' => 'blog', 'news' => 'brand'][$page] ?? $page;
    $home = $page === 'index';
    $blog = $page === 'blog' && !$reader;
    $detail = $reader ? "<main>$lang</main>" : '';
    $footer = $home && $lang === 'zh' ? 'zh-friends' : $lang;
    foreach ([true, false] as $system) {
        $icon = $system;
        $html = render_template($file);
        $language = $lang === 'zh' ? 'zh-CN' : 'en';
        in_order($html, 'lang="' . $language . '"', '<head>', 'lux:seo:start', '<title>title &amp; &quot;title&quot;</title>',
            'lux:seo:end', 'lux:fonts:start', 'lux:fonts:end', '<wp-head></head>', '<body ', "<header>$lang</header>",
            '<!-- lux:header:end -->', '<!-- lux:footer:start -->', "<footer>$footer</footer>", '<wp-footer></body>');
        verify(substr_count($html, '<footer>') === 1 && !str_contains($html, 'data-footer-modal='), 'Only shared content provides the localized footer and policies');
        verify(substr_count($html, '<wp-head>') === 1 && substr_count($html, '<wp-footer>') === 1, 'Run WordPress template hooks once');
        verify(str_contains($html, 'rel="icon"') === !$icon, 'Respect the WordPress site icon');
        verify($assets === [[$route, $reader ? $detail : null]], 'Pass the route and rendered reader to early asset selection once');
        verify(preg_match('/<!-- lux:header:end -->(.*?)<!-- lux:footer:start -->/s', $html, $body)
            && trim($body[1]) === $detail, 'Only the native reader may occupy a managed content slot');
        if ($reader) {
            in_order($html, '<detail-hint>', 'lux:fonts:start');
            verify(substr_count($html, '<detail-hint>') === 1 && substr_count($html, $detail) === 1, 'Prepare and display a detail exactly once');
        }
        if ($home || $blog || (!$reader && $page === 'product')) {
            in_order($html, '<image-hint>', '<shared-head>', 'lux:fonts:start');
        }
        if (in_array($page, ['china-market-insights', 'import-export-services'], true)) {
            in_order($html, '<background-hint>', 'lux:fonts:start');
        }
        if ($system || $lang === 'zh') {
            verify(!preg_match('~@font-face|as="font"|/fonts/|\.woff|data:font~i', $html), 'Use only system fonts');
        } else {
            in_order($html, '<page-assets>', '<link rel="preload"', 'data-lux-critical-fonts', 'lux:fonts:end');
            verify(!str_contains($html, 'MaterialSymbolsOutlined-subset.ttf?v='), 'Retired symbols font');
            if ($home || $page === 'china-market-insights') {
                verify(substr_count($html, '@font-face') === ($home ? 3 : 5), 'Specialized first-view fonts');
                verify(substr_count($html, 'as="font"') === ($home ? 3 : 2), 'Preload only the critical weights');
            } else {
                verify(str_contains($html, 'unicode-range:'), 'Load the shared English subsets');
            }
        }
        if ($home) {
            in_order($html, 'data-lux-home-critical', $built ? '<home-styles>' : 'tailwind.css?', '<wp-head>');
            if ($built) in_order($html, '<body ', '<script id="lux-home-consent">', '<!-- lux:header:end -->');
        } elseif ($blog) {
            in_order($html, '<blog-prep>', '<image-hint>', $built ? '<blog-base>' : 'tailwind.css?', '<wp-head>');
            if ($built) in_order($html, '<!-- lux:footer:start -->', 'data-lux-blog-links', '<footer>');
        } else {
            in_order($html, '<sheet-tailwind-site>', '<sheet-newsletter>', '<wp-head>');
            verify(!preg_match('~/(?:tailwind(?:-site)?|newsletter)\.css\?~', $html), 'The stylesheet helper owns all utility and newsletter links');
        }
        verify(str_contains($html, '<blog-prep>') === $blog, 'Keep the listing isolated from the blog reader');
    }
}
echo 'PASS ' . count($files) . ' rendered page and reader templates with native slots, ordered assets, optional fonts, and localized chrome.' . PHP_EOL;
