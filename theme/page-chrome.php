<?php
defined('ABSPATH') || exit;
require_once __DIR__ . '/templates/document.php';

function luxureat_site_header($lang) {
    $zh = $lang === 'zh';
    $menu = $zh ? '菜单' : 'Menu';
    ?><header class="lux-header">
  <?php echo luxureat_header_logo($lang); ?>
  <nav class="lux-nav" aria-label="navigation"><?php echo luxureat_page_navigation($lang); ?></nav>
  <div class="lux-actions">
    <button class="lux-icon-action lux-global-search-trigger" type="button" data-global-search-open aria-label="<?php echo $zh ? '全站搜索' : 'Search site'; ?>" aria-haspopup="dialog"><svg class="lux-lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg></button>
    <?php if (($lux_zh_url = luxureat_language_url('zh')) && ($lux_en_url = luxureat_language_url('en'))) : ?>
    <span class="lux-lang"><a<?php if ($zh) echo ' class="active"'; ?> href="<?php echo esc_url($lux_zh_url); ?>">ZH</a><span>/</span><a<?php if (!$zh) echo ' class="active"'; ?> href="<?php echo esc_url($lux_en_url); ?>">EN</a></span>
    <?php endif; ?>
    <button class="lux-menu" type="button" data-open="<?php echo $zh ? '关闭' : 'Close'; ?>" data-closed="<?php echo $menu; ?>" aria-expanded="false"><?php echo $menu; ?></button>
  </div>
</header><?php
}

function luxureat_site_footer($lang, $friends = false) {
    echo luxureat_shared_html('newsletter', $lang); ?>
<footer class="lux-footer">
  <div class="lux-footer-grid">
    <div class="lux-footer-brand"><?php echo luxureat_shared_html('footer-brand', $lang); ?><?php echo luxureat_footer_policies($lang); ?></div>
    <nav><?php echo luxureat_page_navigation($lang, true); ?></nav>
    <?php echo luxureat_shared_html('footer-social', $lang); ?>
    <?php echo luxureat_shared_html('footer-contact', $lang); ?>
  </div>
  <?php if ($friends && $lang === 'zh') { require_once __DIR__ . '/footer-friends.php'; echo luxureat_footer_friends(); } ?>
  <?php echo luxureat_shared_html('footer-bottom', $lang); ?>
</footer><?php
}
