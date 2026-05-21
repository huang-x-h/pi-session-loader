# 04 - 测试覆盖

## Parent

无

## What to build

为 session-switch Extension 添加单元测试和集成测试。

### 功能范围

1. **测试框架**
   - 使用 Vitest
   - 测试文件放在 `__tests__/` 目录

2. **格式检测器测试**
   - CodeX JSONL 首行检测
   - Claude Code JSONL 首行检测
   - Claude Code Export 首行检测
   - 未知格式错误处理

3. **CodeX 解析器测试**
   - 用户消息解析
   - 助手消息解析
   - 工具调用解析
   - 工具结果解析
   - Content blocks 转换

4. **Claude Code JSONL 解析器测试**
   - 用户消息解析
   - 助手消息解析
   - 工具调用解析
   - Content blocks 转换

5. **Claude Code Export 解析器测试**
   - 用户消息解析
   - 助手响应解析
   - 工具调用解析
   - 工作耗时忽略

6. **转换器测试**
   - PI 格式输出验证
   - Session header 生成
   - 迁移提示消息

### 测试用例示例

```typescript
describe('format-detector', () => {
  it('detects codex jsonl', () => {
    const line = '{"type":"session_meta","payload":{...}}';
    expect(detectFormat(line)).toBe('codex-jsonl');
  });
  
  it('detects claude jsonl', () => {
    const line = '{"type":"last-prompt",...}';
    expect(detectFormat(line)).toBe('claude-jsonl');
  });
  
  it('detects claude export', () => {
    const line = 'Claude Code v2.1.88';
    expect(detectFormat(line)).toBe('claude-export');
  });
});
```

## Acceptance criteria

- [ ] 格式检测器测试覆盖
- [ ] CodeX 解析器测试覆盖
- [ ] Claude Code JSONL 解析器测试覆盖
- [ ] Claude Code Export 解析器测试覆盖
- [ ] 转换器测试覆盖
- [ ] 所有测试通过

## Blocked by

- [01-basic-extension.md](01-basic-extension.md) - 依赖基本结构

## 当前状态

### 已完成
- [x] format-detector 测试 (detectFormat, findCodexSessionById, detectFileFormat)
- [x] codex-parser 测试 (17 tests - parseCodexSession)
- [x] to-pi-format 测试 (createSessionHeader, createMigrationNotice)
- [x] PI message 结构验证 (user, assistant, toolCall, toolResult)
- [x] Integration test (full pipeline)
- [x] 所有 28 个测试通过

### 待完成
- [ ] Claude Code JSONL 解析器测试
- [ ] Claude Code Export 测试
