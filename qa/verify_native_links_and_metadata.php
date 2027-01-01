<?php
define('ABSPATH',__DIR__);
$public=true;$path='legacy';$availability=['zh'=>true,'en'=>true,'en/blog/current'=>true,'blog/current'=>true,'en/private'=>false];
$catalog=[
 'zh'=>['native_id'=>1,'cms_kind'=>'page','lang'=>'zh','title'=>'Current Chinese title','description'=>'Current Chinese description','indexable'=>true,'alternate'=>'en'],
 'en'=>['native_id'=>2,'cms_kind'=>'page','lang'=>'en','title'=>'Current English title','description'=>'Current English description','indexable'=>true,'alternate'=>'zh'],
 'en/private'=>['native_id'=>3,'cms_kind'=>'page','lang'=>'en','title'=>'PRIVATE TITLE','description'=>'PRIVATE DESCRIPTION','indexable'=>true,'alternate'=>''],
 'en/blog/current'=>['native_id'=>10,'cms_kind'=>'blog','lang'=>'en','title'=>'Article','description'=>'Native excerpt','indexable'=>true,'alternate'=>'blog/current'],
 'blog/current'=>['native_id'=>11,'cms_kind'=>'blog','lang'=>'zh','title'=>'Article','description'=>'Native excerpt','indexable'=>true,'alternate'=>'en/blog/current'],
];
$meta=[10=>['_luxureat_kind'=>'blog','_luxureat_route'=>'en/blog/current'],12=>['_luxureat_kind'=>'event','_luxureat_route'=>'zh/brand#event-current']];
function add_action($hook,$callback,...$args){$GLOBALS['hooks'][$hook][]=$callback;}function add_filter(...$args){}
function add_meta_box($id,$title,$callback,...$args){$GLOBALS['boxes'][$id]=$callback;}
function luxureat_migration_preview_url($route,$id){return 'https://example.test/'.$route.'/?luxureat_migration_preview='.$id.'&preview_token=current';}
function get_option($key,$default=null){if($key==="luxureat_navigation")return $GLOBALS["navigation_options"]??$default;if($key==='blog_public')return$GLOBALS['public']?'1':'0';return$key==='wpseo_titles'?['website_name'=>'Native site name']:$default;}
function get_bloginfo($key){return'Native site name';}
function rest_url($path){return home_url('/wp-json/'.$path);}
function add_query_arg($key,$value,$url){return $url.'?'.$key.'='.$value;}
function home_url($path=''){return'https://example.test'.$path;}
function luxureat_static_current_path(){return$GLOBALS['path'];}
function luxureat_static_aliases(){return['legacy'=>'en/blog/current'];}
function luxureat_static_seo_catalog($with_text=true){
    if ($with_text) return $GLOBALS['catalog'];
    return array_map(function ($meta) { unset($meta['title'], $meta['description']); return $meta; }, $GLOBALS['catalog']);
}
function luxureat_route_seo_text($route){
    $GLOBALS['text_reads'][]=$route;
    return $GLOBALS['catalog'][$route];
}
function luxureat_content_route_available($route){return$GLOBALS['availability'][$route]??false;}
function luxureat_static_url($route,$suffix=''){return home_url($route==='zh'?'/':'/'.$route.'/').$suffix;}
function get_post($id){return(object)['ID'=>$id,'post_content'=>$GLOBALS['bodies'][$id]??''];}
function get_the_title($id){return$GLOBALS['titles'][$id]??'';}
function esc_url($value){return htmlspecialchars($value,ENT_QUOTES,'UTF-8');}
function esc_attr($value){return htmlspecialchars($value,ENT_QUOTES,'UTF-8');}
function esc_html($value){return htmlspecialchars($value,ENT_QUOTES,'UTF-8');}
function get_post_meta($id,$key,$single){return$GLOBALS['meta'][$id][$key]??'';}
function luxureat_seo_canonical($post,$route){return luxureat_static_url($route);}
function luxureat_seo_sitemap(){return'<urlset><url>Current native URL</url></urlset>';}
function wp_json_encode($value,$flags=0){return json_encode($value,$flags);}
function check($ok,$message){if(!$ok)throw new RuntimeException($message);}
class WP_HTML_Tag_Processor {
 private $html;
 function __construct($html){$this->html=$html;}
 function next_tag($tag){return $tag==='MAIN' && str_contains($this->html,'<main');}
 function get_attribute($name){return preg_match('~'.preg_quote($name,'~').'="([^"]*)"~',$this->html,$m)?html_entity_decode($m[1],ENT_QUOTES,'UTF-8'):null;}
}
require __DIR__.'/../theme/native-links.php';require __DIR__.'/../theme/root-metadata.php';
check(luxureat_current_route()==='en/blog/current','Aliases resolve to the current native route.');
check(luxureat_language_url('zh')===home_url('/blog/current/'),'Language switches follow the native association.');
$availability['blog/current']=false;check(luxureat_language_url('zh')===home_url('/'),'Protected translations use the language homepage.');
$post=(object)['ID'=>10,'post_type'=>'post','post_status'=>'publish','post_password'=>''];
check(luxureat_native_post_url($post)===home_url('/en/blog/current/'),'Native article permalinks use their preserved route.');
$post->post_status='draft';check(luxureat_native_post_url($post)==='','Never redirect original drafts into a public reader.');$post->post_status='publish';$post->post_password='protected';check(luxureat_native_post_url($post)==='','Password records remain protected.');$post->post_password='';$post->ID=12;check(str_ends_with(luxureat_native_post_url($post),'#event-current'),'Preserve event hash identity.');$meta[12]['_luxureat_route']='../private';check(luxureat_native_post_url($post)==='','Reject malformed native routes.');
$robots=luxureat_root_metadata('/robots.txt');check(str_contains($robots,home_url('/sitemap.xml')),'Robots advertises the native site sitemap.');
$llms=luxureat_root_metadata('/llms.txt');check(str_contains($llms,'Current English description')&&!str_contains($llms,'PRIVATE'),'Crawler text uses current public native page fields only.');
check($text_reads===['zh','en'],'Resolve only public page text, never articles or private pages');
$text_reads=[];
$availability['zh']=false;$ard=json_decode(luxureat_root_metadata('/.well-known/ard.json'),true);check($ard['specVersion']==='1.0'&&count($ard['entries'])===1&&$ard['entries'][0]['description']==='Current English description'&&$ard['entries'][0]['type']==='application/json'&&$ard['entries'][0]['url']===rest_url('luxureat/v1/search/en?view=quick')&&$ard['entries'][0]['identifier']==='urn:air:example.test:search-en','Never expose a protected home description in metadata.');
check($text_reads===['en'],'Read just the available home description');
$availability['en']=false;$ard=json_decode(luxureat_root_metadata('/.well-known/ard.json'),true);check($ard['entries']===[],'No protected metadata fallback.');
$public=false;check(str_contains(luxureat_root_metadata('robots.txt'),'Disallow: /')&&!str_contains(luxureat_root_metadata('llms.txt'),'Current'),'Respect native site search privacy.');
check(luxureat_root_metadata('unrecognized.txt')===null,'Unknown metadata paths have no source fallback.');
$catalog['zh/new-section']=['native_id'=>99,'cms_kind'=>'page'];$availability['zh/new-section']=true;$titles[99]='Current & editable';$path='zh/new-section';
$navigation=luxureat_page_navigation_link('zh/new-section');
check(str_contains($navigation,'Current &amp; editable')&&str_contains($navigation,'aria-current="page"'),'Page navigation follows the current escaped native title and active route.');
$titles[99]='English · New native title';
check(str_contains(luxureat_page_navigation_link('zh/new-section'), '>New native title</a>') && str_contains(luxureat_page_navigation_link('zh/new-section'), 'data-lux-native-page'), 'Published native footer links omit editor language labels without storing another copy of the title.');
$titles[99]='Current & editable';
$bodies[99]='<main data-lux-nav-sections="[[&quot;Current &amp; editable&quot;,&quot;alpha&quot;]]"></main>';
$navigation=luxureat_page_navigation_link('zh/new-section');
check(str_contains($navigation,'data-lux-nav-sections="[[&quot;Current &amp; editable&quot;,&quot;alpha&quot;]]"'),'Current WordPress submenu data is escaped into published navigation.');
$bodies[99]='<main></main>';check(!str_contains(luxureat_page_navigation_link('zh/new-section'),'data-lux-nav-sections'),'Removing native submenu data removes the shared navigation attribute.');
$titles[99]='';check(luxureat_page_navigation_link('zh/new-section')==='','An empty native title has no old menu-label fallback.');
$titles[99]='Hidden';$availability['zh/new-section']=false;check(luxureat_page_navigation_link('zh/new-section')==='','Unpublished or protected pages never enter public navigation.');
check(luxureat_page_navigation_link('missing')==='','Unknown navigation destinations remain absent.');
$meta[99]['_luxureat_migration_route']='zh/unrelated';foreach($hooks['add_meta_boxes_page']as$callback)$callback((object)['ID'=>99]);check(empty($boxes),'Unrelated pages receive no new preview controls.');
$meta[99]['_luxureat_migration_route']='zh/our-vision';foreach($hooks['add_meta_boxes_page']as$callback)$callback((object)['ID'=>99]);
ob_start();$boxes['luxureat-page-preview']((object)['ID'=>99]);$preview=ob_get_clean();check(str_contains($preview,'luxureat_migration_preview=99&amp;preview_token=current'),'Vision editor previews use the existing protected native preview URL.');
echo"PASS native article/hash URLs, protected translations, native crawler text, site visibility and no private metadata fallback.\n";

function wp_strip_all_tags($text){return strip_tags($text);}
function wp_parse_url($text,$type){return parse_url($text,$type);}
function luxureat_category_route($lang, $key){return $lang==='zh'?$key:$lang.'/'.$key;}
function luxureat_category_buttons($html, $callback){
    foreach (['all','sample','hidden'] as $name) $callback(['', $name, '<span></span>Option ' . $name]);
}
$fixture=['version'=>1,'pages'=>['zh'=>['label'=>'Home & more','sections'=>[['Current','anchor']]]],'panels'=>['zh/brand'=>['news'=>['intro'=>'Current caption']]]];
check(luxureat_navigation_valid($fixture),'Accept plain bilingual labels and anchors.');
$labels = $fixture;
$labels['labels'] = array('zh'=>array('regions'=>array('one'=>'Alpha')), 'en'=>array('collection'=>array('many'=>'Select {names}')));
check(luxureat_navigation_valid($labels),'Allow localized plain text for filters and collections.');
$labels['labels']['zh']['regions']['one'] = '<script>bad</script>';
check(!luxureat_navigation_valid($labels),'No HTML in filter labels.');
$labels['labels']['zh'] = array('unknown'=>array());
check(!luxureat_navigation_valid($labels),'Reject unknown label groups.');
foreach (['//example.net/path/','/../hidden/','javascript:alert(1)','/<bad>/'] as $url) {
    $bad=$fixture;
    $bad['panels']['en/gallery']['test']=['productUrl'=>$url];
    check(!luxureat_navigation_valid($bad),'Only local links accepted.');
}
$bad=$fixture;
$bad['pages']['zh']['sections']=[['Bad','//other.example/']];
check(!luxureat_navigation_valid($bad),'Only anchors accepted from the editor.');
$bad['pages']['zh']['sections']=[['<script>alert(1)</script>', 'safe']];
check(!luxureat_navigation_valid($bad),'Reject markup in a menu label.');
$availability['zh']=true;$titles[1]='Current WP title | Site';
$catalog['zh/new']=['native_id'=>80,'cms_kind'=>'page','lang'=>'zh'];
$catalog['zh/product']=['native_id'=>81,'cms_kind'=>'page','lang'=>'zh'];
$catalog['sample']=['native_id'=>81,'cms_kind'=>'page','lang'=>'zh','group'=>'sample'];
$catalog['hidden']=['native_id'=>81,'cms_kind'=>'page','lang'=>'zh','group'=>'hidden'];
$titles[80]='Latest';$titles[81]='Catalogue';
$availability['zh/new']=$availability['zh/product']=$availability['sample']=true;
$availability['hidden']=false;
$menu=luxureat_page_navigation('zh');
check(str_contains($menu, '>Current WP title</a>') && str_contains($menu,'Option sample') && !str_contains($menu,'Option hidden'), 'Before setup the menu uses native titles and active product collections.');
check(substr_count($menu,'<a ')===2 && !str_contains($menu,'>Latest</a>') && str_contains($menu,'Latest'), 'A published additional destination appears in the product flyout.');
$fixture['pages'] = ['en'=>[], 'zh/product'=>[], 'zh/new'=>[]] + $fixture['pages'];
$navigation_options=['current'=>$fixture];
check(strpos(luxureat_page_navigation('zh'), '>Catalogue</a>') < strpos(luxureat_page_navigation('zh'), '>Home &amp; more</a>'), 'WordPress controls menu position');
$navigation_options['current']['pages'] = [];
check(luxureat_page_navigation('zh') === '', 'Explicitly empty navigation stays empty');
$navigation_options=['current'=>$fixture];
$menu=luxureat_page_navigation('zh');$footer=luxureat_page_navigation('zh',true);
check(str_contains($menu,'Home &amp; more') && str_contains($menu,'anchor') && str_contains($footer,'Home &amp; more') && str_contains($footer,'>Latest</a>') && !str_contains($footer, 'data-lux-nav-sections'), 'Shared short labels stay in sync without duplicating flyouts.');
$bodies[1]='<main data-lux-nav-label="Editor label" data-lux-nav-sections="[]"></main>';
$menu=luxureat_page_navigation('zh');
check(str_contains($menu,'Editor label') && !str_contains($menu,'Home &amp; more') && !str_contains($menu,'anchor'), 'Explicit page edits and cleared sections override imported labels.');
$availability['zh/new']=$availability['zh']=false;
check(!str_contains(luxureat_page_navigation('zh'), 'Latest') && !str_contains(luxureat_page_navigation('zh',true),'Editor label'), 'Both menus omit unpublished destinations.');
echo "PASS native navigation, editor precedence, public categories, language labels, URL and markup validation.\n";


function luxureat_shared_html($role,$lang){return $GLOBALS['logo_markup'] ?? '';}
$path='en/blog/current';
$availability['blog/current']=false;
$logo_markup='<img alt="Fixture">';
$availability['zh']=true;
check(str_contains(luxureat_header_logo('zh'), 'href="https://example.test/"'), 'Published native home receives the logo link.');
$availability['zh']=false;
check(strpos(luxureat_header_logo('zh'), '<a')===false && luxureat_language_url('zh')==='', 'Absent home has no fallback link.');
$availability['zh']=true; $logo_markup='';
check(luxureat_header_logo('zh')==='', 'Intentionally cleared logo stays empty.');
$availability['zh/new-section']=true;
$catalog['zh/new-section']['lang']='zh';
$titles[99]='Current title';
$bodies[99]='<main></main>';
$navigation_options['current']['pages']['zh/new-section']['label']='Edited';
check(luxureat_public_page_label('zh','new-section')==='Edited', 'Shared links use the same label as native navigation.');
$bodies[99]='<main data-lux-nav-label="From page"></main>';
check(luxureat_public_page_label('zh','new-section')==='From page', 'Page label overrides shared choice.');
$availability['zh/new-section']=false;
check(luxureat_public_page_label('zh','new-section')==='' && luxureat_public_page_url('zh','new-section')==='', 'Unpublished pages supply neither label nor destination.');
check(luxureat_public_page_url('en','blog/current')==='' && luxureat_public_page_url('other','')==='', 'Posts and unknown languages are not page links.');
echo "PASS localized public links, same-language labels, cleared logo and offline page suppression.\n";
