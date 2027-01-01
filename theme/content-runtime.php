<?php
if (!defined('ABSPATH')) exit;

// Only reuse lookups during this PHP request. A deleted identity may no longer
// be visible to the content checks below, so invalidate before inspecting it.
function luxureat_reset_render_indexes() {
    unset($GLOBALS['luxureat_migration_page_index'], $GLOBALS['luxureat_shared_index']);
}
add_action('switch_blog', 'luxureat_reset_render_indexes');
add_action('deleted_post', 'luxureat_reset_render_indexes');

function luxureat_content_changed($id, $changed_key = null) {
    luxureat_reset_render_indexes();
    $post = get_post($id);
    if (!$post || $post->post_type === 'revision') return;
    // Shared blocks render on multiple cached pages. Include removal of their
    // role itself, when the old mapping is no longer available for lookup.
    $shared = $post->post_type === 'wp_block' &&
        ($changed_key === '_luxureat_shared_role' || get_post_meta($id, '_luxureat_shared_role', true));
    if (!$shared && $post->post_type !== 'attachment' && !get_post_meta($id, '_luxureat_kind', true) && !get_post_meta($id, '_luxureat_migration_route', true)) return;
    $GLOBALS['luxureat_seo_catalog'] = null;
    $GLOBALS['luxureat_cms_posts'] = array();
    unset($GLOBALS['luxureat_catalog_terms']);
    static $queued = false;
    if ($queued) return;
    $queued = true;
    // Shared cards, custom routes and search must refresh after the complete editor request.
    if (function_exists('luxureat_queue_root_metadata')) luxureat_queue_root_metadata();
    add_action('shutdown', function () {
        if (function_exists('wp_cache_clear_cache')) wp_cache_clear_cache();
    });
}
add_action('clean_post_cache', 'luxureat_content_changed');
add_action('before_delete_post', 'luxureat_content_changed');
foreach (array('added_post_meta', 'updated_post_meta', 'deleted_post_meta') as $hook) {
    add_action($hook, function ($meta_id, $id, $key) {
        if (!in_array($key, array('_edit_lock', '_edit_last'), true)) luxureat_content_changed($id, $key);
    }, 10, 3);
}

function luxureat_content_route_available($route) {
    $catalog = luxureat_static_seo_catalog(false);
    if (!isset($catalog[$route])) return false;
    $meta = $catalog[$route];
    if (($meta['cms_kind'] ?? '') === 'page') {
        $source = $meta['cms_source']; $pages = luxureat_migration_pages(); $page = $pages[$source] ?? null;
        return $page && $page->post_status === 'publish' && ($page->post_password ?? '') === '' && strpos($page->post_content, '<?') === false && in_array($source, (array) get_option('luxureat_migration_enabled', array()), true);
    }
    if (!in_array($meta['cms_kind'] ?? '', array('blog', 'news', 'product', 'recipe'), true)) return true;
    $post = luxureat_cms_post($meta['cms_source'], $meta['lang'], $meta['cms_kind']);
    return $post && $post->post_status === 'publish' && $post->post_password === '' && ($meta['cms_kind'] !== 'recipe' || !is_wp_error(luxureat_validated_recipe_data($post))) && ($meta['cms_kind'] !== 'product' || (class_exists('DOMDocument') && luxureat_validated_product_data($post)));
}

function luxureat_blog_metadata($post) {
    $data = json_decode(get_post_meta($post->ID, '_luxureat_blog_data', true), true);
    if (!is_array($data)) return array();
    return array_intersect_key($data, array_flip(array('lang', 'slug', 'topic', 'topicLabel', 'additionalSeries', 'artClass', 'eyebrow', 'meta', 'archive', 'asideSummary', 'relatedSlugs', 'related', 'column', 'wideCover', 'keyword', 'sourceOrder', 'coverAlt', 'coverCaption')));
}

function luxureat_blog_editor_fields() {
    return array('eyebrow' => '栏目眉题', 'column' => '栏目', 'archive' => '系列', 'topic' => '专题标识', 'topicLabel' => '专题名称', 'additionalSeries' => '兼属推荐系列（专题标识）', 'meta' => '辅助说明', 'asideSummary' => '侧栏摘要', 'keyword' => '关键词', 'coverAlt' => '当前文章的封面替代文字', 'coverCaption' => '当前文章的封面图注');
}

add_action('add_meta_boxes_post', function ($post) {
    if (get_post_meta($post->ID, '_luxureat_kind', true) !== 'blog') return;
    add_meta_box('luxureat-blog-presentation', 'LuxurEat 博客展示', function ($post) {
        $data = luxureat_blog_metadata($post);
        wp_nonce_field('luxureat-blog-editor', 'luxureat_blog_nonce');
        echo '<input type="hidden" name="luxureat_blog[version]" value="' . esc_attr(hash('sha256', get_post_meta($post->ID, '_luxureat_blog_data', true))) . '">';
        echo '<p>标题、摘要、正文和特色图片使用 WordPress 原有编辑栏。以下字段对应现有页面插槽。</p>';
        foreach (luxureat_blog_editor_fields() as $key => $label) {
            echo '<p><label for="lux-blog-' . esc_attr($key) . '">' . esc_html($label) . '</label><br><input class="widefat" id="lux-blog-' . esc_attr($key) . '" name="luxureat_blog[' . esc_attr($key) . ']" value="' . esc_attr($data[$key] ?? '') . '"></p>';
        }
        echo '<p><label for="lux-blog-related">相关阅读来源 ID（同语种，以逗号分隔）</label><br><textarea class="widefat" id="lux-blog-related" name="luxureat_blog[related]">' . esc_textarea(implode(', ', $data['related'] ?? array())) . '</textarea></p>';
        echo '<p><label for="lux-blog-order">排列顺序（数字越小越靠前；相同时按日期）</label><br><input id="lux-blog-order" type="number" name="menu_order" value="' . (int) $post->menu_order . '"></p>';
        echo '<p>语言：' . esc_html(get_post_meta($post->ID, '_luxureat_lang', true)) . '；来源 ID：' . esc_html(get_post_meta($post->ID, '_luxureat_source_id', true)) . '。保留这些关联及现有公开地址。</p>';
    }, 'post', 'normal');
});

function luxureat_blog_editor_data($post, $input) {
    if (!is_array($input)) return new WP_Error('luxureat_blog_fields', 'Invalid blog fields.');
    $data = json_decode(get_post_meta($post->ID, '_luxureat_blog_data', true), true);
    if (!is_array($data)) $data = array();
    foreach (luxureat_blog_editor_fields() as $key => $label) {
        if (!array_key_exists($key, $input)) continue;
        if (!is_string($input[$key])) return new WP_Error('luxureat_blog_fields', 'Invalid blog field.');
        if ($input[$key] === '' && !isset($data[$key]) && in_array($key, ['coverAlt', 'coverCaption'], true)) continue;
        $data[$key] = sanitize_text_field($input[$key]);
    }
    if (array_key_exists('related', $input)) {
        if (!is_string($input['related'])) return new WP_Error('luxureat_blog_fields', 'Invalid related IDs.');
        $ids = preg_split('/[\s,，]+/u', trim($input['related']), -1, PREG_SPLIT_NO_EMPTY);
        $lang = get_post_meta($post->ID, '_luxureat_lang', true);
        foreach ($ids as $id) if (!preg_match('/^' . preg_quote($lang, '/') . '-academy-[a-z0-9-]+$/', $id)) return new WP_Error('luxureat_blog_fields', 'Related IDs must use the same language.');
        $data['related'] = array_values(array_unique($ids));
    }
    return $data;
}

add_action('save_post_post', function ($id, $post) {
    if (get_post_meta($id, '_luxureat_kind', true) !== 'blog' || wp_is_post_revision($id) || wp_is_post_autosave($id) || !current_user_can('edit_post', $id)) return;
    $nonce = $_POST['luxureat_blog_nonce'] ?? '';
    if (!is_string($nonce) || !wp_verify_nonce(wp_unslash($nonce), 'luxureat-blog-editor') || !isset($_POST['luxureat_blog'])) return;
    $input = wp_unslash($_POST['luxureat_blog']);
    $before = get_post_meta($id, '_luxureat_blog_data', true);
    $valid = is_array($input) && is_string($input['version'] ?? null) && hash_equals(hash('sha256', $before), $input['version']);
    $data = $valid ? luxureat_blog_editor_data($post, $input) : new WP_Error('luxureat_blog_changed', 'Content changed while editing.');
    if (!is_wp_error($data)) {
        $after = wp_json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($after === $before || update_post_meta($id, '_luxureat_blog_data', wp_slash($after), $before)) {
            return;
        }
    }
    add_filter('redirect_post_location', function ($url) { return add_query_arg('luxureat_blog_error', '1', $url); });
}, 10, 2);

add_action('admin_notices', function () {
    if (($_GET['luxureat_blog_error'] ?? '') === '1') echo '<div class="notice notice-error"><p>博客展示字段未保存：请检查同语种相关阅读来源 ID 和输入内容。也可能已被另一窗口修改；原有展示字段已保留，请重新载入后再编辑。</p></div>';
});

// Warm only the attachment objects and metadata needed by this language's cards.
// Rendering still uses the normal WordPress thumbnail functions and filters.
function luxureat_card_posts($kind, $language) {
    $posts = luxureat_cms_posts($kind);
    if (!function_exists('_prime_post_caches')) return $posts;
    $ids = array();
    foreach ($posts as $post) {
        if ($post->post_status !== 'publish' || $post->post_password !== '' || get_post_meta($post->ID, '_luxureat_lang', true) !== $language) continue;
        $id = (int) get_post_meta($post->ID, '_thumbnail_id', true);
        if ($id > 0) $ids[$id] = $id;
    }
    if (count($ids) > 1) _prime_post_caches(array_values($ids), false, true);
    return $posts;
}

// Product cutouts can extend beyond their card. Other lists keep their
// smaller budget. Only offer renditions actually reported by WordPress.
function luxureat_card_srcset($post_id, $max_width = 768) {
    $id = get_post_thumbnail_id($post_id);
    if (!$id) return '';
    $srcset = luxureat_origin_upload_images(wp_get_attachment_image_srcset($id, 'full') ?: '');
    $cards = array_filter(explode(', ', $srcset), function ($candidate) use ($max_width) {
        return preg_match('/\s(\d+)w$/', $candidate, $width) && (int) $width[1] <= $max_width;
    });
    return count($cards) > 1 ? luxureat_image_candidates(implode(', ', $cards)) : '';
}

function luxureat_academy_data($language) {
    $rows = array();
    $published = luxureat_card_posts('blog', $language);
    // Paired posts were sometimes imported hours apart. Sort the rail by the same
    // publication timestamp in both languages without changing either post date.
    $dates = array();
    $urls = array();
    foreach ($published as $post) {
        $url = luxureat_native_post_url($post);
        if ($url === '') continue;
        $slug = luxureat_blog_metadata($post)['slug'] ?? '';
        if (!$slug) continue;
        $urls[$post->ID] = $url;
        $date = get_the_date('Y-m-d H:i:s', $post);
        if (!isset($dates[$slug]) || $date < $dates[$slug]) $dates[$slug] = $date;
    }
    foreach ($published as $post) {
        if (!isset($urls[$post->ID])) continue;
        if (get_post_meta($post->ID, '_luxureat_lang', true) !== $language) continue;
        $data = luxureat_blog_metadata($post);
        $data['url'] = $urls[$post->ID];
        $data['title'] = html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $data['intro'] = html_entity_decode(get_the_excerpt($post), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $data['image'] = luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium_large') ?: '');
        $data['imageSrcset'] = luxureat_card_srcset($post->ID);
        $data['imageAlt'] = $data['coverAlt'] ?? (string) get_post_meta(get_post_thumbnail_id($post->ID), '_wp_attachment_image_alt', true);
        $data['date'] = get_the_date('Y-m-d H:i:s', $post);
        $data['seriesDate'] = $dates[$data['slug']] ?? $data['date'];
        $data['lang'] = $language;
        $rows[] = array('post' => $post, 'data' => $data);
    }
    usort($rows, function ($a, $b) {
        return ((int) $a['post']->menu_order <=> (int) $b['post']->menu_order)
            ?: strcmp($b['data']['date'], $a['data']['date'])
            ?: (($a['data']['sourceOrder'] ?? PHP_INT_MAX) <=> ($b['data']['sourceOrder'] ?? PHP_INT_MAX));
    });
    $articles = array(); $order = array();
    foreach ($rows as $row) {
        $id = get_post_meta($row['post']->ID, '_luxureat_source_id', true);
        $articles[$id] = $row['data'];
        $order[] = $row['data']['slug'];
    }
    return array('ordered' => true, 'order' => $order, 'articles' => (object) $articles);
}

require_once __DIR__ . '/gallery-runtime.php';

function luxureat_news_date($post, $language) {
    if ($language === 'zh') return get_the_date('Y年n月j日', $post);
    // Keep the publication day in the site timezone without translating English months into the site locale.
    $date = get_post_datetime($post);
    return $date ? $date->format('F j, Y') : get_the_date('Y-m-d', $post);
}

function luxureat_news_data($language) {
    $rows = array();
    foreach (luxureat_card_posts('news', $language) as $post) {
        if ($post->post_status !== 'publish' || $post->post_password !== '' || get_post_meta($post->ID, '_luxureat_lang', true) !== $language) continue;
        $data = json_decode(get_post_meta($post->ID, '_luxureat_news_data', true), true);
        if (!is_array($data)) continue;
        $copy = array(
            'title' => html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'intro' => html_entity_decode($data['displayIntro'] ?? get_the_excerpt($post), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
            'date' => $data['displayDate'] ?? luxureat_news_date($post, $language),
            'category' => get_post_meta($post->ID, '_luxureat_news_category', true),
            'author' => $data['author'] ?? '', 'source' => $data['source'] ?? '', 'sourceUrl' => $data['sourceUrl'] ?? '',
        );
        $rows[] = array('post' => $post, 'data' => array(
            'id' => get_post_meta($post->ID, '_luxureat_source_id', true),
            'url' => luxureat_native_post_url($post),
            'date' => get_the_date('Y-m-d', $post),
            'cardImage' => luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium_large') ?: ''),
            'imageSrcset' => luxureat_card_srcset($post->ID),
            'imageAlt' => (string) get_post_meta(get_post_thumbnail_id($post->ID), '_wp_attachment_image_alt', true),
            'eventId' => $data['eventId'] ?? '', 'relatedNewsId' => $data['relatedNewsId'] ?? '',
            $language => $copy,
        ), 'sourceOrder' => $data['sourceOrder'] ?? PHP_INT_MAX);
    }
    usort($rows, function ($a, $b) {
        return ((int) $a['post']->menu_order <=> (int) $b['post']->menu_order) ?: strcmp($b['data']['date'], $a['data']['date']) ?: ($a['sourceOrder'] <=> $b['sourceOrder']);
    });
    return array_column($rows, 'data');
}

add_action('add_meta_boxes_post', function ($post) {
    if (get_post_meta($post->ID, '_luxureat_kind', true) !== 'news') return;
    add_meta_box('luxureat-news-presentation', 'LuxurEat 新闻展示', function ($post) {
        $data = json_decode(get_post_meta($post->ID, '_luxureat_news_data', true), true);
        if (!is_array($data)) $data = array();
        wp_nonce_field('luxureat-news-editor', 'luxureat_news_nonce');
        echo '<input type="hidden" name="luxureat_news[version]" value="' . esc_attr(hash('sha256', get_post_meta($post->ID, '_luxureat_news_data', true) . '\0' . get_post_meta($post->ID, '_luxureat_news_category', true))) . '">';
        echo '<p>标题、摘要、正文、特色图片、日期和 Yoast 使用原有编辑栏。独立展示摘要用于保留历史卡片与弹层中不同于文章摘要的文字。</p>';
        $data['category'] = get_post_meta($post->ID, '_luxureat_news_category', true);
        foreach (array('author' => '作者署名', 'category' => '展示分类', 'source' => '来源名称', 'sourceUrl' => '来源链接', 'eventId' => '关联活动来源 ID', 'relatedNewsId' => '相关阅读来源 ID', 'displayDate' => '独立显示日期（留空跟随文章发布日期）') as $key => $label) {
            echo '<p><label>' . esc_html($label) . '<br><input class="widefat" name="luxureat_news[' . esc_attr($key) . ']" value="' . esc_attr($data[$key] ?? '') . '"></label></p>';
        }
        echo '<p><label><input type="checkbox" name="luxureat_news[separateIntro]" value="1" ' . checked(array_key_exists('displayIntro', $data), true, false) . '>使用独立展示摘要（不勾选时跟随文章摘要）</label><br><textarea class="widefat" rows="4" name="luxureat_news[displayIntro]">' . esc_textarea($data['displayIntro'] ?? '') . '</textarea></p>';
        echo '<p><label>排列顺序（数字越小越靠前；相同时按日期）<br><input type="number" name="menu_order" value="' . (int) $post->menu_order . '"></label></p>';
    }, 'post', 'normal');
});

function luxureat_news_editor_data($post, $input) {
    if (!is_array($input)) return new WP_Error('luxureat_news_fields', 'Invalid news fields.');
    $data = json_decode(get_post_meta($post->ID, '_luxureat_news_data', true), true);
    if (!is_array($data)) $data = array();
    foreach (array('author', 'source', 'sourceUrl', 'eventId', 'relatedNewsId', 'displayIntro', 'displayDate') as $key) {
        if (!array_key_exists($key, $input)) continue;
        if (!is_string($input[$key])) return new WP_Error('luxureat_news_fields', 'Invalid news field.');
        $value = $key === 'displayIntro' ? sanitize_textarea_field($input[$key]) : sanitize_text_field($input[$key]);
        if (in_array($key, array('eventId', 'relatedNewsId'), true) && $value !== '' && !preg_match('/^[a-z0-9-]+$/', $value)) return new WP_Error('luxureat_news_fields', 'Invalid related ID.');
        if ($key === 'sourceUrl' && $value !== '') {
            $value = esc_url_raw($value, array('http', 'https'));
            if ($value === '') return new WP_Error('luxureat_news_fields', 'Invalid source URL.');
        }
        $data[$key] = $value;
    }
    if (isset($input['displayDate']) && $data['displayDate'] === '') unset($data['displayDate']);
    if (empty($input['separateIntro'])) unset($data['displayIntro']);
    if (isset($input['category']) && !is_string($input['category'])) return new WP_Error('luxureat_news_fields', 'Invalid category.');
    return $data;
}

add_action('save_post_post', function ($id, $post) {
    if (get_post_meta($id, '_luxureat_kind', true) !== 'news' || wp_is_post_revision($id) || wp_is_post_autosave($id) || !current_user_can('edit_post', $id)) return;
    $nonce = $_POST['luxureat_news_nonce'] ?? '';
    if (!is_string($nonce) || !wp_verify_nonce(wp_unslash($nonce), 'luxureat-news-editor') || !isset($_POST['luxureat_news'])) return;
    $input = wp_unslash($_POST['luxureat_news']);
    $before = get_post_meta($id, '_luxureat_news_data', true);
    $category = get_post_meta($id, '_luxureat_news_category', true);
    $valid = is_array($input) && is_string($input['version'] ?? null) && hash_equals(hash('sha256', $before . '\0' . $category), $input['version']);
    $data = $valid ? luxureat_news_editor_data($post, $input) : new WP_Error('luxureat_news_changed', 'Content changed while editing.');
    if (!is_wp_error($data)) {
        // Category-only edits also need the nonempty JSON compare-and-save gate.
        if (isset($input['category']) && sanitize_text_field($input['category']) !== $category) $data['categoryVersion'] = wp_generate_uuid4();
        $after = wp_json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($after === $before || update_post_meta($id, '_luxureat_news_data', wp_slash($after), $before)) {
            if (!isset($input['category'])) return;
            $next_category = sanitize_text_field($input['category']);
            if ($next_category === $category || update_post_meta($id, '_luxureat_news_category', $next_category, $category)) return;
        }
    }
    add_filter('redirect_post_location', function ($url) { return add_query_arg('luxureat_news_error', '1', $url); });
}, 10, 2);

add_action('admin_notices', function () {
    if (($_GET['luxureat_news_error'] ?? '') === '1') echo '<div class="notice notice-error"><p>新闻展示字段未保存：请检查来源链接和关联 ID。也可能已被另一窗口修改；原有展示字段已保留，请重新载入后再编辑。</p></div>';
});

// Resolve original images through attachment metadata, never by trimming a filename suffix.
function luxureat_content_image_originals($content) {
    $result = array();
    $tags = new WP_HTML_Tag_Processor($content);
    while ($tags->next_tag('IMG')) {
        $src = $tags->get_attribute('src');
        if (!is_string($src) || $src === '') continue;
        $src = luxureat_origin_upload_images($src);
        $id = preg_match('/(?:^|\s)wp-image-(\d+)(?:\s|$)/', (string) $tags->get_attribute('class'), $match) ? (int) $match[1] : attachment_url_to_postid(strtok($src, '?'));
        if (!$id) continue;
        $full = wp_get_attachment_url($id);
        if (!$full) continue;
        $meta = wp_get_attachment_metadata($id);
        $original = wp_get_original_image_url($id) ?: $full;
        $allowed = array($full, $original);
        foreach ($meta['sizes'] ?? array() as $size) if (!empty($size['file'])) $allowed[] = dirname($full) . '/' . $size['file'];
        if (in_array(strtok($src, '?'), array_map('luxureat_origin_upload_images', $allowed), true)) $result[$src] = luxureat_origin_upload_images($original);
    }
    return (object) $result;
}

require_once __DIR__ . '/product-runtime.php';

// Link the first mention of each opted-in catalogue term without modifying saved prose.
function luxureat_catalog_links($html, $lang) {
    if ($html === '' || !in_array($lang, array('zh', 'en'), true)) return $html;
    $cache =& $GLOBALS['luxureat_catalog_terms'];
    if (!isset($cache[$lang])) {
        $cache[$lang] = array();
        $base = luxureat_public_page_url($lang, 'product');
        if ($base === '') return $html;
        $available = array();
        foreach (luxureat_cms_posts('product') as $post) {
            if ($post->post_status !== 'publish' || $post->post_password !== '' || get_post_meta($post->ID, '_luxureat_lang', true) !== $lang) continue;
            $data = json_decode(get_post_meta($post->ID, '_luxureat_product_data', true), true);
            if (empty($data['catalogAutoLinks']) || empty($data['category']) || !isset($data['order'])) continue;
            $url = $base . '?category=' . rawurlencode($data['category']);
            $collection = function_exists('luxureat_category_route') ? luxureat_category_route($lang, $data['category']) : '';
            if ($collection && !isset($available[$collection])) $available[$collection] = luxureat_content_route_available($collection);
            $listing = $collection && $available[$collection] ? luxureat_static_url($collection) : $url;
            if (!empty($data['eyebrow'])) $cache[$lang][$data['eyebrow']] = $listing;
            if (!empty($data['brand'])) $cache[$lang][$data['brand']] = $url . '&brand=' . rawurlencode($data['brand']);
        }
    }
    $terms = $cache[$lang];
    if (!$terms) return $html;
    $patterns = array();
    $remaining = array();
    foreach ($terms as $label => $href) {
        $term = preg_quote($label, '~');
        if (preg_match('/^[a-z0-9]/i', $label)) $term = '(?<![a-z0-9_])' . $term;
        if (preg_match('/[a-z0-9]$/i', $label)) $term .= '(?![a-z0-9_])';
        $patterns[] = $term;
        $remaining[strtolower($label)] = $href;
    }
    $pattern = '~(?:' . implode('|', $patterns) . ')~iu';
    if (!preg_match($pattern, $html)) return $html;
    $parts = wp_html_split($html);
    $prose = $skip = 0;
    foreach ($parts as $index => $part) {
        if ($part === '') continue;
        if ($part[0] === '<') {
            if (preg_match('~^<(/?)(p|li|a|code|pre|script|style|textarea|button|table|svg|h[1-6])(?=[\\s>])~i', $part, $tag)) {
                $delta = $tag[1] === '/' ? -1 : 1;
                if (in_array(strtolower($tag[2]), array('p','li'), true)) $prose = max(0, $prose + $delta);
                else $skip = max(0, $skip + $delta);
            }
            continue;
        }
        if (!$prose || $skip) continue;
        $parts[$index] = preg_replace_callback($pattern, function ($match) use (&$remaining) {
            $key = strtolower($match[0]);
            if (!isset($remaining[$key])) return $match[0];
            $href = $remaining[$key];
            unset($remaining[$key]);
            return '<a href="' . esc_url($href) . '">' . esc_html($match[0]) . '</a>';
        }, $part);
        if (!$remaining) break;
    }
    return implode('', $parts);
}

// Fetch one public body on demand; never serve drafts or password-protected posts.
function luxureat_content_body($request) {
    $kind = $request['kind'];
    $lang = $request['lang'];
    $id = $request['source'];
    $posts = get_posts(array(
        'post_type' => 'post', 'post_status' => 'publish', 'has_password' => false,
        'numberposts' => 1, 'meta_query' => array(
            array('key' => '_luxureat_kind', 'value' => $kind),
            array('key' => '_luxureat_lang', 'value' => $lang),
            array('key' => '_luxureat_source_id', 'value' => $id),
        ),
    ));
    $post = $posts[0] ?? null;
    if (!$post || $post->post_status !== 'publish' || $post->post_password !== '') {
        return new WP_Error('luxureat_content_missing', 'Content unavailable.', array('status' => 404));
    }
    $content = luxureat_origin_upload_images(apply_filters('the_content', $post->post_content));
    $content = luxureat_catalog_links($content, $lang);
    if ($kind === 'event') $content = luxureat_event_content($content, $post->post_content);
    $originals = luxureat_content_image_originals($content);
    $news = $kind === 'news' ? json_decode(get_post_meta($post->ID, '_luxureat_news_data', true), true) : array();
    if (!is_array($news)) $news = array();
    $native_content = $content;
    if ($kind === 'recipe') {
        $content = luxureat_cms_recipe_content($content, $id, get_the_post_thumbnail_url($post->ID, 'full'));
    }
    $fields = $kind === 'blog' ? luxureat_blog_metadata($post) : array();
    if ($kind === 'story') {
        $story = luxureat_story_article($post);
        if (is_wp_error($story)) return $story;
        $fields['storyArticle'] = $story;
    }
    if ($kind === 'event') {
        $event = luxureat_event_record($post);
        if (is_wp_error($event)) return $event;
        $fields['event'] = $event;
    }
    if ($kind === 'recipe') {
        $article = luxureat_recipe_record($post);
        if (is_wp_error($article)) return $article;
        $article['bodySlots'] = luxureat_recipe_body_slots($native_content, $article['intro'], $article['title']);
        if (is_wp_error($article['bodySlots'])) return $article['bodySlots'];
        $fields['recipeArticle'] = $article;
    }
    if ($kind === 'product') {
        $product = luxureat_product_body($post, $content, $originals, $lang);
        if (is_wp_error($product)) return $product;
        $fields['product'] = $product;
    }
    if ($kind === 'news') $fields = array_merge(array_intersect_key($news, array_flip(array('author', 'sourceUrl'))), array(
        'category' => get_post_meta($post->ID, '_luxureat_news_category', true),
        'sourceLabel' => $news['source'] ?? '',
        'displayDate' => $news['displayDate'] ?? luxureat_news_date($post, $lang),
        'cardImage' => luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium_large') ?: ''),
            'imageAlt' => (string) get_post_meta(get_post_thumbnail_id($post->ID), '_wp_attachment_image_alt', true),
    ));
    $alt = $kind === 'blog' ? ($fields['coverAlt'] ?? null) : null;
    if ($kind === 'recipe') $alt = $fields['recipeArticle']['imageAlt'] ?? null;
    if ($alt !== null) $fields['imageAlt'] = $alt;
    $response = new WP_REST_Response(array_merge($fields, array(
        'source' => $id,
        'lang' => $lang,
        'kind' => $kind,
        'url' => $fields['recipeArticle']['url'] ?? luxureat_native_post_url($post),
        'date' => get_the_date('Y-m-d H:i:s', $post),
        'title' => html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
        'intro' => html_entity_decode($news['displayIntro'] ?? get_the_excerpt($post), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
        'image' => luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'full') ?: ''),
        'imageHtml' => luxureat_cdn_images(luxureat_origin_upload_images(wp_get_attachment_image(get_post_thumbnail_id($post->ID), 'full', false, array('alt' => $alt ?? (get_post_meta(get_post_thumbnail_id($post->ID), '_wp_attachment_image_alt', true) ?: get_the_title($post)), 'loading' => 'lazy', 'decoding' => 'async', 'sizes' => 'auto, (max-width: 767px) calc(100vw - 48px), 680px')) ?: '')),
        'cmsHtml' => luxureat_cdn_images($content),
        'imageOriginals' => $originals,
    )));
    // Revalidate after edits, including publication status changes, even for logged-in readers.
    $response->header('Cache-Control', 'no-store');
    return $response;
}

require_once __DIR__ . '/content-search.php';

function luxureat_content_catalog($request) {
    $lang = $request['lang']; $kind = $request['kind'];
    if (!in_array($lang, array('zh', 'en'), true) || !in_array($kind, array('products', 'journal', 'events'), true)) {
        $response = new WP_REST_Response(array('code'=>'luxureat_catalog_unavailable'), 404);
    } else {
        if ($kind === 'products') $data = luxureat_product_data($lang);
        elseif ($kind === 'events') $data = luxureat_event_data($lang);
        else $data = array('articles'=>(object) array_merge((array) luxureat_story_data($lang)['articles'], (array) luxureat_recipe_data($lang)['articles']));
        $response = new WP_REST_Response($data);
    }
    $response->header('Cache-Control', 'no-store');
    return $response;
}

function luxureat_register_content_routes() {
    register_rest_route('luxureat/v1', '/catalog/(?P<lang>zh|en)/(?P<kind>products|journal|events)', array(
        'methods'=>'GET', 'permission_callback'=>'__return_true', 'callback'=>'luxureat_content_catalog',
    ));
    register_rest_route('luxureat/v1', '/recipes/(?P<lang>zh|en)', array(
        'methods' => 'GET', 'permission_callback' => '__return_true',
        'callback' => function ($request) {
            $response = new WP_REST_Response(luxureat_recipe_data($request['lang']));
            $response->header('Cache-Control', 'no-store');
            return $response;
        },
    ));
    register_rest_route('luxureat/v1', '/academy/(?P<lang>zh|en)', array(
        'methods' => 'GET', 'permission_callback' => '__return_true',
        'callback' => function ($request) {
            return luxureat_index_response(luxureat_academy_data($request['lang']), $request);
        },
    ));
    register_rest_route('luxureat/v1', '/search/(?P<lang>zh|en)', array(
        'methods' => 'GET',
        'callback' => 'luxureat_content_search',
        'permission_callback' => '__return_true',
    ));
    register_rest_route('luxureat/v1', '/content/(?P<kind>blog|recipe|news|product|gallery|event|story)/(?P<lang>zh|en)/(?P<source>[a-z0-9-]+)', array(
        'methods' => 'GET',
        'callback' => 'luxureat_content_body',
        'permission_callback' => '__return_true',
    ));
}
add_action('rest_api_init', 'luxureat_register_content_routes');
