<?php
define('ABSPATH', __DIR__);
$queries = array('wp_block' => 0, 'page' => 0);
function add_action($name, $fn) { $GLOBALS['hooks'][$name][] = $fn; }
function add_filter() {}
function get_post($id) { return null; }
function get_post_stati() { return array('publish'=>true, 'draft'=>true, 'private'=>true); }
function metadata_exists($type, $id, $key) { return isset($GLOBALS['fields'][$id][$key]); }
function get_post_meta($id, $key, $single) {
    $values = (array) ($GLOBALS['fields'][$id][$key] ?? array());
    return $single ? ($values[0] ?? '') : $values;
}
function get_posts($args) {
    $GLOBALS['queries'][$args['post_type']]++;
    if ($args['post_type'] === 'page') return $GLOBALS['pages'];
    $roles = (array) $args['meta_query'][0]['value'];
    $lang = $args['meta_query'][1]['value'];
    return array_values(array_filter($GLOBALS['blocks'], function ($p) use ($roles, $lang) {
        return array_intersect($roles, get_post_meta($p->ID, '_luxureat_shared_role', false)) &&
            in_array($lang, get_post_meta($p->ID, '_luxureat_lang', false), true);
    }));
}
function luxureat_cms_posts($kind) { return $GLOBALS['cards']; }
function _prime_post_caches($ids, $terms, $meta) { $GLOBALS['batches'][] = array($ids, $terms, $meta); }
function luxureat_static_seo_catalog() {
    $language = $GLOBALS['language'] ?? 'zh';
    return array(luxureat_static_current_path()=>array('cms_kind'=>$GLOBALS['kind'] ?? 'product','cms_source'=>$language . '-item','lang'=>$language,'native_id'=>10));
}
function luxureat_cms_post() { return $GLOBALS['cards'][0]; }
function do_blocks($body) { return $body; }
function rest_url($url) { return $url; }
function check($ok, $message) { if (!$ok) throw new RuntimeException($message); }
function fixture($id, $lang = 'zh', $status = 'publish', $password = '') {
    $GLOBALS['fields'][$id]['_luxureat_lang'] = $lang;
    return (object) array('ID'=>$id, 'post_status'=>$status, 'post_password'=>$password, 'post_content'=>'fixture-' . $id);
}
require __DIR__ . '/../theme/content-runtime.php';
require __DIR__ . '/../theme/page-migration.php';
require __DIR__ . '/../theme/shared-content.php';

$pages = array(fixture(1), fixture(2));
$fields[1]['_luxureat_migration_route'] = $fields[2]['_luxureat_migration_route'] = 'zh';
for ($i = 0; $i < 10; $i++) check(luxureat_migration_pages()['zh']->ID === 1, 'Preserve route precedence');
check($queries['page'] === 1, 'One page query per request');
unset($fields[1]['_luxureat_migration_route']);
$hooks['deleted_post_meta'][0](1, 1, '_luxureat_migration_route');
check(luxureat_migration_pages()['zh']->ID === 2, 'Deleted route identity refreshed');
$pages = array();
$hooks['deleted_post'][0](2);
check(!luxureat_migration_pages() && !luxureat_migration_pages() && $queries['page'] === 3, 'Empty index reused');

$blocks = array(fixture(3), fixture(4, 'en'), fixture(5, 'zh', 'draft'), fixture(6, 'zh', 'publish', 'pw'), fixture(7), fixture(8), fixture(9));
foreach (array(3=>'header-logo', 4=>'header-logo', 5=>'newsletter', 6=>'footer-contact', 7=>'footer-brand', 8=>'footer-brand', 9=>'seasonal-welcome') as $id=>$role) {
    $fields[$id]['_luxureat_shared_role'] = $role;
}
check(luxureat_shared_payload('zh')['welcomeHtml'] === 'fixture-9', 'Welcome shares the language lookup');
check(luxureat_shared_html('header-logo', 'zh') === 'fixture-3', 'Correct language');
foreach (array('newsletter', 'footer-contact', 'footer-social', 'footer-bottom', 'footer-brand', 'cookie', 'privacy', 'terms', 'shipping') as $role) {
    check(luxureat_shared_html($role, 'zh') === '', 'No draft, protected, missing or ambiguous block');
}
check($queries['wp_block'] === 1 && luxureat_shared_post('newsletter', 'zh', false)->ID === 5, 'One lookup, separate editor access');
check(luxureat_shared_payload('en')['welcomeHtml'] === '', 'No cross-language welcome fallback');
check(luxureat_shared_html('header-logo', 'en') === 'fixture-4' && $queries['wp_block'] === 2, 'Separate language index');
$blocks[0] = fixture(3, 'zh', 'private');
$hooks['clean_post_cache'][0](3);
check(luxureat_shared_html('header-logo', 'zh') === '', 'No stale published block');
$fields[3]['_luxureat_shared_role'] = array('header-logo', 'footer-social');
luxureat_shared_payload('zh');
check(!isset($GLOBALS['luxureat_shared_index']['zh']), 'Malformed identity uses original role queries');
$hooks['switch_blog'][0]();
check(!isset($GLOBALS['luxureat_migration_page_index']), 'Reset on site change');

$cards = array(fixture(10), fixture(11), fixture(12), fixture(13, 'en'), fixture(14, 'zh', 'draft'), fixture(15, 'zh', 'publish', 'pw'));
foreach (array(101, 102, 101, 103, 104, 105) as $i=>$cover) $fields[10+$i]['_thumbnail_id'] = $cover;
check(luxureat_card_posts('product', 'zh') === $cards && $batches === array(array(array(101, 102), false, true)), 'Only distinct public covers in the right language, preserving card order');
$fields[10]['_luxureat_source_id'] = 'zh-item';
$fields[10]['_luxureat_product_data'] = '{"id":"item"}';
check(luxureat_content_route_available('item'), 'Product availability needs no thumbnail or excerpt rendering');
$fields[10]['_luxureat_product_data'] = '{"id":"item","storyMedia":[{"ratio":0}]}';
check(!luxureat_content_route_available('item') && !luxureat_product_record($cards[0]), 'Card and route reject invalid data together');
echo "PASS request-scoped reads, invalidation, language and status isolation, thumbnail batching and route checks.\n";

// Count batches on the real search path. The full response fields are
// covered separately by verify_content_runtime.php.
class WP_REST_Response {
    function __construct($records) {}
    function header($key, $value) {}
}
function get_option($key, $default) { return $default; }
function luxureat_native_post_url($post) { return ''; }
function luxureat_public_page_url($lang, $slug) {
    return $slug === 'product' || !empty($GLOBALS['parent_disabled']) ? '' : '/' . $lang . '/' . $slug . '/';
}
foreach (array(array(), array('view'=>'quick'), array('knowledge'=>true)) as $params) {
    $batches = array();
    luxureat_content_search(array('lang'=>'zh') + $params);
    $expected = empty($params['knowledge']) ? array(array(array(101, 102), false, true)) : array();
    check($batches === $expected, 'One search cover batch for product results only, none for knowledge exports');
}

$batches = array();
luxureat_gallery_data('zh');
check($batches === array(array(array(101, 102), false, true)), 'One batch for public gallery covers in the current language');

// Run the real detail render followed by the WordPress enqueue callback.
$php = file_get_contents(__DIR__ . '/../theme/cms-pages.php');
$php .= file_get_contents(__DIR__ . '/../theme/page-scripts.php');
foreach (array('detail_content', 'cms_detail', 'static_assets') as $name) {
    check(preg_match('/function luxureat_' . $name . '\(.*?\n\}/s', $php, $match), 'Missing ' . $name);
    eval($match[0]);
}
function get_template_directory() { return __DIR__ . '/../.deploy/luxureat-static'; }
function get_template_directory_uri() { return '/theme'; }
function luxureat_static_aliases() { return array(); }
function luxureat_static_current_path() { return ($GLOBALS['language'] ?? 'zh') === 'en' ? 'en/item' : 'item'; }
function luxureat_asset_version() { return 'test'; }
function is_category() { return false; }
function wp_enqueue_style($handle) { $GLOBALS['styles'][] = $handle; }
function wp_enqueue_script($handle) { $GLOBALS['scripts'][] = $handle; }
function wp_register_script() {}
function wp_localize_script() {}
function wp_add_inline_script($handle, $data) { $GLOBALS['inline'][] = $data; }
function admin_url($url) { return $url; }
function wp_json_encode($value, $flags = 0) { return json_encode($value, $flags); }
function get_the_title() { return 'Fixture'; }
function get_the_post_thumbnail_url() { return ''; }
function get_the_excerpt() { return ''; }
function get_the_date() { return ''; }
function get_post_datetime() { return false; }
function esc_html($text) { return htmlspecialchars($text); }
function esc_attr($text) { return htmlspecialchars($text); }
function esc_url($url) { return htmlspecialchars($url); }
function luxureat_public_page_label() { return 'Edited & current'; }
function luxureat_copy() { return ''; }
function luxureat_origin_upload_images($text) { return $text; }
function luxureat_cms_recipe_content($content) { return $content; }
function luxureat_news_suggestions() { echo '<a href="/story/" data-news-open="test">Test</a>'; }
function apply_filters($hook, $text) { return $text . ($GLOBALS['block'] ?? ''); }
foreach (array('zh'=>'返回', 'en'=>'Back to ') as $language=>$back) foreach (array('recipe', 'news', 'blog') as $kind) {
    $styles = $scripts = $inline = array();
    ob_start();
    luxureat_cms_detail($language . '-item', $language, $kind);
    $html = ob_get_clean();
    luxureat_static_assets();
    check(str_contains($html, 'data-text-entry="' . $language . '-item"') && str_contains($html, 'fixture-10'), 'Server rendered article');
    check(substr_count($html, 'class="lux-breadcrumb"') === 1 && str_contains($html, '</article><nav class="lux-breadcrumb"') && str_ends_with($html, '</span></nav></main>'), 'One trail after all article content');
    if ($kind === 'news') check(str_contains($html, 'href="/story/"'), 'News recommendations use public links');
    else check(str_contains($html, 'href="/' . $language . '/' . $kind . '/">' . $back . 'Edited &amp; current'), 'Use the current escaped navigation label and URL');
    check(!array_diff(array('luxureat-reader-share','luxureat-content-links','luxureat-core','luxureat-search'), $scripts), 'Reader, link and search scripts');
    check(in_array('luxureat-reader-share', $styles, true) && str_contains(implode('', $inline), 'LUXUREAT_WP_CONTENT'), 'Share styles and bookmark resolution');
    foreach (['WP_RECIPE_INDEX','WP_CONTENT'] as $name) {
        check(substr_count(implode('', $inline), 'window.LUXUREAT_' . $name . ' = ') === 1, 'Single REST address for ' . $kind);
    }
    check(!array_intersect(array('luxureat-journal-data','luxureat-journal','luxureat-gallery-data','luxureat-brand-news-data','luxureat-event-data'), $scripts), 'No redundant archive or dialog scripts');
    check(in_array('luxureat-academy', $scripts, true) === ($kind === 'blog'), 'Blog recommendations remain enabled');
}
$language = 'zh';
$kind = 'recipe';
$block = '<button data-reader-open="zh-recipe-test"></button><a href="#" data-news-open="fixture"></a>';
$parent_disabled = true;
ob_start();
luxureat_cms_detail('zh-item', 'zh', $kind);
$html = ob_get_clean();
check(!str_contains($html, 'href="/zh/recipe/"') && !str_contains($html, 'href=""'), 'Cleared parent URL removes all section links');
function luxureat_story_data() { return array('articles'=>array()); }
function luxureat_recipe_data() { return array('articles'=>array()); }
$scripts = array();
luxureat_static_assets();
check(!array_diff(array('luxureat-journal-data','luxureat-brand-news-data'), $scripts), 'Rendered legacy controls retain both WordPress indexes');
check(!in_array('luxureat-journal', $scripts, true), 'Legacy controls need no duplicate reader');
echo "PASS search attachment batches and standalone article assets, links, search, sharing and legacy controls.\n";

$sample = ['title'=>'示例 / sample & </script>', 'url'=>'/sample/?key=1&mode=2'];
$json = luxureat_inline_json($sample);
check(json_decode($json, true) === $sample && str_contains($json, '示例 / sample') && !str_contains($json, '<'), 'Keep the same data and script boundaries');
