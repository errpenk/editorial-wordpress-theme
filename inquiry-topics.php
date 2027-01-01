<?php
defined('ABSPATH') || exit;

function luxureat_inquiry_topics($lang, $quote) {
    $copy = luxureat_display_text($lang);
    $topics = array();
    foreach ($copy as $key => $label) {
        if (!preg_match('/^inquiry-topic-((contact|quote)-[a-z0-9-]+)$/D', $key, $matches)) continue;
        if ($matches[2] === 'quote' && !$quote) continue;
        $id = $matches[1];
        $subject = sanitize_text_field($copy['inquiry-subject-' . $id] ?? '');
        if (trim($label) !== '' && $subject !== '') $topics[$id] = compact('label', 'subject');
    }
    return $topics;
}

// Previously cached forms submit the option's original WordPress value.
function luxureat_resolve_inquiry($lang, $quote, $value) {
    $topics = luxureat_inquiry_topics($lang, $quote);
    if (isset($topics[$value])) return $topics[$value];
    foreach ($topics as $topic) if ($topic['label'] === $value) return $topic;
    return null;
}

// Keep the page author's option text, order, and form-specific wording.
function luxureat_inquiry_options($content, $lang, $quote) {
    $topics = luxureat_inquiry_topics($lang, $quote);
    $ids = array_column($topics, 'label');
    $ids = $topics ? array_combine($ids, array_keys($topics)) : array();
    $tags = new WP_HTML_Tag_Processor($content);
    $inside = false;
    while ($tags->next_tag(array('tag_closers' => 'visit'))) {
        if ($tags->get_tag() === 'SELECT') {
            $inside = !$tags->is_tag_closer() && $tags->get_attribute('name') === 'inquiry_type';
            continue;
        }
        if (!$inside || $tags->get_tag() !== 'OPTION' || $tags->is_tag_closer()) continue;
        $value = $tags->get_attribute('value');
        if (!is_string($value) || $value === '') continue;
        $id = $ids[$value] ?? $value;
        if (!isset($topics[$id])) {
            $tags->set_attribute('disabled', true);
            $tags->set_attribute('hidden', true);
            continue;
        }
        $tags->set_attribute('value', $id);
        $tags->set_attribute('data-mail-subject', $topics[$id]['subject']);
    }
    return $tags->get_updated_html();
}
