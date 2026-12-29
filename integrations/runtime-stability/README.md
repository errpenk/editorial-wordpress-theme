# WordPress 运行稳定性插件

插件文件为 [luxureat-runtime-stability.php](luxureat-runtime-stability.php)，原安装位置为 `wp-content/plugins/luxureat-runtime-stability/luxureat-runtime-stability.php`。保持独立启用，主题更新期间它仍能处理请求。

## 工作方式

- 只有当前活动目录为 `luxureat-wordpress-theme` 的主题安装操作会进入暂存流程。WordPress 负责下载和安装，插件检查暂存目录中的关键文件。
- PHP 请求在加载主题前获取共享文件锁。安装完成后，切换操作最多等待 10 秒取得独占锁。切换期间新 PHP 请求会等待。暂存失败或关键文件缺失时，保留原主题。
- 目录切换失败时，插件尝试恢复旧目录。PHP 正常执行关闭处理时也会检查是否需要恢复。缓存的 HTML 和直接提供的静态文件不经过 PHP 锁。主机强制中止进程时仍可能需要人工恢复保留的旧目录。
- 对较旧的数据库，兼容处理仅适用于本站访客统计表中特定的索引修改语句。其他表、查询和现代数据库保留原行为。

## 维护和检查

暂存目录与活动主题须在同一文件系统，WordPress 使用直接文件访问，且能写入锁文件。后台「工具 → 站点健康 → 信息 → LuxurEat Runtime Stability」显示锁的状态及上次切换时间。保留现有部署插件的缓存刷新设置。

在仓库根目录运行 `php integrations/qa/verify_runtime_stability.php`。该测试在临时目录模拟多进程读取、失败回退、插件边界和兼容性，不调用真实安装流程。

相关 WordPress 钩子包括 [upgrader_package_options](https://developer.wordpress.org/reference/hooks/upgrader_package_options/) 和 [upgrader_install_package_result](https://developer.wordpress.org/reference/hooks/upgrader_install_package_result/)。
