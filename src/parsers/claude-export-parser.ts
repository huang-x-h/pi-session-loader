// Claude Code Export 文本格式解析器

import { ParsedSession, PiMessage } from '../types';

/**
 * 解析 Claude Code 导出的文本格式会话
 * @param content - 文件完整内容
 * @returns 解析后的会话
 */
export function parseClaudeExportSession(content: string): ParsedSession {
  const messages: PiMessage[] = [];

  // 按行解析
  const lines = content.split('\n');

  let currentUserMessage = '';
  let currentAssistantMessage = '';
  let currentToolCalls: string[] = [];
  let inToolResult = false;
  let currentToolResult = '';
  let inUserMessage = false;
  let fileContext = '';

  const processLine = (line: string) => {
    const trimmed = line.trim();
    const isIndented = line.startsWith('  ') || line.startsWith('\t');

    // 用户消息开始
    if (trimmed.startsWith('❯')) {
      // 保存之前的助手消息
      if (currentAssistantMessage || currentToolCalls.length > 0) {
        saveAssistantMessage(messages, currentAssistantMessage, currentToolCalls);
        currentAssistantMessage = '';
        currentToolCalls = [];
      }

      // 保存之前的用户消息
      if (currentUserMessage) {
        messages.push({
          role: 'user',
          content: [{ type: 'text', text: currentUserMessage }],
          timestamp: Date.now(),
        });
        currentUserMessage = '';
      }

      // 开始新的用户消息
      currentUserMessage = trimmed.slice(1).trim();
      inUserMessage = true;
      inToolResult = false;
      return;
    }

    // 助手响应开始
    if (trimmed.startsWith('●')) {
      inUserMessage = false;

      // 保存之前的助手消息
      if (currentAssistantMessage || currentToolCalls.length > 0) {
        saveAssistantMessage(messages, currentAssistantMessage, currentToolCalls);
        currentAssistantMessage = '';
        currentToolCalls = [];
      }

      // 保存之前的用户消息
      if (currentUserMessage) {
        messages.push({
          role: 'user',
          content: [{ type: 'text', text: currentUserMessage }],
          timestamp: Date.now(),
        });
        currentUserMessage = '';
      }

      currentAssistantMessage = trimmed.slice(1).trim();
      inToolResult = false;
      return;
    }

    // 文件选择
    if (trimmed.startsWith('⎿')) {
      fileContext = trimmed;
      // 文件上下文属于用户消息
      if (inUserMessage && currentUserMessage) {
        currentUserMessage += '\n' + trimmed;
      }
      return;
    }

    // 工具调用
    if (trimmed.startsWith('Read ') || trimmed.startsWith('Searched ') ||
        trimmed.startsWith('Update ') || trimmed.startsWith('Edit ') ||
        trimmed.startsWith('Bash ') || trimmed.startsWith('Bash:')) {
      inUserMessage = false;

      // 缩进的内容是工具结果
      if (inToolResult && currentToolResult) {
        currentToolCalls.push(currentToolResult.trim());
        currentToolResult = '';
      }
      inToolResult = false;

      // 解析工具调用
      const toolInfo = parseToolCall(trimmed);
      if (toolInfo) {
        currentToolCalls.push(toolInfo);
      }
      return;
    }

    // 缩进的内容是工具结果
    if (isIndented && !trimmed.startsWith('✻')) {
      if (currentToolCalls.length > 0 || inToolResult) {
        inToolResult = true;
        inUserMessage = false;
        currentToolResult += (currentToolResult ? '\n' : '') + trimmed;
        return;
      }
    }

    // 工作耗时 - 丢弃
    if (trimmed.startsWith('✻')) {
      // 保存之前的助手消息
      if (currentAssistantMessage || currentToolCalls.length > 0) {
        if (inToolResult && currentToolResult) {
          currentToolCalls.push(currentToolResult.trim());
          currentToolResult = '';
        }
        saveAssistantMessage(messages, currentAssistantMessage, currentToolCalls);
        currentAssistantMessage = '';
        currentToolCalls = [];
        inToolResult = false;
      }
      return;
    }

    // 普通文本行 - 属于当前消息
    if (trimmed) {
      if (inUserMessage && currentUserMessage) {
        currentUserMessage += '\n' + trimmed;
      } else if (currentAssistantMessage && !inToolResult) {
        currentAssistantMessage += '\n' + trimmed;
      }
    }
  };

  // 处理每一行
  for (const line of lines) {
    processLine(line);
  }

  // 处理最后一条消息
  if (currentUserMessage) {
    messages.push({
      role: 'user',
      content: [{ type: 'text', text: currentUserMessage }],
      timestamp: Date.now(),
    });
  }
  if (currentAssistantMessage || currentToolCalls.length > 0) {
    if (inToolResult && currentToolResult) {
      currentToolCalls.push(currentToolResult.trim());
    }
    saveAssistantMessage(messages, currentAssistantMessage, currentToolCalls);
  }

  return {
    format: 'claude-export',
    cwd: '',
    sessionId: '',
    messages,
  };
}

/**
 * 解析工具调用行
 * 返回格式化的工具调用描述
 */
function parseToolCall(line: string): string | null {
  // Read 1 file
  // Searched for 2 patterns, read 1 file
  // Update(src\pages\resource\detail.vue)
  // Edit(src\pages\dutymanage\addEditDetailDuty.vue)
  // Bash: ...

  if (line.startsWith('Read ')) {
    const match = line.match(/Read (\d+) file/);
    if (match) {
      return `Read ${match[1]} file(s)`;
    }
    return 'Read file';
  }

  if (line.startsWith('Searched ')) {
    const match = line.match(/Searched for (\d+) pattern/);
    if (match) {
      return `Searched ${match[1]} pattern(s)`;
    }
    return 'Searched patterns';
  }

  if (line.startsWith('Update ')) {
    return line; // 返回完整路径
  }

  if (line.startsWith('Edit ')) {
    return line;
  }

  if (line.startsWith('Bash ')) {
    return line;
  }

  return line;
}

/**
 * 保存助手消息
 */
function saveAssistantMessage(
  messages: PiMessage[],
  text: string,
  toolCalls: string[]
): void {
  const content: PiMessage['content'] = [];

  // 添加文本内容
  if (text) {
    content.push({ type: 'text', text });
  }

  // 添加工具调用
  for (const toolCall of toolCalls) {
    // 简单的工具调用表示
    content.push({
      type: 'toolCall',
      id: `imported_${Date.now()}_${Math.random().toString(16).slice(2, 6)}`,
      name: extractToolName(toolCall),
      arguments: { raw: toolCall },
    });
  }

  if (content.length > 0) {
    messages.push({
      role: 'assistant',
      content,
      timestamp: Date.now(),
    });
  }
}

/**
 * 从工具调用行提取工具名称
 */
function extractToolName(line: string): string {
  if (line.startsWith('Read ')) return 'Read';
  if (line.startsWith('Searched ')) return 'Search';
  if (line.startsWith('Update ')) return 'Write';
  if (line.startsWith('Edit ')) return 'Edit';
  if (line.startsWith('Bash ')) return 'Bash';
  return 'Unknown';
}
