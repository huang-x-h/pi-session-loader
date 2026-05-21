import { describe, it, expect, beforeAll } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { detectFormat, detectFileFormat, findCodexSessionById } from '../src/detectors/format-detector';
import { parseCodexSession } from '../src/parsers/codex-parser';
import { createSessionHeader, createMigrationNotice } from '../src/converters/to-pi-format';
import type { SessionFormat, PiMessage } from '../src/types';

// 测试用的真实 CodeX session 文件
const CODEX_SESSION_PATH = 'C:\\Users\\huangxinghui\\.codex\\sessions\\2026\\05\\21\\rollout-2026-05-21T09-25-09-019e4822-ef33-7e22-8c47-08029fb93c79.jsonl';

describe('format-detector', () => {
  describe('detectFormat', () => {
    it('should detect CodeX JSONL format', () => {
      const line = '{"type":"session_meta","payload":{"id":"test","cwd":"/test"}}';
      const result = detectFormat(line);
      expect(result).toBe('codex-jsonl');
    });

    it('should detect Claude Code JSONL format (last-prompt)', () => {
      const line = '{"type":"last-prompt","leafUuid":"test"}';
      const result = detectFormat(line);
      expect(result).toBe('claude-jsonl');
    });

    it('should detect Claude Code JSONL format (permission-mode)', () => {
      const line = '{"type":"permission-mode","permissionMode":"default"}';
      const result = detectFormat(line);
      expect(result).toBe('claude-jsonl');
    });

    it('should detect Claude Code Export format', () => {
      const line = '  ▐▛███▜▌   Claude Code v2.1.88';
      const result = detectFormat(line);
      expect(result).toBe('claude-export');
    });

    it('should throw error for unknown format', () => {
      const line = 'random text without json or Claude Code header';
      expect(() => detectFormat(line)).toThrow('Unknown session format');
    });

    it('should throw error for invalid JSON', () => {
      const line = '{ invalid json }';
      expect(() => detectFormat(line)).toThrow();
    });
  });

  describe('findCodexSessionById', () => {
    it('should find CodeX session by partial ID', () => {
      // 使用实际存在于文件系统中的 session ID
      const partialId = '019e4822-ef33-7e22-8c47-08029fb93c79';
      const matches = findCodexSessionById(partialId);
      
      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0]).toContain(partialId);
      expect(matches[0]).toContain('.jsonl');
    });

    it('should find session by full UUID', () => {
      const fullId = '019e4822-ef33-7e22-8c47-08029fb93c79';
      const matches = findCodexSessionById(fullId);
      
      expect(matches.length).toBeGreaterThanOrEqual(1);
    });

    it('should return empty array for non-existent ID', () => {
      const nonExistentId = 'non-existent-id-12345';
      const matches = findCodexSessionById(nonExistentId);
      
      expect(matches.length).toBe(0);
    });
  });

  describe('detectFileFormat', () => {
    it('should detect format from real CodeX session file', async () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        // Skip if file doesn't exist
        return;
      }
      
      const format = await detectFileFormat(CODEX_SESSION_PATH);
      expect(format).toBe('codex-jsonl');
    });
  });
});

describe('codex-parser', () => {
  describe('parseCodexSession', () => {
    let parsedSession: ReturnType<typeof parseCodexSession>;

    beforeAll(async () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        // Skip if file doesn't exist
        return;
      }

      const content = fs.readFileSync(CODEX_SESSION_PATH, 'utf-8');
      const lines = content.split('\n').filter(line => line.trim());
      parsedSession = parseCodexSession(lines);
    });

    it('should parse CodeX session with correct format', () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        // Skip if file doesn't exist
        return;
      }

      expect(parsedSession.format).toBe('codex-jsonl');
    });

    it('should extract cwd from session', () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        return;
      }

      expect(parsedSession.cwd).toBeTruthy();
      expect(parsedSession.cwd.length).toBeGreaterThan(0);
    });

    it('should extract session ID', () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        return;
      }

      expect(parsedSession.sessionId).toBeTruthy();
      expect(parsedSession.sessionId).toContain('019e4822');
    });

    it('should parse user messages', () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        return;
      }

      const userMessages = parsedSession.messages.filter(m => m.role === 'user');
      expect(userMessages.length).toBeGreaterThan(0);
      
      // Verify message format
      userMessages.forEach(msg => {
        expect(msg.content).toBeDefined();
        expect(Array.isArray(msg.content)).toBe(true);
        expect(msg.content.length).toBeGreaterThan(0);
      });
    });

    it('should parse assistant messages', () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        return;
      }

      const assistantMessages = parsedSession.messages.filter(m => m.role === 'assistant');
      expect(assistantMessages.length).toBeGreaterThan(0);
    });

    it('should have text content in user messages', () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        return;
      }

      const userMessages = parsedSession.messages.filter(m => m.role === 'user');
      const hasTextContent = userMessages.some(msg => 
        msg.content.some(c => c.type === 'text' && 'text' in c && c.text.length > 0)
      );
      expect(hasTextContent).toBe(true);
    });

    it('should have timestamp in messages', () => {
      if (!fs.existsSync(CODEX_SESSION_PATH)) {
        return;
      }

      parsedSession.messages.forEach(msg => {
        expect(msg.timestamp).toBeDefined();
        expect(typeof msg.timestamp).toBe('number');
        expect(msg.timestamp).toBeGreaterThan(0);
      });
    });
  });
});

describe('to-pi-format', () => {
  describe('createSessionHeader', () => {
    it('should create valid PI session header', () => {
      const cwd = '/test/path';
      const header = createSessionHeader(cwd);

      expect(header.type).toBe('session');
      expect(header.version).toBe(3);
      expect(header.id).toBeDefined();
      expect(header.id.length).toBeGreaterThan(0);
      expect(header.timestamp).toBeDefined();
      expect(header.cwd).toBe(cwd);
    });

    it('should generate unique UUID for each header', () => {
      const header1 = createSessionHeader('/test1');
      const header2 = createSessionHeader('/test2');

      expect(header1.id).not.toBe(header2.id);
    });

    it('should have valid ISO timestamp', () => {
      const header = createSessionHeader('/test');
      const timestamp = new Date(header.timestamp);

      expect(timestamp.getTime()).toBeGreaterThan(0);
      expect(timestamp.getTime()).toBeLessThanOrEqual(Date.now());
    });
  });

  describe('createMigrationNotice', () => {
    it('should create notice for CodeX', () => {
      const notice = createMigrationNotice('CodeX');
      
      expect(notice.role).toBe('user');
      expect(notice.content).toBeDefined();
      expect(notice.content.length).toBe(1);
      expect(notice.content[0].type).toBe('text');
      expect(notice.content[0].text).toContain('CodeX');
    });

    it('should create notice for Claude Code JSONL', () => {
      const notice = createMigrationNotice('Claude Code');
      
      expect(notice.role).toBe('user');
      expect(notice.content[0].text).toContain('Claude Code');
    });

    it('should create notice for Claude Code Export with warning', () => {
      const notice = createMigrationNotice('Claude Code Export');
      
      expect(notice.content[0].text).toContain('文件内容');
      expect(notice.content[0].text).toContain('不完整');
    });
  });
});

describe('PI message format validation', () => {
  describe('PiMessage structure', () => {
    it('should validate user message structure', () => {
      const userMessage: PiMessage = {
        role: 'user',
        content: [{ type: 'text', text: 'Hello' }],
        timestamp: Date.now(),
      };

      expect(userMessage.role).toBe('user');
      expect(userMessage.content[0].type).toBe('text');
      expect(userMessage.content[0].text).toBe('Hello');
    });

    it('should validate assistant message structure', () => {
      const assistantMessage: PiMessage = {
        role: 'assistant',
        content: [
          { type: 'text', text: 'Hello' },
          { type: 'thinking', thinking: 'Let me think...' },
        ],
        timestamp: Date.now(),
      };

      expect(assistantMessage.role).toBe('assistant');
      expect(assistantMessage.content.length).toBe(2);
      expect(assistantMessage.content[0].type).toBe('text');
      expect(assistantMessage.content[1].type).toBe('thinking');
    });

    it('should validate tool call structure', () => {
      const toolCallMessage: PiMessage = {
        role: 'assistant',
        content: [
          {
            type: 'toolCall',
            id: 'call_123',
            name: 'Read',
            arguments: { path: '/test.txt' },
          },
        ],
        timestamp: Date.now(),
      };

      expect(toolCallMessage.content[0].type).toBe('toolCall');
      expect((toolCallMessage.content[0] as any).name).toBe('Read');
      expect((toolCallMessage.content[0] as any).arguments.path).toBe('/test.txt');
    });

    it('should validate tool result structure', () => {
      const toolResultMessage: PiMessage = {
        role: 'toolResult',
        content: [{ type: 'text', text: 'File contents...' }],
        toolCallId: 'call_123',
        toolName: 'Read',
        timestamp: Date.now(),
      };

      expect(toolResultMessage.role).toBe('toolResult');
      expect(toolResultMessage.toolCallId).toBe('call_123');
      expect(toolResultMessage.toolName).toBe('Read');
    });
  });
});

describe('Integration test', () => {
  it('should complete full pipeline: detect -> parse -> convert -> validate', async () => {
    if (!fs.existsSync(CODEX_SESSION_PATH)) {
      console.log('Skipping integration test - session file not found');
      return;
    }

    // 1. Detect format
    const format = await detectFileFormat(CODEX_SESSION_PATH);
    expect(format).toBe('codex-jsonl');

    // 2. Parse session
    const content = fs.readFileSync(CODEX_SESSION_PATH, 'utf-8');
    const lines = content.split('\n').filter(line => line.trim());
    const parsedSession = parseCodexSession(lines);

    // 3. Validate parsed session
    expect(parsedSession.format).toBe('codex-jsonl');
    expect(parsedSession.messages.length).toBeGreaterThan(0);
    expect(parsedSession.cwd).toBeTruthy();

    // 4. Create PI header
    const header = createSessionHeader(parsedSession.cwd);
    expect(header.type).toBe('session');
    expect(header.version).toBe(3);

    // 5. Create migration notice
    const notice = createMigrationNotice('CodeX');
    expect(notice.role).toBe('user');

    // 6. Validate message format
    for (const msg of parsedSession.messages) {
      expect(['user', 'assistant', 'toolResult']).toContain(msg.role);
      expect(msg.content).toBeDefined();
      expect(Array.isArray(msg.content)).toBe(true);
    }

    console.log(`Integration test passed: ${parsedSession.messages.length} messages parsed`);
  });
});
