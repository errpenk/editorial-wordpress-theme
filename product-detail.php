<?php
defined('ABSPATH') || exit;

function luxureat_product_document_suffix($product, $key, $lang) {
    $language = $product['documentLanguages'][$key] ?? '';
    if ($language === $lang || !in_array($language, array('zh', 'en'), true)) return '';
    return $lang === 'zh' ? '（英文）' : ' (Chinese)';
}

// The generated index only identifies the calibrated artwork layouts. All
// images, printed labels and size choices come from the current WP document.
function luxureat_product_model_view($product, $designs) {
    $id = $product['id'] ?? '';
    $kind = $designs[$id] ?? '';
    if (!$kind || empty($product['image'])) return '';
    $category = $product['category'] ?? '';
    if ($kind === 'jar') {
        return in_array($category, array('truffle', 'truffelixir'), true)
            && strpos($product['bodySlots']['summaryHtml'] ?? '', 'id="lux-product-label"') !== false ? 'jar' : '';
    }
    // A replacement gallery detail isn't a suitable texture for a bag or lid.
    if (($product['gallery'][0] ?? $product['image']) !== $product['image']) return '';
    if ($kind === 'caviar' && $category === 'caviar' && !empty($product['formats'])) return 'caviar';
    return $kind === 'pasta' && $category === 'pasta' ? 'pasta' : '';
}

// Consume the optional row only when two complete sections can surround it.
// Short or unstructured descriptions keep the original media position.
function luxureat_product_prose_html($html, &$middle_row = '') {
    if ($html === '') return '';
    $document = new DOMDocument();
    $previous = libxml_use_internal_errors(true);
    try { $document->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NONET); }
    finally { libxml_clear_errors(); libxml_use_internal_errors($previous); }
    $body = $document->getElementsByTagName('body')->item(0);
    if (!$body || !$body->getElementsByTagName('h2')->length) return $html;
    $headings = 0;
    foreach ($body->childNodes as $node) {
        if ($node->nodeName === 'h2') $headings++;
    }
    $split = (int) ceil($headings / 2);
    $result = '<div class="lux-caviar-description">';
    $section = 0;
    foreach ($body->childNodes as $node) {
        if ($node->nodeName === 'h2') {
            if ($section) $result .= '</section>';
            if ($section === $split && $middle_row !== '') {
                $result .= $middle_row;
                $middle_row = '';
            }
            $section++;
            $heading = $document->createElement('h3');
            foreach ($node->attributes as $attribute) $heading->setAttribute($attribute->name, $attribute->value);
            foreach (iterator_to_array($node->childNodes) as $child) $heading->appendChild($child->cloneNode(true));
            $result .= '<section>' . $document->saveHTML($heading);
        } else $result .= $document->saveHTML($node);
    }
    return $result . ($section ? '</section>' : '') . '</div>';
}

function luxureat_product_detail_media($items, $product, $lang, $story = false) {
    foreach ($items as $index => $media) {
        $ratio = wp_json_encode((float) $media['ratio']);
        $style = $story ? '' : '--lux-media-ratio: ' . $ratio . '; flex-grow: ' . $ratio . '; aspect-ratio: ' . $ratio;
        $label = $media['alt'] ?? ($product['title'] . ' ' . ($lang === 'zh' ? '风味示意' : 'flavour inspiration') . ' ' . ($index + 1));
        $zoom = !$story && ($product['category'] ?? '') === 'caviar';
        $wrap = $zoom || ($story && $media['type'] === 'image');
        if ($wrap) {
            echo '<button type="button" class="' . ($story ? 'lux-product-story-image' : 'lux-product-showcase-zoom') . '" data-product-image-zoom style="' . esc_attr($style) . '" aria-label="' . esc_attr(($lang === 'zh' ? '放大查看 ' : 'Enlarge ') . $label) . '">';
            $style = '';
        }
        if ($media['type'] === 'image') {
            echo '<img style="' . esc_attr($style) . '" src="' . esc_url($media['src']) . '" alt="' . esc_attr($label) . '" loading="lazy" decoding="async">';
        } else echo '<video style="' . esc_attr($style) . '" data-lux-autoplay muted loop playsinline webkit-playsinline preload="none" poster="' . esc_url($media['poster'] ?? '') . '" aria-label="' . esc_attr($label) . '"><source data-src="' . esc_url($media['src']) . '" type="' . esc_attr($product['mediaMimeTypes'][$media['src']] ?? 'video/mp4') . '"></video>';
        if ($wrap) echo '</button>';
    }
}

function luxureat_render_product_detail($id, $lang) {
    $response = luxureat_content_body(array('kind' => 'product', 'source' => $id, 'lang' => $lang));
    if (is_wp_error($response)) {
        echo '<main class="lux-article-page"><p role="status">' . esc_html($lang === 'zh' ? '内容暂时无法加载，请稍后重试。' : 'Content is temporarily unavailable. Please try again.') . '</p></main>';
        return false;
    }
    $product = $response->data['product'];
    $copy = function ($zh, $en) use ($lang) { return $lang === 'zh' ? $zh : $en; };
    $labels = luxureat_display_text($lang);
    $inquiry = !empty($product['catalogOnly']) || !empty($product['formats']);
    $price = $inquiry ? ($labels['product-price-request'] ?? '') : ($product['priceText'] ?? '');
    $available = ($product['available'] ?? true) !== false;
    $buy = $labels[$available ? 'product-buy' : 'product-unavailable'] ?? '';
    $quote = $available && !empty($product['quoteUrl']) ? ($labels['product-quote'] ?? '') : '';
    $gallery = array();
    foreach ($product['gallery'] ?? array() as $index => $src) {
        if ($src && !isset($gallery[$src])) $gallery[$src] = ($product['galleryAlts'][$index] ?? '') ?: $product['title'];
    }
    if (!$gallery && !empty($product['image'])) $gallery[$product['image']] = ($product['imageAlt'] ?? '') ?: $product['title'];
    $model = $gallery && is_file(__DIR__ . '/model-styles.php')
        ? luxureat_product_model_view($product, require __DIR__ . '/model-styles.php') : '';
    $elixir = ($product['series'] ?? '') === 'TrufflElixir';
    $jump = static function ($target, $key) use ($labels) {
        $full = $labels[$key] ?? '';
        $short = $labels[$key . '-short'] ?? '';
        if ($full === '' || $short === '') return '';
        return '<a href="#lux-product-' . esc_attr($target) . '"><span>' . esc_html($full) . '</span><span>' . esc_html($short) . '</span></a>';
    };
    $summary_link = !empty($product['bodySlots']['summaryHtml']) ? $jump('information', 'product-overview') : '';
    $format_overview = '';
    if (!empty($product['formats']) && ($product['category'] ?? '') === 'packaging') {
        $format_overview = $summary_link;
        $summary_link = '';
    }
    if (strpos($product['bodySlots']['summaryHtml'] ?? '', 'id="lux-product-label"') !== false) $summary_link .= $jump('label', 'product-label');
    if (!empty($product['bodySlots']['faqHtml'])) $summary_link .= $jump('faq', 'product-faq');
    if ($summary_link) $summary_link = '<div class="lux-product-jumps">' . $summary_link . '</div>';
    $showcase = $product['showcaseMedia'] ?? array();
    $showcase_videos = $product['showcaseVideoUrls'] ?? array();
    $story = $product['storyMedia'] ?? array();
    $story_row = '';
    if ($story) {
        ob_start();
        luxureat_product_detail_media($story, $product, $lang, true);
        $story_row = '<div class="lux-product-videos lux-elixir-story-videos">' . ob_get_clean() . '</div>';
    }
    $caviar = ($product['category'] ?? '') === 'caviar';
    $pair = $caviar && count($story) === 2 && array_column($story, 'type') === array('image', 'image');
    $prose = $pair ? luxureat_product_prose_html($product['bodySlots']['proseHtml'], $story_row)
                   : luxureat_product_prose_html($product['bodySlots']['proseHtml']);
    $storage = $product['storageImages'] ?? array();
    $storage_class = $caviar ? ' is-caviar' : (($product['category'] ?? '') === 'packaging' ? ' is-packaging' : '');
    $storage_label = static function ($media, $index) use ($product, $copy) {
        return ($media['alt'] ?? '') ?: $product['title'] . ' · ' . $copy('产品图片', 'Product image') . ' ' . ($index + 1);
    };
    $uniform_gallery = $storage && !array_filter($storage, function ($image) {
        return ($image['thumbSrc'] ?? '') !== $image['src'];
    });
    $unit = $product['unit'] ?? '';
    $quote_format = $unit;
    foreach ($product['formats'] ?? array() as $format) if ($format['id'] === $product['defaultFormat']) $quote_format = $format['label'];
    $quote_title = preg_replace('/\s+/u', ' ', $product['title']);
    $unit_suffix = ' · ' . preg_replace('/\s+/u', ' ', $unit);
    $meta = array_filter(array($product['eyebrow'] ?? '', substr($quote_title, -strlen($unit_suffix)) === $unit_suffix ? '' : $unit, $product['manufacturer'] ?? ''));
    $quote_suffix = ' · ' . preg_replace('/\s+/u', ' ', $quote_format);
    $has_format = $quote_format !== '' && substr($quote_title, -strlen($quote_suffix)) === $quote_suffix;
    $quote_sku = empty($product['sku']) ? '' : ' · SKU: ' . $product['sku'];
    // Shorten the alternate name only when the original prefill would exceed the form limit.
    if ($has_format && preg_match('/^.{121}/us', $quote_title . $quote_sku . $quote_suffix)) {
        $quote_title = preg_replace('/ \([^()]+\)(?= · )/u', '', $quote_title, 1);
    }
    $quote_product = $quote_title . $quote_sku;
    $quote_context = $quote_product . ($has_format || $quote_format === '' ? '' : $quote_suffix);
    $quote_href = $product['quoteUrl'] ?? '';
    if ($quote_href !== '') {
        $quote_href .= '#inquiry&product=' . rawurlencode($quote_context);
        if (!empty($product['sku'])) $quote_href .= '&sku=' . rawurlencode($product['sku']);
        if ($quote_format !== '') $quote_href .= '&format=' . rawurlencode($quote_format);
    }
    $documents = array();
    if (!empty($product['specificationPdf']) && !empty($labels['product-spec-download'])) $documents['specificationPdf'] = $labels['product-spec-download'];
    if (!empty($product['cataloguePdf'])) {
        $label = empty($product['specificationPdf']) ? ($labels['product-catalogue-download'] ?? '') : ($product['catalogueLabel'] ?? '');
        if ($label !== '') $documents['cataloguePdf'] = $label;
    }
    ob_start();
    ?>
    <main class="lux-product-detail" data-product-page-reader data-product-source="<?php echo esc_attr($id); ?>">
    <section class="lux-product-panel" aria-labelledby="lux-product-title">
    <div class="lux-product-body">
    <article>
    <section class="lux-product-hero">
    <?php if ($gallery): ?>
    <div class="lux-product-gallery<?php echo $elixir ? ' is-elixir' : (($product['category'] ?? '') === 'caviar' ? ' is-caviar' : ''); ?>"<?php if ($model): ?> data-lux-model="<?php echo esc_attr($model); ?>"<?php endif; ?>>
        <?php if (!empty($product['collectionFilm'])): ?>
        <span hidden data-collection-clip="<?php echo esc_url($product['collectionFilm']['src']); ?>" data-cover="<?php echo esc_url($product['collectionFilm']['poster']); ?>"></span>
        <?php endif; ?>
        <div class="lux-product-thumbs" aria-label="<?php echo esc_attr($copy('产品图片', 'Product images')); ?>">
            <?php foreach (array_keys($gallery) as $index => $src): ?>
            <button type="button" class="lux-product-thumb<?php if (!$index) echo ' is-active'; ?>" data-product-gallery="<?php echo $index; ?>" aria-label="<?php echo esc_attr($product['title'] . ' ' . ($index + 1)); ?>">
                <img loading="lazy" decoding="async" sizes="90px" src="<?php echo esc_url($src); ?>" alt="<?php echo esc_attr($gallery[$src]); ?>">
            </button>
            <?php endforeach; ?>
        </div>
        <button type="button" class="lux-product-image" data-product-image-zoom aria-label="<?php echo esc_attr($copy('放大查看：', 'Enlarge: ') . $product['title']); ?>">
            <img loading="eager" fetchpriority="high" decoding="async" sizes="<?php echo esc_attr($product['mainImageSizes'] ?? '(max-width: 1023px) 100vw, 50vw'); ?>" data-product-main-image src="<?php echo esc_url(array_key_first($gallery)); ?>" alt="<?php echo esc_attr(reset($gallery)); ?>">
        </button>
    </div>
    <?php endif; ?>
    <div class="lux-product-summary">
    <?php if ($meta): ?><span><?php echo esc_html(implode(' · ', $meta)); ?></span><?php endif; ?>
    <h1 id="lux-product-title"><?php echo preg_replace('~\d+(?:[.,]\d+)?[\s\x{a0}]*(?:kg|g|ml)\b~iu', '<span class="lux-quantity">$0</span>', esc_html($product['title'])); ?></h1>
    <?php if ($price !== ''): ?><strong class="lux-product-price<?php if ($inquiry) echo ' is-inquiry'; ?>"><?php echo esc_html($price); ?></strong><?php endif; ?>
    <?php if (!empty($product['formats'])): ?><div class="lux-product-formats" data-product-formats><label><?php echo esc_html($labels['product-format'] ?? ''); ?><select data-product-format<?php if (empty($labels['product-format'])): ?> aria-label="<?php echo esc_attr($copy('选择包装规格', 'Choose a packaging format')); ?>"<?php endif; ?>><?php foreach ($product['formats'] as $format): ?><option value="<?php echo esc_attr($format['id']); ?>" data-details="<?php echo esc_attr($format['details']); ?>"<?php echo selected($format['id'], $product['defaultFormat'], false); ?>><?php echo esc_html($format['label']); ?></option><?php endforeach; ?></select></label><p data-format-details><?php foreach ($product['formats'] as $format) if ($format['id'] === $product['defaultFormat']) echo esc_html($format['details']); ?></p>
        <?php if ($format_overview): ?><div class="lux-product-jumps lux-format-overview"><?php echo $format_overview; ?></div><?php endif; ?>
    </div><?php endif; ?>
    <?php if ($buy !== '' || $quote !== ''): ?>
    <div class="lux-product-purchase">
        <?php if ($buy !== ''): ?>
            <button type="button" <?php echo $available ? 'class="lux-product-buy-link" data-buy-soon' : 'disabled'; ?>><?php echo esc_html($buy); ?></button>
        <?php endif; ?>
        <?php if ($quote !== ''): ?>
            <a class="lux-product-quote-link" data-quote-location="product_page" data-product-quote="<?php echo esc_attr($quote_product); ?>" href="<?php echo esc_url($quote_href); ?>"><?php echo esc_html($quote); ?></a>
        <?php endif; ?>
    </div>
    <?php endif; ?>
    <?php if ($documents || $summary_link): ?>
        <nav class="lux-product-downloads">
            <?php foreach ($documents as $key => $label): ?>
                <a href="<?php echo esc_url($product[$key]); ?>" download><?php echo esc_html($label . luxureat_product_document_suffix($product, $key, $lang)); ?></a>
            <?php endforeach; ?>
            <?php echo $summary_link; ?>
        </nav>
    <?php endif; ?>
    <?php if (!empty($product['desc'])): ?><p><?php echo esc_html($product['desc']); ?></p><?php endif; ?>
    </div>
    <div class="lux-product-summary lux-product-after-purchase">
    <?php if (!empty($product['bodySlots']['summaryHtml'])): ?><div class="lux-product-compare-action"><button type="button" class="lux-compare-toggle" data-product-compare="<?php echo esc_attr($id); ?>" aria-pressed="false"><?php echo esc_html($copy('加入对比', 'Add to Compare')); ?></button><button type="button" class="lux-compare-toggle" data-compare-open data-compare-inline-open hidden><?php echo esc_html($copy('查看', 'View')); ?></button></div><?php endif; ?>
    <?php echo luxureat_shared_html('product-wechat', $lang); ?>
    </div>
    </section>
    <?php if ($product['bodySlots']['facts']): ?>
    <section class="lux-product-specs">
        <dl<?php if (!empty($labels['product-specifications'])): ?> aria-label="<?php echo esc_attr($labels['product-specifications']); ?>"<?php endif; ?>>
        <?php foreach ($product['bodySlots']['facts'] as $fact): ?>
            <div<?php if (!empty($fact['nutrition'])) echo ' class="lux-product-nutrition"'; ?>>
                <dt><?php echo $fact['labelHtml']; ?></dt>
                <dd><?php echo $fact['valueHtml']; ?></dd>
            </div>
        <?php endforeach; ?>
        </dl>
    </section>
    <?php endif; ?>
    <?php if ($showcase || $showcase_videos): ?><div class="lux-product-showcase-videos<?php echo count($showcase ?: $showcase_videos) === 5 ? ' has-five' : ''; echo $showcase ? ' is-mixed-media' : (($product['showcaseLayout'] ?? '') === 'portrait' ? ' is-portrait' : ''); ?>" aria-label="<?php echo esc_attr($copy('产品影像', 'Product media')); ?>"><?php if ($showcase) luxureat_product_detail_media($showcase, $product, $lang); else foreach ($showcase_videos as $index => $src): $ratio = wp_json_encode((float) $product['showcaseVideoRatios'][$index]); ?><video style="--lux-media-ratio: <?php echo $ratio; ?>; flex-grow: <?php echo $ratio; ?>; aspect-ratio: <?php echo $ratio; ?>" data-lux-autoplay muted loop playsinline webkit-playsinline preload="none" poster="<?php echo esc_url($product['videoPosters'][$src] ?? ''); ?>" aria-label="<?php echo esc_attr($product['title'] . ' ' . $copy('视频', 'video') . ' ' . ($index + 1)); ?>"><source data-src="<?php echo esc_url($src); ?>" type="<?php echo esc_attr($product['mediaMimeTypes'][$src] ?? 'video/mp4'); ?>"></video><?php endforeach; ?></div><?php endif; ?>
    <section class="lux-product-story<?php if ($uniform_gallery) echo ' has-uniform-gallery'; ?>"><?php if (!empty($labels['product-story'])): ?><h2><?php echo esc_html($labels['product-story']); ?></h2><?php endif; ?><?php echo $prose; ?>
    <?php if (!$caviar) echo $story_row; ?>
    <?php if (!empty($product['videoUrls'])): ?><div class="lux-product-videos" aria-label="<?php echo esc_attr($copy('产品视频', 'Product videos')); ?>"><?php foreach ($product['videoUrls'] as $index => $src): ?><video data-lux-autoplay muted loop playsinline webkit-playsinline preload="none" poster="<?php echo esc_url($product['videoPosters'][$src] ?? ''); ?>" aria-label="<?php echo esc_attr($product['title'] . ' ' . $copy('视频', 'video') . ' ' . ($index + 1)); ?>"><source data-src="<?php echo esc_url($src); ?>" type="<?php echo esc_attr($product['mediaMimeTypes'][$src] ?? 'video/mp4'); ?>"></video><?php endforeach; ?></div><?php endif; ?>
    <?php if (!empty($product['videoNotes'])): ?><div class="lux-product-video-notes"><?php foreach (preg_split('/\n\s*\n/', $product['videoNotes']) as $paragraph): ?><p><?php echo esc_html($paragraph); ?></p><?php endforeach; ?></div><?php endif; ?>
    <?php if ($storage): ?><div class="lux-product-storage-gallery<?php echo $storage_class; echo in_array('video', array_column($storage, 'type'), true) ? ' has-videos' : ''; ?>" style="--lux-storage-count: <?php echo count($storage); ?>"><?php foreach ($storage as $index => $media): ?><?php if (($media['type'] ?? '') === 'video'): ?><div data-storage-image="<?php echo (int) $index; ?>" class="<?php echo $index === 0 ? 'is-active' : ''; ?>"><video data-lux-autoplay muted loop playsinline webkit-playsinline preload="none" poster="<?php echo esc_url($media['poster']); ?>" aria-label="<?php echo esc_attr($product['title'] . ' ' . ($index + 1)); ?>"><source data-src="<?php echo esc_url($media['src']); ?>" type="<?php echo esc_attr($product['mediaMimeTypes'][$media['src']] ?? 'video/mp4'); ?>"></video></div><?php else: ?><picture data-storage-image="<?php echo (int) $index; ?>" class="<?php echo $index === 0 ? 'is-active' : ''; ?>"><source media="(max-width: 720px)" srcset="<?php echo esc_url($media['mobileSrc']); ?>"><img width="1200" height="675" loading="lazy" decoding="async" src="<?php echo esc_url($media['src']); ?>" alt="<?php echo esc_attr($storage_label($media, $index)); ?>"></picture><?php endif; ?><?php endforeach; ?>
    <?php if (!empty($product['storageLogo'])): ?><img class="lux-product-storage-logo" sizes="auto, min(44vw, 423px)" loading="lazy" decoding="async" src="<?php echo esc_url($product['storageLogo']); ?>" alt="<?php echo esc_attr($product['brand'] ?? ''); ?>"><?php endif; ?>
    <div class="lux-product-storage-thumbs"><?php foreach ($storage as $index => $media): ?><button type="button" data-storage-index="<?php echo (int) $index; ?>" aria-pressed="<?php echo $index === 0 ? 'true' : 'false'; ?>" aria-label="<?php echo esc_attr($storage_label($media, $index)); ?>"><img width="120" height="120" sizes="230px" loading="lazy" decoding="async" src="<?php echo esc_url($media['poster'] ?? $media['thumbSrc'] ?? $media['mobileSrc']); ?>" alt=""></button><?php endforeach; ?></div></div><?php endif; ?>
    <?php if (!empty($product['storageNotes'])): ?><div class="lux-product-storage-notes"><?php foreach (preg_split('/\n\s*\n/', $product['storageNotes']) as $paragraph): ?><p><?php echo esc_html($paragraph); ?></p><?php endforeach; ?></div><?php endif; ?>
    <?php if ($caviar) echo $story_row; ?>
    <?php if (!empty($product['brochure']) && (!empty($product['brochureGuide']) || !empty($product['brochureLabel']))): ?>
        <nav class="lux-reader-article-links">
            <?php if (!empty($product['brochureGuide'])): ?>
                <a class="lux-recipe-product-link" href="<?php echo esc_url($product['brochureGuide']['href']); ?>"><?php echo esc_html($product['brochureGuide']['label']); ?><svg class="lux-lucide" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a>
            <?php endif; ?>
            <?php if (!empty($product['brochureLabel'])): ?>
                <a class="lux-recipe-product-link" href="<?php echo esc_url($product['brochure']); ?>" target="_blank" rel="noopener"><?php echo esc_html($product['brochureLabel'] . luxureat_product_document_suffix($product, 'brochure', $lang)); ?><svg class="lux-lucide" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a>
            <?php endif; ?>
        </nav>
    <?php endif; ?>
    <?php if (!empty($product['relatedContent']['links'])): ?><nav class="lux-reader-article-links" aria-label="<?php echo esc_attr($product['relatedContent']['title'] ?? $copy('相关食谱与知识', 'Related recipes and knowledge')); ?>"><?php foreach ($product['relatedContent']['links'] as $link): ?><a class="lux-recipe-product-link" href="<?php echo esc_url($link[1]); ?>"><?php echo esc_html($link[0]); ?> ↗</a><?php endforeach; ?></nav><?php endif; ?>
    <?php if (!empty($product['relatedLinks'])): ?><nav class="lux-reader-article-links"><?php foreach ($product['relatedLinks'] as $link): ?><a class="lux-recipe-product-link" href="<?php echo esc_url($link['href']); ?>"><?php echo esc_html($link['label']); ?> ↗</a><?php endforeach; ?></nav><?php endif; ?>
    </section>
    <?php foreach (array('summaryHtml', 'faqHtml') as $slot): ?>
    <?php if (!empty($product['bodySlots'][$slot])): ?>
    <section class="lux-product-summary-block"><?php echo $product['bodySlots'][$slot]; ?></section>
    <?php endif; ?>
    <?php endforeach; ?>
    </article>
    <?php echo $product['trailHtml']; ?>
    </div></section></main>
    <?php
    echo luxureat_cms_responsive_images(ob_get_clean());
    return true;
}
