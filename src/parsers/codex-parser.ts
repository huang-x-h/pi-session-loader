// CodeX JSONL 解析器

import {
  CodexContentBlock,
  PiMessage,
  PiToolResultMessage,
  ParsedSession,
} from '../types';
import { toPiContentBlock } from '../converters/to-pi-format';

/**
 * 解析 CodeX JSONL 会话文件
 * @param content - 文件内容（按行分割）
 * @returns 解析后的会话
 */
export function parseCodexSession(content: string[]): ParsedSession {
  let cwd = '';
  let sessionId = '';
  const messages: (PiMessage | PiToolResultMessage)[] = [];
  
  // 追踪 call_id -> toolName 的映射
  const toolNameMap = new Map<string, string>();

  for (const line of content) {
    if (!line.trim()) continue;

    try {
      const entry = JSON.parse(line);
      switch (entry.type) {
        case 'session_meta':
          if (entry.payload?.cwd) cwd = entry.payload.cwd;
          if (entry.payload?.id) sessionId = entry.payload.id;
          break;
        case 'turn_context':
          if (!cwd && entry.payload?.cwd) cwd = entry.payload.cwd;
          break;
        case 'response_item': {
          const payload = entry.payload;
          
          // 处理 function_call（工具调用）
          if (payload.type === 'function_call' || payload.type === 'custom_tool_call') {
            const callId = payload.call_id || `tool_${Date.now()}`;
            const toolName = payload.name || 'unknown';
            
            // 记录工具名
            toolNameMap.set(callId, toolName);
            
            // function_call 使用 arguments, custom_tool_call 使用 input
            const rawArgs = payload.type === 'function_call' ? payload.arguments : payload.input;
            let arguments_: Record<string, unknown>;
            
            if (typeof rawArgs === 'string') {
              try {
                arguments_ = JSON.parse(rawArgs);
              } catch {
                // 对于无法解析为 JSON 的内容（如 patch 文本），保留为 raw 字符串
                arguments_ = { raw: rawArgs };
              }
            } else {
              arguments_ = rawArgs || {};
            }
            
            messages.push({
              role: 'assistant',
              content: [{
                type: 'toolCall',
                id: callId,
                name: toolName,
                arguments: arguments_,
              }],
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
          // 处理 function_call_output（工具结果）
          else if (payload.type === 'function_call_output' || payload.type === 'custom_tool_call_output') {
            const callId = payload.call_id || '';
            const output = payload.output || '';
            const toolName = toolNameMap.get(callId) || 'unknown';
            
            messages.push({
              role: 'toolResult',
              toolCallId: callId,
              toolName,
              content: [{
                type: 'text',
                text: truncateOutput(output, 4000),
              }],
              isError: false,
              timestamp: new Date(entry.timestamp).getTime(),
            });
          }
          // 处理普通消息
          else if (payload.type === 'message') {
            const role = payload.role;
            const msgContent = payload.content || [];

            if (role === 'developer' || role === 'user') {
              const textContent = extractTextFromContent(msgContent);
              if (textContent) {
                messages.push({
                  role: 'user',
                  content: [{ type: 'text', text: textContent }],
                  timestamp: new Date(entry.timestamp).getTime(),
                });
              }
            } else if (role === 'assistant') {
              const piContent = toPiContentBlock(msgContent);
              if (piContent.length > 0) {
                messages.push({
                  role: 'assistant',
                  content: piContent,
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
            }
          }
          break;
        }
        default:
          // 忽略其他类型
          break;
      }
    } catch {
      // 跳过无法解析的行
    }
  }

  return {
    format: 'codex-jsonl',
    cwd,
    sessionId,
    messages,
  };
}

/**
 * 截断输出内容，避免过长
 */
function truncateOutput(output: string, maxLength: number): string {
  if (output.length <= maxLength) return output;
  return output.substring(0, maxLength) + '\n... [truncated]';
}

/**
 * 从内容块中提取纯文本
 */
function extractTextFromContent(content: CodexContentBlock[]): string {
  const parts: string[] = [];

  for (const block of content) {
    if (block.type === 'input_text' && block.text) {
      parts.push(block.text);
    } else if (block.type === 'output_text' && block.text) {
      parts.push(block.text);
    }
  }

  return parts.join('\n');
}