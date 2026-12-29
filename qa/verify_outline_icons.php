<?php
define('ABSPATH', __DIR__ . '/');
require __DIR__ . '/../theme/outline-icons.php';

$icon = '<span class="material-symbols-outlined text-xl" data-icon="design_services" aria-hidden="true"></span>';
$mark = "<i data-icon='verified' class='sample material-symbols-outlined'></i>";
$unchanged = array(
    '<span data-icon="verified"></span>',
    '<span class="not-material-symbols-outlined" data-icon="verified"></span>',
    str_replace('design_services', 'unknown_icon', $icon),
    str_replace('</span>', 'Custom label</span>', $icon),
    "<!-- $icon -->", "<script>const text = '$icon';</script>", "<textarea>$mark</textarea>",
);
foreach ($unchanged as $fixture) {
    if (luxureat_outline_icons($fixture) !== $fixture) throw new RuntimeException('Unexpected changes outside the symbol placeholder.');
}
$result = luxureat_outline_icons('<button type="button">' . $icon . 'Label</button>' . $mark);
if (substr_count($result, '<svg class="lux-symbol" aria-hidden="true"') !== 2 ||
    !str_contains($result, '--pose:') || !str_contains($result, 'class="lux-ink"') ||
    !str_contains($result, '</svg></span>Label</button>') || $result !== luxureat_outline_icons($result)) {
    throw new RuntimeException('Both decorative icons must render once without changing their surrounding controls.');
}
echo "PASS inline symbols, reduced markup scope and idempotent output.\n";
