<?php
defined('ABSPATH') || exit;

function luxureat_static_search_metadata_endpoint() {
    $request_uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '';
    $request_path = parse_url($request_uri, PHP_URL_PATH);
    $files = array(
        '/google053137c136af2773.html' => array('google053137c136af2773.html', 'text/html; charset=UTF-8'),
        '/robots.txt' => array('robots.txt', 'text/plain; charset=UTF-8'),
        '/llms.txt' => array('llms.txt', 'text/plain; charset=UTF-8'),
        '/.well-known/ard.json' => array('.well-known/ard.json', 'application/ard+json; charset=UTF-8'),
        '/sitemap.xml' => array('sitemap.xml', 'application/xml; charset=UTF-8'),
    );

    if (!isset($files[$request_path])) {
        return;
    }

    $native_metadata = luxureat_root_metadata($request_path);
    if (is_string($native_metadata)) {
        status_header(200); nocache_headers(); header('Content-Type: ' . $files[$request_path][1]);
        if (strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') echo $native_metadata;
        exit;
    }
    $file = get_template_directory() . '/' . $files[$request_path][0];
    if (!is_file($file) || !is_readable($file)) {
        return;
    }

    status_header(200);
    header_remove('X-Robots-Tag');
    header_remove('X-Powered-By');
    header_remove('Set-Cookie');
    header_remove('Pragma');
    header_remove('Expires');
    header_remove('Vary');
    header('Content-Type: ' . $files[$request_path][1], true);
    header('Cache-Control: public, max-age=3600, stale-while-revalidate=86400', true);
    header('Expires: ' . gmdate('D, d M Y H:i:s', time() + HOUR_IN_SECONDS) . ' GMT', true);
    header('Vary: Accept-Encoding', true);
    header('X-Content-Type-Options: nosniff', true);
    if (!isset($_SERVER['REQUEST_METHOD']) || strtoupper((string) $_SERVER['REQUEST_METHOD']) !== 'HEAD') {
        readfile($file);
    }
    exit;
}
add_action('init', 'luxureat_static_search_metadata_endpoint', -100);

function luxureat_static_search_dates_endpoint() {
    $request_uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '';
    if (parse_url($request_uri, PHP_URL_PATH) !== '/luxureat-search-dates.json') return;
    $dates = array();
    foreach (luxureat_cms_posts('blog') as $post) {
        $id = get_post_meta($post->ID, '_luxureat_source_id', true);
        if ($id) $dates[$id] = get_the_date('Y-m-d H:i:s', $post);
    }
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: public, max-age=300, stale-while-revalidate=300');
    echo wp_json_encode($dates);
    exit;
}
add_action('init', 'luxureat_static_search_dates_endpoint', -99);

function luxureat_sogou_site_verification() {
    $request_uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '';
    if (parse_url($request_uri, PHP_URL_PATH) !== '/sogousiteverification.txt') {
        return;
    }

    $file = get_template_directory() . '/sogousiteverification.txt';
    if (!is_file($file) || !is_readable($file)) {
        return;
    }

    status_header(200);
    nocache_headers();
    header('Content-Type: text/plain; charset=UTF-8');
    readfile($file);
    exit;
}
add_action('template_redirect', 'luxureat_sogou_site_verification', -100);

function luxureat_baidu_site_verification() {
    $request_uri = isset($_SERVER['REQUEST_URI']) ? wp_unslash($_SERVER['REQUEST_URI']) : '';
    if (parse_url($request_uri, PHP_URL_PATH) !== '/baidu_verify_codeva-unoYAk5W8p.html') {
        return;
    }

    status_header(200);
    nocache_headers();
    header('Content-Type: text/html; charset=UTF-8');
    echo '6c9c028426f2f70621969ba37ffb0ae3';
    exit;
}
add_action('template_redirect', 'luxureat_baidu_site_verification', -100);

function luxureat_cms_canonical($canonical) {
    if (!is_singular('post') || is_preview()) return $canonical;
    $post = get_queried_object();
    if (!$post || $post->post_status !== 'publish') return $canonical;
    $source = get_post_meta($post->ID, '_luxureat_source_id', true);
    $lang = get_post_meta($post->ID, '_luxureat_lang', true);
    $kind = get_post_meta($post->ID, '_luxureat_kind', true);
    if (!$source || !$lang || !$kind) return $canonical;
    foreach (luxureat_static_seo_catalog(false) as $route => $meta) {
        if (($meta['cms_source'] ?? '') === $source && ($meta['cms_kind'] ?? '') === $kind && $meta['lang'] === $lang) {
            return luxureat_seo_canonical($post, $route);
        }
    }
    return $canonical;
}
add_filter('wpseo_canonical', 'luxureat_cms_canonical');
add_filter('wpseo_opengraph_url', 'luxureat_cms_canonical');

function luxureat_static_disable_yoast_output() {
    $path = luxureat_static_current_path();
    $path = $path === '' || $path === '__home' ? 'zh' : $path;
    $aliases = luxureat_static_aliases();
    $route = isset($aliases[$path]) ? $aliases[$path] : $path;
    if (!isset(luxureat_static_seo_catalog(false)[$route]) || !function_exists('YoastSEO')) {
        return;
    }

    $front_end = YoastSEO()->classes->get(Yoast\WP\SEO\Integrations\Front_End_Integration::class);
    remove_action('wpseo_head', array($front_end, 'present_head'), -9999);
}
add_action('template_redirect', 'luxureat_static_disable_yoast_output', -20);

function luxureat_static_public_plugin_output() {
    $path = luxureat_static_current_path();
    $path = $path === '' || $path === '__home' ? 'zh' : $path;
    $aliases = luxureat_static_aliases();
    $route = isset($aliases[$path]) ? $aliases[$path] : $path;
    $object = get_queried_object();
    $category = isset($object->taxonomy) && $object->taxonomy === 'category';
    if (!isset(luxureat_static_seo_catalog(false)[$route]) && !is_singular(array('post', 'page')) && !$category) return;
    add_filter('jetpack_photon_skip_image', '__return_true');
    if (!is_user_logged_in() && in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', array('GET', 'HEAD'), true)) {
        // Newsletter proofs expire in 15 minutes, so cached HTML must stay younger.
        do_action('litespeed_control_set_ttl', 300);
    }
    global $wp_filter;
    foreach (array('wp' => 'baiduseo_init_session', 'wp_head' => 'baiduseo_mainpage') as $hook => $method) {
        if ($hook === 'wp' && (is_user_logged_in() || !in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', array('GET', 'HEAD'), true))) continue;
        if (!isset($wp_filter[$hook])) continue;
        // The theme owns public metadata; anonymous content needs no SEO-plugin session.
        foreach ($wp_filter[$hook]->callbacks as $priority => $callbacks) {
            foreach ($callbacks as $entry) {
                $callback = $entry['function'];
                if (is_array($callback) && $callback[0] instanceof baiduseo_common && $callback[1] === $method) {
                    remove_action($hook, $callback, $priority);
                }
            }
        }
    }
}
add_action('wp', 'luxureat_static_public_plugin_output', 0);

function luxureat_static_seo_head() {
    $path = luxureat_static_current_path();
    $path = $path === '' || $path === '__home' ? 'zh' : $path;
    $aliases = luxureat_static_aliases();
    $route = isset($aliases[$path]) ? $aliases[$path] : $path;
    $catalog = luxureat_static_seo_catalog(false);
    if (!isset($catalog[$route])) {
        return;
    }

    $meta = $catalog[$route];
    if (!luxureat_content_route_available($route)) return;
    $post = get_post($meta['native_id']);
    $meta += luxureat_route_seo_text($route);
    if (($meta['cms_kind'] ?? '') !== 'page') {
        if ($post) {
            $meta['datePublished'] = get_the_date('c', $post);
            $meta['dateModified'] = $meta['cms_kind'] === 'blog' ? luxureat_blog_modified_date($post) : get_the_modified_date('c', $post);
        }
    }
    if ($post && ($meta['cms_kind'] ?? '') === 'recipe') {
        $article = luxureat_recipe_article($post);
        if (is_wp_error($article)) return;
        $meta = array_replace($meta, luxureat_recipe_seo($article));
    }
    $canonical = luxureat_seo_canonical($post, $route);
    $image = luxureat_seo_image($post);
    $twitter_image = metadata_exists('post', $post->ID, '_yoast_wpseo_twitter-image') || metadata_exists('post', $post->ID, '_yoast_wpseo_twitter-image-id') ? luxureat_seo_image($post, 'twitter') : $image;
    $group = isset($meta['group']);
    if ($group && $meta['group'] !== 'caviar') {
        $image = $twitter_image = $GLOBALS['luxureat_category_image'][$route] ?? '';
    }
    $site = get_option('wpseo_titles', array());
    $site_name = $site['website_name'] ?? get_bloginfo('name');
    $publisher = array('@type'=>'Organization', 'name'=>$site['company_name'] ?? $site_name, 'url'=>luxureat_static_url('zh'));
    $logo = !empty($site['company_logo_id']) ? wp_get_attachment_image_url((int) $site['company_logo_id'], 'full') : '';
    if ($logo) $publisher['logo'] = array('@type'=>'ImageObject', 'url'=>$logo);
    echo '<link rel="canonical" href="' . esc_url($canonical) . '">' . "
";
    if ($meta['indexable'] && !(in_array($route, array('zh/product', 'en/product'), true) && isset($_GET['category']))) {
        echo '<link rel="alternate" hreflang="' . ($meta['lang'] === 'zh' ? 'zh-CN' : 'en') . '" href="' . esc_url($canonical) . '">' . "
";
        $alternate = $catalog[$meta['alternate']] ?? null;
        if ($alternate && $alternate['indexable'] && luxureat_content_route_available($meta['alternate'])) {
            echo '<link rel="alternate" hreflang="' . ($alternate['lang'] === 'zh' ? 'zh-CN' : 'en') . '" href="' . esc_url(luxureat_seo_canonical(get_post($alternate['native_id']), $meta['alternate'])) . '">' . "
";
        }
    }
    $content_type = isset($meta['contentType']) ? $meta['contentType'] : $meta['type'];
    $is_article = in_array($meta['type'], array('Article', 'NewsArticle'), true);
    $og_type = $is_article ? 'article' : ($content_type === 'Product' ? 'product' : 'website');
    echo '<meta property="og:type" content="' . esc_attr($og_type) . '">' . "
";
    echo '<meta property="og:site_name" content="' . esc_attr($site_name) . '">' . "
";
    echo '<meta property="og:locale" content="' . esc_attr($meta['lang'] === 'zh' ? 'zh_CN' : 'en_US') . '">' . "
";
    echo '<meta property="og:title" content="' . esc_attr($group ? $meta['title'] : luxureat_seo_text($post, '_yoast_wpseo_opengraph-title', $meta['title'])) . '">' . "
";
    echo '<meta property="og:description" content="' . esc_attr($group ? $meta['description'] : luxureat_seo_text($post, '_yoast_wpseo_opengraph-description', $meta['description'])) . '">' . "
";
    echo '<meta property="og:url" content="' . esc_url($canonical) . '">' . "
";
    if ($image !== '') echo '<meta property="og:image" content="' . esc_url($image) . '">' . "
";
    echo '<meta name="twitter:card" content="summary_large_image">' . "
";
    echo '<meta name="twitter:title" content="' . esc_attr($group ? $meta['title'] : luxureat_seo_text($post, '_yoast_wpseo_twitter-title', $meta['title'])) . '">' . "
";
    echo '<meta name="twitter:description" content="' . esc_attr($group ? $meta['description'] : luxureat_seo_text($post, '_yoast_wpseo_twitter-description', $meta['description'])) . '">' . "
";
    if ($twitter_image !== '') echo '<meta name="twitter:image" content="' . esc_url($twitter_image) . '">' . "
";
    $schema = array(
        '@context' => 'https://schema.org',
        '@type' => $content_type,
        'name' => $meta['title'],
        'headline' => $is_article ? $meta['title'] : null,
        'description' => $meta['description'],
        'keywords' => null,
        'url' => $canonical,
        'image' => $image !== '' ? $image : null,
        'inLanguage' => $content_type === 'Product' ? null : ($meta['lang'] === 'zh' ? 'zh-CN' : 'en'),
        'isPartOf' => $content_type === 'Product' ? null : array('@type' => 'WebSite', 'name' => $site_name, 'url' => luxureat_static_url('zh')),
        'sku' => $content_type === 'Product' ? $meta['sku'] : null,
        'brand' => $content_type === 'Product' ? array('@type' => 'Brand', 'name' => $meta['brand']) : null,
        'category' => in_array($content_type, array('Product', 'Recipe'), true) ? $meta['category'] : null,
        'startDate' => $meta['type'] === 'Event' ? $meta['startDate'] : null,
        'endDate' => $meta['type'] === 'Event' ? $meta['endDate'] : null,
        'eventStatus' => $meta['type'] === 'Event' ? 'https://schema.org/EventScheduled' : null,
        'eventAttendanceMode' => $meta['type'] === 'Event' ? 'https://schema.org/OfflineEventAttendanceMode' : null,
        'location' => $meta['type'] === 'Event' ? array('@type' => 'Place', 'name' => $meta['location'], 'address' => array('@type' => 'PostalAddress', 'name' => $meta['location'], 'addressLocality' => $meta['city'], 'addressCountry' => $meta['country'])) : null,
        'organizer' => $meta['type'] === 'Event' ? $publisher : null,
        'totalTime' => $meta['type'] === 'Recipe' && $meta['totalTime'] ? $meta['totalTime'] : null,
        'recipeYield' => $meta['type'] === 'Recipe' ? $meta['yield'] : null,
        'recipeIngredient' => $meta['type'] === 'Recipe' ? $meta['ingredients'] : null,
        'recipeInstructions' => $meta['type'] === 'Recipe' ? array_map(function ($step) { return array('@type' => 'HowToStep', 'text' => $step); }, $meta['instructions']) : null,
        'nutrition' => $meta['type'] === 'Recipe' && $meta['nutrition'] ? array('@type' => 'NutritionInformation', 'description' => $meta['nutrition']) : null,
        'author' => $meta['type'] === 'Recipe' || $is_article ? array('@type' => 'Organization', 'name' => isset($meta['author']) ? $meta['author'] : $publisher['name'], 'url' => luxureat_static_url('zh')) : null,
        'datePublished' => $is_article && !empty($meta['datePublished']) ? $meta['datePublished'] : null,
        'dateModified' => $is_article && !empty($meta['datePublished']) ? ($meta['dateModified'] ?? $meta['datePublished']) : null,
        'publisher' => $is_article || $content_type === 'WebPage' ? $publisher : null,
    );
    if ($group) {
        $items = luxureat_category_items($meta);
        $schema['mainEntity'] = array('@type'=>'ItemList', 'numberOfItems'=>count($items), 'itemListElement'=>$items);
        $schema['isPartOf'] = array('@type'=>'CollectionPage','url'=>luxureat_static_url($meta['cms_source']));
    }
    $geo_schema = $group ? null : luxureat_seo_geo_schema($post, $route);
    if ($geo_schema === null) {
        if ($is_article || $meta['type'] === 'Recipe') $schema['keywords'] = luxureat_post_keywords($post->ID);
        $schema = array_filter($schema, function ($value) { return $value !== null; });
    } else {
        $schema = $geo_schema;
    }
    if ($schema) echo '<script type="application/ld+json">' . wp_json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . '</script>' . "
";
    if ($route === 'zh' && $geo_schema === null) {
        echo '<script type="application/ld+json">' . wp_json_encode(array('@context' => 'https://schema.org', '@type' => 'WebSite', 'name' => $site_name, 'url' => luxureat_static_url('zh')), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . '</script>' . "
";
    }
    $parent_slugs = array('Article' => 'blog', 'NewsArticle' => 'brand', 'Event' => 'brand', 'Recipe' => 'recipe');
    $trail = array();
    if ($schema && ($group || $content_type === 'Product')) {
        $trail = luxureat_catalogue_trail($route);
    } elseif ($schema && isset($parent_slugs[$content_type])) {
        foreach (array('', $parent_slugs[$content_type]) as $slug) {
            $name = luxureat_public_page_label($meta['lang'], $slug);
            if ($name === '') continue;
            $trail[] = array('@type'=>'ListItem', 'position'=>count($trail) + 1, 'name'=>$name, 'item'=>luxureat_public_page_url($meta['lang'], $slug));
        }
        $label = trim($post->post_title ?? '');
        if ($content_type === 'NewsArticle') {
            $nodes = $schema['@graph'] ?? array($schema);
            $key = is_array($nodes) ? luxureat_schema_page_node_key($nodes, 'NewsArticle', $canonical) : null;
            if ($key !== null && is_string($nodes[$key]['name'] ?? null)) $label = $nodes[$key]['name'];
        }
        if ($label !== '') $trail[] = array('@type'=>'ListItem', 'position'=>count($trail) + 1, 'name'=>$label, 'item'=>$canonical);
        if (count($trail) < 2 || $label === '') $trail = array();
    }
    if ($trail) {
        $breadcrumb = array('@context'=>'https://schema.org', '@type'=>'BreadcrumbList', 'itemListElement'=>$trail);
        echo '<script type="application/ld+json">' . wp_json_encode($breadcrumb, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT) . '</script>' . "
";
    }
}
remove_action('wp_head', 'rel_canonical');
add_action('wp_head', 'luxureat_static_seo_head', 1);
