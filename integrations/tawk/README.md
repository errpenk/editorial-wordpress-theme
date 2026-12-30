# Tawk knowledge base sync and recovery

WordPress and Tawk run the scheduled sync. This directory holds maintenance files. Cloning the repository, changing computers or shutting down a local machine leaves the schedule untouched. Leave existing workflows in place while they are running.

## Data flow

The [theme feed](../../theme/knowledge-feed.php) builds knowledge base files from public WordPress records. Editorial changes mark the feed for refresh. The scheduled job requests `/wp-json/luxureat/v1/knowledge-refresh`, and the site serves numbered files, a summary and `manifest.json` under `/.well-known/luxureat-knowledge/`. The recorded schedule uses the Europe/Rome time zone.

| Job | Count | Schedule and destination |
| --- | ---: | --- |
| Refresh | 1 | Requests a fresh export from WordPress every 15 minutes |
| Shards | 32 | Updates fixed articles in batches two to five minutes after refresh |
| Supply summary | 1 | Independently updates a short article from public new arrivals data |

These counts describe the configuration at migration. Check **Workflows** and **Runs** in Tawk for the current schedule and results. Maintain the public records in WordPress and follow the [agent sync policy](agent-sync-policy.md).

## Recovery files

- The [example configuration](sync-config.example.json) preserves steps, scheduling, shard mappings and truncation checks. It uses placeholders for site, account, node, workflow and article IDs. Schedules are disabled by default.
- The [encrypted backup](sync-config.json.fernet) preserves the original configuration bytes and internal recovery mappings. Keep the key separately outside the repository. Only offline recovery uses it. WordPress, GitHub Actions and Tawk operate without it.
- The [local utility](config.py) uses Python's `cryptography.fernet`. It reads and writes local files only. Use the original JSON for manual review and reconstruction. Tawk cannot import it directly.

Use Python 3 with `cryptography` installed. From the repository root, point `$TAWK_KEY_FILE` at the external key file. The first command verifies in memory. The second writes a new file and stops if the destination exists.

```sh
python3 integrations/tawk/config.py --key "$TAWK_KEY_FILE"
python3 integrations/tawk/config.py --key "$TAWK_KEY_FILE" --export "$HOME/sync-config.json"
```

Only after verifying a real mapping change, replace the export option with `--seal "$HOME/sync-config.json"` to update the encrypted backup. Keep a separate secure copy of the key. Keep keys, plaintext configuration, generated articles and credentials out of version control.

## Recover lost cloud or server configuration

1. Check the original WordPress database, media, feed and output directory permissions. Keep access controls enabled and avoid repeated refresh requests.
2. Inventory the original site, support agent, help center, 34 jobs and 33 destination articles. Reuse existing entries. Rebuild only missing items and leave new jobs disabled initially.
3. Restore articles in the correct Help Center. Confirm **Public**, **Published**, **Uncategorized** and the agent's knowledge sources. Bind new IDs when recreating articles.
4. For each shard, configure **HTTP request → Condition → Update Knowledge Base article**. Use the run data picker to bind the actual node's `body` and `bodyTruncated`. Update only when the request succeeds and the truncation flag is absent or false. Preserve titles, excerpts and status fields. The summary uses its own source, destination and body template.
5. Check the refresh result and the manifest's `ready` flag, shard count and version. Look for completion markers in exported files. Editors may strip HTML comments. Each shard should consistently update the same article.
6. Resume scheduling and verify the results in **Runs**. Start a new conversation to check source links and current information. A failed export can leave old text in the cloud. Stop requests on access restrictions, timeouts or server errors and investigate before checking again.

The original limits are 45,000 bytes per shard and 900 characters per summary. To expand capacity, update the theme export, destination articles and workflow mappings together. Run the [offline checks](../README.md) and theme tests afterward.
