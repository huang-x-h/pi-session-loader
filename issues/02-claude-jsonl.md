# 02 - Claude Code JSONL 支持

## Parent

无

## What to build

支持加载 Claude Code 原始 JSONL 格式的会话文件。

### 功能范围

1. **Claude Code JSONL 解析器**
   - 解析 `type=user`：提取消息内容
   - 解析 `type=assistant`：提取消息内容和工具调用
   - 解析 `content.type=tool_use`：工具调用信息
   - 解析 `content.type=tool_result`：工具执行结果（在 user 消息内）

2. **Content Block 转换**
   - `content.type=text` → PI `text`
   - `content.type=thinking` → PI `thinking`
   - `content.type=tool_use` → PI `toolCall`
   - `content.type=tool_result` → PI `toolResult` message

3. **Session 元数据处理**
   - 提取 `cwd` 信息
   - 提取 `sessionId` 作为原始标识

4. **丢弃内容**
   - `type=attachment`：不保留
   - hook 信息：不保留
   - `last-prompt` / `permission-mode`：用于检测后丢弃

### 技术实现

```typescript
// Claude Code JSONL 解析
function parseClaudeSession(lines: string[]): ClaudeParsedSession

// 转换为 PI 格式
function toPiFormat(session: ClaudeParsedSession): PiMessage[]
```

## Acceptance criteria

- [x] 可检测 Claude Code JSONL 格式
- [x] Claude Code JSONL 会话可正确解析
- [x] 用户消息正确保留
- [x] 助手消息正确保留
- [x] 工具调用意图正确保留
- [x] 转换后可在 PI 中创建新会话

## Blocked by

- [01-basic-extension.md](01-basic-extension.md) - 依赖基本结构
