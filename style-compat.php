<?php
defined('ABSPATH') || exit;

// A PHP worker may still have the previous templates or stylesheet helper
// cached after the theme directory switches. Both names take a sheet name.
// Only forward to an existing implementation, without adding a second tag.
if (!function_exists('luxureat_inline_style') && function_exists('luxureat_style_tag')) {
    function luxureat_inline_style($name) {
        return luxureat_style_tag($name);
    }
} elseif (!function_exists('luxureat_style_tag') && function_exists('luxureat_inline_style')) {
    function luxureat_style_tag($name) {
        return luxureat_inline_style($name);
    }
}
