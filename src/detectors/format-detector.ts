// 格式检测器 - 自动检测会话文件格式

import { SessionFormat } from '../types';
import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * 检测会话文件格式
 * @param firstLine - 文件首行内容
 * @returns 检测到的格式类型
 * @throws 如果无法识别格式
 */
export function detectFormat(firstLine: string): SessionFormat {
  // 检查是否是 JSON
  let parsed: unknown;
  try {
    parsed = JSON.parse(firstLine);
  } catch {
    // 不是 JSON，检查是否是 Claude Code Export 文本格式
    if (firstLine.includes('Claude Code v')) {
      return 'claude-export';
    }
    throw new Error('Unknown session format: file is not valid JSON or Claude Code Export');
  }

  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('Unknown session format: invalid JSON structure');
  }

  const obj = parsed as Record<string, unknown>;
  // CodeX JSONL: 第一行是 session_meta
  if (obj.type === 'session_meta') {
    return 'codex-jsonl';
  }

  // Claude Code JSONL: 第一行是 last-prompt 或 permission-mode
  if (obj.type === 'last-prompt' || obj.type === 'permission-mode') {
    return 'claude-jsonl';
  }

  throw new Error('Unknown session format: unrecognized JSON structure');
}

/**
 * 读取文件首行
 * @param filePath - 文件路径
 * @returns 文件首行内容
 */
export function readFirstLine(filePath: string): string {
  const readline = require('node:readline');
  
  return new Promise<string>((resolve, reject) => {
    const rl = readline.createInterface({
      input: fs.createReadStream(filePath),
      crlfDelay: Infinity,
    });

    rl.on('line', (line: string) => {
      rl.close();
      resolve(line);
    });

    rl.on('error', reject);
  });
}

/**
 * 检测文件格式（同步）
 * @param filePath - 文件路径
 * @returns 检测到的格式类型
 */
export async function detectFileFormat(filePath: string): Promise<SessionFormat> {
  const firstLine = await readFirstLine(filePath);
  return detectFormat(firstLine);
}

/**
 * Session 搜索结果
 */
export interface SessionMatch {
  path: string;
  source: 'CodeX' | 'Claude Code';
  name: string;
}

/**
 * 从会话 ID 查找 CodeX session 文件
 * @param sessionId - Session ID
 * @returns 找到的文件路径列表
 */
export function findCodexSessionById(sessionId: string): string[] {
  const home = process.env.HOME || process.env.USERPROFILE || '';
  const codexSessionsDir = path.join(home, '.codex', 'sessions');
  
  if (!fs.existsSync(codexSessionsDir)) {
    return [];
  }

  const matches: string[] = [];
  
  // 递归扫描所有子目录
  const scanDir = (dir: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        // 检查文件名是否包含 session ID
        if (entry.name.includes(sessionId)) {
          matches.push(fullPath);
        }
      }
    }
  };

  scanDir(codexSessionsDir);
  return matches;
}

/**
 * 从会话 ID 查找 Claude Code session 文件
 * @param sessionId - Session ID
 * @returns 找到的文件路径列表
 */
export function findClaudeSessionById(sessionId: string): string[] {
  const home = process.env.HOME || process.env.USERPROFILE || '';
  const claudeProjectsDir = path.join(home, '.claude', 'projects');
  
  if (!fs.existsSync(claudeProjectsDir)) {
    return [];
  }

  const matches: string[] = [];
  
  // 递归扫描 projects 目录（包括子目录）
  const scanDir = (dir: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        scanDir(fullPath);
      } else if (entry.isFile() && entry.name.includes(sessionId) && entry.name.endsWith('.jsonl')) {
        matches.push(fullPath);
      }
    }
  };

  scanDir(claudeProjectsDir);
  return matches;
}
