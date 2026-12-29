# 独立集成

这三个目录与主题共用 [source 分支](https://github.com/errpenk/luxureat-wordpress-theme/tree/source)，各自独立维护。只更新 `integrations/` 不会触发主题发布。主题构建只复制 `theme/`，安装分支 `main` 不包含这些目录。

| 目录 | 用途 | 运行位置 |
| --- | --- | --- |
| [runtime-stability](runtime-stability/) | 暂存并检查主题文件，协调切换期间的 PHP 请求 | 独立 WordPress 插件 |
| [yoast-chinese](yoast-chinese/) | 为 Yoast 编辑器分析中文分词和句子 | 独立 WordPress 插件 |
| [tawk](tawk/) | 知识库同步的配置、恢复工具和资料使用规则 | WordPress 主题提供数据，Tawk 云端执行调度 |

日常主题发布沿用原流程。维护插件时，只单独更新对应插件文件，保留其原目录名。无需在主题中引入插件，也无需为 Tawk 添加第二套定时任务。

## 离线验证

在仓库根目录运行以下命令。需要 PHP CLI（可用 `proc_open`）、Node.js 22 或更高版本及 Python 3。验证不读取生产密钥，不访问官网，不发送邮件。

```sh
php integrations/qa/verify_runtime_stability.php
node integrations/qa/verify_yoast_chinese.cjs
python3 -B integrations/qa/verify_tawk.py
php qa/verify_knowledge_feed.php
```

这几项独立检查可按需运行。原有主题的 `npm run check` 和 GitHub Actions 发布条件保持不变。
