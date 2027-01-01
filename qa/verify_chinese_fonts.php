<?php
define('ABSPATH', __DIR__);
function get_template_directory() { return __DIR__ . '/../theme'; }
function luxureat_page_image_hint() { $GLOBALS['image_hints']++; }
$functions = file_get_contents(__DIR__ . '/../theme/page-styles.php');
preg_match('/function luxureat_early_page_assets.*?\n\}/s', $functions, $early_assets);
eval($early_assets[0]);
function esc_url($v) { return htmlspecialchars($v, ENT_QUOTES); }
function get_template_directory_uri() { return 'https://example.test/theme'; }
require __DIR__ . '/../theme/chinese-fonts.php';
$templates = array_merge(glob(__DIR__ . '/../theme/pages/zh/*.php'), glob(__DIR__ . '/../theme/pages/zh/blog/*.php'), glob(__DIR__ . '/../theme/layouts/zh/*.php'));
foreach ($templates as $template) {
    $source = file_get_contents($template);
    if (!preg_match("~luxureat_chinese_font_head\\('([a-z-]+)'(, true, [\$]lux_detail)?\\);~", $source, $matches)) {
        throw new RuntimeException('Missing Chinese page asset initialization in ' . $template);
    }
    $detail = str_contains($template, '/layouts/');
    if ($detail !== isset($matches[2])) throw new RuntimeException('Reader asset selection requires the current detail.');
    $GLOBALS['image_hints'] = 0;
    ob_start();
    luxureat_chinese_font_head($matches[1], $detail, '<h1>示例</h1><p>正文</p>');
    $html = ob_get_clean();
    if ($GLOBALS['image_hints'] !== 1 || !str_contains($html, 'integration.css?ver=' . filemtime(get_template_directory() . '/integration.css'))) {
        throw new RuntimeException('Preserve the early image hint and stylesheet discovery on ' . $template);
    }
    if (str_contains($html, '<script') || preg_match('~@font-face|as="font"|/fonts/|\.woff|data:font~i', $html . $source)) {
        throw new RuntimeException('Chinese template depends on web fonts: ' . $template);
    }
}
foreach (array('france', 'italy') as $country) if (!is_file(__DIR__ . '/../theme/assets/media/flags/' . $country . '.svg')) throw new RuntimeException('Gallery flag missing.');
echo 'PASS immediate system type, stylesheet and image discovery across ' . count($templates) . " Chinese page and reader templates.\n";
