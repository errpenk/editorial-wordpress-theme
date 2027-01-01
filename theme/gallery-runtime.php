<?php
defined('ABSPATH') || exit;

// The editor, version check and public index use the same snapshot. A separate
// field, even when explicitly blank, takes precedence over older JSON.
function luxureat_gallery_snapshot($id) {
    $raw = get_post_meta($id, '_luxureat_gallery_data', true);
    $fields = array();
    foreach (array('eventId' => '_luxureat_event_id', 'date' => '_luxureat_date') as $field => $key) {
        if (metadata_exists('post', $id, $key)) $fields[$field] = get_post_meta($id, $key, true);
    }
    $data = json_decode($raw, true);
    if (is_array($data)) $data = $fields + $data;
    $version = hash('sha256', serialize(array($raw, $fields)));
    return compact('raw', 'data', 'fields', 'version');
}

function luxureat_gallery_data($language) {
    $result = array();
    foreach (luxureat_card_posts('gallery', $language) as $post) {
        if ($post->post_status !== 'publish' || $post->post_password !== '' || get_post_meta($post->ID, '_luxureat_lang', true) !== $language) continue;
        $data = luxureat_gallery_snapshot($post->ID)['data'];
        if (!is_array($data) || !is_numeric($data['width'] ?? null) || !is_numeric($data['height'] ?? null) || (int) $data['width'] <= 0 || (int) $data['height'] <= 0) continue;
        $data['width'] = (int) $data['width'];
        $data['height'] = (int) $data['height'];
        $media = new WP_HTML_Tag_Processor($post->post_content);
        $video = $media->next_tag('VIDEO');
        if (!$video) {
            $media = new WP_HTML_Tag_Processor($post->post_content);
            if (!$media->next_tag('IMG')) continue;
        }
        $src = $media->get_attribute('src');
        $data['imageAlt'] = $video ? '' : (string) $media->get_attribute('alt');
        $poster = $video ? $media->get_attribute('poster') : '';
        if ($video && !$src && $media->next_tag('SOURCE')) $src = $media->get_attribute('src') ?: $media->get_attribute('data-src');
        if (!is_string($src) || $src === '') continue;
        $data['kind'] = $video ? 'video' : 'photo';
        $data['src'] = esc_url_raw(luxureat_origin_upload_images($src));
        if ($data['src'] === '') continue;
        $data['poster'] = is_string($poster) ? esc_url_raw(luxureat_origin_upload_images($poster)) : '';
        $data['thumbnail'] = luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium_large') ?: ($data['poster'] ?: $data['src']));
        $data['imageSrcset'] = luxureat_card_srcset($post->ID);
        $data['phoneThumbnail'] = luxureat_origin_upload_images(get_the_post_thumbnail_url($post->ID, 'medium') ?: '');
        $data['id'] = get_post_meta($post->ID, '_luxureat_source_id', true);
        foreach (array('zh', 'en') as $lang) {
            $translation = luxureat_cms_post($data['id'], $lang, 'gallery');
            $data[$lang] = array('title' => $translation && $translation->post_status === 'publish' && $translation->post_password === '' ? html_entity_decode(get_the_title($translation), ENT_QUOTES | ENT_HTML5, 'UTF-8') : '');
        }
        $result[] = $data;
    }
    usort($result, function ($a, $b) {
        $date = strcmp($b['date'] ?? '', $a['date'] ?? '');
        if ($date) return $date;
        if (($a['eventId'] ?? '') === ($b['eventId'] ?? '') && !empty($a['sequence']) && !empty($b['sequence'])) return $a['sequence'] <=> $b['sequence'];
        return strcmp($a['id'], $b['id']);
    });
    return $result;
}

function luxureat_gallery_collection_fields($copy) {
    $fields = array('galleryTitle' => '合集标题', 'city' => '合集地点', 'subtitle' => '合集说明');
    if (isset($copy['productUrl']) || isset($copy['blogUrl'])) {
        $fields += array('flag' => '旗帜图标名', 'productLabel' => '产品链接文字', 'productUrl' => '产品站内路径', 'blogLabel' => '博客链接文字', 'blogUrl' => '博客站内路径');
    }
    return $fields;
}

add_action('add_meta_boxes_post', function ($post) {
    if (get_post_meta($post->ID, '_luxureat_kind', true) !== 'gallery') return;
    add_meta_box('luxureat-gallery-presentation', 'LuxurEat 画廊展示', function ($post) {
        $snapshot = luxureat_gallery_snapshot($post->ID);
        $data = $snapshot['data'] ?: array();
        $lang = get_post_meta($post->ID, '_luxureat_lang', true);
        wp_nonce_field('luxureat-gallery-editor', 'luxureat_gallery_nonce');
        echo '<input type="hidden" name="luxureat_gallery[version]" value="' . esc_attr($snapshot['version']) . '">';
        echo '<p>标题使用文章标题，卡片使用特色图片；照片原图、视频和视频封面使用正文中的图片或视频。图片 ALT 保存在各语种正文中。</p>';
        foreach (array('width' => '原有展示宽度', 'height' => '原有展示高度', 'sequence' => '同活动内顺序', 'eventId' => '关联活动来源 ID', 'date' => '拍摄日期（YYYY-MM-DD，可留空）') as $key => $label) {
            echo '<p><label>' . esc_html($label) . '<br><input name="luxureat_gallery[' . esc_attr($key) . ']" value="' . esc_attr($data[$key] ?? '') . '"></label></p>';
        }
        echo '<p><label>地点（本语种）<br><input class="widefat" name="luxureat_gallery[place]" value="' . esc_attr($data['place'][$lang] ?? '') . '"></label></p>';
        if (isset($data['collection'])) foreach (luxureat_gallery_collection_fields($data['collection'][$lang] ?? array()) as $key => $label) {
            echo '<p><label>' . esc_html($label) . '（本语种）<br><input class="widefat" name="luxureat_gallery[collection][' . esc_attr($key) . ']" value="' . esc_attr($data['collection'][$lang][$key] ?? '') . '"></label></p>';
        }
    }, 'post', 'normal');
});

function luxureat_gallery_editor_data($post, $input, $snapshot = null) {
    if (!is_array($input)) return new WP_Error('luxureat_gallery_fields', 'Invalid gallery fields.');
    $data = ($snapshot ?? luxureat_gallery_snapshot($post->ID))['data'];
    if (!is_array($data)) return new WP_Error('luxureat_gallery_fields', 'Gallery presentation is missing.');
    foreach (array('width', 'height', 'sequence') as $key) {
        if (!isset($input[$key])) continue;
        if ($key === 'sequence' && $input[$key] === '') { unset($data[$key]); continue; }
        if (!is_string($input[$key]) || !preg_match('/^\d+$/', $input[$key]) || (int) $input[$key] < ($key === 'sequence' ? 0 : 1)) return new WP_Error('luxureat_gallery_fields', 'Invalid gallery dimensions or sequence.');
        $data[$key] = (int) $input[$key];
    }
    foreach (array('eventId', 'date', 'place') as $key) {
        if (!isset($input[$key])) continue;
        if (!is_string($input[$key])) return new WP_Error('luxureat_gallery_fields', 'Invalid gallery field.');
        $value = sanitize_text_field($input[$key]);
        if ($key === 'eventId' && $value !== '' && !preg_match('/^[a-z0-9-]+$/', $value)) return new WP_Error('luxureat_gallery_fields', 'Invalid event ID.');
        if ($key === 'date' && $value !== '' && (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $value, $date) || !checkdate((int) $date[2], (int) $date[3], (int) $date[1]))) return new WP_Error('luxureat_gallery_fields', 'Invalid gallery date.');
        if ($key === 'place') $data['place'][get_post_meta($post->ID, '_luxureat_lang', true)] = $value;
        else $data[$key] = $value;
    }
    if (isset($input['collection']) && isset($data['collection'])) {
        if (!is_array($input['collection'])) return new WP_Error('luxureat_gallery_fields', 'Invalid collection fields.');
        $lang = get_post_meta($post->ID, '_luxureat_lang', true);
        foreach (luxureat_gallery_collection_fields($data['collection'][$lang] ?? array()) as $key => $label) if (isset($input['collection'][$key])) {
            if (!is_string($input['collection'][$key])) return new WP_Error('luxureat_gallery_fields', 'Invalid collection field.');
            $value = sanitize_text_field($input['collection'][$key]);
            if ($value !== '' && in_array($key, array('productUrl', 'blogUrl'), true) && !preg_match('~^/(?![/\\\\])\S+$~D', $value)) return new WP_Error('luxureat_gallery_fields', 'Invalid internal link.');
            if ($key === 'flag' && $value !== '' && !preg_match('/^[a-z-]+$/D', $value)) return new WP_Error('luxureat_gallery_fields', 'Invalid flag.');
            $data['collection'][$lang][$key] = $value;
        }
    }
    return $data;
}

function luxureat_save_gallery_fields($id, $data, $snapshot) {
    if ($data === $snapshot['data']) return true;
    $after = wp_json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (!$after || ($after !== $snapshot['raw'] &&
        !update_post_meta($id, '_luxureat_gallery_data', wp_slash($after), $snapshot['raw']))) return false;
    // Do not create a second copy for records which only use JSON.
    foreach ($snapshot['fields'] as $field => $before) {
        if ($data[$field] === $before) continue;
        $key = $field === 'date' ? '_luxureat_date' : '_luxureat_event_id';
        if (get_post_meta($id, $key, true) !== $before || !update_post_meta($id, $key, $data[$field], $before)) return false;
    }
    return true;
}

add_action('save_post_post', function ($id, $post) {
    if (get_post_meta($id, '_luxureat_kind', true) !== 'gallery' || wp_is_post_revision($id) || wp_is_post_autosave($id) || !current_user_can('edit_post', $id)) return;
    $nonce = $_POST['luxureat_gallery_nonce'] ?? '';
    if (!is_string($nonce) || !wp_verify_nonce(wp_unslash($nonce), 'luxureat-gallery-editor') || !isset($_POST['luxureat_gallery'])) return;
    $input = wp_unslash($_POST['luxureat_gallery']);
    $snapshot = luxureat_gallery_snapshot($id);
    $valid = is_array($input) && is_string($input['version'] ?? null) && hash_equals($snapshot['version'], $input['version']);
    if ($valid) {
        $data = luxureat_gallery_editor_data($post, $input, $snapshot);
        if (!is_wp_error($data) && luxureat_save_gallery_fields($id, $data, $snapshot)) return;
    }
    add_filter('redirect_post_location', function ($url) { return add_query_arg('luxureat_gallery_error', '1', $url); });
}, 10, 2);

add_action('admin_notices', function () {
    if (($_GET['luxureat_gallery_error'] ?? '') === '1') echo '<div class="notice notice-error"><p>画廊展示字段未能全部保存。请检查尺寸、顺序、活动 ID、日期、图标和站内链接。也可能已被另一窗口修改；请重新载入核对后再编辑。</p></div>';
});
