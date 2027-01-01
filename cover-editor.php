<?php
defined('ABSPATH') || exit;

// A side profile contains percentages only, never executable image transforms.
function luxureat_valid_cover_sides($rows) {
    if (!is_array($rows)) return false;
    // A round tin uses one or two complete outlines in original-photo coordinates.
    $ellipses = array_keys($rows) === array('ellipses');
    if ($ellipses) $rows = $rows['ellipses'];
    if (!is_array($rows) || count($rows) < ($ellipses ? 1 : 2) || count($rows) > ($ellipses ? 2 : 96) ||
        array_values($rows) !== $rows) return false;
    $keys = $ellipses ? array(0, 1, 2, 3) : array(0, 1, 2);
    $last = count($rows) - 1;
    $previous = -1;
    foreach ($rows as $i => $row) {
        if (!is_array($row) || array_keys($row) !== $keys) return false;
        foreach ($row as $value) if ((!is_int($value) && !is_float($value)) || !is_finite($value)) return false;
        if ($ellipses) {
            list($cx, $cy, $rx, $ry) = $row;
            if ($rx <= 0 || $ry <= 0 || $cx >= 100 || $cy >= 100 ||
                $cx - $rx < 0 || $cx + $rx > 100 || $cy - $ry < 0 || $cy + $ry > 100) return false;
            continue;
        }
        list($y, $left, $right) = $row;
        if ($y < 0 || $y > 100 || $y <= $previous || abs($left) > 4 || abs($right) > 4) return false;
        if (($i === 0 || $i === $last) && ($left != 0 || $right != 0)) return false;
        $previous = $y;
    }
    return true;
}

// A reviewed import assigns existing media only. It never writes product JSON,
// a gallery, a post body or an upload. Each row is safe to retry or reverse.
function luxureat_cover_plan($batch, $reverse = false) {
    $rows = $batch['covers'] ?? null;
    $version = $batch['version'] ?? null;
    $display_only = $version !== 1;
    if (!current_user_can('manage_options') || !current_user_can('upload_files') ||
        !in_array($version, array(1, 2, 3), true) || !is_array($rows) || !$rows || count($rows) > 200) {
        return new WP_Error('covers', '无法读取封面清单。');
    }
    $frames = get_option('luxureat_cover_frames', array());
    $plan = array('posts' => array(), 'alts' => array(), 'frames' => $frames);
    if ($display_only) {
        if (!is_array($frames)) return new WP_Error('cover_frame', '已有构图不可用。');
        $paths = array();
        if ($version === 3) {
            $sides = get_option('luxureat_cover_sides', array());
            if (!is_array($sides)) return new WP_Error('cover_sides', '已有侧边设置不可用。');
            $plan['original'] = $plan['sides'] = $sides;
            $plan['sideCount'] = 0;
        } else {
            $plan['original'] = $frames;
            $plan['angleCount'] = 0;
        }
    }
    $seen = array();
    foreach ($rows as $item) {
        $from = $item['before'] ?? 0;
        $to = $item['after'] ?? 0;
        $targets = $item['products'] ?? null;
        if (!is_int($from) || !is_int($to) || $from < 1 || $to < 1 || ($display_only && $from !== $to) || !is_array($targets) || !$targets || count($targets) > 10) {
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
        $existing = $plan['frames'][$path] ?? null;
        if ($display_only) {
            if (isset($paths[$path])) return new WP_Error('cover_duplicate', '图片重复：' . $to);
            $paths[$path] = true;
            if (!is_array($existing) || array_keys($existing) !== range(0, isset($existing[9]) ? 9 : 8) ||
                count(array_filter($existing, 'is_numeric')) !== count($existing) ||
                (isset($existing[9]) && (!is_int($existing[9]) || $existing[9] < 240 || $existing[9] > 255)) ||
                (array_key_exists('whitePoint', $item) && $item['whitePoint'] !== ($existing[9] ?? null))) {
                return new WP_Error('cover_frame', '请核对原构图和白底亮度：' . $to);
            }
            $current = array_map('floatval', array_slice($existing, 0, 9));
        }
        if ($version === 3) {
            if ($current !== $frame) return new WP_Error('cover_conflict', '构图或角度已改变：' . $to);
            $previous = array_key_exists('previousSides', $item) ? $item['previousSides'] : array();
            $sides = $item['sides'] ?? null;
            if (!luxureat_valid_cover_sides($sides) || ($previous !== array() && !luxureat_valid_cover_sides($previous))) {
                return new WP_Error('cover_sides', '请核对侧边位移或椭圆范围：' . $to);
            }
            $stored = array_key_exists($path, $plan['sides']) ? $plan['sides'][$path] : array();
            if ($stored !== $previous && $stored !== $sides) return new WP_Error('cover_conflict', '侧边设置已改变：' . $to);
            $next = $reverse ? $previous : $sides;
            if ($stored !== $next) {
                if ($next) $plan['sides'][$path] = $next;
                else unset($plan['sides'][$path]);
                $plan['sideCount']++;
            }
        } elseif ($version === 2) {
            // Both directions accept exactly the reviewed endpoints. The original
            // angle can be larger than the correction allowed for a new setting.
            $angle = $item['angle'] ?? null;
            if ((!is_int($angle) && !is_float($angle)) || !is_finite($angle) || abs($angle) > 3) {
                return new WP_Error('cover_angle', '新角度超出 ±3°：' . $to);
            }
            $adjusted = $frame;
            $adjusted[8] = (float) $angle;
            if ($current !== $frame && $current !== $adjusted) {
                return new WP_Error('cover_conflict', '构图或角度已改变：' . $to);
            }
            $next = $reverse ? $frame[8] : $adjusted[8];
            if ($current[8] !== $next) {
                $plan['frames'][$path][8] = $next;
                $plan['angleCount']++;
            }
        } else {
            // A white studio backdrop can be blended into the card without
            // cutting an outline into the photograph. Leave cutouts untouched.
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
        }
        foreach ($targets as $product) {
            $id = $product['id'] ?? null;
            $post = is_int($id) && $id > 0 ? get_post($id) : null;
            if (!$post || isset($seen[$id]) || !current_user_can('edit_post', $id) ||
                $post->post_type !== 'post' || $post->post_status !== 'publish' || $post->post_password !== '' ||
                get_post_meta($id, '_luxureat_kind', true) !== 'product' ||
                get_post_meta($id, '_luxureat_source_id', true) !== ($product['source'] ?? null) ||
                (($display_only || !$reverse) && hash('sha256', (string) get_post_meta($id, '_luxureat_product_data', true)) !== ($product['hash'] ?? null))) {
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
    $sides = isset($plan['sideCount']);
    $option = $sides ? 'luxureat_cover_sides' : 'luxureat_cover_frames';
    $settings = $sides ? $plan['sides'] : $plan['frames'];
    if (isset($plan['original'])) {
        if ($sides && get_option('luxureat_cover_frames', array()) !== $plan['frames']) {
            return new WP_Error('cover_conflict', '构图设置已改变，请重新校验。');
        }
        $current = get_option($option, array());
        if ($current === $settings) return 0;
        if ($current !== $plan['original']) return new WP_Error('cover_conflict', '显示设置已改变，请重新校验。');
    }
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
    update_option($option, $settings, false);
    if (function_exists('wp_cache_clear_cache')) wp_cache_clear_cache();
    if (get_option($option, array()) === $settings) return $plan['sideCount'] ?? $plan['angleCount'] ?? $saved;
    if ($sides) return new WP_Error('cover_settings', '侧边设置保存失败，请重新校验。');
    return new WP_Error('cover_settings', isset($plan['angleCount']) ? '角度保存失败，请重新校验。' : '封面已切换，构图设置保存失败，可再次提交。');
}

add_action('admin_menu', function () {
    add_management_page('产品预览封面', '产品预览封面', 'manage_options', 'luxureat-covers', function () {
        if (!current_user_can('manage_options') || !current_user_can('upload_files')) return;
        echo '<div class="wrap"><h1>产品预览封面</h1><p>清单版本 1 切换已发布产品的特色图片，版本 2 仅调整已有构图的角度，版本 3 仅调整图片的侧边显示。原文件保留，可用同一份清单恢复。</p>';
        if (isset($_POST['cover_mode'])) {
            check_admin_referer('luxureat-covers');
            $file = $_FILES['cover_file'] ?? array();
            $batch = ($file['error'] ?? -1) === UPLOAD_ERR_OK && $file['size'] <= 512000 && is_uploaded_file($file['tmp_name'])
                ? json_decode(file_get_contents($file['tmp_name']), true) : null;
            $mode = $_POST['cover_mode'];
            $plan = luxureat_cover_plan($batch, $mode === 'restore');
            $save = in_array($mode, array('apply', 'restore'), true);
            $result = is_wp_error($plan) ? $plan : ($save ? luxureat_apply_cover_plan($plan) : ($plan['sideCount'] ?? $plan['angleCount'] ?? count($plan['posts'])));
            if (is_wp_error($result)) echo '<p role="alert">' . esc_html($result->get_error_message()) . '</p>';
            elseif (isset($plan['original'])) printf('<p role="status">%s %d 张图片的%s。</p>',
                $save ? ($mode === 'restore' ? '已恢复' : '已调整') : '校验通过，待调整', $result, isset($plan['sideCount']) ? '侧边显示' : '角度');
            else printf('<p role="status">%s %d 条产品记录。构图共 %d 项。</p>', $save ? '已保存' : '校验通过，待切换', $result, count($plan['frames']));
        }
        echo '<form method="post" enctype="multipart/form-data">';
        wp_nonce_field('luxureat-covers');
        echo '<label>产品封面清单 <input type="file" name="cover_file" accept=".json" required></label>
            <p><button class="button" name="cover_mode" value="check">校验清单</button>
            <button class="button button-primary" name="cover_mode" value="apply">应用清单</button>
            <button class="button" name="cover_mode" value="restore">恢复原设置</button></p></form></div>';
    });
});
