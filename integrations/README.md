# Standalone integrations

These integrations live on the `source` branch and have independent release schedules. The theme build copies only `theme/`. Changes confined to this directory do not trigger deployment or appear on the installation branch.

| Directory | Purpose | Where it runs |
| --- | --- | --- |
| [Runtime stability](runtime-stability/) | Stages theme files and coordinates PHP requests during an update | WordPress plugin |
| [Chinese text analysis](yoast-chinese/) | Segments words and sentences for the Yoast editor | WordPress plugin |
| [Tawk](tawk/) | Documents knowledge base synchronization and recovery | WordPress supplies the feed and Tawk schedules updates |

Update each plugin separately and preserve its installed directory name. Keep the plugins independent of the theme and use the existing Tawk schedule.

## Offline checks

From the repository root, use PHP CLI with `proc_open` enabled, Node.js 22 or later and Python 3. These checks use local fixtures and require no production secrets, network requests or outgoing mail.

```sh
php integrations/qa/verify_runtime_stability.php
node integrations/qa/verify_yoast_chinese.cjs
python3 -B integrations/qa/verify_tawk.py
php qa/verify_knowledge_feed.php
```

Run these checks as needed alongside the theme's `npm run check` suite.
