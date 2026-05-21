# PRD: Session Switch - 跨工具会话切换工具

## Problem Statement

用户在同时使用多个 AI 编码工具（CodeX、Claude Code、PI）时，需要在工具之间切换并继续之前的工作。当前没有便捷的方式将其他工具的会话迁移到 PI 中继续。

用户场景：
- 在 CodeX 中开始一个编码任务，切换到 PI 继续
- 在 Claude Code 中工作，导出会话后在 PI 中继续

## Solution

开发一个 PI Extension (`session-switch`)，注册 `/load-session` 命令，用于加载 CodeX 和 Claude Code 的会话，自动检测格式，转换为 PI 格式，创建新会话并在 PI 中继续工作。

## User Stories

1. 作为 PI 用户，我想要加载 CodeX 的原始 JSONL 会话文件，以便在 PI 中继续之前的工作
2. 作为 PI 用户，我想要加载 Claude Code 的原始 JSONL 会话文件，以便在 PI 中继续之前的工作
3. 作为 PI 用户，我想要加载 Claude Code 导出的文本格式会话，以便在 PI 中继续之前的工作
4. 作为 PI 用户，我希望工具自动检测会话来源和格式，无需手动指定
5. 作为 PI 用户，我希望保留原始会话中的用户消息、助手响应和工具调用信息
6. 作为 PI 用户，我希望工具在会话开头添加提示，说明这是从其他工具迁移过来的

## Implementation Decisions

### 技术选型

- **实现语言**: TypeScript
- **交付形式**: PI Extension (`~/.pi/agent/extensions/session-switch/`)
- **依赖**: `@earendil-works/pi-coding-agent` (ExtensionAPI types)

### 模块设计

```
session-switch/
├── index.ts                    # Extension 入口
├── detectors/
│   └── format-detector.ts       # 格式检测器
├── parsers/
│   ├── codex-parser.ts         # CodeX JSONL 解析器
│   ├── claude-jsonl-parser.ts  # Claude Code JSONL 解析器
│   └── claude-export-parser.ts # Claude Code Export 解析器
├── converters/
│   └── to-pi-format.ts         # 转换为 PI 格式
└── types.ts                    # 共享类型定义
```

### 会话格式转换映射

#### CodeX JSONL → PI

| CodeX 类型 | PI 类型 | 保留 |
|-----------|---------|------|
| `response_item.role=user` | `message.role=user` | ✅ |
| `response_item.role=assistant` | `message.role=assistant` | ✅ |
| `response_item.role=tool` | `message.role=toolResult` | ✅ |
| `content.type=input_text` | `content.type=text` | ✅ |
| `content.type=output_text` | `content.type=text` | ✅ |
| `content.type=reasoning` | `content.type=thinking` | ✅ |
| `content.type=tool_call` | `content.type=toolCall` | ✅ |
| `session_meta` | session header (cwd) | 部分 |
| 其他 | - | 丢弃 |

#### Claude Code JSONL → PI

| Claude Code 类型 | PI 类型 | 保留 |
|-----------------|---------|------|
| `type=user` | `message.role=user` | ✅ |
| `type=assistant` | `message.role=assistant` | ✅ |
| `content.type=text` | `content.type=text` | ✅ |
| `content.type=thinking` | `content.type=thinking` | ✅ |
| `content.type=tool_use` | `content.type=toolCall` | ✅ |
| `content.type=tool_result` | `message.role=toolResult` | ✅ |
| `type=attachment` | - | 丢弃 |
| hook 信息 | - | 丢弃 |

#### Claude Code Export (文本) → PI

导出格式特征：
- 文件头：`Claude Code vX.X`
- 用户消息：`❯ 消息内容`
- 文件选择：`⎿ 文件路径`
- 助手响应：`● 响应内容`
- 工具调用：`Read/Searched/Update/Edit/Bash`
- 工具结果：缩进的内容块
- 工作耗时：`✻ Worked for Xs`

解析规则：
1. `❯` 开头 → user message
2. `●` 开头 → assistant response
3. `Read/Searched/Update/Edit/Bash` → tool call
4. 缩进的文件内容块 → tool result
5. `✻` → 丢弃

### 自动检测策略

读取文件首行判断：

```typescript
function detectFormat(filePath: string): SessionFormat {
  const firstLine = readFirstLine(filePath);
  
  if (firstLine.includes('"type":"session_meta"')) {
    return 'codex-jsonl';
  }
  if (firstLine.includes('"type":"last-prompt"') || 
      firstLine.includes('"type":"permission-mode"')) {
    return 'claude-jsonl';
  }
  if (firstLine.includes('Claude Code v')) {
    return 'claude-export';
  }
  
  throw new Error('Unknown session format');
}
```

### Extension 注册流程

```typescript
// index.ts
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  // 注册 /load-session 命令
  pi.registerCommand("load-session", {
    description: "Load session from CodeX or Claude Code",
    handler: async (args, ctx) => {
      // 1. 获取文件路径 (从 args 或交互式输入)
      // 2. 检测格式
      // 3. 解析并转换
      // 4. 创建新会话
      // 5. 切换到新会话
    },
  });
}
```

### 新会话创建流程

```typescript
const result = await ctx.newSession({
  setup: async (sm) => {
    // 添加 session header
    // 添加迁移提示消息
    // 添加转换后的消息
  },
  withSession: async (ctx) => {
    ctx.ui.notify("Session loaded! You can continue here.", "info");
  },
});
```

### 用户交互流程

1. 用户执行 `/load-session`
2. Extension 提示输入文件路径（如果未提供参数）
3. Extension 读取文件，自动检测格式
4. Extension 解析并转换会话
5. Extension 创建新 session
6. Extension 切换到新 session
7. 用户在 PI 中继续工作

## Testing Decisions

### 测试范围

- **单元测试**: 各检测器、解析器、转换器
- **集成测试**: 完整文件转换流程

### 测试用例

| 测试项 | 输入 | 预期输出 |
|--------|------|----------|
| CodeX JSONL 检测 | session_meta 首行 | codex-jsonl |
| Claude JSONL 检测 | last-prompt 首行 | claude-jsonl |
| Claude Export 检测 | "Claude Code v" 首行 | claude-export |
| CodeX user 消息 | role=user, content=input_text | PI message.role=user |
| Claude user 消息 | type=user | PI message.role=user |
| Claude Export 解析 | ❯ 消息\n● 响应 | 2条消息 |
| 工具调用保留 | tool_use content block | toolCall block |

### 测试框架

使用 Vitest 或 Node.js 内置测试

## Out of Scope

1. **反向转换**: PI → CodeX/Claude Code（不在本次范围）
2. **会话同步**: 多工具实时同步（不在本次范围）
3. **CodeX Export**: CodeX 没有 export 功能，不支持
4. **部分内容保留**: Claude Code Export 中的完整文件内容可能丢失，只保留工具调用意图
5. **会话合并**: 将多个会话合并为一个（不在本次范围）

## Further Notes

### Claude Code Export 格式限制

Claude Code export 导出的文本格式会丢失一些信息：
- 文件内容只保留路径，不保留完整内容
- 工具调用结果只保留摘要
- 部分格式信息可能丢失

转换后会话可用于继续工作上下文，但工具执行结果需要重新运行。

### Session 路径规范

转换后的 session 文件命名：
```
{date}T{time}_{source}_{originalId}.jsonl
```

例如：
```
2026-05-21T10-30-00_claude_628d6f96.jsonl
2026-05-21T10-30-00_codex_019e4822.jsonl
```

### 错误处理

- 不支持的格式: 抛出明确错误提示
- 解析失败: 尽可能恢复已解析内容，添加警告
- 文件不存在: 友好提示检查路径
