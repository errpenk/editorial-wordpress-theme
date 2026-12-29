# LuxurEat 露意膳 · 新版 WordPress 主题

这里独立维护 [LuxurEat 官网](https://luxureat.cn/) 的新版中英文主题。代码从当前线上版本单独建库，Git 历史从这套样式开始。可以直接克隆本仓库构建，无需检出其他仓库或子模块。

## 主题与内容

- `theme/pages/` 与 `theme/layouts/` 提供中英文页面模板和文章阅读布局。
- `theme/assets/css/`、`theme/integration.css` 与 `theme/assets/js/` 负责样式、响应式布局与交互。中文使用系统字体。
- `theme/*.php` 连接 WordPress 的菜单、产品、文章、媒体与后台编辑功能。商品图、Logo、正文等由 WordPress 提供，安装包没有业务内容备份。
- `scripts/`、`tools/` 和 `qa/` 负责构建和离线验证。
- [integrations/](integrations/) 保存运行稳定性插件、Yoast 中文分词插件及 Tawk 知识库恢复配置。该目录不进入主题包，单独更新它不会触发主题发布。

## 本地构建

使用 Node.js 22、npm、PHP 8.2 或以上、Python 3 和 zip。在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

构建目录为 `.deploy/luxureat-static/`，WordPress 安装包为 `.deploy/luxureat-static-theme.zip`。安装包沿用现有主题标识，方便与站点配置兼容。空白 WordPress 安装没有官网的图文、菜单或媒体。

## 单仓库自动发布

| 分支 | 用途 |
| --- | --- |
| [source](https://github.com/errpenk/luxureat-wordpress-theme/tree/source) | 默认分支。在这里维护新版主题源码、测试和发布流程。 |
| [main](https://github.com/errpenk/luxureat-wordpress-theme/tree/main) | WordPress 安装分支。由 GitHub Actions 生成，根目录直接包含 style.css 和 functions.php。 |

向 `source` 推送主题或构建相关变更后，[发布流程](https://github.com/errpenk/luxureat-wordpress-theme/actions/workflows/publish-theme.yml) 运行 PHP 检查、构建和离线测试。通过后，流程将已验证的主题包解压发布至 `main`，再由 Deployer for Git 拉取该分支并更新官网。拉取请求只运行检查。仅修改仓库说明不会更新网站。

源码与安装文件使用独立分支历史。请勿在两个分支间发起合并，也不要直接修改 `main`。回退代码时在 `source` 撤销变更并重新发布。业务图文在 WordPress 里维护和恢复。

## 发布核验

每次安装包包含对应的源码提交号。任务会核对中英文首页、产品、博客及食谱页面的版本、脚本和缓存。遇到访问限制、超时或服务器错误即停止检查。若安装未获确认，请先查看 WordPress 中的部署日志与线上版本，避免重复安装。

仓库使用内置的 GitHub Actions 令牌更新 `main`。仅发布步骤使用 `WORDPRESS_DEPLOY_URL` 密钥通知 WordPress。不要再配置对所有分支生效的推送 Webhook。更换站点时，须一起核对域名、主题目录、WordPress 部署分支和密钥。
