<?php
defined('ABSPATH') || exit;

function luxureat_navigation_valid($data) {
    if (!is_array($data) || ($data['version'] ?? null) !== 1 || !is_array($data['pages'] ?? null)
        || !is_array($data['panels'] ?? null) || array_diff(array_keys($data), array('version', 'pages', 'panels', 'labels'))) return false;
    $plain = static function ($value) {
        return is_string($value) && strlen($value) <= 2000 && wp_strip_all_tags($value) === $value;
    };
    if (array_key_exists('labels', $data)) {
        if (!is_array($data['labels'])) return false;
        foreach ($data['labels'] as $lang => $groups) {
            if (!in_array($lang, array('en', 'zh'), true) || !is_array($groups)) return false;
            foreach ($groups as $group => $fields) {
                if (!in_array($group, array('footer', 'ingredients', 'regions', 'collection'), true) || !is_array($fields)) return false;
                foreach ($fields as $key => $value) {
                    if (!preg_match('/^[a-z][a-z0-9-]*$/D', $key) || !$plain($value)) return false;
                }
            }
        }
    }
    foreach ($data['pages'] as $route => $item) {
        if (!preg_match('~^(zh|en)(/[a-z0-9-]+)?$~D', $route) || !is_array($item)
            || array_diff(array_keys($item), array('label', 'sections'))) return false;
        if (array_key_exists('label', $item) && !$plain($item['label'])) return false;
        if (!array_key_exists('sections', $item)) continue;
        if (!is_array($item['sections']) || array_values($item['sections']) !== $item['sections']) return false;
        foreach ($item['sections'] as $pair) {
            if (!is_array($pair) || count($pair) !== 2 || !$plain($pair[0] ?? null) || !is_string($pair[1] ?? null)
                || !preg_match('/^[a-zA-Z][\w-]*$/D', $pair[1])) return false;
        }
    }
    foreach ($data['panels'] as $route => $sections) {
        if (!preg_match('~^(zh|en)/(brand|gallery)$~D', $route) || !is_array($sections)) return false;
        foreach ($sections as $name => $fields) {
            if (!preg_match('/^[a-z0-9-]+$/D', $name) || !is_array($fields)) return false;
            foreach ($fields as $key => $value) {
                if (!in_array($key, array('title', 'kicker', 'intro', 'flag', 'anchor', 'blogLabel', 'blogUrl', 'productLabel', 'productUrl'), true)
                    || !$plain($value)) return false;
                if (in_array($key, array('blogUrl', 'productUrl'), true) && $value !== ''
                    && !preg_match('~^/(?:[a-z0-9-]+/)+(?:#[a-zA-Z][\w-]*)?$~D', $value)) return false;
            }
        }
    }
    return true;
}

add_action('admin_menu', function () {
    add_management_page('导航与栏目介绍', '导航与栏目介绍', 'manage_options', 'luxureat-navigation', 'luxureat_navigation_admin');
});

function luxureat_navigation_admin() {
    if (!current_user_can('manage_options')) return;
    $option = 'luxureat_navigation';
    echo '<p>页眉和页脚按 pages 中同语言页面的顺序显示。调序请移动整个页面项。空数组沿用页面标题，移除整项则隐藏。新品仅在产品子菜单和页脚单列。</p>';
    $state = get_option($option, array());
    $version = static function ($value) { return 'luxureat-navigation-' . hash('sha256', wp_json_encode($value)); };
    if (isset($_POST['navigation_action'])) {
        check_admin_referer($version($state));
        $action = $_POST['navigation_action'];
        $next = null;
        if ($action === 'restore' && array_key_exists('previous', $state)) {
            $next = array('current' => $state['previous']);
        } elseif (in_array($action, array('import', 'save'), true)) {
            $file = $_FILES['navigation_file'] ?? array();
            $text = '';
            if ($action === 'save' && is_string($_POST['navigation_text'] ?? null)) {
                $text = wp_unslash($_POST['navigation_text']);
            } elseif ($action === 'import' && ($file['error'] ?? null) === UPLOAD_ERR_OK
                && $file['size'] <= 65536 && is_uploaded_file($file['tmp_name'])) {
                $text = file_get_contents($file['tmp_name']);
            }
            $data = strlen($text) <= 65536 ? json_decode($text, true, 10) : null;
            if (luxureat_navigation_valid($data)) $next = array('current' => $data, 'previous' => $state['current'] ?? null);
        }
        if (!$next) {
            echo '<div class="notice notice-error"><p>文件或字段无效。请使用不超过 64 KB 的导航 JSON，保留原字段格式。</p></div>';
        } elseif ($next['current'] === ($state['current'] ?? null)) {
            echo '<div class="notice notice-info"><p>内容未变化，已保留原回退版本。</p></div>';
        } elseif (update_option($option, $next, false)) {
            $state = $next;
            if (function_exists('wp_cache_clear_cache')) wp_cache_clear_cache();
            do_action('litespeed_purge_all');
            echo '<div class="notice notice-success"><p>导航与栏目介绍已更新。</p></div>';
        } else {
            echo '<div class="notice notice-error"><p>保存失败，请刷新页面后重试。</p></div>';
        }
    }
    echo '<div class="wrap"><h1>导航与栏目介绍</h1><p>页面主标签和子菜单优先采用页面内的 data-lux-nav-label 和 data-lux-nav-sections。这里可设置中英文短标题、栏目锚点、展会与画廊简介。清空短标题可隐藏该项。修改不会写入页面正文。</p><p>labels 下可维护页脚分组、食谱地区及原料名称、产品分类导语。编辑导语时请保留花括号内的动态字段。</p>';
    echo '<form method="post" enctype="multipart/form-data">';
    wp_nonce_field($version($state));
    echo '<p><input type="file" name="navigation_file" accept=".json,application/json"> <button class="button" name="navigation_action" value="import">导入 JSON</button></p>';
    if (isset($state['current'])) {
        echo '<textarea class="large-text code" name="navigation_text" rows="26" aria-label="导航与栏目 JSON">' .
            esc_textarea(wp_json_encode($state['current'], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) . '</textarea>';
        echo '<p><button class="button button-primary" name="navigation_action" value="save">保存编辑</button></p>';
    }
    if (array_key_exists('previous', $state)) {
        echo '<button class="button" name="navigation_action" value="restore">恢复上一次设置</button>';
    }
    echo '</form></div>';
}
