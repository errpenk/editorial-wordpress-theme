<?php
define('ABSPATH', __DIR__);
function add_action($name, $cb) { $GLOBALS['hooks'][$name] = $cb; }
function wp_unslash($v) { return $v; }
function wp_slash($v) { return $v; }
function sanitize_text_field($s) { return trim(strip_tags($s)); }
function wp_verify_nonce(...$args) { return true; }
function wp_is_post_revision($id) { return false; }
function wp_is_post_autosave($id) { return false; }
function current_user_can(...$args) { return true; }
function get_post_meta($id, $key, $single) { return $GLOBALS['meta'][$key] ?? ''; }
function update_post_meta($id, $key, $v) { $GLOBALS['meta'][$key] = $v; }
function esc_html($s) { return htmlspecialchars($s); }
require __DIR__ . '/../theme/blog-intros.php';
foreach (['zh', 'en'] as $lang) {
    $meta = ['_luxureat_migration_route'=>$lang . '/blog','_luxureat_topic_intros'=>[
        'all'=>['Label','Heading','Summary'], 'untouched'=>['A','B','C']
    ]];
    foreach ([['Label','Updated',''], ['','','']] as $fields) {
        $_POST = ['lux_blog_nonce'=>'test','lux_blog_rows'=>['all'=>$fields,'suggestion'=>['Label','','']]];
        $hooks['save_post_page'](1);
        $rows = luxureat_blog_intros(1);
        if ($rows !== ['all'=>$fields,'untouched'=>['A','B','C']]) throw new RuntimeException('An explicit blank must survive a round trip.');
        $html = luxureat_blog_intro_header((object)['ID'=>1], '<header class="lux-academy-intro">Old</header>');
        if (strip_tags($html) !== implode('', $fields)) throw new RuntimeException('Old copy survived.');
    }
}
echo "PASS localized topic edits, full and partial blanks, omitted and suggested rows.\n";
