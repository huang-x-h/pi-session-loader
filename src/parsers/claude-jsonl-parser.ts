// Claude Code JSONL 解析器

import {
  ClaudeEntry,
  ClaudeUserMessage,
  ClaudeAssistantMessage,
  ClaudeContentBlock,
  PiMessage,
  PiToolResultMessage,
  ParsedSession,
} from '../types';

/**
 * 解析 Claude Code JSONL 会话文件
 * @param content - 文件内容（按行分割）
 * @returns 解析后的会话
 */
export function parseClaudeJsonlSession(content: string[]): ParsedSession {
  let cwd = '';
  let sessionId = '';
  const messages: (PiMessage | PiToolResultMessage)[] = [];
  const pendingToolCalls = new Map<string, { toolName: string; input: Record<string, unknown> }>();

  for (const line of content) {
    if (!line.trim()) continue;

    try {
      const entry = JSON.parse(line) as ClaudeEntry;
      
      // 处理用户消息
      if (isClaudeUserMessage(entry)) {
        // 提取 cwd 和 sessionId
        if (entry.cwd) cwd = entry.cwd;
        if (entry.sessionId) sessionId = entry.sessionId;
        
        // 解析消息内容
        const { textContent, toolResults } = parseUserMessageContent(
          entry.message.content, 
          pendingToolCalls
        );
        
        // 添加用户消息（如果有文本内容）
        if (textContent) {
          messages.push({
            role: 'user',
            content: [{ type: 'text', text: textContent }],
            timestamp: new Date(entry.timestamp).getTime(),
          });
        }
        
        // 添加工具结果
        for (const tr of toolResults) {
          messages.push(tr);
        }
      }
      // 处理助手消息
      else if (isClaudeAssistantMessage(entry)) {
        // 解析消息内容
        const { content: assistantContent, toolCallIds } = parseAssistantMessageContent(
          entry.message.content, 
          pendingToolCalls
        );
        
        if (assistantContent.length > 0) {
          messages.push({
            role: 'assistant',
            content: assistantContent,
            timestamp: new Date(entry.timestamp).getTime(),
            // 必需的 usage 字段 (PI FooterComponent 需要)
            usage: {
              input: 0,
              output: 0,
              cacheRead: 0,
              cacheWrite: 0,
              totalTokens: 0,
              cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
            },
          });
        }
        
        // 记录工具调用 ID 用于后续匹配
        for (const id of toolCallIds) {
          if (!pendingToolCalls.has(id)) {
            pendingToolCalls.set(id, { toolName: 'unknown', input: {} });
          }
        }
      }
    } catch {
      // 跳过无法解析的行
    }
  }

  return {
    format: 'claude-jsonl',
    cwd,
    sessionId,
    messages,
  };
}

/**
 * 解析用户消息内容，处理嵌入的工具结果
 */
function parseUserMessageContent(
  content: ClaudeContentBlock[] | string,
  pendingToolCalls: Map<string, { toolName: string; input: Record<string, unknown> }>
): { textContent: string | null; toolResults: PiToolResultMessage[] } {
  let textContent = '';
  const toolResults: PiToolResultMessage[] = [];

  // 处理字符串格式的 content
  if (typeof content === 'string') {
    return { textContent: content || null, toolResults };
  }

  for (const block of content) {
    switch (block.type) {
      case 'text':
        if (block.text) {
          textContent += (textContent ? '\n' : '') + block.text;
        }
        break;
      case 'tool_result':
        // 工具结果在用户消息中作为嵌入内容
        if (block.tool_use_id) {
          const toolInfo = pendingToolCalls.get(block.tool_use_id);
          const toolName = toolInfo?.toolName || 'unknown';
          
          // 提取结果文本
          const resultText = typeof block.content === 'string' 
            ? block.content 
            : (block.content as ClaudeContentBlock[])?.map(c => c.text || '').join('\n') || '';
            
          toolResults.push({
            role: 'toolResult',
            toolCallId: block.tool_use_id,
            toolName,
            content: [{
              type: 'text',
              text: truncateOutput(resultText, 4000),
            }],
            isError: block.is_error || false,
            timestamp: Date.now(),
          });
          
          // 从 pending 中移除
          pendingToolCalls.delete(block.tool_use_id);
        }
        break;
      // 忽略其他类型
    }
  }

  return { textContent: textContent || null, toolResults };
}

/**
 * 解析助手消息内容
 */
function parseAssistantMessageContent(
  content: ClaudeContentBlock[],
  pendingToolCalls: Map<string, { toolName: string; input: Record<string, unknown> }>
): { content: PiMessage['content']; toolCallIds: string[] } {
  const result: PiMessage['content'] = [];
  const toolCallIds: string[] = [];

  for (const block of content) {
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
        // 记录工具调用
        const toolId = block.id || `tool_${Date.now()}_${Math.random().toString(16).slice(2, 6)}`;
        if (!pendingToolCalls.has(toolId)) {
          pendingToolCalls.set(toolId, {
            toolName: block.name || 'unknown',
            input: block.input || {},
          });
        }
        toolCallIds.push(toolId);
        
        result.push({
          type: 'toolCall',
          id: toolId,
          name: block.name || 'unknown',
          arguments: block.input || {},
        });
        break;
      // 忽略 tool_result（它在用户消息中）
    }
  }

  return { content: result, toolCallIds };
}

/**
 * 类型守卫
 */
function isClaudeUserMessage(entry: ClaudeEntry): entry is ClaudeUserMessage {
  return typeof entry === 'object' && entry !== null && 'type' in entry && entry.type === 'user';
}

function isClaudeAssistantMessage(entry: ClaudeEntry): entry is ClaudeAssistantMessage {
  return typeof entry === 'object' && entry !== null && 'type' in entry && entry.type === 'assistant';
}

/**
 * 截断输出内容
 */
function truncateOutput(output: string, maxLength: number): string {
  if (output.length <= maxLength) return output;
  return output.substring(0, maxLength) + '\n... [truncated]';
}