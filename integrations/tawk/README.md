# Tawk 知识库同步与恢复

日常同步由 WordPress 和 Tawk 云端执行。关机、换电脑、克隆仓库或更新这个目录都不会启动或停止同步。此目录仅保存维护资料。现有工作流继续运行时，无需重新导入或启用任务。

## 同步流程

[主题知识库接口](../../theme/knowledge-feed.php) 从 WordPress 的公开记录生成知识库分片。后台编辑只标记变化。刷新任务读取 `/wp-json/luxureat/v1/knowledge-refresh` 后，网站提供 `/.well-known/luxureat-knowledge/` 下的分片、摘要及 `manifest.json`。记录的配置使用 Europe/Rome 时区。

| 任务 | 数量 | 调度与写入方式 |
| --- | ---: | --- |
| 刷新 | 1 | 每 15 分钟请求 WordPress 生成公开资料 |
| 分片 | 32 | 刷新后第 2 至 5 分钟分批更新对应的固定文章 |
| 供货摘要 | 1 | 独立更新短摘要文章，正文随 WordPress 新品页公开资料变化 |

以上为迁入时的配置记录。实际启用状态和调度结果以 Tawk 的 Workflows 与 Runs 为准。同步涉及的公开站点内容由 WordPress 维护。资料使用规则见 [Agent 同步规则](agent-sync-policy.md)。

## 配置文件

- [脱敏模板](sync-config.example.json) 保留步骤、调度、分片关系和截断判断。站点、账号、节点、工作流和文章均使用占位值，调度默认关闭。
- [加密配置](sync-config.json.fernet) 保存原始配置文件的完整字节，包含恢复映射所需的内部标识。解密密钥在仓库外单独保管。密钥只用于离线恢复，不由官网、GitHub Actions 或 Tawk 使用。
- [恢复工具](config.py) 使用 Python 的 `cryptography.fernet`。它只读写本地文件，不登录服务，不创建工作流。原始 JSON 用于人工核对和重建，不能直接导入 Tawk。

使用安装了 `cryptography` 的 Python 3。以下命令从仓库根目录执行，`$TAWK_KEY_FILE` 指向仓库外的密钥文件。第一条仅在内存验证。第二条导出到新文件，已有同名文件时停止。

```sh
python3 integrations/tawk/config.py --key "$TAWK_KEY_FILE"
python3 integrations/tawk/config.py --key "$TAWK_KEY_FILE" --export "$HOME/sync-config.json"
```

仅在映射实际变动且已核对后，使用 `--seal "$HOME/sync-config.json"` 代替 `--export` 更新加密副本。保留密钥的独立安全备份，勿将密钥、明文配置、生成的业务文章或登录凭据推入仓库。

## 仅在云端或服务器配置丢失时恢复

1. 核对原 WordPress 数据库、媒体和主题知识库接口。检查输出目录可写。不要关闭访问防护或反复请求刷新接口。
2. 核对原站点、客服代理、帮助中心、34 个任务及 33 篇目标文章。已有条目继续使用，只重建确实丢失的部分。新任务先保持停用。
3. 在对应的 Help Center 站点恢复文章，核对 Public、Published、Uncategorized 及 Agent 知识库来源。新建条目会获得新编号，须重新绑定。
4. 每个分片按 HTTP request → Condition → Update Knowledge Base article 配置。通过运行数据选择器绑定实际节点的 `body` 和 `bodyTruncated`。仅在请求成功且截断标记不存在或为 false 时更新文章，其他情况结束。保留原有标题、摘要和状态字段。摘要使用自身的来源、目标和正文模板。
5. 核对刷新结果与清单中的 `ready`、分片数和版本。分片文件应带有完成标记。编辑器可能会移除 HTML 注释。确认同一分片始终更新同一篇文章，避免重复创建。
6. 恢复调度后通过 Runs 核对定时执行结果，再用新会话核对来源链接及当前资料。导出失败时云端可能仍保留旧正文。出现访问限制、超时或服务端错误后停止请求，待排查完成再验证。

原配置每片导出预算为 45,000 字节，短摘要上限为 900 个字符。若需扩容，须同步调整主题导出、目标文章和工作流映射，再运行 [离线检查](../README.md) 和主题测试。
