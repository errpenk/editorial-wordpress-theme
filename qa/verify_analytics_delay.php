<?php
function luxureat_static_current_path() { return $GLOBALS['path'] ?? 'en/product'; }
function luxureat_static_aliases() { return array(); }
function luxureat_static_routes() { return array('en/product' => array()); }
$source = file_get_contents(__DIR__ . '/../theme/plugin-assets.php');
preg_match('/function luxureat_static_delay_analytics\(\$tag, \$handle, \$src\) \{.*?\n\}/s', $source, $match);
eval($match[0]);
$tag = '<script id="native-before">window.nativeConfig={current:true};</script><script async src="https://example.test/tag.js"></script><script id="native-after">currentConfig();</script>';
if (luxureat_static_delay_analytics($tag, 'google_gtagjs', '') !== '<template data-lux-analytics-scripts>' . $tag . '</template>') throw new RuntimeException('Native Google configuration must be inert until consent and preserved verbatim.');
if (luxureat_static_delay_analytics($tag, 'googlesitekit-events-provider-content-events', '') !== '<template data-lux-analytics-scripts>' . $tag . '</template>') throw new RuntimeException('Content events should wait for analytics consent.');
if (luxureat_static_delay_analytics($tag, 'other', '') !== $tag) throw new RuntimeException('Unrelated scripts changed.');
$GLOBALS['path'] = 'unmanaged';
if (luxureat_static_delay_analytics($tag, 'google_gtagjs', '') !== $tag) throw new RuntimeException('Unmanaged pages changed.');
echo "PASS delayed Google tag preserves the complete native loader and configuration without executing before consent.\n";

$source = file_get_contents(__DIR__ . '/../theme/page-migration.php');
preg_match('/function luxureat_home_analytics.*?\n\}/s', $source, $match);
eval($match[0]);
$footer = '<!-- lux:scripts:end -->';
$stats = '<script>function baiduseo_getBrowserType(){} const action="baiduseo_liuliang_log"; ns.baiduseo_sendRequest();</script>';
if (luxureat_home_analytics($footer . $stats . $tag) !== $footer . '<template data-lux-analytics-scripts>' . $stats . '</template>' . $tag) throw new RuntimeException('Only defer the inline footer logger.');
foreach (array($stats, $stats . $footer . $tag, $footer . str_replace('ns.baiduseo_sendRequest()', '', $stats)) as $other) {
    if (luxureat_home_analytics($other) !== $other) throw new RuntimeException('Unexpected analytics change.');
}
