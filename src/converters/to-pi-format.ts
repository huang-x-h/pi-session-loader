// PI 格式转换器

import {
  CodexContentBlock,
  ClaudeContentBlock,
  TextContent,
  ThinkingContent,
  ToolCallContent,
  PiMessage,
  PiSessionHeader,
  SessionFormat,
} from '../types';

// ==================== 内容块转换 ====================

/**
 * 将 CodeX 内容块转换为 PI 格式
 */
export function toPiContentBlock(blocks: CodexContentBlock[]): (TextContent | ThinkingContent | ToolCallContent)[] {
  const result: (TextContent | ThinkingContent | ToolCallContent)[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'input_text':
        if (block.text) {
          result.push({ type: 'text', text: block.text });
        }
        break;
      case 'output_text':
        if (block.text) {
          result.push({ type: 'text', text: block.text });
        }
        break;
      case 'reasoning':
        result.push({
          type: 'thinking',
          thinking: block.thinking || '',
          thinkingSignature: block.thinkingSignature,
        });
        break;
      case 'tool_call':
        result.push({
          type: 'toolCall',
          id: block.id || `tool_${Date.now()}`,
          name: block.name || 'unknown',
          arguments: block.arguments || {},
        });
        break;
      // tool_result 不在这里处理，作为独立消息
    }
  }

  return result;
}

/**
 * 将 Claude Code 内容块转换为 PI 格式
 */
export function toPiContentBlockFromClaude(blocks: ClaudeContentBlock[]): (TextContent | ThinkingContent | ToolCallContent)[] {
  const result: (TextContent | ThinkingContent | ToolCallContent)[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'text':
        if (block.text) {
          result.push({ type: 'text', text: block.text });
        }
        break;
      case 'thinking':
        result.push({
          type: 'thinking',
          thinking: block.thinking || '',
          thinkingSignature: block.signature,
        });
        break;
      case 'tool_use':
        result.push({
          type: 'toolCall',
          id: block.id || `tool_${Date.now()}`,
          name: block.name || 'unknown',
          arguments: block.input || {},
        });
        break;
      // tool_result 不在这里处理，作为独立消息
    }
  }

  return result;
}

// ==================== Session Header ====================

/**
 * 创建 PI Session Header
 */
export function createSessionHeader(cwd: string): PiSessionHeader {
  const now = new Date();
  const timestamp = now.toISOString();
  const id = generateUUID();

  return {
    type: 'session',
    version: 3,
    id,
    timestamp,
    cwd,
  };
}

/**
 * 创建迁移提示消息
 */
export function createMigrationNotice(source: SessionFormat | 'CodeX' | 'Claude Code' | 'Claude Code Export'): PiMessage {
  const notices: Record<string, string> = {
    'codex-jsonl': '此会话从 CodeX 迁移而来。部分内容（如工具执行结果）可能不完整。',
    'claude-jsonl': '此会话从 Claude Code 迁移而来。部分内容（如工具执行结果）可能不完整。',
    'claude-export': '此会话从 Claude Code Export 文本迁移而来。文件内容不完整，工具调用结果为摘要形式。',
    'CodeX': '此会话从 CodeX 迁移而来。部分内容（如工具执行结果）可能不完整。',
    'Claude Code': '此会话从 Claude Code 迁移而来。部分内容（如工具执行结果）可能不完整。',
    'Claude Code Export': '此会话从 Claude Code Export 文本迁移而来。文件内容不完整，工具调用结果为摘要形式。',
  };

  return {
    role: 'user',
    content: [{ type: 'text', text: notices[source] || '此会话从外部导入。部分内容可能不完整。' }],
    timestamp: Date.now(),
  };
}

// ==================== 工具函数 ====================

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
