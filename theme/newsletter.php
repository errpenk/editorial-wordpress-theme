<?php
defined('ABSPATH') || exit;

function luxureat_static_bot_challenge() {
    $payload = time() . '.' . wp_generate_password(16, false, false);
    return $payload . '.' . hash_hmac('sha256', $payload, wp_salt('nonce'));
}

function luxureat_static_verify_bot_challenge() {
    $token = isset($_POST['bot_challenge']) ? sanitize_text_field(wp_unslash($_POST['bot_challenge'])) : '';
    $nonce = isset($_POST['bot_nonce']) ? sanitize_text_field(wp_unslash($_POST['bot_nonce'])) : '';
    $proof = isset($_POST['bot_proof']) ? sanitize_text_field(wp_unslash($_POST['bot_proof'])) : '';
    $parts = explode('.', $token);
    if (
        count($parts) !== 3 ||
        !ctype_digit($parts[0]) ||
        abs(time() - (int) $parts[0]) > 15 * MINUTE_IN_SECONDS ||
        !hash_equals(hash_hmac('sha256', $parts[0] . '.' . $parts[1], wp_salt('nonce')), $parts[2]) ||
        !preg_match('/^[a-f0-9]{32}$/', $nonce) ||
        !ctype_digit($proof) ||
        (int) $proof > 1000000 ||
        substr(hash('sha256', $token . ':' . $nonce . ':' . $proof), 0, 3) !== '000'
    ) {
        return false;
    }

    $replay_key = 'lux_bot_' . hash('sha256', $token . ':' . $nonce . ':' . $proof);
    if (get_transient($replay_key)) {
        return false;
    }
    set_transient($replay_key, 1, 15 * MINUTE_IN_SECONDS);
    return true;
}




function luxureat_static_mailpoet_subscribe($email) {
    if (!class_exists('\MailPoet\API\API')) {
        return new WP_Error('mailpoet_unavailable');
    }

    try {
        $api = \MailPoet\API\API::MP('v1');
        $lists = array_values(array_filter($api->getLists(), function ($list) {
            return isset($list['type']) && $list['type'] === 'default' && empty($list['deleted_at']);
        }));
        if (!$lists) {
            return new WP_Error('mailpoet_list_missing');
        }

        $preferred = array_values(array_filter($lists, function ($list) {
            return stripos($list['name'], 'LuxurEat') !== false;
        }));
        $list_id = (int) ($preferred ? $preferred[0]['id'] : $lists[0]['id']);
        $options = array('send_confirmation_email' => true, 'schedule_welcome_email' => true);
        try {
            $subscriber = $api->getSubscriber($email);
            $already_subscribed = isset($subscriber['status']) && $subscriber['status'] === 'subscribed';
            $api->subscribeToLists($subscriber['id'], array($list_id), $options);
            if ($already_subscribed) {
                return 'already_subscribed';
            }
        } catch (\MailPoet\API\MP\v1\APIException $error) {
            if ((int) $error->getCode() !== 4) {
                throw $error;
            }
            $api->addSubscriber(array('email' => $email), array($list_id), $options);
        }
        return 'confirmation_sent';
    } catch (\Throwable $error) {
        return new WP_Error('mailpoet_failed');
    }
}

function luxureat_static_newsletter_challenge_ajax() {
    nocache_headers();
    wp_send_json_success(array('nonce' => wp_create_nonce('luxureat_newsletter'), 'botChallenge' => luxureat_static_bot_challenge()));
}
add_action('wp_ajax_nopriv_luxureat_newsletter_challenge', 'luxureat_static_newsletter_challenge_ajax');
add_action('wp_ajax_luxureat_newsletter_challenge', 'luxureat_static_newsletter_challenge_ajax');

function luxureat_static_newsletter_ajax() {
    if (!isset($_POST['nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['nonce'])), 'luxureat_newsletter')) {
        wp_send_json_error(array('message' => "请刷新页面后重试。
Please refresh the page and try again."), 403);
    }
    if (!empty($_POST['company']) || !luxureat_static_verify_bot_challenge()) {
        wp_send_json_error(array('message' => "安全验证失败，请刷新页面后重试。
Security verification failed. Please refresh the page and try again."), 403);
    }
    $email = isset($_POST['email']) ? sanitize_email(wp_unslash($_POST['email'])) : '';
    if (!is_email($email)) {
        wp_send_json_error(array('message' => "请输入正确的邮箱格式。
Please enter a valid email address."), 400);
    }
    $remote_address = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : '';
    $rate_key = 'lux_newsletter_' . hash_hmac('sha256', strtolower($email) . '|' . $remote_address, wp_salt('nonce'));
    if (get_transient($rate_key)) {
        wp_send_json_error(array('message' => "确认邮件已经发送，请检查收件箱或垃圾邮件。
A confirmation email has already been sent. Please check your inbox or spam folder."), 429);
    }
    $subscribed = luxureat_static_mailpoet_subscribe($email);
    if (is_wp_error($subscribed)) {
        wp_send_json_error(array('message' => "订阅失败，请稍后再试。
Subscription failed. Please try again later."), 503);
    }
    set_transient($rate_key, '1', 10 * MINUTE_IN_SECONDS);
    wp_send_json_success(array('state' => 'confirmation_sent', 'message' => "如果该邮箱尚未订阅，确认邮件将会发送。请检查收件箱或垃圾邮件。
If this email is not already subscribed, a confirmation message will be sent. Please check your inbox or spam folder."));
}
add_action('wp_ajax_nopriv_luxureat_newsletter', 'luxureat_static_newsletter_ajax');
add_action('wp_ajax_luxureat_newsletter', 'luxureat_static_newsletter_ajax');
