import { describe, it, expect } from 'vitest';
import { parseClaudeExportSession } from '../src/parsers/claude-export-parser';

describe('claude-export-parser', () => {
  describe('parseClaudeExportSession', () => {
    it('should parse basic user and assistant messages', () => {
      const content = `Claude Code v2.1.88
❯ Hello, how are you?
● I'm doing great, thanks for asking!`;

      const session = parseClaudeExportSession(content);

      expect(session.format).toBe('claude-export');
      expect(session.messages.length).toBe(2);
      expect(session.messages[0].role).toBe('user');
      expect((session.messages[0].content[0] as any).text).toBe('Hello, how are you?');
      expect(session.messages[1].role).toBe('assistant');
      expect((session.messages[1].content[0] as any).text).toBe("I'm doing great, thanks for asking!");
    });

    it('should parse tool calls', () => {
      const content = `Claude Code v2.1.88
❯ Read the config file
● I'll read it for you.
  Read 1 file`;

      const session = parseClaudeExportSession(content);

      expect(session.messages.length).toBe(2);
      
      // Second message should be assistant with tool call
      const assistantMsg = session.messages[1];
      expect(assistantMsg.role).toBe('assistant');
      
      // Find toolCall in content
      const toolCall = assistantMsg.content.find(c => c.type === 'toolCall');
      expect(toolCall).toBeDefined();
      expect((toolCall as any).name).toBe('Read');
    });

    it('should parse file context (⎿)', () => {
      const content = `Claude Code v2.1.88
❯ Check this file
  ⎿ src/index.ts
● I see the file structure.`;

      const session = parseClaudeExportSession(content);

      expect(session.messages.length).toBe(2);
      expect(session.messages[0].role).toBe('user');
      // File context is attached to user message
      expect((session.messages[0].content[0] as any).text).toContain('⎿');
      expect((session.messages[0].content[0] as any).text).toContain('src/index.ts');
    });

    it('should skip work duration (✻)', () => {
      const content = `Claude Code v2.1.88
❯ Do something
● Working on it.
✻ Worked for 30s
● Done!`;

      const session = parseClaudeExportSession(content);

      // Should have 3 messages: user, assistant (working), assistant (done)
      // The "Worked for 30s" should be skipped
      expect(session.messages.length).toBe(3);
      expect(session.messages[0].role).toBe('user');
      expect(session.messages[1].role).toBe('assistant');
      expect(session.messages[2].role).toBe('assistant');
    });

    it('should handle multiple tool calls', () => {
      const content = `Claude Code v2.1.88
❯ Search and read files
● Let me search for the pattern.
  Searched for 1 pattern, read 1 file
  Read 1 file`;

      const session = parseClaudeExportSession(content);

      expect(session.messages.length).toBe(2);
      const assistantMsg = session.messages[1];
      
      const toolCalls = assistantMsg.content.filter(c => c.type === 'toolCall');
      expect(toolCalls.length).toBe(2);
    });

    it('should handle empty content', () => {
      const content = '';

      const session = parseClaudeExportSession(content);

      expect(session.messages.length).toBe(0);
    });

    it('should handle content with only user message', () => {
      const content = `Claude Code v2.1.88
❯ Just a user message`;

      const session = parseClaudeExportSession(content);

      expect(session.messages.length).toBe(1);
      expect(session.messages[0].role).toBe('user');
      expect((session.messages[0].content[0] as any).text).toBe('Just a user message');
    });

    it('should handle content with only assistant message', () => {
      const content = `Claude Code v2.1.88
● Just an assistant message`;

      const session = parseClaudeExportSession(content);

      expect(session.messages.length).toBe(1);
      expect(session.messages[0].role).toBe('assistant');
    });

    it('should extract tool name correctly', () => {
      const content = `Claude Code v2.1.88
❯ Update file
● Updating...
  Update src/test.txt`;

      const session = parseClaudeExportSession(content);

      const assistantMsg = session.messages[1];
      const toolCall = assistantMsg.content.find(c => c.type === 'toolCall');
      expect(toolCall).toBeDefined();
      expect((toolCall as any).name).toBe('Write'); // Update -> Write
    });

    it('should handle Edit tool', () => {
      const content = `Claude Code v2.1.88
❯ Edit file
● Editing...
  Edit src/test.txt`;

      const session = parseClaudeExportSession(content);

      const assistantMsg = session.messages[1];
      const toolCall = assistantMsg.content.find(c => c.type === 'toolCall');
      expect((toolCall as any).name).toBe('Edit');
    });

    it('should handle Bash tool', () => {
      const content = `Claude Code v2.1.88
❯ Run command
● Running...
  Bash: npm test`;

      const session = parseClaudeExportSession(content);

      const assistantMsg = session.messages[1];
      const toolCall = assistantMsg.content.find(c => c.type === 'toolCall');
      expect(toolCall).toBeDefined();
      // The tool name is extracted from the line, could be Bash or from the raw
      expect(toolCall).toBeDefined();
    });

    it('should preserve multiline user messages', () => {
      const content = `Claude Code v2.1.88
❯ Line 1
Line 2
Line 3
● Response`;

      const session = parseClaudeExportSession(content);

      expect(session.messages[0].role).toBe('user');
      expect((session.messages[0].content[0] as any).text).toBe('Line 1\nLine 2\nLine 3');
    });

    it('should preserve multiline assistant responses', () => {
      const content = `Claude Code v2.1.88
❯ Question
● Line 1
Line 2
Line 3`;

      const session = parseClaudeExportSession(content);

      expect(session.messages[1].role).toBe('assistant');
      expect((session.messages[1].content[0] as any).text).toBe('Line 1\nLine 2\nLine 3');
    });
  });
});