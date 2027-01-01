<?php
defined('ABSPATH') || exit;

// A one-time preview for administrators. No activation or deployment writes.
add_action('admin_menu', function () {
    add_management_page('食谱筛选核对', '食谱筛选核对', 'manage_options', 'luxureat-recipe-review', 'luxureat_recipe_review');
});

function luxureat_recipe_import_plan() {
    $rows = array();
    foreach (array('zh', 'en') as $lang) {
        foreach ((array) luxureat_recipe_data($lang)['articles'] as $source => $row) {
            $post = luxureat_cms_post($source, $lang, 'recipe');
            if (!$post || !current_user_can('edit_post', $post->ID)) continue;
            $raw = get_post_meta($post->ID, '_luxureat_recipe_data', true);
            $data = json_decode($raw, true);
            if (!is_array($data['recipe'] ?? null)) continue;
            $groups = array();
            foreach (luxureat_recipe_filter_fields($post) as $key => list($title, $choices)) {
                if (array_key_exists($key, $data['recipe']) || !$choices) continue;
                $groups[$key] = array_values(array_intersect($row['recipe'][$key], array_keys($choices)));
            }
            if ($groups) $rows[$post->ID] = array($lang, $row['title'], $raw, $groups);
        }
    }
    return $rows;
}

function luxureat_recipe_review() {
    if (!current_user_can('manage_options')) return;
    $rows = luxureat_recipe_import_plan();
    $version = 'luxureat-recipe-review-' . hash('sha256', serialize($rows));
    echo '<div class="wrap"><h1>食谱筛选核对</h1>';
    if (isset($_POST['adopt'])) {
        check_admin_referer($version);
        $saved = 0;
        foreach ($rows as $id => list($lang, $title, $raw, $groups)) {
            $data = json_decode($raw, true);
            $data['recipe'] += $groups;
            $after = wp_json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            if ($after && update_post_meta($id, '_luxureat_recipe_data', wp_slash($after), $raw)
                && get_post_meta($id, '_luxureat_recipe_data', true) === $after) {
                unset($rows[$id]);
                $saved++;
            }
        }
        echo '<p>已写入并回读 ' . (int) $saved . ' 篇，未保存 ' . count($rows) . ' 篇。</p></div>';
        return;
    }
    echo '<p>待核对 ' . count($rows) . ' 篇。仅保存下列未设置的筛选字段，跳过已填写或已清空的字段。保存后可在各篇食谱中修改。</p>';
    if ($rows) {
        echo '<form method="post"><table class="widefat striped"><thead><tr><th>食谱</th><th>地区</th><th>原料</th></tr></thead><tbody>';
        foreach ($rows as $id => list($lang, $title, $raw, $groups)) {
            echo '<tr><td>' . esc_html($lang . ' · ' . $title) . '</td>';
            foreach (array('regionIds','ingredientIds') as $key) {
                echo '<td>' . esc_html(isset($groups[$key]) ? implode(', ', $groups[$key]) : '已有设置') . '</td>';
            }
            echo '</tr>';
        }
        echo '</tbody></table>';
        wp_nonce_field($version);
        submit_button('保存已核对的食谱筛选', 'primary', 'adopt');
        echo '</form>';
    }
    echo '</div>';
}
