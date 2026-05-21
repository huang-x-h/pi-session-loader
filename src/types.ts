// Session Switch Extension - 类型定义

// 会话格式类型
export type SessionFormat = 'codex-jsonl' | 'claude-jsonl' | 'claude-export';

// 内容块类型
export interface TextContent {
  type: 'text';
  text: string;
}

export interface ThinkingContent {
  type: 'thinking';
  thinking: string;
  thinkingSignature?: string;
}

export interface ToolCallContent {
  type: 'toolCall';
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ImageContent {
  type: 'image';
  data: string;
  mimeType: string;
}

// PI 消息格式
export interface PiMessage {
  role: 'user' | 'assistant';
  content: (TextContent | ThinkingContent | ToolCallContent | ImageContent)[];
  timestamp?: number;
  // assistant 专用
  api?: string;
  provider?: string;
  model?: string;
  usage?: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    totalTokens: number;
    cost: {
      input: number;
      output: number;
      cacheRead: number;
      cacheWrite: number;
      total: number;
    };
  };
  stopReason?: 'stop' | 'length' | 'toolUse' | 'error' | 'aborted';
  errorMessage?: string;
  responseId?: string;
}

// PI ToolResult 消息（独立类型）
export interface PiToolResultMessage {
  role: 'toolResult';
  toolCallId: string;
  toolName: string;
  content: (TextContent | ImageContent)[];
  isError?: boolean;
  details?: Record<string, unknown>;
  timestamp: number;
}

// PI Session Header
export interface PiSessionHeader {
  type: 'session';
  version: 3;
  id: string;
  timestamp: string;
  cwd: string;
}

// 解析后的会话
export interface ParsedSession {
  format: SessionFormat;
  cwd: string;
  sessionId: string;
  messages: (PiMessage | PiToolResultMessage)[];
}

// CodeX 类型定义
export interface CodexSessionMeta {
  type: 'session_meta';
  timestamp: string;
  payload: {
    id: string;
    cwd: string;
    [key: string]: unknown;
  };
}

export interface CodexResponseItem {
  type: 'response_item';
  payload: {
    type: 'message';
    role: 'developer' | 'user' | 'assistant';
    content: CodexContentBlock[];
    [key: string]: unknown;
  };
  timestamp: string;
}

export interface CodexToolResult {
  type: 'response_item';
  payload: {
    type: 'message';
    role: 'tool';
    content: CodexContentBlock[];
    [key: string]: unknown;
  };
  timestamp: string;
}

export interface CodexTurnContext {
  type: 'turn_context';
  payload: {
    cwd: string;
    [key: string]: unknown;
  };
}

export interface CodexEventMsg {
  type: 'event_msg';
  [key: string]: unknown;
}

export type CodexEntry = CodexSessionMeta | CodexResponseItem | CodexToolResult | CodexTurnContext | CodexEventMsg;

// CodeX Content Block
export interface CodexContentBlock {
  type: 'input_text' | 'output_text' | 'reasoning' | 'tool_call' | 'tool_result' | string;
  text?: string;
  thinking?: string;
  thinkingSignature?: string;
  id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  content?: CodexContentBlock[];
  [key: string]: unknown;
}

// Claude Code 类型定义
export interface ClaudeUserMessage {
  type: 'user';
  uuid: string;
  parentUuid: string | null;
  isSidechain: boolean;
  promptId?: string;
  message: {
    role: 'user';
    content: string | ClaudeContentBlock[];
    [key: string]: unknown;
  };
  timestamp: string;
  userType: string;
  entrypoint: string;
  cwd: string;
  sessionId: string;
  [key: string]: unknown;
}

export interface ClaudeAssistantMessage {
  type: 'assistant';
  uuid: string;
  parentUuid: string;
  isSidechain: boolean;
  message: {
    model: string;
    id: string;
    role: 'assistant';
    type: 'message';
    content: ClaudeContentBlock[];
    [key: string]: unknown;
  };
  timestamp: string;
  userType: string;
  entrypoint: string;
  cwd: string;
  sessionId: string;
  [key: string]: unknown;
}

export type ClaudeEntry = ClaudeUserMessage | ClaudeAssistantMessage | Record<string, unknown>;

// Claude Content Block
export interface ClaudeContentBlock {
  type: 'text' | 'thinking' | 'tool_use' | 'tool_result';
  text?: string;
  thinking?: string;
  signature?: string;
  name?: string;
  input?: Record<string, unknown>;
  id?: string;
  tool_use_id?: string;
  content?: string | ClaudeContentBlock[];
  [key: string]: unknown;
}
