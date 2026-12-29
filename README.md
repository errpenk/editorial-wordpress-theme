# LuxurEat 露意膳 · 新版 WordPress 主题

这里独立维护 [LuxurEat 官网](https://luxureat.cn/) 的新版中英文主题。代码从当前线上版本单独建库，Git 历史从这套样式开始。可以直接克隆本仓库构建，无需检出其他仓库或子模块。

## 主题与内容

- `theme/pages/` 与 `theme/layouts/` 提供中英文页面模板和文章阅读布局。
- `theme/assets/css/`、`theme/integration.css` 与 `theme/assets/js/` 负责样式、响应式布局与交互。中文使用系统字体。
- `theme/*.php` 连接 WordPress 的菜单、产品、文章、媒体与后台编辑功能。商品图、Logo、正文等由 WordPress 提供，安装包没有业务内容备份。
- `scripts/`、`tools/` 和 `qa/` 负责构建和离线验证。独立运行的站点插件由原有系统管理。

## 本地构建

使用 Node.js 22、npm、PHP 8.2 或以上、Python 3 和 zip。在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

构建目录为 `.deploy/luxureat-static/`，WordPress 安装包为 `.deploy/luxureat-static-theme.zip`。安装包沿用现有主题标识，方便与站点配置兼容。空白 WordPress 安装没有官网的图文、菜单或媒体。

## 构建和上线

向主分支推送主题或构建相关变更时会运行 [GitHub Actions](https://github.com/errpenk/luxureat-editorial-source/actions/workflows/publish-theme.yml)，检查 PHP、构建主题并运行离线测试。可在成功任务的 Artifacts 区下载主题包。若下载的是外层压缩包，解开后使用里面的 `luxureat-static-theme.zip`。

本仓库的 `main` 是官网唯一的主题源码发布入口。检查通过后，Actions 将生成文件推送到 [WordPress 主题发布仓库](https://github.com/errpenk/luxureat-wordpress-theme)，由现有的 Deployer for Git 连接更新官网。请勿手动修改发布仓库。拉取请求只运行检查，不发布。仅变更仓库说明不会更新网站。

发布任务会比对页面中记录的源码提交号、核心脚本版本和缓存状态。遇到访问限制、超时或服务器错误时停止检查，不并发抓取页面。回退代码时在本仓库撤销相应改动，核对构建差异后经主分支正常发布。内容和媒体在 WordPress 内独立维护。

## 初始版本

分离基准为 2026 年 12 月 29 日已发布的源码版本 `2d0393e`，对应[官网主题构建 3f2e5ba](https://github.com/errpenk/luxureat-wordpress-theme/commit/3f2e5ba7f1d1c592c9fcc303f4a7135108edbabc)。初次分离时已逐文件核对。保留现有展示逻辑与兼容处理，移除未加载的一次性元数据迁移脚本，主题资料中的网址指向品牌官网。每次 Actions 构建会写入当前提交号，供线上验收核对。
