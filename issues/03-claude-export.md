# 03 - Claude Code Export 支持

## Parent

无

## What to build

支持加载 Claude Code 导出的文本格式会话文件。

### 功能范围

1. **Claude Code Export 解析器**
   - 解析导出文件格式
   - 识别各类型的行：
     - `❯` 开头 → 用户消息
     - `●` 开头 → 助手响应
     - `⎿` → 文件选择（作为上下文保留）
     - `Read/Searched/Update/Edit/Bash` → 工具调用
     - 缩进的内容块 → 工具调用结果
     - `✻ ... for Xs` → 工作耗时（丢弃）

2. **Content Block 转换**
   - 用户消息 → PI `message.role=user`
   - 助手响应 → PI `message.role=assistant`
   - 工具调用 → PI `toolCall`
   - 工具结果 → PI `toolResult` message

3. **格式限制处理**
   - 文本格式丢失完整文件内容，仅保留路径
   - 工具调用结果只保留摘要
   - 在转换后的会话中体现这些限制

### Export 格式示例

```
Claude Code v2.1.88
❯ 用户消息
  ⎿ Selected lines from file.vue
  Read 1 file
● 助手响应
  Read(file): ...
  Update(file): ...
✻ Worked for 30s
```

### 技术实现

```typescript
// Claude Code Export 解析
function parseClaudeExport(content: string): ClaudeExportParsedSession

// 转换为 PI 格式
function toPiFormat(session: ClaudeExportParsedSession): PiMessage[]
```

## Acceptance criteria

- [x] 可检测 Claude Code Export 格式
- [x] 用户消息正确解析
- [x] 助手响应正确解析
- [x] 工具调用正确解析
- [x] 转换后可在 PI 中创建新会话
- [x] 用户了解格式限制（文件内容可能丢失）

## Blocked by

- [01-basic-extension.md](01-basic-extension.md) - 依赖基本结构
