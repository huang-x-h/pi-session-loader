# 01 - 基本 Extension + CodeX 支持

## Parent

无

## What to build

实现基本的 PI Extension，支持加载 CodeX JSONL 格式的会话文件。

### 功能范围

1. **Extension 入口**
   - 创建 `~/.pi/agent/extensions/session-switch/index.ts`
   - 注册 `/load-session` 命令
   - 命令支持可选参数：`/load-session [filePath]`

2. **类型定义**
   - `SessionFormat`: `codex-jsonl` | `claude-jsonl` | `claude-export`
   - `PiMessage`: PI 会话消息格式
   - `CodexSession`: CodeX 会话结构

3. **格式检测器**
   - 读取文件首行自动检测格式
   - 支持 CodeX JSONL (`type=session_meta`)
   - 支持 Claude Code JSONL (`type=last-prompt`)
   - 支持 Claude Code Export (`Claude Code v`)

4. **CodeX JSONL 解析器**
   - 解析 `session_meta`：提取 cwd
   - 解析 `response_item`：
     - `role=user` → user message
     - `role=assistant` → assistant message
     - `role=tool` → toolResult message
   - 解析 content blocks：
     - `input_text` → `text`
     - `output_text` → `text`
     - `reasoning` → `thinking`
     - `tool_call` → `toolCall`

5. **PI 格式转换器**
   - 将 CodeX 消息转换为 PI 格式
   - 生成 PI session header
   - 添加迁移提示消息：`[System] 此会话从 CodeX 迁移而来...`

6. **用户交互**
   - 未提供文件路径时，提示用户输入
   - 不支持的格式给出友好错误提示
   - 文件不存在时的错误处理

### 技术实现

```typescript
// 格式检测
function detectFormat(firstLine: string): SessionFormat

// CodeX 解析
function parseCodexSession(lines: string[]): CodexParsedSession

// 转换为 PI 格式
function toPiFormat(session: CodexParsedSession): PiMessage[]
```

## Acceptance criteria

- [x] Extension 可被 PI 自动加载
- [x] `/load-session` 命令可执行
- [x] 可检测 CodeX JSONL 格式
- [x] CodeX 会话可正确解析
- [x] 转换后可在 PI 中创建新会话
- [x] 迁移提示消息正确显示
- [x] toolCall 支持
- [x] toolResult 支持

## Blocked by

None - 可立即开始
