<?php
defined('ABSPATH') || exit;

// A reviewed import assigns existing media only. It never writes product JSON,
// a gallery, a post body or an upload. Each row is safe to retry or reverse.
function luxureat_cover_plan($batch, $reverse = false) {
    $rows = $batch['covers'] ?? null;
    if (!current_user_can('manage_options') || !current_user_can('upload_files') ||
        ($batch['version'] ?? 0) !== 1 || !is_array($rows) || !$rows || count($rows) > 200) {
        return new WP_Error('covers', '无法读取封面清单。');
    }
    $frames = get_option('luxureat_cover_frames', array());
    $plan = array('posts' => array(), 'alts' => array(), 'frames' => $frames);
    $seen = array();
    foreach ($rows as $item) {
        $from = $item['before'] ?? 0;
        $to = $item['after'] ?? 0;
        $targets = $item['products'] ?? null;
        if (!is_int($from) || !is_int($to) || $from < 1 || $to < 1 || !is_array($targets) || !$targets || count($targets) > 10) {
            return new WP_Error('cover_id', '请检查产品和图片编号。');
        }
        foreach (array_unique(array($from, $to)) as $id) {
            $attachment = get_post($id);
            if (!$attachment || $attachment->post_type !== 'attachment' || $attachment->post_status !== 'inherit' ||
                $attachment->post_password !== '' || !current_user_can('edit_post', $id) || !wp_attachment_is_image($id)) {
                return new WP_Error('cover_media', '图片不可用：' . $id);
            }
        }
        $file = get_attached_file($to);
        $path = wp_parse_url(wp_get_attachment_url($to), PHP_URL_PATH);
        $frame = $item['frame'] ?? null;
        $meta = wp_get_attachment_metadata($to);
        if (!is_string($path) || !preg_match('~^/wp-content/uploads/[0-9]{4}/[0-9]{2}/[^/]+$~D', $path) ||
            !$file || !is_readable($file) || get_post_mime_type($to) !== 'image/webp' ||
            hash_file('sha256', $file) !== ($item['sha256'] ?? '') || !is_array($frame) ||
            array_keys($frame) !== range(0,8) || count(array_filter($frame, 'is_numeric')) !== 9 ||
            $frame[0] !== ($meta['width'] ?? null) || $frame[1] !== ($meta['height'] ?? null) ||
            min($frame[2], $frame[3]) < 0 || $frame[2] >= $frame[4] || $frame[3] >= $frame[5] ||
            max($frame[4], $frame[5], $frame[6], $frame[7]) > 100 || min($frame[6], $frame[7]) <= 0 ||
            abs($frame[8]) > 360) return new WP_Error('cover_file', '文件或构图校验失败：' . $to);
        $frame = array_map('floatval', $frame);
        // A white studio backdrop can be blended into the card without
        // cutting an outline into the photograph. Leave cutouts untouched.
        $existing = $plan['frames'][$path] ?? null;
        if ($existing !== null && (!is_array($existing) || array_slice($existing, 0, 9) !== $frame)) {
            return new WP_Error('cover_frame', '已有其他构图设置：' . $to);
        }
        $white = $item['whitePoint'] ?? $existing[9] ?? null;
        if ($white !== null) {
            if (!is_int($white) || $white < 240 || $white > 255 || (isset($existing[9]) && $existing[9] !== $white)) {
                return new WP_Error('cover_backdrop', '请核对封面白底亮度设置：' . $to);
            }
            $frame[] = $white;
        }
        if ($reverse) unset($plan['frames'][$path]);
        else $plan['frames'][$path] = $frame;
        if (!$reverse && $from !== $to && !metadata_exists('post', $to, '_wp_attachment_image_alt')) {
            $alt = (string) get_post_meta($from, '_wp_attachment_image_alt', true);
            if ($alt !== '') $plan['alts'][$to] = $alt;
        }
        foreach ($targets as $product) {
            $id = $product['id'] ?? null;
            $post = is_int($id) && $id > 0 ? get_post($id) : null;
            if (!$post || isset($seen[$id]) || !current_user_can('edit_post', $id) ||
                $post->post_type !== 'post' || $post->post_status !== 'publish' || $post->post_password !== '' ||
                get_post_meta($id, '_luxureat_kind', true) !== 'product' ||
                get_post_meta($id, '_luxureat_source_id', true) !== ($product['source'] ?? null) ||
                (!$reverse && hash('sha256', (string) get_post_meta($id, '_luxureat_product_data', true)) !== ($product['hash'] ?? null))) {
                return new WP_Error('cover_product', '产品不可用、重复或已修改：' . (int) $id);
            }
            $seen[$id] = true;
            $current = (int) get_post_thumbnail_id($id);
            if ($current === ($reverse ? $from : $to)) continue;
            if ($current !== ($reverse ? $to : $from)) return new WP_Error('cover_conflict', '特色图片已改变：' . $id);
            $plan['posts'][$id] = array($current, $reverse ? $from : $to);
        }
    }
    return $plan;
}

function luxureat_apply_cover_plan($plan) {
    foreach ($plan['alts'] as $id => $alt) {
        add_post_meta($id, '_wp_attachment_image_alt', wp_slash($alt), true);
    }
    $saved = 0;
    foreach ($plan['posts'] as $id => list($old, $next)) {
        if (!update_post_meta($id, '_thumbnail_id', $next, $old) && (int) get_post_thumbnail_id($id) !== $next) {
            if (function_exists('wp_cache_clear_cache')) wp_cache_clear_cache();
            return new WP_Error('cover_save', '已处理 ' . $saved . ' 条，随后发生冲突。请重新核对产品 ' . $id);
        }
        $saved++;
    }
    update_option('luxureat_cover_frames', $plan['frames'], false);
    if (function_exists('wp_cache_clear_cache')) wp_cache_clear_cache();
    return get_option('luxureat_cover_frames', array()) === $plan['frames'] ? $saved :
        new WP_Error('cover_settings', '封面已切换，构图设置保存失败，可再次提交。');
}

add_action('admin_menu', function () {
    add_management_page('产品预览封面', '产品预览封面', 'manage_options', 'luxureat-covers', function () {
        if (!current_user_can('manage_options') || !current_user_can('upload_files')) return;
        echo '<div class="wrap"><h1>产品预览封面</h1><p>仅切换已发布产品的特色图片。相册按当前跟随设置显示，独立图片及原文件保留。使用同一份清单可恢复原封面。</p>';
        if (isset($_POST['cover_mode'])) {
            check_admin_referer('luxureat-covers');
            $file = $_FILES['cover_file'] ?? array();
            $batch = ($file['error'] ?? -1) === UPLOAD_ERR_OK && $file['size'] <= 512000 && is_uploaded_file($file['tmp_name'])
                ? json_decode(file_get_contents($file['tmp_name']), true) : null;
            $mode = $_POST['cover_mode'];
            $plan = luxureat_cover_plan($batch, $mode === 'restore');
            $save = in_array($mode, array('apply', 'restore'), true);
            $result = is_wp_error($plan) ? $plan : ($save ? luxureat_apply_cover_plan($plan) : count($plan['posts']));
            if (is_wp_error($result)) echo '<p role="alert">' . esc_html($result->get_error_message()) . '</p>';
            else printf('<p role="status">%s %d 条产品记录。构图共 %d 项。</p>', $save ? '已保存' : '校验通过，待切换', $result, count($plan['frames']));
        }
        echo '<form method="post" enctype="multipart/form-data">';
        wp_nonce_field('luxureat-covers');
        echo '<label>产品封面清单 <input type="file" name="cover_file" accept=".json" required></label>
            <p><button class="button" name="cover_mode" value="check">校验封面</button>
            <button class="button button-primary" name="cover_mode" value="apply">应用封面</button>
            <button class="button" name="cover_mode" value="restore">恢复原封面</button></p></form></div>';
    });
});
