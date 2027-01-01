<?php
define('ABSPATH', __DIR__);
$hooks=[];$meta=[];$filters=[];$boxes=[];
class WP_Error { function __construct(...$args) {} }
function is_wp_error($v) { return $v instanceof WP_Error; }
function add_action($hook,$callback,...$args) { $GLOBALS['hooks'][$hook][]=$callback; }
function add_filter($hook,$callback,...$args) { $GLOBALS['filters'][$hook][]=$callback; }
function add_meta_box($id,$title,$callback,...$args) { $GLOBALS['boxes'][$id]=$callback; }
function metadata_exists($type, $id, $key) { return array_key_exists($key, $GLOBALS['meta'][$id] ?? []); }
function get_post_meta($id,$key,$single=true) { return $GLOBALS['meta'][$id][$key]??''; }
function update_post_meta($id,$key,$value,$before=null) {
    if (!empty($GLOBALS['race']) && $key===$GLOBALS['race']) { $GLOBALS['meta'][$id][$key]='{"custom":"Concurrent value"}';return false; }
    if ($before!==null && get_post_meta($id,$key)!==$before) return false;
    $GLOBALS['meta'][$id][$key]=$value;return true;
}
function wp_is_post_revision(...$args) { return false; }function wp_is_post_autosave(...$args) { return false; }
function current_user_can(...$args) { return true; }function wp_verify_nonce(...$args) { return $GLOBALS['nonce_valid']??true; }
function wp_unslash($v) { return $v; }function wp_slash($v) { return $v; }function wp_json_encode($v,$flags=0) { return json_encode($v,$flags); }
function sanitize_text_field($v) { return strip_tags($v); }function sanitize_textarea_field($v) { return strip_tags($v); }
function esc_url_raw($v,...$args) { return $v; }function esc_attr($v) { return htmlspecialchars($v,ENT_QUOTES); }
function esc_html($v) { return esc_attr($v); }function esc_textarea($v) { return esc_attr($v); }
function wp_generate_uuid4() { return bin2hex(random_bytes(16)); }
function wp_nonce_field(...$args) {}function checked(...$args) { return ''; }
function check($ok,$message) { if (!$ok) throw new RuntimeException($message); }
require __DIR__.'/../theme/content-runtime.php';
$post=(object)['ID'=>1,'menu_order'=>0];
foreach (['blog','gallery','news'] as $kind) {
    $key='_luxureat_'.$kind.'_data';$field=$kind==='blog'?'column':($kind==='gallery'?'place':'author');
    $initial=['slug'=>'fixture','custom'=>'Keep manual data','column'=>'Old','width'=>100,'height'=>100,'place'=>['en'=>'Old'],'author'=>'Old','eventId'=>'fixture'];
    $meta[1]=['_luxureat_kind'=>$kind,'_luxureat_lang'=>'en',$key=>json_encode($initial),'_luxureat_news_category'=>'Old category','_luxureat_event_id'=>'fixture'];
    foreach($hooks['add_meta_boxes_post']as$callback)$callback($post);
    ob_start();$boxes['luxureat-'.$kind.'-presentation']($post);$html=ob_get_clean();
    preg_match('/name="luxureat_'.$kind.'\[version\]" value="([a-f0-9]{64})"/',$html,$version);
    check(isset($version[1]),$kind.' renders an editor version');
    $submit=function($input)use($kind,$post){$_POST=['luxureat_'.$kind.'_nonce'=>'fixture','luxureat_'.$kind=>$input];foreach($GLOBALS['hooks']['save_post_post']as$callback)$callback(1,$post);};
    $fresh=[$field=>'New','version'=>$version[1]];$submit($fresh);
    $saved=$meta[1][$key];$data=json_decode($saved,true);
    check(($field==='place'?$data[$field]['en']:$data[$field])==='New'&&$data['custom']==='Keep manual data',$kind.' saves current fields');
    $submit([$field=>'Stale','version'=>$version[1],'category'=>'Stale category','eventId'=>'stale']);
    check($meta[1][$key]===$saved&&$meta[1]['_luxureat_news_category']==='Old category'&&$meta[1]['_luxureat_event_id']==='fixture',$kind.' rejects stale main and secondary fields');
    $submit([$field=>'Missing version']);check($meta[1][$key]===$saved,$kind.' rejects pre-deploy forms without versions');
    $current=hash('sha256',$saved.($kind==='news'?'\0'.$meta[1]['_luxureat_news_category']:''));
    if ($kind === 'gallery') {
        check(str_contains($html, 'name="luxureat_gallery[eventId]" value="fixture"'), 'Separate gallery fields appear in the form');
        $current = luxureat_gallery_snapshot(1)['version'];
        $meta[1]['_luxureat_date'] = '2025-01-02';
        $submit(['sequence'=>'4','eventId'=>'stale','version'=>$current]);
        check($meta[1][$key] === $saved && $meta[1]['_luxureat_event_id'] === 'fixture', 'Changing date invalidates the open form');
        $submit(['sequence'=>'4','version'=>luxureat_gallery_snapshot(1)['version']]);
        $row = luxureat_gallery_snapshot(1);
        check($row['data']['sequence'] === 4 && $row['data']['date'] === '2025-01-02' && $row['data']['eventId'] === 'fixture', 'Sorting preserves both independent fields');
        $submit(['eventId'=>'','date'=>'','version'=>$row['version']]);
        $row = luxureat_gallery_snapshot(1);
        check($row['fields'] === ['eventId'=>'','date'=>''] && $row['data']['date'] === '', 'Explicit blanks clear both fields');
        $saved = $row['raw'];
        $current = $row['version'];
    }
    $race=$key;$submit([$field=>'Overwrite race','version'=>$current]);$race='';
    check($meta[1][$key]==='{"custom":"Concurrent value"}',$kind.' protects a write occurring after version validation');
    $meta[1][$key]=$saved;$nonce_valid=false;$submit([$field=>'Invalid nonce','version'=>$current]);$nonce_valid=true;
    check($meta[1][$key]===$saved,$kind.' retains nonce protection');
    if($kind==='news'){
        $race='_luxureat_news_category';$submit(['category'=>'Overwrite category race','version'=>$current]);$race='';
        check($meta[1]['_luxureat_news_category']==='{"custom":"Concurrent value"}','Competing category-only saves compare the previous category');
        $meta[1][$key]=$saved;$meta[1]['_luxureat_news_category']='';
        $race=$key;$submit(['category'=>'New category','version'=>hash('sha256',$saved.'\0')]);$race='';
        check($meta[1]['_luxureat_news_category']==='','Category-only edits from an empty category still pass the JSON compare-and-save gate');
        $meta[1][$key]=$saved;$meta[1]['_luxureat_news_category']='New category';$submit(['category'=>'Old category','version'=>$current]);
        check($meta[1]['_luxureat_news_category']==='New category','A category-only change invalidates old news forms');
    }
}
check(count($filters['redirect_post_location'])>=9,'Stale and racing saves report errors');
echo "PASS blog/news/gallery rendered versions, stale tabs, missing versions, category-only edits, nonce checks and compare-and-save race protection.\n";

require __DIR__.'/../theme/editor-hooks.php';
require __DIR__.'/../theme/event-runtime.php';
require __DIR__.'/../theme/page-background.php';
function get_post() { return $GLOBALS['post']; }
function luxureat_migration_pages() { return ['zh/contact'=>get_post()]; }
function get_template_directory_uri() { return '/theme'; }
function wp_enqueue_media($options) { $GLOBALS['media'][] = $options['post']; }
function wp_enqueue_script($handle) { $GLOBALS['scripts'][] = $handle; }
function verify_editor_assets($expected) {
    $GLOBALS['scripts'] = $GLOBALS['media'] = [];
    foreach ($GLOBALS['hooks']['admin_enqueue_scripts'] as $callback) $callback('post.php');
    check($GLOBALS['scripts'] === ($expected ? ['luxureat-product-editor'] : []), 'Only enqueue the shared script once on supported screens');
    check($GLOBALS['media'] === ($expected ? [1] : []), 'Media picker must use this post');
}
$post->post_type='post';
verify_editor_assets(false);
foreach (['product','recipe','event','story'] as $kind) {
    require __DIR__.'/../theme/'.$kind.'-editor.php';
    $key = '_luxureat_'.$kind.'_data';
    $before = '{"en":[],"order":2,"custom":"keep"}';
    $meta[1] = ['_luxureat_kind'=>$kind, '_luxureat_lang'=>'en', $key=>$before];
    verify_editor_assets(true);
    $input = ['order'=>'3', 'version'=>hash('sha256',$before)];
    $nonce_valid=false;
    $submit = function($input) use ($kind,$post) {
        $_POST = ['luxureat_'.$kind.'_nonce'=>'test', 'luxureat_'.$kind=>$input];
        foreach ($GLOBALS['hooks']['save_post_post'] as $callback) $callback(1,$post);
    };
    $submit($input);
    check($meta[1][$key] === $before, $kind.' ignores invalid nonce');
    $nonce_valid=true;
    $submit($input);
    $saved=$meta[1][$key];
    $data=json_decode($saved,true);
    check((int)$data['order'] === 3 && $data['custom'] === 'keep', $kind.' edits the intended record');
    $submit(['order'=>'4']+$input);
    check($meta[1][$key] === $saved, $kind.' rejects a stale edit');
    $race=$key;
    $submit(['order'=>'5','version'=>hash('sha256',$saved)]);
    $race='';
    check($meta[1][$key] === '{"custom":"Concurrent value"}', $kind.' preserves a concurrent edit');
}
$post->post_type='page';
$meta[1]=['_luxureat_migration_route'=>'zh/contact'];
verify_editor_assets(true);
echo "PASS shared media picker and product, recipe, event and story saves.\n";
