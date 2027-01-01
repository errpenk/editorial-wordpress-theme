<?php
defined('ABSPATH') || exit;

// Only these four editors share the single JSON record format. Gallery,
// news and page backgrounds have their own version and storage rules.
function luxureat_post_editor($id) {
    $kind = get_post_meta($id, '_luxureat_kind', true);
    return in_array($kind, array('product', 'recipe', 'event', 'story'), true) ? $kind : '';
}

add_action('admin_enqueue_scripts', function ($hook) {
    if (!in_array($hook, array('post.php', 'post-new.php'), true)) return;
    $post = get_post();
    if (!$post) return;
    $background = $post->post_type === 'page' && luxureat_page_background_roles(get_post_meta($post->ID, '_luxureat_migration_route', true));
    if (!$background && !luxureat_post_editor($post->ID)) return;
    wp_enqueue_media(array('post' => $post->ID));
    wp_enqueue_script('luxureat-product-editor', get_template_directory_uri() . '/assets/js/product-editor.js', array('media-editor'), filemtime(__DIR__ . '/assets/js/product-editor.js'), true);
});

add_action('save_post_post', function ($id, $post) {
    $kind = luxureat_post_editor($id);
    if (!$kind || wp_is_post_revision($id) || wp_is_post_autosave($id) || !current_user_can('edit_post', $id)) return;
    $field = 'luxureat_' . $kind;
    $nonce = $_POST[$field . '_nonce'] ?? '';
    if (!isset($_POST[$field]) || !is_string($nonce) || !wp_verify_nonce(wp_unslash($nonce), 'luxureat-' . $kind . '-editor')) return;
    $input = wp_unslash($_POST[$field]);
    $key = '_' . $field . '_data';
    $before = get_post_meta($id, $key, true);
    if (is_array($input) && is_string($input['version'] ?? null) && hash_equals(hash('sha256', $before), $input['version'])) {
        $validate = $field . '_editor_data';
        $data = $validate($post, $input);
        if (!is_wp_error($data)) {
            $after = wp_json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            if ($after === $before || ($after !== false && update_post_meta($id, $key, wp_slash($after), $before))) return;
        }
    }
    add_filter('redirect_post_location', function ($url) use ($field) { return add_query_arg($field . '_error', '1', $url); });
}, 10, 2);
