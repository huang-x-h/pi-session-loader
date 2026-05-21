# Session Switch - Issues

## Issue 列表

| Issue | Title | Status | Notes |
|-------|-------|--------|-------|
| [01-basic-extension.md](01-basic-extension.md) | 基本 Extension + CodeX 支持 | ✅ Done | 基本功能完成，toolCall/toolResult 支持 |
| [02-claude-jsonl.md](02-claude-jsonl.md) | Claude Code JSONL 支持 | ✅ Done | 已实现解析器 |
| [03-claude-export.md](03-claude-export.md) | Claude Code Export 支持 | ✅ Done | 已有实现 |
| [04-tests.md](04-tests.md) | 测试覆盖 | ✅ Done | 49 个测试通过 |

## 当前进度

### 01 - 基本 Extension + CodeX 支持 ✅

**已完成:**
- [x] Extension 入口 (`/load-session`, `/recent-sessions`)
- [x] 类型定义 (`PiMessage`, `PiToolResultMessage`)
- [x] 格式检测器
- [x] CodeX JSONL 解析器 (user/assistant/toolCall/toolResult)
- [x] PI 格式转换
- [x] 用户交互

**验证结果:**
- 原始消息 17 条 user → 转换后 17 条 ✅
- toolCall/toolResult 配对 59 对全部匹配 ✅
- 消息格式符合 PI SessionMessageEntry

### 02 - Claude Code JSONL 支持 ✅

**已完成:**
- [x] `parseClaudeJsonlSession` 解析器
- [x] 支持 `content: string` 格式的用户消息
- [x] 支持 `content: ClaudeContentBlock[]` 格式的用户消息
- [x] 支持 `tool_result` 嵌入在用户消息中
- [x] 支持 `thinking` 内容块
- [x] 支持 `tool_use` 工具调用

### 03 - Claude Code Export 支持 ✅

**已完成:**
- [x] `parseClaudeExportSession` 解析器
- [x] 支持用户消息、助手消息、工具调用
- [x] 支持文件上下文（⎿）

### 04 - 测试覆盖 ✅

**已完成:**
- [x] format-detector 测试
- [x] codex-parser 测试 (28 tests)
- [x] claude-jsonl-parser 测试 (8 tests)
- [x] claude-export-parser 测试 (13 tests)
- [x] to-pi-format 测试
- [x] PI message 结构验证
- [x] Integration test