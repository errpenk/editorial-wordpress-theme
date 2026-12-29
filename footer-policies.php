<?php
defined('ABSPATH') || exit;

// The first heading in the published modal is its public title. The block
// name is an editor label and may include a language or an internal prefix.
function luxureat_footer_policy_label($html) {
    if (!$html || !class_exists('DOMDocument')) return '';
    $document = new DOMDocument();
    if (!$document->loadHTML('<?xml encoding="UTF-8"><body>' . $html . '</body>', LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) return '';
    $heading = $document->getElementsByTagName('h2')->item(0);
    if (!$heading) return '';
    $xpath = new DOMXPath($document);
    foreach ($xpath->query('//script|//style|//template|//*[@hidden or @aria-hidden="true"]') as $hidden) {
        $hidden->parentNode->removeChild($hidden);
    }
    if (!$xpath->query('ancestor::body', $heading)->length) return '';
    $label = trim(preg_replace('/\s+/u', ' ', $heading->textContent));
    $heading->parentNode->removeChild($heading);
    return preg_match('/\S/u', $document->textContent) ? $label : '';
}

function luxureat_footer_policies($lang) {
    $icons = array(
        'privacy' => '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.68 0C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.5 3.8 17 5 19 5a1 1 0 0 1 1 1z"></path>',
        'cookie' => '<path d="M12 2a10 10 0 1 0 10 10 4 4 0 0 1-5-5 4 4 0 0 1-5-5"></path><circle cx="8.5" cy="8.5" r=".5" fill="currentColor"></circle><circle cx="9" cy="15" r=".5" fill="currentColor"></circle><circle cx="15" cy="13" r=".5" fill="currentColor"></circle>',
        'terms' => '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v4a2 2 0 0 0 2 2h4"></path><path d="M10 9H8"></path><path d="M16 13H8"></path><path d="M16 17H8"></path>',
        'shipping' => '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path><path d="M15 18H9"></path><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14"></path><circle cx="17" cy="18" r="2"></circle><circle cx="7" cy="18" r="2"></circle>',
    );
    // The directory moves this container into its own disclosure on mobile.
    $html = '<div class="lux-footer-legal">';
    foreach ($icons as $role => $icon) {
        $label = luxureat_footer_policy_label(luxureat_shared_html($role, $lang));
        if ($label === '') continue;
        $html .= '<button type="button" class="lux-with-icon" data-footer-modal="' . $role . '">'
            . '<svg class="lux-lucide lux-inline-icon" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $icon . '</svg>' . esc_html($label) . '</button>';
    }
    return $html . '</div>';
}
