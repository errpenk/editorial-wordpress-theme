<?php
define('ABSPATH', __DIR__);
class WP_Error { public function __construct(...$args) {} }
function add_action(...$args) {}
function current_user_can(...$args) {return $GLOBALS['allow'];}
function get_post($id) {return $GLOBALS['posts'][$id] ?? null;}
function get_post_meta($id,$key,$single) {return $GLOBALS['fields'][$id][$key] ?? '';}
function metadata_exists($type,$id,$key) {return isset($GLOBALS['fields'][$id][$key]);}
function get_post_thumbnail_id($id) {return get_post_meta($id,'_thumbnail_id',true);}
function wp_attachment_is_image($id) {return $id === 2 || $id === 3;}
function get_attached_file($id) {return __FILE__;}
function wp_get_attachment_url($id) {return 'https://example.test/wp-content/uploads/2020/01/' . $id . '.webp';}
function wp_parse_url($url,$part) {return parse_url($url,$part);}
function wp_get_attachment_metadata($id) {return ['width'=>800,'height'=>600];}
function get_post_mime_type($id) {return 'image/webp';}
function get_option($key,$default) {return $GLOBALS['options'][$key] ?? $default;}
function update_option($key,$value,$autoload) {
    if (!empty($GLOBALS['fail_save'])) return false;
    $GLOBALS['options'][$key]=$value;
}
function wp_slash($value) {return addslashes($value);}
function add_post_meta($id,$key,$value,$unique) {$GLOBALS['fields'][$id][$key] ??= stripslashes($value);}
function update_post_meta($id,$key,$value,$old) {
    if(get_post_meta($id,$key,true)!==$old) return false;
    $GLOBALS['fields'][$id][$key]=$value;
    return true;
}
function check($ok) {if(!$ok) throw new Exception('Failed at line '.debug_backtrace()[0]['line']);}
require __DIR__.'/../theme/cover-editor.php';
$allow=true;
$posts[1]=(object)['post_status'=>'publish','post_type'=>'post','post_password'=>''];
$posts[2]=$posts[3]=(object)['post_status'=>'inherit','post_type'=>'attachment','post_password'=>''];
$raw='{"galleryIds":[2,4]}';
$fields[1]=['_luxureat_kind'=>'product','_luxureat_source_id'=>'en-demo','_luxureat_product_data'=>$raw,'_thumbnail_id'=>2];
$fields[2]=['_wp_attachment_image_alt'=>"Sample's image"];
$row=['before'=>2,'after'=>3,'sha256'=>hash_file('sha256',__FILE__),'frame'=>[800,600,0,1.5,98,100,80,74,-36],
    'products'=>[['id'=>1,'source'=>'en-demo','hash'=>hash('sha256',$raw)]]];
$input=['version'=>1,'covers'=>[$row]];
$plan=luxureat_cover_plan($input);
check(count($plan['posts'])===1 && get_post_thumbnail_id(1)===2);
foreach ([['sha256'=>'old'],['before'=>0],['frame'=>[1]],['frame'=>[800,600,0,1,120,100,80,74,-36]],['products'=>array_merge($row['products'],$row['products'])]] as $bad) {
    check(luxureat_cover_plan(['version'=>1,'covers'=>[$bad+$row]]) instanceof WP_Error);
}
$allow=false;check(luxureat_cover_plan($input) instanceof WP_Error);$allow=true;
$posts[1]->post_password='protected';check(luxureat_cover_plan($input) instanceof WP_Error);$posts[1]->post_password='';
$fields[1]['_thumbnail_id']=4;
check(luxureat_cover_plan($input) instanceof WP_Error && luxureat_apply_cover_plan($plan) instanceof WP_Error);
$fields[1]['_thumbnail_id']=2;
check(luxureat_apply_cover_plan($plan)===1 && get_post_thumbnail_id(1)===3);
check($fields[3]['_wp_attachment_image_alt']===$fields[2]['_wp_attachment_image_alt']);
check(luxureat_cover_plan($input)['posts']===[] && $fields[1]['_luxureat_product_data']===$raw);
$studio = ['version'=>1,'covers'=>[['whitePoint'=>246]+$row]];
foreach ([239, 256, '250', 245.5] as $invalid) {
    check(luxureat_cover_plan(['version'=>1,'covers'=>[['whitePoint'=>$invalid]+$row]]) instanceof WP_Error);
}
check(luxureat_apply_cover_plan(luxureat_cover_plan($studio))===0);
check($options['luxureat_cover_frames']['/wp-content/uploads/2020/01/3.webp'][9] === 246);
check(luxureat_cover_plan($input)['frames']===$options['luxureat_cover_frames']);
check(luxureat_cover_plan(['version'=>1,'covers'=>[['whitePoint'=>250]+$row]]) instanceof WP_Error);
$fields[1]['_luxureat_product_data']='{}';
check(luxureat_cover_plan($input) instanceof WP_Error);
check(luxureat_apply_cover_plan(luxureat_cover_plan($input,true))===1);
check(get_post_thumbnail_id(1)===2 && $fields[1]['_luxureat_product_data']==='{}' && $options['luxureat_cover_frames']===[]);
echo "PASS featured image validation, independent galleries, interrupted batches and rollback.\n";

// Two translations use the same image. Count adjustments by photo, not by product.
$posts[4]=$posts[5]=clone $posts[1];
$fields[1]['_luxureat_product_data']=$raw;
$fields[5]=$fields[1];
$fields[5]['_luxureat_source_id']='en-other';
$fields[1]['_thumbnail_id']=3;
$fields[4]=$fields[1];
$fields[4]['_luxureat_source_id']='zh-demo';
$untouched=$fields;
$first=['before'=>3,'angle'=>0]+$row;
$first['products'][]=['id'=>4,'source'=>'zh-demo','hash'=>hash('sha256',$raw)];
$second=['after'=>2,'angle'=>-1.25,'products'=>[['id'=>5,'source'=>'en-other','hash'=>hash('sha256',$raw)]]]+$row;
$second['frame'][8]=0;
$batch=['version'=>2,'covers'=>[$first,$second]];
$path='/wp-content/uploads/2020/01/3.webp';
$other='/wp-content/uploads/2020/01/2.webp';
$initial=[$path=>array_merge(array_map('floatval',$first['frame']),[246]),$other=>array_map('floatval',$second['frame'])];
check(luxureat_cover_plan($batch) instanceof WP_Error); // Never create a missing frame.
$options['luxureat_cover_frames']=$initial;
foreach ([['before'=>2], ['angle'=>-3.01], ['angle'=>3.01], ['angle'=>'0'], ['angle'=>true], ['angle'=>INF],
          ['angle'=>null], ['sha256'=>'bad'], ['whitePoint'=>245], ['frame'=>array_merge($first['frame'],[246])],
          ['frame'=>array_replace($first['frame'],[2=>1])], ['frame'=>array_replace($first['frame'],[8=>-35])],
          ['products'=>[$first['products'][0],$first['products'][0]]]] as $bad) {
    check(luxureat_cover_plan(['version'=>2,'covers'=>[$bad+$first]]) instanceof WP_Error);
}
foreach ([-3,3] as $limit) {
    check(luxureat_cover_plan(['version'=>2,'covers'=>[['angle'=>$limit,'whitePoint'=>246]+$first]])['angleCount']===1);
}
check(luxureat_cover_plan(['version'=>2,'covers'=>[
    ['products'=>[$first['products'][0]]]+$first, ['products'=>[$first['products'][1]]]+$first
]]) instanceof WP_Error);
foreach (['_thumbnail_id'=>2, '_luxureat_source_id'=>'changed', '_luxureat_product_data'=>'{}'] as $key=>$value) {
    $fields[4][$key]=$value;
    check(luxureat_cover_plan($batch) instanceof WP_Error && luxureat_cover_plan($batch,true) instanceof WP_Error);
    $fields=$untouched;
}
$plan=luxureat_cover_plan($batch);
$expected=$initial;
$expected[$path][8]=0.0;
$expected[$other][8]=-1.25;
check($plan['angleCount']===2 && $plan['posts']===[] && $plan['alts']===[] && $plan['frames']===$expected);
check($options['luxureat_cover_frames']===$initial && $fields===$untouched);
$options['luxureat_cover_frames'][$path][8]=1.0;
check(luxureat_apply_cover_plan($plan) instanceof WP_Error && $options['luxureat_cover_frames'][$path][8]===1.0);
$options['luxureat_cover_frames']=$initial;
$fail_save=true;
check(luxureat_apply_cover_plan($plan) instanceof WP_Error && $options['luxureat_cover_frames']===$initial);
$fail_save=false;
check(luxureat_apply_cover_plan($plan)===2 && $options['luxureat_cover_frames']===$expected);
check(luxureat_apply_cover_plan(luxureat_cover_plan($batch))===0);
check(luxureat_apply_cover_plan(luxureat_cover_plan($batch,true))===2 && $options['luxureat_cover_frames']===$initial);
check(luxureat_apply_cover_plan(luxureat_cover_plan($batch,true))===0);
$options['luxureat_cover_frames'][$other]=$expected[$other];
check(luxureat_apply_cover_plan(luxureat_cover_plan($batch))===1 && $options['luxureat_cover_frames']===$expected);
check($fields===$untouched);
echo "PASS angle-only edits, unchanged white points, translations, replay, conflicts, failed writes and restore.\n";

// Version 3 edits a separate display option using the already corrected frame.
$profile=[[0,0.0,0],[35.75,-4,4],[100,0,0]];
$prior=[[5,0,0],[48,-1.25,1.5],[95,0,0]];
$full=array_map(fn($i)=>[$i,0,0],range(1,96));
check(luxureat_valid_cover_sides([[1,0,0],[99,0,0]]) && luxureat_valid_cover_sides($full));
foreach ([null, [], [[0,0,0]], array_merge($full,[[100,0,0]]), [1=>[0,0,0],2=>[90,0,0]],
          [[-0.1,0,0],[100,0,0]], [[0,0,0],[100.1,0,0]], [[1,1,0],[2,0,0]], [[1,0,0],[2,0,-0.1]],
          [[0,0,0],[50,0,0],[49,0,0]]] as $invalid) {
    check(!luxureat_valid_cover_sides($invalid));
}
foreach ([[0,0,0],[100,0,0],[50,4.01,0],[50,0,-4.01],[50,'1',0],[50,0,false],[50,0,INF],[NAN,0,0],
          [50,0],[50,0,0,0],['y'=>50,'left'=>1,'right'=>0],'<script>'] as $invalid) {
    check(!luxureat_valid_cover_sides([[0,0,0],$invalid,[100,0,0]]));
}
$sideBatch=['version'=>3,'covers'=>[]];
foreach ($batch['covers'] as $item) {
    $item['frame'][8]=$item['angle'];
    unset($item['angle']);
    $sideBatch['covers'][]=$item+['sides'=>$profile];
}
$one=$sideBatch['covers'][0];
foreach ([['sides'=>[]],['sides'=>null],['previousSides'=>null],['previousSides'=>[[0,0,1],[1,0,0]]],
          ['before'=>2],['whitePoint'=>245],['frame'=>$first['frame']],['sha256'=>'wrong']] as $bad) {
    check(luxureat_cover_plan(['version'=>3,'covers'=>[$bad+$one]]) instanceof WP_Error);
}
check(luxureat_cover_plan(['version'=>3,'covers'=>[
    ['products'=>[$one['products'][0]]]+$one, ['products'=>[$one['products'][1]]]+$one
]]) instanceof WP_Error);
$fields[4]['_luxureat_product_data']='{}';
check(luxureat_cover_plan($sideBatch) instanceof WP_Error && luxureat_cover_plan($sideBatch,true) instanceof WP_Error);
$fields=$untouched;
$sideKey='luxureat_cover_sides';
$original=[$other=>$prior,'/unrelated.webp'=>$full];
$options[$sideKey]=$original;
check(luxureat_cover_plan($sideBatch) instanceof WP_Error); // The prior profile must be explicit.
$sideBatch['covers'][1]['previousSides']=$prior;
$plan=luxureat_cover_plan($sideBatch);
$after=[$other=>$profile,'/unrelated.webp'=>$full,$path=>$profile];
check($plan['sideCount']===2 && $plan['sides']===$after && $plan['posts']===[] && $plan['alts']===[]);
check($plan['frames']===$expected && $options[$sideKey]===$original);
$options['luxureat_cover_frames'][$path][8]=1.0;
check(luxureat_apply_cover_plan($plan) instanceof WP_Error && $options[$sideKey]===$original);
$options['luxureat_cover_frames']=$expected;
$options[$sideKey]['/unrelated.webp']=$prior;
check(luxureat_apply_cover_plan($plan) instanceof WP_Error && $options[$sideKey]['/unrelated.webp']===$prior);
$options[$sideKey]=$original;
$fail_save=true;
check(luxureat_apply_cover_plan($plan) instanceof WP_Error && $options[$sideKey]===$original);
$fail_save=false;
check(luxureat_apply_cover_plan($plan)===2 && $options[$sideKey]===$after);
check(luxureat_apply_cover_plan(luxureat_cover_plan($sideBatch))===0);
check(luxureat_apply_cover_plan(luxureat_cover_plan($sideBatch,true))===2 && $options[$sideKey]===$original);
check(luxureat_apply_cover_plan(luxureat_cover_plan($sideBatch,true))===0);
$options[$sideKey][$other]=$profile;
check(luxureat_apply_cover_plan(luxureat_cover_plan($sideBatch))===1 && $options[$sideKey]===$after);
check($options['luxureat_cover_frames']===$expected && $fields===$untouched);
echo "PASS side profile limits, existing angle, independent storage, replay, conflicts and exact restoration.\n";

// One or two complete ellipses can replace linear offsets in the same v3 option.
$oval=[50,55.25,43.5,26.75];
$single=['ellipses'=>[[50,50,50,50]]];
$pair=['ellipses'=>[$oval,[50,35,43,32]]];
check(luxureat_valid_cover_sides($single) && luxureat_valid_cover_sides($pair));
foreach ([null,[],[$oval,$oval,$oval],[1=>$oval],[[1,2,3]],[[1,2,3,4,5]],
          [['cx'=>50,'cy'=>50,'rx'=>40,'ry'=>40]],[[50,50,0,10]],[[50,50,1,-1]],
          [[39.99,50,40,40]],[[60.01,50,40,40]],[[50,39.99,40,40]],[[50,60.01,40,40]],
          [[50,50,INF,5]],[[NAN,50,5,5]],[[50,'40',10,10]],[$oval,[50,50,1,true]]] as $invalid) {
    check(!luxureat_valid_cover_sides(['ellipses'=>$invalid]));
}
foreach ([$pair+['rows'=>$profile], $pair+$profile, $single+['extra'=>'<script>'], ['ellipse'=>[$oval]]] as $mixed) {
    check(!luxureat_valid_cover_sides($mixed));
}
$ovalBatch=['version'=>3,'covers'=>[['sides'=>$pair,'previousSides'=>$profile]+$one]];
$plan=luxureat_cover_plan($ovalBatch);
check($plan['sideCount']===1 && $plan['sides'][$path]===$pair && $options[$sideKey]===$after);
$options[$sideKey][$path]=$single;
check(luxureat_apply_cover_plan($plan) instanceof WP_Error && $options[$sideKey][$path]===$single);
$options[$sideKey]=$after;
check(luxureat_apply_cover_plan($plan)===1 && luxureat_apply_cover_plan(luxureat_cover_plan($ovalBatch))===0);
$public=json_decode(json_encode(array_intersect_key($options[$sideKey],$expected)),true);
check($public[$path]===$pair && !isset($public['/unrelated.webp']));
$replacement=['version'=>3,'covers'=>[['sides'=>$single,'previousSides'=>$pair]+$one]];
check(luxureat_apply_cover_plan(luxureat_cover_plan($replacement))===1 && $options[$sideKey][$path]===$single);
check(luxureat_apply_cover_plan(luxureat_cover_plan($replacement,true))===1 && $options[$sideKey][$path]===$pair);
check(luxureat_apply_cover_plan(luxureat_cover_plan($ovalBatch,true))===1 && $options[$sideKey]===$after);
check($options['luxureat_cover_frames']===$expected && $fields===$untouched);
echo "PASS bounded ellipse profiles, unchanged JSON shape, concurrency, replay and restoration across profile types.\n";
