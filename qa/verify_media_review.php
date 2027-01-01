<?php
define('ABSPATH', __DIR__);
$posts=[];$meta=[];$allow=true;
class WP_Error {function __construct(...$args){}}
function current_user_can(...$args){return $GLOBALS['allow'] && ($GLOBALS['deny']??'')!==$args[0];}
function add_action(...$args){}
function get_post($id){return $GLOBALS['posts'][$id]??null;}
function get_post_meta($id,$key,...$args){return $GLOBALS['meta'][$id][$key]??'';}
function get_post_mime_type($id){return $GLOBALS['mime']??'image/png';}
function wp_strip_all_tags($v){return strip_tags($v);}
function wp_json_encode($v,$flags=0){return json_encode($v,$flags);}
function check($ok,$msg){if(!$ok)throw new RuntimeException($msg);}
require __DIR__.'/../theme/media-review.php';
$posts[1]=(object)['post_type'=>'attachment'];$meta[1]['_wp_attachment_image_alt']='';
$posts[2]=(object)['post_type'=>'post','post_status'=>'publish','post_password'=>'','post_content'=>'<p>Original</p>'];
$data=['gallery'=>['https://example.test/photo.png'],'galleryAlts'=>['Original'],'showcaseMedia'=>[['src'=>'https://example.test/detail.png','ratio'=>1]],'custom'=>['keep'=>true]];
$meta[2]=['_luxureat_kind'=>'product','_luxureat_product_data'=>json_encode($data)];
$input=['version'=>1,'media'=>[['id'=>1,'alt'=>'产品包装正面','expectedAlt'=>'']],'posts'=>[['id'=>2,'content'=>'<p>New</p>','expectedHash'=>hash('sha256',$posts[2]->post_content)]],'products'=>[['id'=>2,'alts'=>['gallery'=>['产品包装正面'],'showcaseMedia'=>['产品细节']],'expectedHash'=>hash('sha256',$meta[2]['_luxureat_product_data'])]]];
$plan=luxureat_media_review_plan($input);
check(is_array($plan)&&array_map('count',$plan)===['media'=>1,'posts'=>1,'products'=>1],'Valid edits are planned');
$next=json_decode($plan['products'][0]['raw'],true);check($next['custom']===$data['custom']&&$next['gallery']===$data['gallery']&&$next['showcaseMedia'][0]['ratio']===1,'Only ALT fields change');
check($posts[2]->post_content==='<p>Original</p>'&&$meta[1]['_wp_attachment_image_alt']==='','Preflight never mutates WordPress');
function rejected($input,$message){check(luxureat_media_review_plan($input) instanceof WP_Error,$message);}
$allow=false;rejected($input,'Capability required');$allow=true;
foreach(['media','posts','products']as$kind){$bad=$input;$bad[$kind][]=$bad[$kind][0];rejected($bad,'Duplicate IDs rejected');}
foreach(['','English','<b>中文</b>']as$alt){$bad=$input;$bad['media'][0]['alt']=$alt;rejected($bad,'Chinese plain text required');}
$bad=$input;$bad['media'][0]['expectedAlt']='stale';rejected($bad,'Concurrent ALT protected');
$bad=$input;$bad['posts'][0]['expectedHash']='stale';rejected($bad,'Concurrent body protected');
$bad=$input;$bad['products'][0]['expectedHash']='stale';rejected($bad,'Concurrent product metadata protected');
foreach(['draft','private']as$status){$posts[2]->post_status=$status;rejected($input,'Unpublished content rejected');}$posts[2]->post_status='publish';
$posts[2]->post_password='secret';rejected($input,'Password protected content rejected');$posts[2]->post_password='';
$mime='application/pdf';rejected($input,'Non-image media rejected');$mime='image/png';
$bad=$input;$bad['products'][0]['alts']=['custom'=>['中文']];rejected($bad,'Arbitrary product fields rejected');
$bad=$input;$bad['products'][0]['alts']=['gallery'=>[99=>'中文']];rejected($bad,'Missing image index rejected');
$bad=$input;$bad['products'][0]['alts']=['showcaseMedia'=>['<b>中文</b>']];rejected($bad,'Product ALT HTML rejected');
$meta[1]['_wp_attachment_image_alt']='产品包装正面';$posts[2]->post_content='<p>New</p>';$meta[2]['_luxureat_product_data']=$plan['products'][0]['raw'];
check(array_map('count',luxureat_media_review_plan($input))===['media'=>0,'posts'=>0,'products'=>0],'Interrupted batches can be retried idempotently');
echo "PASS authorized media review: validation, conflicts, publication, exact ALT-only metadata and idempotent retry.\n";

function add_filter(...$args){}
function is_wp_error($v){return $v instanceof WP_Error;}
function sanitize_textarea_field($v){return trim(strip_tags($v));}
function luxureat_product_attachment_url($id,$type){
    if (($id === 3 && $type === 'video') || ($id === 1 && $type === 'image')) return 'https://example.test/media/' . $id;
    return new WP_Error('invalid_media');
}
require __DIR__.'/../theme/product-editor.php';
$posts[2]->ID=2;
$before=$meta[2]['_luxureat_product_data'];
$fill=['version'=>1,'products'=>[['id'=>2,'expectedHash'=>hash('sha256',$before),'fillMedia'=>[
    'storyMedia'=>[['type'=>'video','src'=>'3','poster'=>'1','ratio'=>'0.5625','alt'=>'Example clip']],
    'storageImages'=>[['type'=>'image','src'=>'1','mobileSrc'=>'1','thumbSrc'=>'1','poster'=>'','alt'=>'图片']],
]]]];
$planned=luxureat_media_review_plan($fill);
$after=$planned['products'][0]['raw'];
$filled=json_decode($after,true);
check($before===$meta[2]['_luxureat_product_data'] && $filled['gallery']===$data['gallery'] && $filled['custom']===$data['custom'],'Preview preserves existing content');
check($filled['mediaAttachmentIds']['storyMedia/0/src']===3 && $filled['mediaAttachmentIds']['storageImages/0/mobileSrc']===1,'Attachment references saved');
$bad=$fill;$bad['products'][0]['expectedHash']='old';rejected($bad,'Version required for media groups');
$bad=$fill;$bad['products'][0]['fillMedia']['gallery']=[];rejected($bad,'Other groups excluded');
$bad=$fill;$bad['products'][0]['fillMedia']['storyMedia'][0]['src']='1';rejected($bad,'Video role requires a video');
$meta[2]['_luxureat_product_data']=$after;
$mark=['version'=>1,'products'=>[['id'=>2,'expectedHash'=>hash('sha256',$after),'fields'=>['storageLogo'=>[['src'=>'1']]]]]];
$branded=json_decode(luxureat_media_review_plan($mark)['products'][0]['raw'],true);
check($branded['mediaAttachmentIds']['storageLogo']===1 && $branded['storageImages']===$filled['storageImages'],'Apply one logo without changing photos');
$bad=$mark;$bad['products'][0]['fields']['storageLogo'][0]['src']='3';rejected($bad,'Logo must be an image');
check(luxureat_media_review_plan($fill)['products']===[],'Retry skips saved media');
$bad=$fill;$bad['products'][0]['expectedHash']=hash('sha256',$after);$bad['products'][0]['fillMedia']['storyMedia'][0]['alt']='Different';rejected($bad,'No overwriting existing groups');
echo "PASS empty product media groups, attachment roles and retry.\n";

$move=['version'=>1,'products'=>[['id'=>2,'expectedHash'=>hash('sha256',$after),'moveStoryToShowcase'=>true]]];
rejected($move,'Never overwrite an existing showcase');
$filled['showcaseMedia']=[];
$meta[2]['_luxureat_product_data']=json_encode($filled);
rejected($move,'Movement requires the current product version');
$move['products'][0]['expectedHash']=hash('sha256',$meta[2]['_luxureat_product_data']);
$moved=luxureat_media_review_plan($move)['products'][0]['raw'];
$result=json_decode($moved,true);
check($result['showcaseMedia']===$filled['storyMedia'] && $result['storyMedia']===[] && $result['storageImages']===$filled['storageImages'],'Move one group without changing the gallery');
check($result['mediaAttachmentIds']['showcaseMedia/0/src']===3 && $result['mediaAttachmentIds']['showcaseMedia/0/poster']===1 && !isset($result['mediaAttachmentIds']['storyMedia/0/src']),'Move attachment roles and poster together');
$meta[2]['_luxureat_product_data']=$moved;
check(luxureat_media_review_plan($move)['products']===[],'Repeating a move creates no duplicate');

function get_attached_file($id) {return __FILE__;}
function wp_attachment_is_image($id) {return true;}
function wp_get_attachment_metadata($id) {return $GLOBALS['image_meta'];}
function wp_update_attachment_metadata($id, $meta) {$GLOBALS['image_meta']=$meta;return true;}
function wp_get_image_editor($path) {
    return new class {
        function multi_resize($sizes) {
            $GLOBALS['resize_count']++;
            foreach ($sizes as $spec) check(!$spec['crop'], 'Do not crop portraits');
            return $sizes;
        }
    };
}
$image_meta=['width'=>800,'sizes'=>['old'=>['width'=>220]]]; $resize_count=0;
check(luxureat_portrait_sizes(1) && count($image_meta['sizes'])===3 && $image_meta['sizes']['old']['width']===220, 'Keep all existing image sizes');
check(luxureat_portrait_sizes(1) && $resize_count===1, 'Revisiting does not recreate sizes');

function get_post_thumbnail_id($id){return $GLOBALS['thumbs'][$id]??0;}
function wp_slash($raw){return is_array($raw)?array_map('wp_slash',$raw):(is_string($raw)?addslashes($raw):$raw);}
function update_post_meta($id,$key,$new,$prev){
    if(get_post_meta($id,$key,true)!==$prev)return false;
    $GLOBALS['meta'][$id][$key]=stripslashes($new);return true;
}
function delete_post_meta($id,$key,$prev){
    if($key==='_thumbnail_id'&&get_post_thumbnail_id($id)===$prev)unset($GLOBALS['thumbs'][$id]);
}
require __DIR__.'/../theme/recipe-editor.php';
$prod=['version'=>1,'products'=>[['id'=>2,'expectedHash'=>hash('sha256',$meta[2]['_luxureat_product_data']),'fields'=>['groups'=>['gallery'=>'1','showcaseMedia'=>'1','videoUrls'=>'1']]]]];
$reduced=json_decode(luxureat_media_review_plan($prod)['products'][0]['raw'],true);
check($reduced['gallery']===[] && $reduced['showcaseMedia']===[] && $reduced['custom']===$data['custom'],'Removing a group preserves unrelated fields');
$prod['products'][0]['fields']['groups']['formats']='1';rejected($prod,'Formats require an explicit list');
$posts[4]=(object)['ID'=>4,'post_type'=>'post','post_status'=>'publish','post_password'=>''];
$thumbs=[4=>1];
$raw=json_encode(['video'=>['attachmentId'=>3],'recipe'=>['region'=>'Keep'],'extraVideoIds'=>[3],'extraVideos'=>['sample'],'extraVideoRatios'=>[1.2]]);
$meta[4]=['_luxureat_kind'=>'recipe','_luxureat_recipe_data'=>$raw];
$recipe=['version'=>1,'recipes'=>[['id'=>4,'expectedHash'=>hash('sha256',$raw),'expectedThumbnailId'=>1,'thumbnailId'=>0,'video'=>[['src'=>'']],'groups'=>['extraVideos'=>'1']]]];
$edit=luxureat_media_review_plan($recipe)['recipes'][0];
check(get_post_thumbnail_id(4)===1&&$meta[4]['_luxureat_recipe_data']===$raw,'Preflight must not write');
$bad=$recipe;$bad['recipes'][0]['expectedHash']='stale';rejected($bad,'Recipe changed');
$bad=$recipe;$bad['recipes'][0]['expectedThumbnailId']=2;rejected($bad,'Thumbnail changed');
$bad=$recipe;$bad['recipes'][0]['thumbnailId']=3;rejected($bad,'Cover must be an image');
$bad=$recipe;$bad['recipes'][0]['groups']['relatedKnowledge']='1';rejected($bad,'No unrelated edits');
$bad=$recipe;$bad['covers']=[$recipe['recipes'][0]];rejected($bad,'Only one cover edit per post');
check(luxureat_save_review_companion($edit),'Apply recipe edit');
$clean=json_decode($meta[4]['_luxureat_recipe_data'],true);
check(get_post_thumbnail_id(4)===0&&!isset($clean['video'])&&$clean['extraVideos']===[]&&$clean['recipe']['region']==='Keep','Only selected media removed');
check(luxureat_media_review_plan($recipe)['recipes']===[],'Skip applied recipe edits');
echo "PASS guarded product and recipe media removals, featured images and retry.\n";

function luxureat_page_background_editor_data($post,$fields) {
    $out=get_post_meta($post->ID,'_luxureat_page_backgrounds',true);
    foreach($fields as $role=>$rows)$out[$role]=(int)$rows[0]['src'];
    return $out;
}
$posts[5]=(object)['ID'=>5,'post_type'=>'page','post_status'=>'publish','post_password'=>''];
$meta[5]['_luxureat_page_backgrounds']=['hero'=>1,'intro'=>3];
$background=['version'=>1,'backgrounds'=>[['id'=>5,'fields'=>['hero'=>[['src'=>'']]],'expected'=>['hero'=>1]]]];
check(luxureat_media_review_plan($background)['backgrounds'][0]['after']===['hero'=>0,'intro'=>3],'Background plan preserves other roles');
$background['backgrounds'][0]['expected']['hero']=5;
rejected($background,'Background changed');

$posts[6]=(object)['ID'=>6,'post_type'=>'post','post_status'=>'publish','post_password'=>'','post_content'=>'<p>First</p>','post_excerpt'=>'Old'];
$specs=['desc'=>'Original','cardDesc'=>'Original','formats'=>[['id'=>'a','label'=>'A','details'=>'Sample','keep'=>true]],'defaultFormat'=>'a',
    'details'=>[['label'=>'Size','value'=>'Small'],['label'=>'List','values'=>['First','Second']]],'extra'=>['preserve']];
$meta[6]=['_luxureat_kind'=>'product','_luxureat_product_data'=>json_encode($specs),'_yoast_wpseo_metadesc'=>'Old description'];
$fields=['formats'=>[['id'=>'b','label'=>'B','details'=>'Large'],['id'=>'a','label'=>'A','details'=>'Small']],'defaultFormat'=>'b',
    'desc'=>'New','cardDesc'=>'New card','details'=>[['label'=>'Size','value'=>'Large'],['label'=>'List','values'=>['First','Updated']]]];
$spec=['version'=>1,'products'=>[['id'=>6,'expectedHash'=>hash('sha256',$meta[6]['_luxureat_product_data']),'fields'=>$fields]]];
$raw=luxureat_media_review_plan($spec)['products'][0]['raw'];
$expected=$fields;
$expected['formats'][1]['keep']=true;
check(json_decode($raw,true)===array_replace($specs,$expected),'Format IDs retain private row data and edits leave media keys untouched');
$variant=$spec;
$variant['products'][0]['fields']['groups']=['formats'=>'1'];
$variant['products'][0]['fields']['formats'][0]['_key']='new';
$variant['products'][0]['fields']['formats'][1]['_key']='0';
check(luxureat_media_review_plan($variant)['products'][0]['raw']===$raw,'Editor format rows supported');
$variant['products'][0]['fields']=['formats'=>[],'defaultFormat'=>''];
check(json_decode(luxureat_media_review_plan($variant)['products'][0]['raw'],true)['formats']===[],'Explicit empty format list clears the variants');
foreach ([
    ['sku'=>'other'], ['formats'=>[]], ['defaultFormat'=>'absent'], ['cardDesc'=>'<b>unsafe</b>'], ['desc'=>[]], ['desc'=>'<i>unsafe</i>'],
    ['formats'=>[$fields['formats'][1],$fields['formats'][1]]], ['formats'=>[['id'=>'a','label'=>'A','details'=>'<b>HTML</b>']]],
    ['details'=>[]], ['details'=>[['label'=>'Size','value'=>'<em>X</em>'],$fields['details'][1]]],
    ['details'=>[$fields['details'][0],['label'=>'List','values'=>['only one']]]],
    ['details'=>[$fields['details'][0],['label'=>'List','value'=>'New type']]],
] as $invalid) {
    $bad=$spec;$bad['products'][0]['fields']=$invalid;rejected($bad,'Reject arbitrary fields, unsafe values and malformed specifications');
}
$bad=$spec;$bad['products'][0]['expectedHash']='stale';rejected($bad,'Protect product version');
$bad=$spec;$bad['products'][0]['id']=2;$bad['products'][0]['expectedHash']=hash('sha256',$meta[2]['_luxureat_product_data']);
foreach (['desc'=>'add','details'=>[]] as $key=>$value) {
    $bad['products'][0]['fields']=[$key=>$value];rejected($bad,'No new legacy fields');
}
$deny='upload_files';rejected($spec,'Product editor permission required');$deny='';
$meta[6]['_luxureat_product_data']=$raw;
check(luxureat_media_review_plan($spec)['products']===[],'Repeated product updates are skipped');
echo "PASS versioned product formats and plain-text changes to existing detail rows.\n";

function metadata_exists($type,$id,$key){return array_key_exists($key,$GLOBALS['meta'][$id]);}
function add_post_meta($id,$key,$value,$unique){
    if($unique&&metadata_exists('post',$id,$key))return false;
    $GLOBALS['meta'][$id][$key]=stripslashes($value);return true;
}
function wp_update_post($values,$return_error){
    $GLOBALS['writes'][]=$values;
    if(!empty($GLOBALS['fail_save']))return new WP_Error('save');
    foreach ($values as $key=>$value) if($key!=='ID')$GLOBALS['posts'][$values['ID']]->$key=stripslashes($value);
    return $values['ID'];
}
$writes=[];
check(luxureat_review_product_summaries($posts[6])===['excerpt'=>'Old','metaDescription'=>'Old description']&&luxureat_review_product_summaries($posts[4])===[],'Only product posts export reviewable summaries');
$postEdit=['id'=>6,'expectedHash'=>hash('sha256',$posts[6]->post_content),'content'=>'<p>Second</p>',
    'expectedExcerpt'=>'Old','excerpt'=>"Editor's choice",'expectedMetaDescription'=>'Old description','metaDescription'=>"Author's choice"];
$changes=['version'=>1,'posts'=>[$postEdit]];
$planned=luxureat_media_review_plan($changes)['posts'][0];
check(!$writes&&$posts[6]->post_excerpt==='Old'&&$meta[6]['_yoast_wpseo_metadesc']==='Old description','Summary validation makes no writes');
foreach (['excerpt','expectedExcerpt','metaDescription','expectedMetaDescription','expectedHash'] as $key) {
    $bad=$changes;unset($bad['posts'][0][$key]);rejected($bad,'Require paired old and new values and body version');
}
foreach (['expectedExcerpt'=>'stale','expectedMetaDescription'=>'stale','metaDescription'=>['invalid'],'excerpt'=>'<b>invalid</b>'] as $key=>$value) {
    $bad=$changes;$bad['posts'][0][$key]=$value;rejected($bad,'Only current plain-text fields can be saved');
}
foreach (['edit_post','manage_options','unfiltered_html'] as $deny) rejected($changes,'Permissions apply to product summaries');
$deny='';
$meta[6]['_luxureat_kind']='blog';rejected($changes,'Do not edit summaries for other content types');$meta[6]['_luxureat_kind']='product';
$meta[6]['_yoast_wpseo_metadesc']='Elsewhere';
check(is_wp_error(luxureat_save_review_post($planned))&&!$writes,'Concurrent SEO edit cancels the entire post update before writing');
$meta[6]['_yoast_wpseo_metadesc']='Old description';
$fail_save=true;
check(is_wp_error(luxureat_save_review_post($planned))&&$meta[6]['_yoast_wpseo_metadesc']==='Old description','Failed post save leaves SEO untouched');
$fail_save=false;$writes=[];
check(luxureat_save_review_post($planned)===true&&count($writes)===1&&$posts[6]->post_content===$postEdit['content']&&$posts[6]->post_excerpt===$postEdit['excerpt']&&$meta[6]['_yoast_wpseo_metadesc']===$postEdit['metaDescription'],'Save body and excerpt together and update SEO');
check(luxureat_media_review_plan($changes)['posts']===[],'A repeated batch is skipped');
$version=['id'=>6,'expectedHash'=>hash('sha256',$posts[6]->post_content)];
check(luxureat_save_review_post($version+['expectedExcerpt'=>$postEdit['excerpt'],'excerpt'=>''])===true&&$posts[6]->post_excerpt===''&&!isset($writes[1]['post_content']),'Clearing only excerpt never submits body');
unset($meta[6]['_yoast_wpseo_metadesc']);
check(luxureat_save_review_post($version+['expectedMetaDescription'=>'','metaDescription'=>'Added'])===true&&count($writes)===2&&$meta[6]['_yoast_wpseo_metadesc']==='Added','Add absent SEO description without rewriting the post');
check(luxureat_save_review_post($version+['expectedMetaDescription'=>'Added','metaDescription'=>''])===true&&$meta[6]['_yoast_wpseo_metadesc']==='','Explicit SEO clearing');
echo "PASS product-only excerpt and SEO export, validation, guarded writes and retry.\n";
