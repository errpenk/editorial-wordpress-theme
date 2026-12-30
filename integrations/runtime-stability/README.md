# WordPress runtime stability

Keep the [plugin](luxureat-runtime-stability.php) active independently of the theme so it can coordinate requests during an update. Its installed path is `wp-content/plugins/luxureat-runtime-stability/luxureat-runtime-stability.php`.

## How updates work

- The plugin stages updates only for the active theme directory named `luxureat-wordpress-theme`. WordPress downloads and installs the package, and the plugin checks key files in staging.
- PHP requests take a shared lock before loading the theme. After installation, the switch waits up to ten seconds for an exclusive lock. New PHP requests wait during the switch. If staging fails or required files are missing, the current theme stays in place.
- If the directory switch fails, the plugin attempts to restore the previous directory. A normal PHP shutdown also checks for recovery. Cached HTML and static files served directly bypass the lock. A forced process termination may require manual recovery from the preserved directory.
- On older databases, compatibility handling applies only to specific index changes on the visitor statistics table. Other queries, tables and modern databases retain their usual behavior.

## Operations and testing

Keep staging and the active theme on the same filesystem. WordPress needs direct filesystem access and permission to write the lock file. Check **Tools → Site Health → Info → LuxurEat Runtime Stability** for the lock status and last switch time. Preserve the deployment plugin's cache refresh settings.

Run `php integrations/qa/verify_runtime_stability.php` from the repository root. The test simulates concurrent reads, rollback, plugin boundaries and database compatibility in a temporary directory without installing a live theme.

WordPress hooks include [upgrader_package_options](https://developer.wordpress.org/reference/hooks/upgrader_package_options/) and [upgrader_install_package_result](https://developer.wordpress.org/reference/hooks/upgrader_install_package_result/).
