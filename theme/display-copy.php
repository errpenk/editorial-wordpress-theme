<?php
defined('ABSPATH') || exit;

// The published language is always explicit. An empty field stays empty.
function luxureat_display_text($lang) {
    if (!in_array($lang, array('zh', 'en'), true)) return array();
    $state = get_option('luxureat_display_text', array());
    return array_column($state['current'] ?? array(), $lang, 'key');
}

function luxureat_copy($lang, $key) {
    $values = luxureat_display_text($lang);
    return $values[$key] ?? '';
}

function luxureat_display_rows($input) {
    if (!is_array($input) || !$input || count($input) > 300) return false;
    $rows = array();
    foreach ($input as $key => $row) {
        if (!is_string($key) || !preg_match('/^[a-z][a-z0-9-]{0,68}$/D', $key) || !is_array($row)) return false;
        foreach (array('zh', 'en', 'label') as $field) {
            $value = $row[$field] ?? null;
            if (!is_string($value) || strlen($value) > 2500 || wp_strip_all_tags($value) !== trim($value)
                || preg_match('/[\x00-\x08\x0b\x0c\x0e-\x1f]/', $value)) return false;
            if ($field !== 'label' && substr($key, -3) === '-id' && $value !== '' && !preg_match('/^[1-9][0-9]*$/D', $value)) return false;
        }
        if (trim($row['label']) === '') return false;
        $rows[$key] = array('key'=>$key, 'label'=>$row['label'], 'zh'=>$row['zh'], 'en'=>$row['en']);
    }
    return $rows;
}

// Only fill unassigned roles. Explicit zero and editor-selected attachments win.
function luxureat_display_backgrounds($changes) {
    if (!is_array($changes)) return false;
    if (!$changes) return array();
    $allowed = array('certification'=>array('retail-standards'), 'cooperation'=>array('private-label', 'importer-invite'), 'contact'=>array('contact-global-network'));
    $pages = luxureat_migration_pages();
    $plans = array();
    foreach ($changes as $route=>$roles) {
        $page = $pages[$route] ?? null;
        if (!$page || $page->post_status !== 'publish' || $page->post_password !== '' || !is_array($roles) ||
            !current_user_can('edit_post', $page->ID)) return false;
        $before = get_post_meta($page->ID, '_luxureat_page_backgrounds', true);
        if (!is_array($before) && $before !== '') return false;
        $next = $before === '' ? array() : $before;
        foreach ($roles as $role=>$id) {
            if (!in_array($role, $allowed[basename($route)] ?? array(), true)) return false;
            if (array_key_exists($role, $next)) continue;
            $media = is_int($id) && $id > 0 ? get_post($id) : null;
            if (!$media || $media->post_type !== 'attachment' || $media->post_status !== 'inherit' ||
                $media->post_password !== '' || !wp_attachment_is_image($id) || !current_user_can('read_post', $id)) return false;
            $next[$role] = $id;
        }
        if ($next !== $before) $plans[$page->ID] = array($before, $next);
    }
    return $plans;
}

add_action('admin_menu', function () {
    add_management_page('网站展示文案', '网站展示文案', 'manage_options', 'luxureat-display', 'luxureat_display_admin');
});

function luxureat_display_admin() {
    if (!current_user_can('manage_options')) return;
    $option = 'luxureat_display_text';
    $state = get_option($option, array());
    $rows = $state['current'] ?? array();
    $version = static function ($data) { return 'lux-display-' . hash('sha256', serialize($data)); };
    $message = '';
    $ok = false;
    if (isset($_POST['display_action'])) {
        check_admin_referer($version($state));
        $action = $_POST['display_action'];
        $next = false;
        $plans = array();
        if ($action === 'restore' && !empty($state['previous']) && array_keys($state['previous']) === array_keys($rows)) {
            $next = $state['previous'];
        } elseif ($action === 'save' && isset($_POST['display']) && is_array($_POST['display'])) {
            $input = wp_unslash($_POST['display']);
            if (array_keys($rows) === array_keys($input)) {
                foreach ($input as $key=>&$row) if (is_array($row)) $row['label'] = $rows[$key]['label'];
                unset($row);
                $next = luxureat_display_rows($input);
            }
        } elseif ($action === 'import') {
            $file = $_FILES['display_file'] ?? array();
            if (($file['error'] ?? null) === UPLOAD_ERR_OK && $file['size'] <= 262144 && is_uploaded_file($file['tmp_name'])) {
                $data = json_decode(file_get_contents($file['tmp_name']), true, 8);
                $parsed = luxureat_display_rows($data['fields'] ?? null);
                if ($parsed) {
                    $next = $rows + $parsed;
                    $plans = luxureat_display_backgrounds($data['backgrounds'] ?? array());
                }
            }
        }
        if (!$next || $plans === false) {
            $message = '未保存。请检查字段、附件编号及页面权限。';
        } else {
            $count = 0;
            $ok = true;
            foreach ($plans as $id=>list($old, $new)) {
                $saved = $old === '' ? add_post_meta($id, '_luxureat_page_backgrounds', $new, true)
                                     : update_post_meta($id, '_luxureat_page_backgrounds', $new, $old);
                if (!$saved && get_post_meta($id, '_luxureat_page_backgrounds', true) !== $new) { $ok = false; break; }
                $count += count($new) - (is_array($old) ? count($old) : 0);
            }
            if ($ok && $next !== $rows) {
                $updated = array('current'=>$next, 'previous'=>$rows);
                $ok = update_option($option, $updated, false);
                if ($ok) { $state = $updated; $rows = $next; }
            }
            $message = $ok ? sprintf('已保存 %d 项双语文案，补充 %d 个未设置的背景。', count($rows), $count)
                           : sprintf('发生编辑冲突，已补充 %d 个背景。请刷新后核对。', $count);
            if ($ok && $action !== 'import') {
                if (function_exists('wp_cache_clear_cache')) wp_cache_clear_cache();
                do_action('litespeed_purge_all');
            }
        }
    }
    echo '<div class="wrap"><h1>网站展示文案</h1>';
    if ($message) echo '<div role="status" class="notice notice-' . ($ok ? 'success' : 'error') . '"><p>' . esc_html($message) . '</p></div>';
    echo '<p>修改对应语言后保存。留空会清除该语言的文字。请保留花括号内的占位符。关联文章填文章编号，背景图片在对应页面编辑。</p>';
    if ($rows) {
        echo '<p><label for="lux-copy-filter">查找展示位置或文案</label> <input type="search" id="lux-copy-filter" autocomplete="off"></p>';
        echo '<form method="post" id="lux-copy-editor">';
        wp_nonce_field($version($state));
        echo '<table class="widefat striped"><thead><tr><th>位置</th><th width="38%">简体中文</th><th width="38%">English</th></tr></thead><tbody>';
        foreach ($rows as $key=>$row) {
            $note = $key === 'guide-wechat' ? '（同时用于联系页）' : '';
            echo '<tr><th scope="row">' . esc_html($row['label'] . $note) . '</th>';
            foreach (array('zh','en') as $lang) {
                printf('<td><textarea class="large-text" rows="2" lang="%s" aria-label="%s" name="display[%s][%s]">%s</textarea></td>',
                    $lang, esc_attr($row['label'].' '.$lang), esc_attr($key), $lang, esc_textarea($row[$lang]));
            }
            echo '</tr>';
        }
        echo '</tbody></table><p><button class="button button-primary" name="display_action" value="save">保存文案</button> ';
        if (!empty($state['previous']) && array_keys($state['previous']) === array_keys($rows)) echo '<button class="button" name="display_action" value="restore">恢复上一次文案</button>';
        echo '</p></form>';
        wp_print_inline_script_tag(<<<'JS'
(() => {
  const filter = document.getElementById('lux-copy-filter');
  const rows = document.querySelectorAll('#lux-copy-editor tbody tr');
  filter.addEventListener('input', () => {
    const query = filter.value.trim().toLowerCase();
    for (const row of rows) {
      const values = Array.from(row.querySelectorAll('textarea'), field => field.value);
      row.hidden = ![row.querySelector('th').textContent, ...values].some(text => text.toLowerCase().includes(query));
    }
  });
})();
JS
        );
    }
    echo '<details' . ($rows ? '' : ' open') . '><summary>导入新增字段</summary><p>仅补充新字段，保留已有设置和已清空的项。</p><form method="post" enctype="multipart/form-data">';
    wp_nonce_field($version($state));
    echo '<input type="file" name="display_file" accept=".json" required> <button class="button" name="display_action" value="import">导入新增字段</button></form></details></div>';
}
