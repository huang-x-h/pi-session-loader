import { describe, it, expect } from 'vitest';
import { parseClaudeJsonlSession } from '../src/parsers/claude-jsonl-parser';

describe('claude-jsonl-parser', () => {
  describe('parseClaudeJsonlSession', () => {
    it('should parse basic user and assistant messages', () => {
      const lines = [
        '{"type":"user","message":{"role":"user","content":"Hello"},"timestamp":"2024-01-01T00:00:00.000Z","sessionId":"test-123","cwd":"/test"}',
        '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"Hi there!"}]},"timestamp":"2024-01-01T00:00:01.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      expect(session.format).toBe('claude-jsonl');
      expect(session.sessionId).toBe('test-123');
      expect(session.cwd).toBe('/test');
      expect(session.messages.length).toBe(2);
      expect(session.messages[0].role).toBe('user');
      expect((session.messages[0].content[0] as any).text).toBe('Hello');
      expect(session.messages[1].role).toBe('assistant');
      expect((session.messages[1].content[0] as any).text).toBe('Hi there!');
    });

    it('should parse string content in user message', () => {
      const lines = [
        '{"type":"user","message":{"role":"user","content":"Simple text message"},"timestamp":"2024-01-01T00:00:00.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      expect(session.messages.length).toBe(1);
      expect(session.messages[0].role).toBe('user');
      expect((session.messages[0].content[0] as any).text).toBe('Simple text message');
    });

    it('should parse tool calls from assistant message', () => {
      const lines = [
        '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"call_1","name":"Read","input":{"path":"/test.txt"}}]},"timestamp":"2024-01-01T00:00:00.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      expect(session.messages.length).toBe(1);
      expect(session.messages[0].role).toBe('assistant');
      expect(session.messages[0].content.length).toBe(1);
      expect(session.messages[0].content[0].type).toBe('toolCall');
      expect((session.messages[0].content[0] as any).name).toBe('Read');
      expect((session.messages[0].content[0] as any).arguments.path).toBe('/test.txt');
    });

    it('should parse tool results from user message', () => {
      const lines = [
        '{"type":"assistant","message":{"role":"assistant","content":[{"type":"tool_use","id":"call_1","name":"Read","input":{"path":"/test.txt"}}]},"timestamp":"2024-01-01T00:00:00.000Z"}',
        '{"type":"user","message":{"role":"user","content":[{"type":"tool_result","tool_use_id":"call_1","content":"file contents here"}]},"timestamp":"2024-01-01T00:00:01.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      expect(session.messages.length).toBe(2);
      expect(session.messages[1].role).toBe('toolResult');
      expect((session.messages[1] as any).toolCallId).toBe('call_1');
      expect((session.messages[1] as any).toolName).toBe('Read');
      expect(((session.messages[1] as any).content[0] as any).text).toBe('file contents here');
    });

    it('should parse thinking content', () => {
      const lines = [
        '{"type":"assistant","message":{"role":"assistant","content":[{"type":"thinking","thinking":"Let me think..."}]},"timestamp":"2024-01-01T00:00:00.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      expect(session.messages.length).toBe(1);
      expect(session.messages[0].content[0].type).toBe('thinking');
      expect((session.messages[0].content[0] as any).thinking).toBe('Let me think...');
    });

    it('should parse mixed content blocks', () => {
      const lines = [
        '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"I\'ll read the file."},{"type":"tool_use","id":"call_1","name":"Read","input":{"path":"/test.txt"}},{"type":"text","text":"Done!"}]},"timestamp":"2024-01-01T00:00:00.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      expect(session.messages.length).toBe(1);
      expect(session.messages[0].content.length).toBe(3);
      expect(session.messages[0].content[0].type).toBe('text');
      expect(session.messages[0].content[1].type).toBe('toolCall');
      expect(session.messages[0].content[2].type).toBe('text');
    });

    it('should handle empty lines', () => {
      const lines = [
        '{"type":"user","message":{"role":"user","content":"Hello"},"timestamp":"2024-01-01T00:00:00.000Z"}',
        '',
        '  ',
        '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"Hi!"}]},"timestamp":"2024-01-01T00:00:01.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      expect(session.messages.length).toBe(2);
    });

    it('should handle invalid JSON gracefully', () => {
      const lines = [
        '{"type":"user","message":{"role":"user","content":"Hello"},"timestamp":"2024-01-01T00:00:00.000Z"}',
        'invalid json line',
        '{"type":"assistant","message":{"role":"assistant","content":[{"type":"text","text":"Hi!"}]},"timestamp":"2024-01-01T00:00:01.000Z"}',
      ];

      const session = parseClaudeJsonlSession(lines);

      // Should still parse valid lines
      expect(session.messages.length).toBe(2);
    });
  });
});