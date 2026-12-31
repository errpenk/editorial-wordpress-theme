<?php
define('ABSPATH',__DIR__);
function add_action(...$args) {}
function add_filter(...$args) {}
function check($ok,$msg) { if (!$ok) throw new RuntimeException($msg); }
function get_post($id) { return $GLOBALS['posts'][$id] ?? null; }
function get_posts($args) {
    if ($args['post_type'] === 'wp_block') {
        return array_values(array_filter($GLOBALS['patterns'], function ($block) use ($args) {
            return $block->post_title === $args['title'];
        }));
    }
    return $GLOBALS['posts'];
}
function get_post_stati() { return array('publish'=>'publish','private'=>'private','draft'=>'draft'); }
function get_post_meta($id,$key,$single) { return $GLOBALS['fields'][$id][$key] ?? ''; }
function metadata_exists($type,$id,$key) { return isset($GLOBALS['fields'][$id][$key]); }
function wp_strip_all_tags($html,...$unused) { return strip_tags($html); }
function get_option($key,$default=null) {
    if ($key==='luxureat_display_text') return $GLOBALS['display'] ?? $default;
    if ($key==='luxureat_navigation') return $GLOBALS['navigation'] ?? $default;
    if ($key==='luxureat_collection_film_caviar') return $GLOBALS['test_film'] ?? $default;
    if ($key==='luxureat_migration_enabled') return array('zh/product','en/product');
    if ($key==='wpseo_titles') return array('website_name'=>'Fixture');
    return $default;
}
function luxureat_migration_pages() { return array('zh/product'=>get_post(1),'en/product'=>get_post(2)); }
function luxureat_cms_post($source,$lang,$kind) { foreach ($GLOBALS['fields'] as $id=>$row) if (($row['_luxureat_source_id']??'')===$source) return get_post($id); }
function luxureat_static_url($route,$fragment='') { return 'https://example.test/'.preg_replace('~^zh/~','',$route).'/'.$fragment; }
function luxureat_public_page_url($lang,$slug) {
    $route=$lang.($slug!==''?'/'.$slug:'');
    return $slug!=='' && !luxureat_content_route_available($route) ? '' : luxureat_static_url($route);
}
function luxureat_public_page_label($lang,$slug) { return $GLOBALS['labels'][$slug] ?? ($slug===''?'Test Start':'Latest Index'); }
function luxureat_current_route() { return 'caviar'; }
function esc_html($s) { return htmlspecialchars($s); }
function esc_attr($s) { return htmlspecialchars($s); }
function esc_url_raw($s,$protocols) { return $s; }
function esc_url($s) { return $s; }
function home_url() { return 'https://example.test'; }
function wp_parse_url($u,$part=-1) { return parse_url($u,$part); }
function get_the_title($id) { return get_post($id)->post_title; }
function get_the_modified_date($format,$post) { return '2026-01-0'.$post->ID; }
function esc_xml($s) { return htmlspecialchars($s); }
function get_the_post_thumbnail_url($id,$type) { return 'https://example.test/cover.jpg'; }
function luxureat_origin_upload_images($s) { return $s; }
require __DIR__.'/../theme/content-runtime.php';
require __DIR__.'/../theme/display-copy.php';
require __DIR__.'/../theme/native-seo.php';
require __DIR__.'/../theme/product-categories.php';
require __DIR__.'/../theme/collection-pages.php';
$html='<main><h1>All</h1><p class="lux-page-hero-subtitle">Generic</p><strong data-caviar-count>5</strong>';
foreach (array('all','caviar','truffelixir','olive-oil','pasta') as $k) {
    $html.='<button data-caviar-filter-group="category" data-caviar-filter="'.$k.'"><span></span>Label '.$k.'</button>';
}
$html.='<nav class="lux-static-detail-links"><ul><li><h3>Stale</h3></li></ul></nav></main>';
$posts=$fields=array();
foreach (array(1=>'zh',2=>'en') as $id=>$lang) {
    $posts[$id]=(object)array('ID'=>$id,'post_status'=>'publish','post_type'=>'page','post_password'=>'','post_title'=>'Test','post_content'=>$html);
    $fields[$id]=array('_luxureat_lang'=>$lang,'_luxureat_migration_route'=>$lang.'/product','_yoast_wpseo_canonical'=>luxureat_static_url($lang.'/product'));
}
foreach (array(3=>'zh',4=>'en',5=>'zh',6=>'zh',7=>'zh',8=>'zh') as $id=>$lang) {
    $key='test-'.$id;
    $posts[$id]=(object)array('ID'=>$id,'post_status'=>$id===6?'draft':'publish','post_type'=>'post','post_password'=>$id===7?'hidden':'','post_title'=>'Fixture '.$id,'post_content'=>'','post_excerpt'=>'Sample description.');
    $fields[$id]=array('_luxureat_lang'=>$lang,'_luxureat_kind'=>'product','_luxureat_route'=>($lang==='zh'?'':'en/').'product/'.$key,
        '_luxureat_source_id'=>$lang.'-'.$key,'_luxureat_product_data'=>json_encode(array('id'=>$key,'order'=>$id,'category'=>$id===5?'olive-oil':'caviar',
        'categories'=>$id===5?array('truffelixir','olive-oil'):array('caviar'))));
}
$fields[8]['_yoast_wpseo_meta-robots-noindex']='1';
$pattern = (object) array('post_type'=>'wp_block', 'post_status'=>'publish', 'post_password'=>'',
    'post_title'=>'LuxurEat Caviar Intro ZH', 'post_content'=>'<!-- wp:paragraph --><p>Items: {count} &amp; <strong>details</strong>.</p><!-- /wp:paragraph -->');
$english = clone $pattern;
$english->post_title = 'LuxurEat Caviar Intro EN';
$english->post_content = '<p>Selection of <b>{count}</b> &amp; details.</p>';
$patterns = array($pattern, $english);
$c=luxureat_static_seo_catalog(false);
check($c['caviar']['alternate']==='en/caviar' && $c['en/caviar']['alternate']==='caviar','Paired translations');
check(array_keys($c['caviar']['members'])===array('product/test-3'),'Private, draft and noindex products are excluded');
check(isset($c['olive-oil'],$c['flavoured-syrups']) && !isset($c['pasta'],$c['en/olive-oil']),'Multi-category member without empty routes');
check(luxureat_seo_canonical($posts[1],'caviar')==='https://example.test/caviar/','Independent canonical');
$html=luxureat_category_content(luxureat_collection_detail_links($posts[1],$html),'zh','caviar');
check(strpos($html,'href="https://example.test/flavoured-syrups/"')!==false && !str_contains($html, '#product-catalogue'),'Category navigation starts at the top');
check(strpos($html,'<h1>Label caviar</h1>')!==false && strpos($html,'<span class="block lux-category-intro">Items: 1 &amp; details.</span>')!==false,'Plain, escaped collection introduction');
check(luxureat_route_seo_text('caviar')['description']==='Items: 1 & details.', 'SEO and search use plain text');
$en_html = luxureat_category_content($posts[2]->post_content, 'en', 'en/caviar');
check(strpos($en_html, '<span class="block lux-category-intro">Selection of 1 &amp; details.</span>')!==false, 'English intro uses the same plain text styling');
check(luxureat_route_seo_text('en/caviar')['description']==='Selection of 1 & details.', 'English previews use the matching introduction');
check(luxureat_route_seo_text('olive-oil')['description']==='Sample description.', 'Other collections retain their original summaries');
$promo = '<section class="lux-promo-banner"><div class="lux-dark-photo-bg" style="background-image:url(parent.jpg)" data-lux-bg-mobile="parent-small.jpg"></div>'
    . '<div><h3>Parent feature</h3><p>Parent <a href="/reference/">reference</a>.</p><a class="read" href="/parent/">More</a></div></section>';
$template = '<section class="lux-dark-photo-block"><div class="lux-dark-photo-bg" style="background-image:url(hero.jpg)"></div>'
    . '<h1>All</h1><p class="lux-page-hero-subtitle">Generic</p></section>'.$promo;
foreach (array('caviar'=>3, 'en/caviar'=>4, 'olive-oil'=>5) as $route=>$product) {
    $lang = $c[$route]['lang'];
    $prefix = $lang === 'en' ? 'en/' : '';
    $image = 'https://example.test/guide-'.$product.'.jpg';
    $posts[9] = (object) array('ID'=>9,'post_type'=>'post','post_status'=>'publish','post_password'=>'','post_title'=>'Guide & tips',
        'post_excerpt'=>'Guide summary.', 'post_content'=>'<a href="/'.$prefix.'product/test-'.$product.'/">Example</a>');
    $fields[9] = array('_luxureat_kind'=>'blog','_luxureat_lang'=>$lang,'_luxureat_route'=>$prefix.'blog/guide',
        '_luxureat_source_id'=>$lang.'-guide','_yoast_wpseo_opengraph-image'=>$image);
    $GLOBALS['luxureat_seo_catalog'] = null;
    check(luxureat_category_content($template, $lang, $lang.'/product') === $template, 'Keep the parent page image and copy');
    $group = luxureat_category_content($template, $lang, $route);
    $banner = strstr($group, '<section class="lux-promo-banner">');
    check($banner && str_contains($banner, $image) && !str_contains($banner, 'parent'), 'Only the current guide cover belongs in the banner');
    check(str_contains($banner, 'Guide &amp; tips') && str_contains($banner, 'Guide summary.') && str_contains($banner, luxureat_static_url($prefix.'blog/guide')), 'Use the same localized guide for the copy, link and art');
    check(str_contains($group, 'hero.jpg') === ($product !== 5), 'Preserve the independent caviar hero');
    $fields[9]['_yoast_wpseo_opengraph-image'] = '';
    $banner = strstr(luxureat_category_content($template, $lang, $route), '<section class="lux-promo-banner">');
    check($banner && str_contains($banner, 'Guide summary.') && !str_contains($banner, 'lux-dark-photo-bg') && !str_contains($banner, '.jpg'), 'A cleared guide image leaves no photo or empty image row');
    $posts[9]->post_status = 'draft';
    check(!str_contains(luxureat_category_content($template, $lang, $route), 'lux-promo-banner'), 'Remove the banner when no guide is published');
}
unset($posts[9], $fields[9]);
$GLOBALS['luxureat_seo_catalog'] = null;
$display = array('current'=>array(array('key'=>'collection-caviar-intro','zh'=>'示例 {count} & A','en'=>'')));
$short = luxureat_category_content($posts[1]->post_content, 'zh', 'caviar');
check(str_contains($short, '>示例 1 &amp; A</span>'), 'Use the current count and escape the localized hero');
check(luxureat_route_seo_text('caviar')['description']==='Items: 1 & details.', 'Short hero leaves the collection search description intact');
$cleared = luxureat_category_content($posts[2]->post_content, 'en', 'en/caviar');
check(str_contains($cleared, 'class="block lux-category-intro"></span>'), 'Explicitly empty intro must stay blank');
check(luxureat_route_seo_text('en/caviar')['description']==='Selection of 1 & details.', 'Clearing the hero does not clear metadata');
unset($display);
$sample = $c['olive-oil'];
$sample['members']['product/test-3'] = 1;
$text = luxureat_category_text($sample);
check($text['description'] === '' && $text['intro'] === '', 'Missing templates have no default copy');
$labels = array(
    'zh'=>array('collection'=>array('intro'=>'样本 {names}', 'description'=>'共 {count} 款 {label} {names}',
        'intro-one-size'=>'样本包装规格为 {sizes}', 'intro-two-sizes'=>'样本 {options}', 'description-sizes'=>'样本规格 {sizes}')),
    'en'=>array('collection'=>array('intro'=>'Example {names}', 'description'=>'Group {label} {count}',
        'intro-one-size'=>'Size {sizes}', 'intro-two-sizes'=>'Options {options}', 'description-sizes'=>'Sizes {sizes}')),
);
$navigation['current']['labels'] = $labels;
$text = luxureat_category_text($sample);
$sample_en = $sample;
$sample_en['lang'] = 'en';
check(luxureat_category_text($sample_en)['intro'] === 'Example Fixture 5 and Fixture 3', 'English uses the current localized names');
check(luxureat_category_text($sample_en)['description'] === 'Group Label olive-oil 2', 'Live label and count');
check(str_contains($text['description'], '共 2 款') && !str_contains($text['intro'], '共 2 款') && str_contains($text['intro'], 'Fixture 3'), 'Keep counts in search and avoid repeating them above the catalogue toolbar');
$saved_fields = $fields;
foreach (array_keys($sample['members']) as $route) {
    $fields[$c[$route]['native_id']]['_luxureat_product_data'] = '{"unit":"60 ml"}';
}
check(str_contains(luxureat_category_text($sample)['intro'], '包装规格为 60 ml'), 'A shared size is not a choice between formats');
$fields[3]['_luxureat_product_data'] = '{"unit":"250 ml"}';
check(str_contains(luxureat_category_text($sample)['intro'], '60 ml 或 250 ml'), 'Offer a choice when there are two sizes');
check(luxureat_category_text($sample_en)['intro'] === 'Options 60 ml or 250 ml', 'English size choice');
check(luxureat_category_text($sample_en)['description'] === 'Sizes 60 ml and 250 ml', 'English size list');
foreach (array('', null, array(), '<b>Invalid</b>') as $bad) {
    $navigation['current']['labels']['zh']['collection']['intro-two-sizes'] = $bad;
    $result = luxureat_category_text($sample);
    check($result['intro'] === '' && $result['description'] === '样本规格 60 ml、250 ml', 'Cleared or invalid intro is independent of the description');
}
unset($navigation['current']['labels']['en']);
check(luxureat_category_text($sample_en)['description'] === '', 'Missing translation remains blank');
$fields = $saved_fields;
$pattern->post_content = '<p>Edited {count}</p>';
luxureat_category_intro_changed(20, $pattern);
luxureat_static_seo_catalog(false);
check(luxureat_route_seo_text('caviar')['description']==='Edited 1', 'A pattern edit invalidates cached text');
$posts[6]->post_status='publish';
$GLOBALS['luxureat_seo_catalog']=null;
luxureat_static_seo_catalog(false);
check(luxureat_route_seo_text('caviar')['description']==='Edited 2', 'Count follows newly published products');
check(luxureat_route_seo_text('en/caviar')['description']==='Selection of 1 & details.', 'Counts and edits stay local to each language');
$posts[6]->post_status='draft';
$GLOBALS['luxureat_seo_catalog']=null;
foreach (array('post_status'=>'draft', 'post_password'=>'hidden', 'post_content'=>'', 'post_title'=>'Renamed') as $field=>$value) {
    $previous=$pattern->$field;
    $pattern->$field=$value;
    check(luxureat_category_text($c['caviar'])['description']==='', 'Withhold unavailable introduction: '.$field);
    $pattern->$field=$previous;
}
foreach (array(array(), array($pattern, clone $pattern)) as $patterns) {
    check(luxureat_category_text($c['caviar'])['description']==='', 'No stale copy on deletion or duplicate identity');
}
$patterns = array($pattern);
check(luxureat_category_text($c['en/caviar'])['description']==='', 'A missing English pattern cannot fall back to Chinese');
$patterns[] = $english;
check(strpos($html,'test-3/')!==false && strpos($html,'test-5/')===false && strpos($html,'Stale')===false,'Filtered server links');
check(substr_count($html,'class="lux-catalogue-trail"')===1 && strpos($html,'<span aria-current="page">Label caviar</span>')!==false,'Visible collection trail');
check(str_ends_with($html,'<span aria-current="page">Label caviar</span></nav></main>'), 'Trail follows category features and cards');
check(count(luxureat_catalogue_trail('en/caviar'))===3 && !luxureat_catalogue_trail('zh/product'),'Only collection and detail pages get the trail');
$trail=luxureat_catalogue_trail('en/product/test-4');
check(array_column($trail,'position')===array(1,2,3,4) && array_column($trail,'name')===array('Test Start','Latest Index','Label caviar','Fixture 4'),'Localized product hierarchy');
check(array_column($trail,'item')===array_map('luxureat_static_url',array('en','en/product','en/caviar','en/product/test-4')),'Same-language public links');
$GLOBALS['labels']['product']='';
check(array_column(luxureat_catalogue_trail('en/product/test-4'),'name')===array('Test Start','Label caviar','Fixture 4'),'Omit a cleared parent label');
unset($GLOBALS['labels']['product']);
$posts[5]->post_title='Fixture &amp; "Test"';
$nav=luxureat_catalogue_trail_html('product/test-5');
check(strpos($nav,'href="https://example.test/olive-oil/"')!==false && strpos($nav,'flavoured-syrups')===false && substr_count($nav,'<a ')===3,'Use primary membership even if secondary is listed first');
check(strpos($nav,'Fixture &amp; &quot;Test&quot;')!==false && strpos($nav,'aria-current="page"')!==false,'Escaped non-link current label');
$fields[5]['_luxureat_product_data']=json_encode(array('id'=>'test-5','category'=>'caviar'));
check(count(luxureat_catalogue_trail('product/test-5'))===3,'Do not link to an unrelated collection');
$posts[1]->post_password='protected';
check(count(luxureat_catalogue_trail('product/test-3'))===2,'Omit unavailable parent routes');
$posts[1]->post_password='';
$map=luxureat_seo_sitemap();
check(strpos($map,'<loc>https://example.test/caviar/</loc>')!==false && strpos($map,'hreflang="en" href="https://example.test/en/caviar/"')!==false,'Sitemap translations');
$posts[3]->post_status='private';
$GLOBALS['luxureat_seo_catalog']=null;
$c=luxureat_static_seo_catalog(false);
check(!isset($c['caviar']) && $c['en/caviar']['alternate']==='','Removing the last product drops the route and reciprocal hreflang');
echo "PASS localized catalogue collections and crawler discovery.\n";

function get_post_mime_type($post) { return $post->post_mime_type; }
function wp_get_original_image_url($id) { return false; }
function wp_get_attachment_url($id) { return 'https://example.test/' . $id; }
function is_wp_error($item) { return $item instanceof WP_Error; }
class WP_Error {}
$fragment = '<section class="lux-dark-photo-block"><div class="lux-dark-photo-bg" style="background-image:none"></div><h1>Test</h1><p>Summary</p></section>';
check(luxureat_collection_film_hero($fragment,'caviar','zh','Test') === $fragment, 'No film by default');
foreach ([9991=>'video/mp4',9992=>'image/jpeg'] as $id=>$mime) {
    $posts[$id] = (object) ['ID'=>$id,'post_type'=>'attachment','post_status'=>'inherit','post_password'=>'','post_mime_type'=>$mime];
}
$test_film = ['video'=>9991,'poster'=>9992,'items'=>['alpha']];
check(!luxureat_collection_film('caviar','beta') && !luxureat_collection_film('pasta','alpha'), 'Only selected products receive film');
check(luxureat_collection_film('caviar','alpha')['src'] === 'https://example.test/9991', 'Selected product uses native attachment');
foreach (['zh','en'] as $locale) {
    $with_film = luxureat_collection_film_hero($fragment,'caviar',$locale,'Test');
    check(substr_count($with_film, '<video ')===1 && strpos($with_film, '<h1>Test</h1><p>Summary</p>')!==false, 'Only add one film; keep heading and summary');
}
$test_film['show_hero'] = false;
foreach (['zh','en'] as $locale) {
    check(luxureat_collection_film_hero($fragment,'caviar',$locale,'Test') === $fragment, 'Disabled category film preserves the original hero');
}
check(luxureat_collection_film('caviar','alpha')['src'] === 'https://example.test/9991' && !luxureat_collection_film('caviar','beta'), 'Product selection is independent of the category film');
$test_film['show_hero'] = true;
check(luxureat_collection_film('caviar') !== null, 'Category film can be restored');
$posts[9991]->post_status='trash';
check(luxureat_collection_film_hero($fragment,'caviar','zh','Test') === $fragment, 'Unavailable video restores original layout');
