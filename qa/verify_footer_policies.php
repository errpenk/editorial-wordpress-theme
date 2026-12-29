<?php
define('ABSPATH', __DIR__);
function luxureat_shared_html($role, $lang) { return $GLOBALS['blocks'][$lang][$role] ?? ''; }
function esc_html($value) { return htmlspecialchars($value, ENT_QUOTES, 'UTF-8'); }
function check($ok, $message) { if (!$ok) throw new RuntimeException($message); }
require __DIR__ . '/../theme/footer-policies.php';

$blocks = array(
    'zh' => array(
        'privacy' => '<h2 class="editor-title">第一条 <em>甲</em></h2><p>正文一</p>',
        'cookie' => '<div hidden><h2>不显示</h2></div><p>正文二</p>',
        'terms' => '<h2> &nbsp; </h2><p>正文三</p>',
        'shipping' => '<h2>第四条</h2><p>正文四</p>',
    ),
    'en' => array(
        'privacy' => '<h2>Sample &amp; &lt;title&gt;<span aria-hidden="true">icon</span></h2><p>Text</p>',
        'cookie' => '<h2>Empty</h2><p>&nbsp;</p>',
        'terms' => '<p>Heading missing</p>',
    ),
);
$zh = luxureat_footer_policies('zh');
$en = luxureat_footer_policies('en');
check(strip_tags($zh) === '第一条 甲第四条', 'Titles come from published visible headings only');
check(substr_count($zh, '<button ') === 2 && substr_count($zh, '<svg ') === 2, 'One icon for each usable dialog');
check(str_contains($zh, 'data-footer-modal="privacy"') && str_contains($zh, 'data-footer-modal="shipping"'), 'Original dialog keys survive filtering');
check(substr_count($en, '<button ') === 1 && strip_tags($en) === 'Sample &amp; &lt;title&gt;', 'Plain text in the active language, escaped once');
$blocks['en']['privacy'] = '<h2>Edited</h2><p>Text</p>';
check(strip_tags(luxureat_footer_policies('en')) === 'Edited', 'A title edit propagates to the button');
$blocks = array();
check(luxureat_footer_policies('zh') === '<div class="lux-footer-legal"></div>', 'No stale controls, keep the directory anchor');

foreach (array('pages', 'layouts') as $folder) {
    $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(dirname(__DIR__) . '/theme/' . $folder));
    foreach ($files as $file) {
        if ($file->getExtension() !== 'php') continue;
        $template = file_get_contents($file->getPathname());
        $lang = str_contains($file->getPathname(), '/en/') ? 'en' : 'zh';
        check(substr_count($template, "luxureat_footer_policies('$lang')") === 1, 'Expected one localized footer in ' . $file);
        check(!str_contains($template, 'data-footer-modal='), 'Only shared content provides policy buttons in ' . $file);
    }
}
echo "PASS localized footer labels, dialog keys, hidden and empty policies, escaped content and template coverage.\n";
