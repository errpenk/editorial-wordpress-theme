<?php
define('ABSPATH', __DIR__);
function add_action(...$args) {}
function wp_strip_all_tags($s) { return trim(strip_tags($s)); }
function get_option($name, $default) { return $GLOBALS['settings'] ?? $default; }
function luxureat_migration_pages() {
    return array('en/contact'=>(object)array('ID'=>11,'post_status'=>'publish','post_password'=>''));
}
function current_user_can($permission, $id) { return $id < 40; }
function get_post_meta($id, $key, $single) { return $GLOBALS['existing']; }
function get_post($id) { return (object)array('post_type'=>'attachment','post_status'=>'inherit','post_password'=>''); }
function wp_attachment_is_image($id) { return $id === 17; }
function expect_display($ok) { if (!$ok) throw new Exception('Unexpected display editor state'); }
require __DIR__ . '/../theme/display-copy.php';
expect_display(luxureat_copy('zh','sample') === '');
$row = array('label'=>'Example','zh'=>'示例','en'=>'Sample');
$settings = array('current'=>luxureat_display_rows(array('sample'=>$row)));
expect_display(luxureat_copy('zh','sample') === '示例' && luxureat_copy('en','sample') === 'Sample');
$settings['current']['sample']['zh'] = '';
expect_display(luxureat_copy('zh','sample') === '' && luxureat_copy('it','sample') === '');
expect_display(!luxureat_display_rows(array('bad-key-id'=>$row)));
expect_display(!luxureat_display_rows(array('foo/bar'=>$row)));
expect_display(!luxureat_display_rows(array('sample'=>array_merge($row,array('en'=>'<script>test</script>')))));
$plan = array('en/contact'=>array('contact-global-network'=>17));
$existing = array('photo'=>13);
expect_display(luxureat_display_backgrounds($plan)[11][1] === $existing + $plan['en/contact']);
foreach (array(0, 15) as $saved) {
    $existing['contact-global-network'] = $saved;
    expect_display(luxureat_display_backgrounds($plan) === array());
}
$existing = array();
expect_display(luxureat_display_backgrounds(array('en/contact'=>array('contact-global-network'=>50))) === false);
expect_display(luxureat_display_backgrounds(array('en/contact'=>array('unrelated'=>17))) === false);
echo "PASS localized display fields, permission checks, explicit empty values and media selection.\n";

require __DIR__ . '/../theme/shared-content.php';
function luxureat_public_page_url($lang,$slug) { return $slug === 'product' ? '/' . $lang . '/' . $slug . '/' : ''; }
function luxureat_public_page_label($lang,$slug) { return $lang . '-edited'; }
$settings['previous'] = array('private-note'=>array('zh'=>'prior'));
$settings['current']['sample-id'] = array('key'=>'sample-id','label'=>'admin','zh'=>'8','en'=>'12');
$payload = luxureat_public_display('zh');
expect_display($payload['copy'] === array('sample'=>''));
expect_display($payload['pages'] === array('product'=>array('url'=>'/zh/product/','label'=>'zh-edited')));
expect_display(luxureat_public_display('en')['copy'] === array('sample'=>'Sample'));
echo "PASS localized public display omits editor-only labels, IDs, revisions and unavailable pages.\n";
