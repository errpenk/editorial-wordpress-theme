# Yoast 中文分词插件

插件文件为 [luxureat-yoast-chinese.php](luxureat-yoast-chinese.php)，原安装位置为 `wp-content/plugins/luxureat-yoast-chinese/luxureat-yoast-chinese.php`。它独立于主题发布。

当 WordPress 编辑器中的记录标记为中文时，插件使用浏览器的 `Intl.Segmenter` 给 Yoast 提供分词后的分析副本。它保留作者设置的焦点关键词，在分析副本中把中文句末标点转换成 Yoast 分词器可以识别的分隔符。

插件不改文章原文、前台 HTML、英文记录或评分标准。Yoast 负责计算和保存分数。分析取决于浏览器支持情况。

在仓库根目录运行 `node integrations/qa/verify_yoast_chinese.cjs`。测试检查关键词、小数、长句和中英文句子边界。

接口参考见 [Yoast 内容分析扩展](https://developer.yoast.com/customization/yoast-seo/adding-custom-data-analysis/)。
