<?php
defined('ABSPATH') || exit;

// Only render symbols that the current WordPress page requests. The pose
// belongs to a moving part, so a lid can lift without lifting its plate.
function luxureat_outline_icons($content) {
    $symbols = array(
        'design_services' => '<path style="--pose:translateY(-4px) rotate(-8deg)" d="M5 26a15 15 0 0 1 30 0M17 7h6m-3 0v4M10 22a11 11 0 0 1 6-6"/><path d="M2 26h36l-3.5 5h-29L2 26ZM8 34h24"/>',
        'travel_explore' => '<path d="M25 35a16 16 0 1 1 10-18M4 20h19M7 11h25M7 29h15M20 4c-9 8-9 24 0 32m0-32c4 4 6 8 6.5 13"/><g style="--pose:translateY(-4px)"><path d="M36.5 25.5c0 4-6.5 10.5-6.5 10.5s-6.5-6.5-6.5-10.5a6.5 6.5 0 1 1 13 0Z"/><circle cx="30" cy="25.5" r="2"/></g>',
        'verified' => '<path style="--pose:rotate(36deg)" d="M20 3l5.2 3.2 6.1.7 1.8 5.9 3.9 4.7-2 5.9.4 6.2-5.7 2.3-4 4.7L20 35l-5.7 1.6-4-4.7-5.7-2.3.4-6.2-2-5.9 3.9-4.7 1.8-5.9 6.1-.7Z"/><circle cx="20" cy="20" r="10.8"/><path class="lux-ink" d="m15 20 3.5 3.5 6.5-7"/>',
        'history_edu' => '<path d="M20 10C15 6 9 6 3 7v24c6-1 12-1 17 3 5-4 11-4 17-3V7c-6-1-12-1-17 3v24M8 14l7 1m-7 5 7 1"/><path style="--pose:scaleX(.45);transform-origin:left" d="M20 10c4-4 8-6 13-7v23c-5 1-9 3-13 8Z"/>',
        'lightbulb' => '<path d="M15 27c0-6-5-6-5-13a10 10 0 1 1 20 0c0 7-5 7-5 13ZM15 31h10m-8 4h6"/><path class="lux-ink" d="M20 26v-8l-4-4m4 4 4-4"/><path style="--pose:scale(1.22)" d="M4 14h2m1-8 2 2m-2 14 2-2m27-6h-2m-1-8-2 2m2 14-2-2"/>',
        'eco' => '<g style="--pose:rotate(-9deg);transform-origin:20% 85%"><path d="M9 31C-1 5 23 12 33 4c3 23-5 33-24 27Z"/><path class="lux-ink" d="M4 36 27 14m-11 10v-6m0 6h7"/></g>',
        'tune' => '<path d="M4 10h32M4 20h32M4 30h32"/><path style="--pose:translateX(10px)" d="M12 6v8m5 12v8"/><path style="--pose:translateX(-10px)" d="M27 16v8"/>',
        'hub' => '<g style="--pose:rotate(30deg)"><circle cx="20" cy="20" r="6"/><circle cx="20" cy="6" r="4"/><circle cx="7" cy="28" r="4"/><circle cx="33" cy="28" r="4"/><path d="M20 10v4m-9 12 4-3m10 0 4 3"/></g>',
        'restaurant' => '<path style="--pose:rotate(9deg)" d="M6 4v10a5 5 0 1 0 10 0V4m-5 0v10m0 5v17"/><path style="--pose:rotate(-9deg)" d="M31 36V4c-5 3-8 10-8 16v2h8"/>',
        'corporate_fare' => '<path d="M3 35h34M7 35V5h16v30m0-21h10v21M13 35v-8h4v8"/><path class="lux-ink" d="M12 11h6m-6 5h6m-6 5h6m9-1h2m-2 5h2m-2 5h2"/>',
        'branding_watermark' => '<g style="--pose:rotate(-12deg)"><path d="m4 19 16 16a2 2 0 0 0 3 0l12-12a2 2 0 0 0 0-3L19 4H4Z"/><circle cx="12" cy="12" r="3"/><path d="m16 24 8-8m-4 12 5-5"/></g>',
        'workspace_premium' => '<path d="M11 23 6 36l8-3 4 4 2-10 2 10 4-4 8 3-5-13"/><circle cx="20" cy="15" r="12"/><path style="--pose:rotate(72deg)" d="m20 8 2 5 5 .4-4 3.6 1.4 5L20 19l-4.4 3 1.4-5-4-3.6 5-.4Z"/>',
        'hotel' => '<path d="M4 7v27M4 24h32v10M4 29h32M18 24V14h12a6 6 0 0 1 6 6v4"/><circle style="--pose:translateY(-4px)" cx="11" cy="18" r="4"/>',
        'directions_boat' => '<path style="--pose:rotate(-8deg)" d="M10 28 4 19l16-6 16 6-6 9M9 17V9h22v8M16 9V4h8v5m-4 4v14"/><path class="lux-ink" d="M3 33q4 4 8.5 0t8.5 0 8.5 0 8.5 0"/>',
        'flight' => '<path style="--pose:translate(2px,-2px) rotate(-10deg)" d="m5 18 5-4 10 1 9-9q6-5 6 1 0 2-2 4l-9 9 2 11-4 4-6-10-6 5-1 5-3-3-2-6 6-2 4-4Z"/>',
        'train' => '<rect x="8" y="4" width="24" height="26" rx="5"/><path d="M8 18h24M14 30l-5 6m17-6 5 6M16 9h8"/><path style="--pose:scaleX(1.4)" d="M14 24h1m10 0h1"/>',
        'casino' => '<g style="--pose:rotate(90deg)"><rect x="6" y="6" width="28" height="28" rx="5"/><path d="M13 13h1m12 0h1m-7 7h.5M13 27h1m12 0h1" stroke-width="3"/></g>',
        'local_shipping' => '<path style="--pose:translateY(-2px)" d="M7 28H3V8h21v20H14m10-12h7l6 7v5h-3m-10 0h3"/><circle cx="10.5" cy="29" r="3.5"/><circle cx="30.5" cy="29" r="3.5"/>',
        'flight_takeoff' => '<path d="M4 35h32"/><path style="--pose:translate(2px,-3px)" d="M5 19l8 3 6-3-8-10 4-1 12 8 5-2q5-2 4 3L12 28H8Z"/>',
        'phone_in_talk' => '<path d="M6 5h7l3 9-5 4c2 5 6 9 11 11l4-5 9 3v7c-1 5-16 0-23-7S1 6 6 5Z"/><path style="--pose:scale(1.25);transform-origin:bottom left" d="M22 4a14 14 0 0 1 14 14M22 11a7 7 0 0 1 7 7"/>',
        'mail' => '<rect x="4" y="8" width="32" height="24" rx="3"/><path style="--pose:scaleY(-.65);transform-origin:top" d="m4 11 16 11 16-11"/>',
        'health_and_safety' => '<path d="M5 8 20 3l15 5v10q0 12-15 19Q5 30 5 18Z"/><path style="--pose:rotate(90deg)" d="M20 12v14m-7-7h14"/>',
        'fact_check' => '<path d="M14 7H7v29h26V7h-7m-12-3h12v7H14Z"/><path class="lux-ink" d="m13 23 5 5 9-10"/>',
        'public' => '<circle cx="20" cy="20" r="16"/><path d="M4 20h32M7 11h26M7 29h26"/><ellipse style="--pose:scaleX(.25)" cx="20" cy="20" rx="8" ry="16"/>',
        'expand_more' => '<path style="--pose:translateY(3px)" d="m10 15 10 10 10-10"/>',
        'arrow_forward' => '<path style="--pose:translateX(4px)" d="M5 20h28M22 9l11 11-11 11"/>',
        'arrow_downward' => '<path style="--pose:translateY(4px)" d="M20 5v28M9 22l11 11 11-11"/>',
    );
    $symbols['room_service'] = $symbols['design_services'];
    $symbols['restaurant_menu'] = $symbols['restaurant'];

    // Keep classes, states and dimensions of the existing controls. Unknown
    // names, nonempty elements and already rendered symbols pass through.
    $pattern = <<<'PATTERN'
~(?:<!--.*?-->|<(script|style|textarea|pre|code)\b[^>]*>.*?</\1>)(*SKIP)(*F)
|(?<open><(?<tag>span|i)\b[^<>]*?\sdata-icon=["'](?<name>[a-z_]+)["'][^<>]*>)\s*</\k<tag>>~sx
PATTERN;
    return preg_replace_callback($pattern, function ($match) use ($symbols) {
        $name = $match['name'];
        if (!isset($symbols[$name]) || !preg_match('~\sclass=["\'](?:[^"\']*\s)?material-symbols-outlined(?:\s|["\'])~', $match['open'])) return $match[0];
        return $match['open'] . '<svg class="lux-symbol" aria-hidden="true" width="1em" height="1em" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'
            . $symbols[$name] . '</svg></' . $match['tag'] . '>';
    }, $content) ?? $content;
}
