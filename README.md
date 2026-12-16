# 英语学习中心（Obsidian 插件）

把 vault 里 `reading/`、`listening/` 的 Markdown 精读材料渲染成学习视图：段落译文、词条卡片、发音、听力逐句时间戳、生词本，以及首页词条播放器。

## 安装（BRAT）

1. 在 Obsidian 里安装并启用 **BRAT**（社区插件搜 `BRAT`）。
2. 命令面板执行 `BRAT: Add a beta plugin for testing`。
3. 填入 `wingowen/obsidian-elc-english`，确认，等它下载完。
4. 设置 → 第三方插件，启用「英语学习中心」。

更新：命令面板执行 `BRAT: Check for updates to all beta plugins`，或重启 Obsidian 后自动检查。

## 手动安装

下载 `main.js`、`manifest.json`、`styles.css`，放到 vault 的：

```
<vault>/.obsidian/plugins/elc-english/
```

重启 Obsidian 后在第三方插件里启用。

## 平台支持

| 能力 | 桌面 | 安卓 / iOS |
| --- | --- | --- |
| 阅读 / 听力视图、译文、词条、生词本 | ✅ | ✅ |
| 逐句时间戳播放、跳过无关内容 | ✅ | ✅ |
| 首页词条播放器 | ✅ | ✅（语音走系统 TTS） |
| Edge TTS 高质量语音 | ✅ 需 `uv` + `edge-tts` | ⚠️ 自动降级为系统语音 |
| whisper 自动对齐音频 | ✅ 需本机 python | ❌ 按钮不显示 |
| AI 生成译文 / 朗读稿 | ✅ | ✅ |

## 数据文件

插件会读写 vault 内的 `_elc/`：`vocab-scripts.json`（朗读稿）、`vocab-db.json`（本地词库）、`tts/`（语音缓存）、`asr/`（对齐缓存）。

## 许可

MIT
