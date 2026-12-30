# Chinese text analysis for Yoast

This [WordPress plugin](luxureat-yoast-chinese.php) ships separately from the theme. Keep its installed path at `wp-content/plugins/luxureat-yoast-chinese/luxureat-yoast-chinese.php`.

When an editor opens a record marked as Chinese, the plugin uses the browser's `Intl.Segmenter` to prepare a copy for Yoast. It preserves the author's focus keyphrase and maps Chinese sentence endings to separators that Yoast recognizes.

The original post, public HTML, English records and scoring rules remain unchanged. Yoast calculates and stores the scores. Segmentation depends on browser support.

Run `node integrations/qa/verify_yoast_chinese.cjs` from the repository root to check keyphrases, decimals, long sentences and Chinese and English sentence boundaries.

See [Yoast's content analysis extension guide](https://developer.yoast.com/customization/yoast-seo/adding-custom-data-analysis/).
