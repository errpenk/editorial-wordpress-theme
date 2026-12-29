<?php
define('ABSPATH', __DIR__);
$records = array(
 (object) array('ID'=>1,'post_status'=>'publish','post_password'=>'','post_title'=>'Public <title>','post_excerpt'=>'Public excerpt'),
 (object) array('ID'=>2,'post_status'=>'private','post_password'=>'','post_title'=>'PRIVATE TITLE','post_excerpt'=>'PRIVATE TEXT'),
 (object) array('ID'=>3,'post_status'=>'publish','post_password'=>'protected','post_title'=>'PROTECTED TITLE','post_excerpt'=>'PROTECTED TEXT')
);
$cursor=-1;
$wp_query=(object)array('max_num_pages'=>48);
$paged=1;
function get_queried_object(){return(object)array('taxonomy'=>'category','name'=>'Fixture & category','description'=>'Native description');}
function is_wp_error($v){return false;}
function YoastSEO(){return null;}
function luxureat_seo_geo_category_field($value,$field){return$field==='seoTitle'?'Fixture SEO title':'Fixture SEO description';}
function have_posts(){return isset($GLOBALS['records'][$GLOBALS['cursor']+1]);}
function the_post(){$GLOBALS['cursor']++;}
function get_post(){return$GLOBALS['records'][$GLOBALS['cursor']];}
function get_permalink($p){return'https://example.test/'.$p->ID.'/';}
function get_the_title($p){return$p->post_title;}
function get_the_excerpt($p){return$p->post_excerpt;}
function luxureat_seo_text($p,$field,$default){return$default;}
function get_the_post_thumbnail($id,...$args){return'<img src="https://example.test/'.$id.'.webp" alt="">';}
function esc_html($v){return htmlspecialchars($v,ENT_QUOTES,'UTF-8');}
function esc_attr($v){return esc_html($v);}
function esc_url($v){return esc_html($v);}
function esc_html_e($v,$domain){echo esc_html($v);}
function esc_html__($v,$domain){return esc_html($v);}
function esc_attr_e($v,$domain){echo esc_attr($v);}
function wp_strip_all_tags($v){return strip_tags($v);}
function wp_html_excerpt($v,$length,$more){return substr($v,0,$length);}
function wp_kses_post($v){return$v;}
function get_query_var($key){return $key==='paged' ? $GLOBALS['paged'] : '';}
function get_pagenum_link($page,$escape){return 'https://example.test/page/'.$page.'/?a=1&b=2';}
function paginate_links($args){
    $GLOBALS['page_options']=$args;
    return '<a href="https://example.test/page/2/">2</a>';
}
function luxureat_migration_replace($html,$content){return str_replace('<!-- lux:header:end --><!-- lux:footer:start -->','<!-- lux:header:end -->'.$content.'<!-- lux:footer:start -->',$html);}
// Evaluate the archive against a tiny shell instead of copying production layout or business data.
$source=file_get_contents(__DIR__.'/../theme/category.php');
$source=str_replace("include __DIR__ . '/pages/zh/blog.php';","echo '<head><title>Shell title</title><meta name=\"description\" content=\"shell\"><meta name=\"description\" content=\"Fixture SEO description\"></head><body class=\"lux-academy-page\"><header class=\"lux-header\"></header><!-- lux:header:end --><!-- lux:footer:start -->';",$source);
ob_start();eval('?>'.$source);$html=ob_get_clean();
if(!str_contains($html,'Fixture &amp; category')||!str_contains($html,'Public &lt;title&gt;')||!str_contains($html,'<title>Fixture SEO title</title>')||!str_contains($html,'Fixture SEO description'))throw new RuntimeException('Current category fields and escaped native content must be rendered.');
if(substr_count($html,'<meta name="description"')!==1||!str_contains($html,'style="background:rgba(8,8,8,.9)"'))throw new RuntimeException('Archives retain one description and a legible shared navigation surface.');
if(str_contains($html,'PRIVATE')||str_contains($html,'PROTECTED')||str_contains($html,'https://example.test/2.webp'))throw new RuntimeException('Private and password-protected records must remain absent.');
if(!str_contains($html,'class="prev page-numbers" aria-disabled="true"')||!str_contains($html,'https://example.test/page/2/')||
    !str_contains($html,'data-page-url="https://example.test/page/999999999/?a=1&amp;b=2"')||$page_options['mid_size']!==4)
    throw new RuntimeException('First archive page retains native links and a safe jump pattern.');
foreach(array(24=>1,45=>1,48=>4) as $paged=>$mid){
    $cursor=-1;ob_start();eval('?>'.$source);$archive=ob_get_clean();
    if($page_options['mid_size']!==$mid||str_contains($archive,'class="next page-numbers" aria-disabled="true"')!==($paged===48))
        throw new RuntimeException('Archive range and end controls must reflect the current page.');
}
$wp_query->max_num_pages=0;
$records=array();$cursor=-1;ob_start();eval('?>'.$source);$empty=ob_get_clean();
if(!str_contains($empty,'role="status"')||str_contains($empty,'Public excerpt')||str_contains($empty,'lux-pagination'))throw new RuntimeException('Empty categories have no historical content or pagination fallback.');
echo "Category archive current fields, public-only cards, escaping, pagination and empty state passed.\n";
