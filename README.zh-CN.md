<div align="center">

<img src="./assets/hero-card.svg" alt="ctxpulse — AI 编程智能体体检与安全 X 光仪" width="100%" />

<br />

# ctxpulse

**AI 编程智能体的体检仪与安全 X 光。**

在你敲下第一句 `"hello"` 之前，1 秒看清你的 MCP、规则文件与 Skills 悄悄烧掉了多少**常驻 token**、**每月账单**、泄露了哪些**明文密钥**、藏着什么**隐形提示词注入**、**规则冲突**与 **MCP 投毒漂移（Rug Pull）**。

[![CI](https://github.com/yokelyaooooo/ctxpulse/actions/workflows/ci.yml/badge.svg)](https://github.com/yokelyaooooo/ctxpulse/actions/workflows/ci.yml)
![ctxpulse score](./assets/badge.svg)
[![License: MIT](https://img.shields.io/badge/license-MIT-2dd4bf.svg)](./LICENSE)
[![Node >= 20](https://img.shields.io/badge/node-%3E%3D20-0f766e.svg)](https://nodejs.org)
[![Runtime deps: 0](https://img.shields.io/badge/runtime%20deps-0-2dd4bf.svg)](./package.json)

[English](./README.md) · **简体中文** · [演示视频 (MP4)](./assets/demo.mp4) · [推广手册](./LAUNCH_PLAYBOOK.md)

```bash
# 1 秒体验（零 API Key、纯本地、内置安全演示工作区）
npx https://github.com/yokelyaooooo/ctxpulse/releases/download/v0.1.0/ctxpulse-0.1.0.tgz --demo
```

</div>

---

## 动图演示

<div align="center">
  <img src="./assets/demo.gif" alt="ctxpulse 端到端演示：终端审计、深色交互看板、瘦身模拟器一键省钱、高危过滤与浅色主题" width="100%" />
  <br />
  <sub>
    高清 MP4 演示视频：<a href="./assets/demo.mp4"><strong>assets/demo.mp4</strong></a>（551 KB · H.264） · 生成的 HTML 仪表盘完全离线可用
  </sub>
</div>

---

## 为什么你需要 `ctxpulse`？

每接入一个 MCP 服务器，它所有工具的 JSON Schema 都会在**每一轮对话**中被塞进模型上下文窗口——哪怕你一次都没调用它。再叠加上不断复制粘贴的 `CLAUDE.md` / `AGENTS.md` / `GEMINI.md` / `.cursorrules`、未锁版本的 `npx @latest` 以及第三方 `SKILL.md`：

- **20%–35% 的 200K 上下文在你说 `"hello"` 前就已被烧光**（响应变慢、上下文腐化、每人每月白白多花 **\$50–\$150+**）。
- **API Token 与数据库密码明文躺在 `.mcp.json`** 或桌面客户端配置里。
- **隐形 Unicode Tag 字符与隐藏 HTML 注释**可以把提示词注入神不知鬼不觉地带过 Code Review。
- **跨文件规则互相打架**（`CLAUDE.md` 写 `pnpm + 空格`，`AGENTS.md` 写 `npm + Tab`，`GEMINI.md` 与之语言冲突）。
- **MCP “地毯抽走”（Rug Pull）**：审核通过的工具描述或参数 Schema 之后被悄悄篡改投毒。

市面上现有工具大多是碎片化的单点小脚本——一个只算字节数、一个只扫 `SKILL.md`、一个只查死路径。**`ctxpulse` 将它们合而为一：零运行时依赖、开箱即用、带交互式瘦身模拟器与加密锁文件。**

---

## 核心截图

### 终端体检输出（`npx ctxpulse --demo`）
<img src="./assets/terminal-demo.png" alt="ctxpulse 终端报告截图" width="100%" />

### 交互式 HTML 仪表盘 — Obsidian Telemetry（深色模式）
<img src="./assets/dashboard-dark.png" alt="ctxpulse 交互式深色仪表盘" width="100%" />

### 一键“假设瘦身”模拟器（点击后：每轮省 24.4k tok · 每月省 \$64.4）
<table>
  <tr>
    <td width="50%">
      <img src="./assets/dashboard-optimized.png" alt="ctxpulse 模拟瘦身后效果" width="100%" />
      <p align="center"><sub><strong>关闭前 3 个最重 MCP 后</strong> — 实时重算 token、活跃工具数、月账单与健康评分</sub></p>
    </td>
    <td width="50%">
      <img src="./assets/dashboard-light.png" alt="ctxpulse Paper Lab 浅色模式" width="100%" />
      <p align="center"><sub><strong>Paper Lab 浅色模式</strong> — 一键筛选 <code>CRITICAL</code> 高危项与深浅主题切换</sub></p>
    </td>
  </tr>
</table>

---

## 自动发现的 11+ 款 AI 编程工具

同时支持**项目级**与**全局用户级**配置（`--ci` 模式默认仅扫描项目目录）：

- **Claude Code**（`CLAUDE.md`、`CLAUDE.local.md`、`.mcp.json`、`.claude/{settings,commands,agents,skills}/**`、`~/.claude.json` 等）
- **Claude Desktop**（Windows / macOS / Linux 原生 `claude_desktop_config.json`）
- **OpenAI Codex CLI**（`AGENTS.md`、`AGENTS.override.md`、`.codex/config.toml`、`~/.codex/config.toml`）
- **Gemini CLI**（`GEMINI.md`、`.gemini/settings.json`、`~/.gemini/settings.json`）
- **Antigravity**（`.agents/rules/*.md`、`.agents/workflows/*.md`、`.agents/skills/**/SKILL.md`、`~/.gemini/antigravity/mcp_config.json`）
- **Cursor**（`.cursorrules`、`.cursor/rules/*.{mdc,md}`、`.cursor/mcp.json`、`~/.cursor/mcp.json`）
- **Windsurf**（`.windsurfrules`、`.windsurf/rules/*.md`、`~/.codeium/windsurf/mcp_config.json`）
- **GitHub Copilot / VS Code**（`.github/copilot-instructions.md`、`.github/instructions/*.md`、`.vscode/mcp.json`）
- **Cline / Roo Code**（`.clinerules`、`.roomodes`、`.roo/mcp.json`）
- **OpenCode**（`opencode.json` / `.jsonc`、`~/.config/opencode/opencode.{json,jsonc}`）
- **Aider / Continue / Kiro**（`.aider.conf.yml`、`CONVENTIONS.md`、`.continue/**`、`.kiro/**`）

---

## 快速上手

```bash
# 扫描当前仓库与本机配置
npx ctxpulse

# 仅扫描当前项目并输出交互式 HTML + SVG 分享卡片 + README 徽章
npx ctxpulse --no-global --html report.html --svg card.svg --badge badge.svg

# 实时探测 MCP tools/list 并生成防 Rug-Pull 加密锁文件
npx ctxpulse lock --probe

# 在 CI 或开工前校验锁文件（发现工具 Schema 被篡改立即 exit 1）
npx ctxpulse verify --probe

# 安全清除隐形 Unicode / Tag 字符注入（自动备份至 .ctxpulse-backup/）
npx ctxpulse --fix --dry-run
npx ctxpulse --fix

# 生成 GitHub Actions 工作流（含 SARIF 2.1.0 代码安全上传）
npx ctxpulse init-ci
```

---

## 纯本地与安全承诺

1. **0 运行时依赖**：仅依赖 Node.js 20+ 内置模块，安装快、无供应链隐患。
2. **默认零网络请求**：除非你显式传入 `--probe` 去握手你自己配置的 HTTP/SSE MCP 地址。
3. **强制内存脱敏**：MCP `env` 仅保留变量名 `envKeys`，绝不存储原始密钥；所有匹配到的密钥在进入报告、HTML、SVG、SARIF 之前立即脱敏。
4. **防 XSS 报告**：HTML 报告内嵌 JSON 自动转义 `<`、`>` 与行分隔符，恶意 `SKILL.md` 无法逃逸执行脚本。

更多细节请参阅 [SECURITY.md](./SECURITY.md) 与 [CONTRIBUTING.md](./CONTRIBUTING.md)。

---

## 开源协议

[MIT](./LICENSE) © 2026 [yokelyaooooo](https://github.com/yokelyaooooo)

<div align="center">
  <sub>如果 <code>ctxpulse</code> 帮你省下了 token、拦下了密钥泄露或清掉了规则冲突，欢迎点个 ⭐ Star 支持更多开发者看到它！</sub>
</div>
