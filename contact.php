<?php
defined('ABSPATH') || exit;

function luxureat_static_contact_ajax() {
    $is_zh = isset($_POST['lang']) && sanitize_key(wp_unslash($_POST['lang'])) === 'zh';
    $message = function ($zh, $en) use ($is_zh) { return $is_zh ? $zh : $en; };
    if (!isset($_POST['nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['nonce'])), 'luxureat_contact')) {
        wp_send_json_error(array('message' => $message('请刷新页面后重试。', 'Please refresh the page and try again.')), 403);
    }
    if (!empty($_POST['website'])) {
        wp_send_json_error(array('message' => $message('安全验证失败，请刷新页面后重试。', 'Security verification failed. Please refresh the page and try again.')), 403);
    }

    $name = isset($_POST['name']) ? trim(sanitize_text_field(wp_unslash($_POST['name']))) : '';
    $company = isset($_POST['company']) ? trim(sanitize_text_field(wp_unslash($_POST['company']))) : '';
    $product_industry = isset($_POST['product_industry']) ? trim(sanitize_text_field(wp_unslash($_POST['product_industry']))) : '';
    $estimated_quantity = isset($_POST['estimated_quantity']) ? trim(sanitize_text_field(wp_unslash($_POST['estimated_quantity']))) : '';
    $delivery_market = isset($_POST['delivery_market']) ? trim(sanitize_text_field(wp_unslash($_POST['delivery_market']))) : '';
    $target_date = isset($_POST['target_date']) ? trim(sanitize_text_field(wp_unslash($_POST['target_date']))) : '';
    $is_b2b_quote = isset($_POST['form_context']) && sanitize_key(wp_unslash($_POST['form_context'])) === 'b2b_quote';
    $phone = isset($_POST['phone']) ? trim(sanitize_text_field(wp_unslash($_POST['phone']))) : '';
    $raw_email = isset($_POST['email']) ? trim((string) wp_unslash($_POST['email'])) : '';
    $email = sanitize_email($raw_email);
    $inquiry_type = isset($_POST['inquiry_type']) ? trim(sanitize_text_field(wp_unslash($_POST['inquiry_type']))) : '';
    $content = isset($_POST['message']) ? trim(sanitize_textarea_field(wp_unslash($_POST['message']))) : '';
    $topic = luxureat_resolve_inquiry($is_zh ? 'zh' : 'en', $is_b2b_quote, $inquiry_type);
    if ($name === '' || ($raw_email === '' && $phone === '') || (!$is_b2b_quote && $content === '') || !$topic) {
        wp_send_json_error(array('message' => $message('请填写所有必填信息。', 'Please complete all required fields.')), 400);
    }
    if ($is_b2b_quote && $product_industry === '') {
        wp_send_json_error(array('message' => $message('请填写所有必填报价信息。', 'Please complete all required quote details.')), 400);
    }
    if (strlen($name) > 240 || strlen($company) > 360 || strlen($product_industry) > 360 || strlen($estimated_quantity) > 240 || strlen($delivery_market) > 360 || strlen($target_date) > 120 || strlen($phone) > 120 || strlen($content) > 12000 || ($raw_email !== '' && !is_email($email))) {
        wp_send_json_error(array('message' => $message('请检查所填信息后重试。', 'Please check the information and try again.')), 400);
    }

    $remote_address = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '';
    $rate_key = 'lux_contact_' . hash_hmac('sha256', $remote_address, wp_salt('nonce'));
    if (get_transient($rate_key)) {
        wp_send_json_error(array('message' => $message('信息已提交，请稍后再试。', 'Your message was submitted. Please wait before trying again.')), 429);
    }

    $inquiry_type = $topic['label'];
    $subject = $name . ' + ' . $topic['subject'];
    $body = "Nome: " . $name . "
"
        . "Azienda: " . ($company ?: 'Non fornito') . "
"
        . "Prodotto / Settore: " . ($product_industry ?: 'Non fornito') . "
"
        . ($is_b2b_quote ? "Quantità stimata: " . $estimated_quantity . "
"
            . "Mercato di consegna: " . $delivery_market . "
"
            . "Data di consegna desiderata: " . ($target_date ?: 'Non fornito') . "
" : '')
        . "Telefono / WeChat: " . ($phone ?: 'Non fornito') . "
"
        . "E-mail: " . ($email ?: 'Non fornito') . "

"
        . "Messaggio:
" . $content;
    $headers = $email !== '' ? array('Reply-To: ' . $name . ' <' . $email . '>') : array();
    $recipient = get_option('admin_email');
    $fields = compact('recipient', 'inquiry_type', 'name', 'company', 'product_industry', 'phone', 'email');
    $fields['message'] = $content;
    if ($is_b2b_quote) $fields += compact('estimated_quantity', 'delivery_market', 'target_date');
    $fields += luxureat_inquiry_attribution($is_b2b_quote);
    $ref = luxureat_inquiry_save($is_b2b_quote, $is_zh, $fields);
    if ($ref) $subject = '[' . $ref . '] ' . $subject;
    try {
        $accepted = wp_mail($recipient, $subject, $body, $headers);
    } catch (Throwable $e) {
        // A provider exception may occur after handoff. Do not retry or claim delivery.
        $accepted = null;
    }
    if ($accepted !== null) luxureat_inquiry_transport($ref, $accepted);
    if (!$accepted) {
        wp_send_json_error(array('message' => $message('暂时无法发送，请稍后再试。', 'Your message could not be sent. Please try again later.')), 500);
    }
    set_transient($rate_key, 1, 30);
    wp_send_json_success(array('message' => $message('信息已发送，我们会尽快与您联系。', 'Your message has been sent. We will be in touch soon.')));
}
add_action('wp_ajax_nopriv_luxureat_contact', 'luxureat_static_contact_ajax');
add_action('wp_ajax_luxureat_contact', 'luxureat_static_contact_ajax');
