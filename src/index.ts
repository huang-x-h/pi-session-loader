// Session Switch Extension - PI Extension 入口
// 加载 CodeX 和 Claude Code 会话到 PI 中继续工作

import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { detectFileFormat, findCodexSessionById, findClaudeSessionById, SessionMatch } from './detectors/format-detector';
import { parseCodexSession } from './parsers/codex-parser';
import { parseClaudeJsonlSession } from './parsers/claude-jsonl-parser';
import { parseClaudeExportSession } from './parsers/claude-export-parser';
import { createSessionHeader, createMigrationNotice } from './converters/to-pi-format';
import type { SessionFormat, ParsedSession } from './types';
import * as fs from 'node:fs';
import * as path from 'node:path';

export default function (pi: ExtensionAPI) {
  // 注册 /load-session 命令
  pi.registerCommand('load-session', {
    description: 'Load session from CodeX or Claude Code. Usage: /load-session codex:<id>|claude:<id>|file path',

    async handler(args: string | undefined, ctx) {
      let input = args?.trim();
      
      // 如果没有参数，弹出输入框
      if (!input) {
        input = await ctx.ui.input({
          title: 'Load Session',
          message: 'Enter session ID (codex:<id> or claude:<id>) or file path:',
          defaultValue: '',
        });

        if (!input) {
          ctx.ui.notify('Cancelled', 'info');
          return;
        }
        
        input = input.trim();
      }

      await handleSessionLoad(input, ctx);
    },
  });
}

// ==================== 辅助函数 ====================

async function handleSessionLoad(input: string, ctx: any): Promise<void> {
  let filePath: string;
  let sessionId = input;
  let source: 'CodeX' | 'Claude Code' | undefined;

  // 解析前缀
  if (sessionId.startsWith('codex:')) {
    source = 'CodeX';
    sessionId = sessionId.slice(6);
  } else if (sessionId.startsWith('claude:')) {
    source = 'Claude Code';
    sessionId = sessionId.slice(7);
  }

  // 如果是 session ID（无路径分隔符），查找对应文件
  if (sessionId && !sessionId.includes('/') && !sessionId.includes('\\') && !sessionId.includes('.')) {
    const matches = source === 'Claude Code'
      ? findClaudeSessionById(sessionId).map(p => ({ path: p, source: 'Claude Code' as const, name: path.basename(p) }))
      : source === 'CodeX'
      ? findCodexSessionById(sessionId).map(p => ({ path: p, source: 'CodeX' as const, name: path.basename(p) }))
      : findAllSessionsById(sessionId);

    console.log('[load-session] search matches:', matches);

    if (matches.length === 0) {
      ctx.ui.notify(`Session not found: ${sessionId}`, 'error');
      return;
    }

    if (matches.length === 1) {
      filePath = matches[0].path;
    }
  } else {
    filePath = expandPath(sessionId);
  }

  console.log('[load-session] filePath resolved to:', filePath);
  await loadSessionFromFile(filePath, ctx);
}

async function loadSessionFromFile(filePath: string, ctx: any): Promise<void> {
  if (!fs.existsSync(filePath)) {
    ctx.ui.notify(`File not found: ${filePath}`, 'error');
    return;
  }

  try {
    const format = await detectFileFormat(filePath);
    const session = await parseSession(filePath, format);

    console.log('[load-session] parsed session, messages count:', session.messages.length);

    if (session.messages.length === 0) {
      ctx.ui.notify('No messages found in session', 'error');
      return;
    }

    const sourceName = getSourceName(format);
    const sessionName = `Imported from ${sourceName}`;

    const result = await ctx.newSession({
      setup: async (sm: any) => {
        const now = new Date().toISOString();
        
        // 添加导入说明消息
        sm.appendMessage({
          type: "message",
          id: generateId(),
          parentId: null,
          timestamp: now,
          message: {
            role: "user",
            content: [{ type: "text", text: `[Session Import] Importing from ${sourceName}\nSource: ${filePath}\nMessages: ${session.messages.length}` }],
            timestamp: Date.now(),
          },
        });

        // 添加迁移提示
        sm.appendMessage({
          type: "message",
          id: generateId(),
          parentId: null,
          timestamp: now,
          message: {
            role: "user",
            content: [{ type: "text", text: createMigrationNotice(format).content[0].text }],
            timestamp: Date.now(),
          },
        });


        // 添加原始消息
        for (const msg of session.messages) {
          sm.appendMessage({
            type: "message",
            id: generateId(),
            parentId: null,
            timestamp: now,
            message: msg,
          });
        }
      },
      withSession: async (newCtx: any) => {
        newCtx.ui.notify(`Session loaded: ${sessionName}`, 'info');
        await newCtx.sendUserMessage('Please continue the work from the imported session.');
      },
    });

    if (result.cancelled) {
      ctx.ui.notify('Session import cancelled', 'info');
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    ctx.ui.notify(`Failed to load session: ${message}`, 'error');
  }
}

function findAllSessionsById(sessionId: string): SessionMatch[] {
  const results: SessionMatch[] = [];

  const codexMatches = findCodexSessionById(sessionId);
  for (const p of codexMatches) {
    results.push({
      path: p,
      source: 'CodeX',
      name: path.basename(p),
    });
  }

  const claudeMatches = findClaudeSessionById(sessionId);
  for (const p of claudeMatches) {
    results.push({
      path: p,
      source: 'Claude Code',
      name: path.basename(p),
    });
  }

  return results;
}

async function parseSession(filePath: string, format: SessionFormat): Promise<ParsedSession> {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n').filter((line) => line.trim());

  switch (format) {
    case 'codex-jsonl':
      return parseCodexSession(lines);
    case 'claude-jsonl':
      return parseClaudeJsonlSession(lines);
    case 'claude-export':
      return parseClaudeExportSession(content);
    default:
      throw new Error(`Unsupported format: ${format}`);
  }
}

function getSourceName(format: SessionFormat): string {
  const names: Record<SessionFormat, string> = {
    'codex-jsonl': 'CodeX',
    'claude-jsonl': 'Claude Code',
    'claude-export': 'Claude Code Export',
  };
  return names[format];
}

function expandPath(filePath: string): string {
  if (filePath.startsWith('~')) {
    const home = process.env.HOME || process.env.USERPROFILE || '';
    return path.join(home, filePath.slice(1));
  }
  return filePath;
}

function generateId(): string {
  return Math.random().toString(16).slice(2, 10);
}
