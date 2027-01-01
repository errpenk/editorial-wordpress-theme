<?php
define('ABSPATH', __DIR__);
require_once __DIR__ . '/../theme/image-cdn.php';
class WP_Error {}
function is_wp_error($value) { return $value instanceof WP_Error; }
function luxureat_content_body($request) {
    $product = $GLOBALS['product'] + array('quoteUrl' => luxureat_static_url($request['lang'] . '/cooperation'));
    return $GLOBALS['missing'] ?? false ? new WP_Error() : (object) array('data' => array('product' => $product));
}
function luxureat_shared_html($role, $lang) { return $role === 'product-wechat' ? '<div>Contact ' . $lang . '</div>' : ''; }
function luxureat_display_text($lang) {
    if (!empty($GLOBALS['clear_pricing'])) return array();
    return array(
        'product-overview'=>'Overview ' . $lang, 'product-overview-short'=>'Info',
        'product-label'=>'Label ' . $lang, 'product-label-short'=>'Label',
        'product-faq'=>'Answers ' . $lang, 'product-faq-short'=>'Help',
        'product-buy'=>'Order <now>', 'product-quote'=>'Current & quote', 'product-unavailable'=>'Sold out',
        'product-price-request'=>'Request ' . $lang, 'product-format'=>'Pack ' . $lang,
        'product-specifications'=>'Specifications ' . $lang, 'product-story'=>'Story ' . $lang,
        'product-spec-download'=>'Packing sheet', 'product-catalogue-download'=>'Current catalogue',
    );
}
function luxureat_static_url($path) { return 'https://example.test/' . $path . '/'; }
function esc_html($value) { return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function esc_attr($value) { return esc_html((string) $value); }
function esc_url($value) { return esc_attr($value); }
function selected($value, $current, $echo = true) { return $value === $current ? ' selected="selected"' : ''; }
function wp_json_encode($value) { return json_encode($value); }
function get_post_thumbnail_id($id) { return 7; }
function wp_get_attachment_image(...$args) { return '<img src="https://example.test/uploads/current-cover.webp" width="1000" height="1000" alt="Current title">'; }
function luxureat_origin_upload_images($value) { return $value; }
function luxureat_cms_responsive_images($value) { $GLOBALS['responsive_calls'] = ($GLOBALS['responsive_calls'] ?? 0) + 1; return $value; }
require __DIR__ . '/../theme/product-detail.php';
require __DIR__ . '/../theme/detail-view.php';
function check($ok) { if (!$ok) throw new RuntimeException('Product detail assertion failed.'); }
$styles = array('example'=>'jar','sample'=>'caviar','bag'=>'pasta');
$pack = array('id'=>'example', 'category'=>'truffle', 'image'=>'/test.webp');
check(luxureat_product_model_view($pack, $styles) === '');
$pack['bodySlots'] = array('summaryHtml'=>'<figure id="lux-product-label"><img src="/proof.webp"></figure>');
check(luxureat_product_model_view($pack, $styles) === 'jar');
check(luxureat_product_model_view($pack, array()) === '');
$pack = array('id'=>'sample', 'category'=>'caviar', 'image'=>'/cover.webp');
check(luxureat_product_model_view($pack, $styles) === '');
$pack['formats'] = array(array('id'=>'test','label'=>'Example'));
check(luxureat_product_model_view($pack, $styles) === 'caviar');
$pack['gallery'] = array('/other.webp');
check(luxureat_product_model_view($pack, $styles) === '');
$pack = array('id'=>'bag', 'category'=>'pasta', 'image'=>'/photo.webp');
check(luxureat_product_model_view($pack, $styles) === 'pasta');
$pack['image'] = '';
check(luxureat_product_model_view($pack, $styles) === '');
$GLOBALS['product'] = array('id' => 'current', 'category' => 'caviar', 'title' => 'Current title', 'desc' => 'Current summary', 'image' => 'https://example.test/uploads/current-cover.webp', 'gallery' => array('https://example.test/uploads/current-cover.webp', 'https://example.test/uploads/current-label.webp'), 'brochure' => 'https://example.test/uploads/current.pdf', 'bodySlots' => array('proseHtml' => '<h2>Current WP body 更新</h2><ul><li>Keep current text</li></ul>', 'facts' => array(array('labelHtml' => 'Nutrition', 'valueHtml' => '250 kcal; Salt &lt; 4 g', 'nutrition' => true))), 'storageImages' => array(array('src' => 'https://example.test/uploads/desktop.webp', 'mobileSrc' => 'https://example.test/uploads/phone.webp', 'thumbSrc' => 'https://example.test/uploads/thumb.webp')), 'showcaseMedia' => array(array('type' => 'video', 'ratio' => 0.5625, 'src' => 'https://example.test/uploads/current-video.mp4', 'poster' => 'https://example.test/uploads/current-poster.webp')));
$GLOBALS['product']['collectionFilm'] = array('src'=>'https://example.test/series.mp4','poster'=>'https://example.test/series.jpg');
$GLOBALS['product']['trailHtml'] = '<nav class="lux-catalogue-trail">Fixture trail</nav>';
$GLOBALS['product']['catalogOnly'] = true;
$GLOBALS['product']['cataloguePdf'] = 'https://example.test/uploads/current.pdf';
$GLOBALS['product']['storyMedia'] = array_fill(0, 2, array('type' => 'image', 'src' => 'https://example.test/uploads/story.webp', 'ratio' => 1.7));
$GLOBALS['product']['showcaseMedia'][] = array('type' => 'image', 'src' => 'https://example.test/uploads/showcase.webp', 'ratio' => 1.7);
$GLOBALS['product']['storageNotes'] = 'Current storage note';
$GLOBALS['product']['subtitle'] = 'Nome & "current"';
$GLOBALS['product']['relatedContent'] = array('title' => 'Related & current', 'links' => array(array('Current recipe & pairing', '/recipe/#current-recipe')));
$GLOBALS['product']['bodySlots']['summaryHtml'] = '<section class="lux-product-summary-table"><table><tr><th>Current summary</th><td>Authored detail</td></tr></table></section>';
$GLOBALS['product']['bodySlots']['facts'][] = array('labelHtml'=>'Source', 'valueHtml'=>'<a href="/reference/">Reference</a>');
$GLOBALS['product']['videoUrls'] = array('https://example.test/uploads/own-film.mp4');
$GLOBALS['product']['videoPosters'] = array('https://example.test/uploads/own-film.mp4' => 'https://example.test/uploads/own-film-poster.webp');
$GLOBALS['product']['brochureLabel'] = 'Current & edited brochure';
foreach (array('zh', 'en') as $lang) {
    $GLOBALS['product']['brochureGuide'] = array('label' => 'Current <Guide>', 'href' => luxureat_static_url(($lang === 'en' ? 'en/' : '') . 'blog/current-guide'));
    ob_start(); $ok = luxureat_render_product_detail($lang . '-current', $lang); $html = ob_get_clean();
    check(strpos($html, 'Current storage note') < strpos($html, 'Authored detail') && substr_count($html, 'Authored detail') === 1);
    $dom = new DOMDocument(); @$dom->loadHTML('<?xml encoding="UTF-8">' . $html);
    $dialog = new DOMXPath($dom);
    check($dialog->query('//main[@data-product-page-reader]//*[@role="dialog" or @aria-modal or @data-product-page-back or @data-product-page-dismiss or @data-product-share]')->length === 0);
    check($dialog->query('//main[@data-product-page-reader]/section[@aria-labelledby="lux-product-title"]/div[@class="lux-product-body"]/article')->length === 1);
    check($dialog->query('//main[@data-product-page-reader and @data-product-source="' . $lang . '-current"]')->length === 1);
    $hero = '//main[contains(@class,"lux-product-detail")]//section[contains(@class,"lux-product-panel")]/div[contains(@class,"lux-product-body")]/article/section[@class="lux-product-hero"]';
    check($dialog->query('//div[@class="lux-product-body"]/article/following-sibling::*[1][self::nav and @class="lux-catalogue-trail" and text()="Fixture trail" and not(following-sibling::*)]')->length === 1);
    $gallery = $hero . '/div[contains(@class,"lux-product-gallery")]';
    check($dialog->evaluate('string(' . $gallery . '//img[@data-product-main-image]/@sizes)') === '(max-width: 1023px) 100vw, 50vw');
    check($dialog->query($gallery . '//*[@data-collection-clip="https://example.test/series.mp4" and @data-cover="https://example.test/series.jpg"]')->length === 1);
    $summary = $gallery . '/following-sibling::div[@class="lux-product-summary"]';
    check($dialog->query('//button[@data-product-image-zoom and @class="lux-product-showcase-zoom"]/video')->length === 1);
    check($dialog->query('//button[@data-product-image-zoom and @class="lux-product-showcase-zoom"]/img')->length === 1);
    check($dialog->query('//nav[@class="lux-reader-article-links"]/preceding-sibling::*[1]/button[@data-product-image-zoom]/img')->length === 2);
    check(strpos($html, 'Current storage note') < strpos($html, 'story.webp'));
    check($dialog->query($gallery . '//*[@data-product-gallery]')->length === 2);
    check($dialog->query($gallery . '//*[@data-product-image-zoom]/img[@data-product-main-image]')->length === 1);
    check($dialog->query($summary . '/following-sibling::div[contains(@class,"lux-product-after-purchase")]//*[@data-product-compare]')->length === 1);
    check(str_contains($html, 'Contact ' . $lang));
    $specs = $hero . '/following-sibling::section[contains(@class,"lux-product-specs")]';
    check($dialog->query($specs . '//table')->length === 0);
    $strip = $specs . '/following-sibling::*[1][contains(@class,"lux-product-showcase-videos")]';
    check($dialog->query($strip . '/following-sibling::*[1][contains(@class,"lux-product-story")]')->length === 1);
    $items = $specs . '/dl[@aria-label]/div';
    check($dialog->query($items . '[@class="lux-product-nutrition"]/dt[text()="Nutrition"]')->length === 1);
    check($dialog->evaluate('string(' . $items . '/dd)') === '250 kcal; Salt < 4 g');
    check($dialog->query($items . '[dt[text()="Source"]]/dd/a[@href="/reference/"]')->length === 1);
    check(!str_contains($html, 'lux-reader-aside') && !str_contains($html, 'lux-reader-content'));
    check(substr_count($html, 'current-label.webp') === 1);
    check($dialog->query('//h1')->length === 1);
    check($dialog->query($summary . '/h1[@id="lux-product-title"]')->length === 1);
    check($dialog->query($summary . '/strong[contains(@class,"is-inquiry")]')->length === 1);
    check(str_contains($html, 'Request ' . $lang) && str_contains($html, 'Overview ' . $lang));
    check(str_contains($html, 'Order &lt;now&gt;') && str_contains($html, 'Current &amp; quote') && str_contains($html, 'Current catalogue'));
    check(str_contains($html, 'Story ' . $lang) && str_contains($html, 'Specifications ' . $lang));
    check($dialog->query($summary . '//*[@data-buy-soon]')->length === 1);
    check($dialog->query($summary . '/div[@class="lux-product-purchase"]/following-sibling::p[text()="Current summary"]')->length === 1);
    check($dialog->query($summary . '/div[@class="lux-product-purchase"]/following-sibling::*[1][@class="lux-product-downloads"]//a')->length === 2);
    check(str_contains($html, 'href="#lux-product-information"'));
    check($dialog->query('//section[contains(@class,"lux-product-story")]/following-sibling::*[1][@class="lux-product-summary-block"]')->length === 1);
    check(str_contains($html, 'data-product-compare="' . $lang . '-current"') && str_contains($html, 'data-compare-inline-open hidden'));
    check($ok && str_contains($html, '<h3>Current WP body 更新</h3>'));
    check(!str_contains($html, 'lux-product-subtitle'));
    check(!str_contains($html, 'href="#lux-product-label"'));
    check(str_contains($html, 'aria-label="Related &amp; current"') && str_contains($html, 'href="/recipe/#current-recipe"') && str_contains($html, 'Current recipe &amp; pairing'));
    preg_match_all('/<video[^>]*>/', $html, $videos);
    check(count($videos[0]) > 1 && str_contains(implode('', $videos[0]), 'own-film-poster.webp') && !str_contains(implode('', $videos[0]), 'current-cover.webp') && !str_contains(implode('', $videos[0]), 'controls'));
    check($GLOBALS['responsive_calls'] === ($lang === 'zh' ? 1 : 2));
    check(str_contains($html, 'class="lux-product-nutrition"') && str_contains($html, '250 kcal; Salt &lt; 4 g'));
    check(str_contains($html, 'href="https://example.test/' . ($lang === 'en' ? 'en/' : '') . 'blog/current-guide/"'));
    check(str_contains($html, 'Current &lt;Guide&gt;') && str_contains($html, 'Current &amp; edited brochure'));
    check(!str_contains($html, '/zh/blog/') && !str_contains($html, '/assets/media/'));
    foreach (array('desktop.webp', 'phone.webp', 'thumb.webp', 'current-video.mp4', 'current-poster.webp', 'current.pdf') as $file) check(str_contains($html, '/uploads/' . $file));
    check(str_contains($html, '--lux-media-ratio: 0.5625; flex-grow: 0.5625; aspect-ratio: 0.5625'));
}
foreach (array('zh', 'en') as $lang) {
    $GLOBALS['product']['catalogOnly'] = false;
    foreach (array('¥0', '$12.75 / 30 ml', 'Sale <edited>', '') as $price) {
        $GLOBALS['product']['priceText'] = $price;
        ob_start(); luxureat_render_product_detail($lang . '-current', $lang); $priced = ob_get_clean();
        check(!str_contains($priced, 'lux-product-price is-inquiry'));
        check($price === '' ? !str_contains($priced, 'class="lux-product-price"') :
            str_contains($priced, '<strong class="lux-product-price">' . esc_html($price) . '</strong>'));
    }
    $GLOBALS['product']['catalogOnly'] = true;
}
// Withdrawing the cover must leave the product and purchase controls available.
$with_media = $GLOBALS['product'];
foreach (array('zh', 'en') as $lang) {
    $GLOBALS['product'] = array_merge($with_media, array('image'=>'', 'gallery'=>array(), 'showcaseMedia'=>array(),
        'storageImages'=>array(), 'storyMedia'=>array(), 'videoUrls'=>array()));
    ob_start(); $ok = luxureat_render_product_detail($lang . '-current', $lang); $html = ob_get_clean();
    check($ok && str_contains($html, 'Current title') && str_contains($html, 'Keep current text'));
    check(!preg_match('~<img\b|<video\b|data-collection-clip|lux-product-gallery|data-product-image-zoom~', $html));
    check(str_contains($html, 'data-product-compare') && str_contains($html, 'data-product-quote') && str_contains($html, 'Contact ' . $lang));
    check(str_contains($html, 'Current storage note') && str_contains($html, 'Authored detail'));
}
$GLOBALS['product'] = $with_media;
// Image pairs belong to the gap between sections. The one-section case above stays at the end.
$saved_prose = $GLOBALS['product']['bodySlots']['proseHtml'];
foreach (array(2, 3, 5, 8) as $count) {
    $prose = '<p>Intro</p>';
    for ($i = 1; $i <= $count; $i++) $prose .= "<h2>Section $i</h2><p>Text $i</p>";
    $GLOBALS['product']['bodySlots']['proseHtml'] = $prose;
    ob_start(); luxureat_render_product_detail('en-current', 'en'); $page = ob_get_clean();
    $doc = new DOMDocument(); @$doc->loadHTML('<?xml encoding="UTF-8">' . $page);
    $xpath = new DOMXPath($doc);
    $row = '//div[@class="lux-caviar-description"]/div[contains(@class,"lux-elixir-story-videos")]';
    $split = (int) ceil($count / 2);
    check(substr_count($page, 'story.webp') === 2);
    check($xpath->query($row . '/button[@data-product-image-zoom]/img')->length === 2);
    check($xpath->evaluate('string(' . $row . '/preceding-sibling::*[1]/p)') === "Text $split");
    check($xpath->evaluate('string(' . $row . '/following-sibling::*[1]/h3)') === 'Section ' . ($split + 1));
}
$GLOBALS['product']['bodySlots']['proseHtml'] = $saved_prose;
unset($GLOBALS['product']['cataloguePdf']);
ob_start(); luxureat_render_product_detail('en-current', 'en'); $no_pdf = ob_get_clean();
check(str_contains($no_pdf, '#lux-product-information'));
$saved_summary = $GLOBALS['product']['bodySlots']['summaryHtml'];
$GLOBALS['product']['bodySlots']['summaryHtml'] .= '<figure id="lux-product-label"><img src="https://example.test/label.png" alt="测试中文标签"></figure>';
foreach (array('zh', 'en') as $lang) {
    ob_start(); luxureat_render_product_detail($lang . '-current', $lang); $with_label = ob_get_clean();
    check(str_contains($with_label, 'href="#lux-product-label"') && str_contains($with_label, 'Label ' . $lang));
    check(strpos($with_label, 'href="#lux-product-information"') < strpos($with_label, 'href="#lux-product-label"'));
    check(!str_contains($with_label, '#lux-product-faq'));
    $GLOBALS['product']['bodySlots']['faqHtml'] = '<section id="lux-product-faq"><details><summary>Test?</summary></details></section>';
    ob_start(); luxureat_render_product_detail($lang . '-current', $lang); $with_faq = ob_get_clean();
    check(str_contains($with_faq, 'Answers ' . $lang));
    check(str_contains($with_faq, 'href="#lux-product-faq"') && !str_contains($with_faq, 'lux-product-summary-rule'));
    check(strpos($with_faq, 'href="#lux-product-information"') < strpos($with_faq, 'href="#lux-product-label"'));
    check(strpos($with_faq, 'href="#lux-product-label"') < strpos($with_faq, 'href="#lux-product-faq"'));
    check(strpos($with_faq, 'Authored detail') < strpos($with_faq, 'id="lux-product-faq"'));
    $with_table = $GLOBALS['product']['bodySlots']['summaryHtml'];
    unset($GLOBALS['product']['bodySlots']['summaryHtml']);
    ob_start(); luxureat_render_product_detail($lang . '-current', $lang); $faq_only = ob_get_clean();
    check(str_contains($faq_only, 'id="lux-product-faq"') && !str_contains($faq_only, 'lux-product-summary-rule'));
    $GLOBALS['product']['bodySlots']['summaryHtml'] = $with_table;
    unset($GLOBALS['product']['bodySlots']['faqHtml']);
}
$GLOBALS['product']['bodySlots']['summaryHtml'] = $saved_summary;
$GLOBALS['product']['bodySlots']['summaryHtml'] = '';
ob_start(); luxureat_render_product_detail('en-current', 'en'); $without_summary = ob_get_clean();
check(!str_contains($without_summary, '#lux-product-information') && !str_contains($without_summary, 'lux-product-summary-rule'));
$GLOBALS['product']['bodySlots']['summaryHtml'] = $saved_summary;
// A single-size title already conveys the pack size. Keep it in the quote.
$GLOBALS['product']['title'] = "Sample · 60\u{00a0}ml";
$GLOBALS['product']['unit'] = '60 ml';
$GLOBALS['product']['eyebrow'] = 'Sample category';
ob_start(); luxureat_render_product_detail('en-current', 'en'); $size_html = ob_get_clean();
check(str_contains($size_html, '<span>Sample category</span>'));
check(str_contains($size_html, 'format=60%20ml'));
unset($GLOBALS['product']['eyebrow']);
// Quote links work in the server HTML, carry current WP identity/format, and respect unavailable products.
$GLOBALS['product']['title'] = 'Current & "quoted" product';
$GLOBALS['product']['sku'] = 'TEST<&001';
$GLOBALS['product']['unit'] = '125 g';
$GLOBALS['product']['formats'] = array(array('id'=>'small', 'label'=>'Small & 25 g', 'details'=>'Small pack'), array('id'=>'large', 'label'=>'Large 125 g', 'details'=>'Large pack'));
$GLOBALS['product']['defaultFormat'] = 'large';
$GLOBALS['product']['specificationPdf'] = 'https://example.test/uploads/current-spec.pdf';
$GLOBALS['product']['cataloguePdf'] = 'https://example.test/uploads/current.pdf';
$GLOBALS['product']['catalogueLabel'] = 'Edited & current PDF';
foreach (array('zh', 'en') as $lang) {
    ob_start(); luxureat_render_product_detail($lang . '-current', $lang); $quote_html = ob_get_clean();
    check(str_contains($quote_html, 'Edited &amp; current PDF'));
    check(str_contains($quote_html, 'Packing sheet') && str_contains($quote_html, 'Pack ' . $lang));
    $doc = new DOMDocument(); @$doc->loadHTML('<?xml encoding="UTF-8">' . $quote_html);
    $xpath = new DOMXPath($doc); $links = $xpath->query('//a[@class="lux-product-quote-link"]');
    check($links->length === 1 && str_contains($quote_html, 'data-buy-soon'));
    check($xpath->query('//*[@data-product-formats]/following-sibling::div[@class="lux-product-purchase"]/following-sibling::*[1][@class="lux-product-downloads"]/a[@download]')->length === 2);
    $link = $links->item(0);
    check($link->getAttribute('data-product-quote') === 'Current & "quoted" product · SKU: TEST<&001');
    $href = $link->getAttribute('href');
    check(str_starts_with($href, 'https://example.test/' . $lang . '/cooperation/#inquiry&product='));
    parse_str(parse_url($href, PHP_URL_FRAGMENT), $query);
    check($query['product'] === 'Current & "quoted" product · SKU: TEST<&001 · Large 125 g');
    check($query['sku'] === 'TEST<&001' && $query['format'] === 'Large 125 g');
}
$original_product = $GLOBALS['product'];
$GLOBALS['product'] = array_merge($original_product, array(
    'category'=>'packaging', 'showcaseMedia'=>array(), 'storyMedia'=>array(),
    'storageLogo'=>'/mark.png', 'brand'=>'A & B',
    'showcaseVideoUrls'=>array_fill(0, 5, '/demo.mp4'), 'showcaseVideoRatios'=>array(.56,.56,.56,.56,1.78),
    'videoUrls'=>array('/one.mp4','/two.mp4'), 'videoNotes'=>'Current video caption',
    'storageImages'=>array_fill(0, 4, array('src'=>'/sample.webp','mobileSrc'=>'/small.webp','alt'=>'Set & accessories'))
));
foreach (array('zh', 'en') as $lang) {
    ob_start(); luxureat_render_product_detail($lang . '-current', $lang); $pack_html = ob_get_clean();
    $doc = new DOMDocument(); @$doc->loadHTML('<?xml encoding="UTF-8">' . $pack_html);
    $xpath = new DOMXPath($doc);
    check($xpath->query('//a[@href="#lux-product-information"]')->length === 1);
    check($xpath->query('//*[@data-product-formats]//a[@href="#lux-product-information"]')->length === 1);
    check($xpath->query('//*[contains(@class,"lux-product-showcase-videos")]/video')->length === 5);
    check($xpath->query('//section[contains(@class,"lux-product-story")]/div[@class="lux-product-videos"]/video')->length === 2);
    $images = '//div[@class="lux-product-video-notes"]/following-sibling::*[1][contains(@class,"is-packaging")]';
    check($xpath->query($images . '/picture')->length === 4);
    check($xpath->query($images . '/img[@class="lux-product-storage-logo" and @src="/mark.png" and @alt="A & B"]')->length === 1);
    check($xpath->query($images . '/*[@data-storage-image]')->length === 4);
    check($xpath->query($images . '//button[@data-storage-index and @aria-label="Set & accessories"]')->length === 4);
}
$GLOBALS['product'] = $original_product;
$GLOBALS['product']['category'] = 'caviar';
$GLOBALS['product']['catalogueLabel'] = $GLOBALS['product']['brochureLabel'] = $GLOBALS['product']['quoteUrl'] = '';
unset($GLOBALS['product']['brochureGuide']);
ob_start(); luxureat_render_product_detail('en-current', 'en'); $cleared = ob_get_clean();
check(!str_contains($cleared, 'lux-product-storage-logo'));
check(str_contains($cleared, 'current-spec.pdf') && !str_contains($cleared, 'current.pdf') && !str_contains($cleared, 'current-guide'));
check(str_contains($cleared, 'data-buy-soon') && !str_contains($cleared, 'lux-product-quote-link'));
unset($GLOBALS['product']['quoteUrl']);
$GLOBALS['clear_pricing'] = true;
ob_start(); luxureat_render_product_detail('en-current', 'en'); $omitted = ob_get_clean();
foreach (array('data-buy-soon', 'lux-product-price', 'lux-product-purchase', 'lux-product-downloads', 'lux-product-quote-link', 'current-spec.pdf') as $token) check(!str_contains($omitted, $token));
check(str_contains($omitted, 'data-product-format') && str_contains($omitted, 'Authored detail'));
unset($GLOBALS['clear_pricing']);
unset($GLOBALS['product']['specificationPdf'], $GLOBALS['product']['cataloguePdf'], $GLOBALS['product']['quoteUrl']);
ob_start(); luxureat_render_product_detail('en-current', 'en'); $no_documents = ob_get_clean();
check(str_contains($no_documents, 'data-product-format') && !str_contains($no_documents, ' download>'));
$GLOBALS['product']['available'] = false;
ob_start(); luxureat_render_product_detail('en-current', 'en'); $unavailable = ob_get_clean();
check(str_contains($unavailable, '<button type="button" disabled>Sold out</button>') && !str_contains($unavailable, 'class="lux-product-quote-link"'));
$GLOBALS['missing'] = true;
ob_start(); $ok = luxureat_render_product_detail('en-current', 'en'); $html = ob_get_clean();
check(!$ok && str_contains($html, 'Content is temporarily unavailable.') && !str_contains($html, 'Keep current text'));
echo "PASS native product template reads current WP prose/nutrition/media roles, keeps URL language prefixes/ratios and shows explicit missing-content state.\n";

check(luxureat_product_document_suffix(array('documentLanguages' => array('cataloguePdf' => 'zh')), 'cataloguePdf', 'en') === ' (Chinese)');
check(luxureat_product_document_suffix(array('documentLanguages' => array('cataloguePdf' => 'en')), 'cataloguePdf', 'zh') === '（英文）');
check(luxureat_product_document_suffix(array('documentLanguages' => array('cataloguePdf' => 'zh')), 'cataloguePdf', 'zh') === '');
check(luxureat_product_document_suffix(array(), 'cataloguePdf', 'en') === '');

function luxureat_current_route() { return 'zh/product/fixture'; }
function luxureat_static_seo_catalog() {
    return array(luxureat_current_route() => array('cms_kind'=>$GLOBALS['kind'] ?? 'product','cms_source'=>'zh-current','lang'=>'zh'));
}
function luxureat_content_route_available($route) { return $GLOBALS['public_detail']; }
$GLOBALS['missing'] = false;
$GLOBALS['public_detail'] = true;
$GLOBALS['responsive_calls'] = 0;
function luxureat_cms_detail($source, $lang, $kind) {
    $GLOBALS['renders']++;
    echo '<article>' . esc_html($kind) . '</article>';
    return true;
}
function luxureat_first_view_image_preload($html, $product) {
    if ($product) check(str_contains($html, 'sizes="(max-width: 1023px) 140vw, 70vw" data-product-main-image'));
    else check($html === '<article>' . $GLOBALS['kind'] . '</article>');
    return '<link rel="preload" as="image">';
}
function luxureat_asset_version($file) { check(basename($file) === 'academy.js'); return 'fixture'; }
function get_template_directory_uri() { return 'https://example.test/theme'; }
function rest_url($path) { return 'https://example.test/' . $path; }
function wp_print_inline_script_tag($script) { echo '<script>' . $script . '</script>'; }

$GLOBALS['product']['mainImageSizes'] = '(max-width: 1023px) 140vw, 70vw';
ob_start(); $view = luxureat_prepare_detail('zh'); $hints = ob_get_clean();
check(str_contains($view, 'data-product-main-image') && $GLOBALS['responsive_calls'] === 1);
check($hints === '<link rel="preload" as="image">');
$GLOBALS['renders'] = 0;
foreach (array('recipe', 'news', 'blog') as $kind) {
    ob_start(); $view = luxureat_prepare_detail('zh'); $hints = ob_get_clean();
    check($view === '<article>' . $kind . '</article>');
    // Native story pages preload their lead image, never the former modal.
    check($hints === '<link rel="preload" as="image">');
}
$GLOBALS['public_detail'] = false;
foreach (array('product', 'recipe', 'news', 'blog') as $kind) {
    ob_start(); $view = luxureat_prepare_detail('zh'); $hints = ob_get_clean();
    check($hints === '' && str_contains($view, 'role="status"'));
}
check($GLOBALS['renders'] === 3 && $GLOBALS['responsive_calls'] === 1);
foreach (glob(__DIR__ . '/../theme/layouts/*/*.php') as $layout) {
    $shell = file_get_contents($layout);
    check(substr_count($shell, 'luxureat_prepare_detail(') === 1 && substr_count($shell, 'echo $lux_detail;') === 1);
    check(strpos($shell, 'luxureat_prepare_detail(') < strpos($shell, '<!-- lux:fonts:start -->'));
    check(!str_contains($shell, 'luxureat_cms_detail('));
}
echo "PASS fresh details rendered once, unavailable entries issue no hints, covers precede fonts.\n";
