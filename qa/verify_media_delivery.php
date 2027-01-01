<?php
$php = file_get_contents(__DIR__ . '/../.deploy/luxureat-static/search-metadata.php');
preg_match('/function luxureat_static_public_plugin_output\(\) \{.*?\n\}/s', $php, $match);
if (!$match) throw new RuntimeException('Missing public plugin integration.');
eval($match[0]);
class baiduseo_common {}
function luxureat_static_current_path() { return $GLOBALS['route']; }
function luxureat_static_aliases() { return array(); }
function luxureat_static_seo_catalog() { return array('zh' => array()); }
function get_queried_object() { return in_array($GLOBALS['route'], array('category','unconfigured-category'), true) ? (object) array('taxonomy'=>'category','term_id'=>$GLOBALS['route']==='category'?9:10) : null; }
function get_option($key, $default=false) { return $key==='baiduseo_geo_cate_9' ? array('enabled'=>true) : $default; }
function is_user_logged_in() { return $GLOBALS['logged_in']; }
function is_singular($type) { return in_array($GLOBALS['route'], array('native-post','native-page'), true); }
function add_filter(...$args) {}
function do_action($hook, $ttl) { if ($hook !== 'litespeed_control_set_ttl' || $ttl !== 300) throw new RuntimeException('HTML cache TTL exceeds proof lifetime.'); }
function remove_action($hook, $callback, $priority) { $GLOBALS['removed'][] = $callback[1]; }
$plugin = new baiduseo_common();
$wp_filter = array(
    'wp' => (object) array('callbacks' => array(10 => array(array('function' => array($plugin, 'baiduseo_init_session')), array('function' => 'unrelated_callback')))),
    'wp_head' => (object) array('callbacks' => array(1 => array(array('function' => array($plugin, 'baiduseo_mainpage'))))),
);
foreach (array(
    array('zh', false, 'GET', true, true),
    array('zh', false, 'HEAD', true, true),
    array('zh', true, 'GET', false, true),
    array('zh', false, 'POST', false, true),
    array('unknown', false, 'GET', false, false),
    array('native-post', false, 'GET', true, true),
    array('native-post', true, 'POST', false, true),
    array('category', false, 'GET', true, true),
    array('category', true, 'GET', false, true),
    array('unconfigured-category', false, 'GET', true, true),
    array('native-page', false, 'GET', true, true),
    array('native-page', true, 'POST', false, true),
) as $case) {
    list($route, $logged_in, $_SERVER['REQUEST_METHOD'], $session, $head) = $case;
    $removed = array();
    luxureat_static_public_plugin_output();
    if (in_array('baiduseo_init_session', $removed, true) !== $session || in_array('baiduseo_mainpage', $removed, true) !== $head) {
        throw new RuntimeException('Public session and metadata isolation failed.');
    }
}
echo "Anonymous page sessions and metadata ownership passed; POST and logged-in sessions preserved.\n";
$php = file_get_contents(__DIR__ . '/../.deploy/luxureat-static/responsive-images.php');
preg_match('/function luxureat_origin_upload_images\(\$content\) \{.*?\n\}/s', $php, $origin_function);
if (!$origin_function) throw new RuntimeException('Missing upload origin normalization.');
eval($origin_function[0]);
foreach (array(
    'https://i0.wp.com/luxureat.cn/wp-content/uploads/2026/10/story.webp?fit=768%2C432&ssl=1' => 'https://luxureat.cn/wp-content/uploads/2026/10/story.webp?fit=768%2C432&ssl=1',
    'https://example.test/image.webp' => 'https://example.test/image.webp',
    '' => '',
) as $cms_test_image => $expected) {
    if (luxureat_origin_upload_images($cms_test_image) !== $expected) throw new RuntimeException('CMS covers must use the site origin without changing other hosts or empty covers.');
}
echo "WordPress image origin normalization passed.\n";
