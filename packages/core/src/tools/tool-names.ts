/**
 * Tool name constants
 *
 * Centralized definitions for all tool names.
 * Prevents typos and makes refactoring easier.
 *
 * Pattern:
 * - Internal name: snake_case (e.g., "read_file") - used in API
 * - Display name: Human-friendly (e.g., "Read") - shown to users
 */

/**
 * Internal tool names (used in API calls).
 *
 * These are the names that:
 * - AI model uses to invoke tools
 * - Appear in tool call logs
 * - Used in code for tool lookups
 */
export const ToolNames = {
  // File operations
  READ_FILE: 'read_file',
  WRITE_FILE: 'write_file',
  EDIT_FILE: 'edit',
  GLOB: 'glob',
  GREP: 'grep',

  // Shell & System
  SHELL: 'shell',
  LS: 'ls',

  // AI Features
  AGENT: 'agent',
  ASK_USER_QUESTION: 'ask_user_question',
  SKILL: 'skill',

  // Advanced
  LSP: 'lsp',
  MCP: 'mcp',
  MEMORY: 'memory_tool',
  TODO_WRITE: 'todo_write',
  WEB_FETCH: 'web_fetch',
  WEB_SEARCH: 'web_search',
  EXIT_PLAN_MODE: 'exit_plan_mode',
} as const;

/**
 * User-friendly display names for tools.
 *
 * These are shown to users in:
 * - Terminal UI
 * - Permission dialogs
 * - Tool execution logs
 * - Error messages
 */
export const ToolDisplayNames = {
  // File operations
  READ_FILE: 'Read',
  WRITE_FILE: 'Write',
  EDIT_FILE: 'Edit',
  GLOB: 'Glob',
  GREP: 'Grep',

  // Shell & System
  SHELL: 'Bash',
  LS: 'Ls',

  // AI Features
  AGENT: 'Agent',
  ASK_USER_QUESTION: 'AskUserQuestion',
  SKILL: 'Skill',

  // Advanced
  LSP: 'LSP',
  MCP: 'MCP',
  MEMORY: 'Memory',
  TODO_WRITE: 'TodoWrite',
  WEB_FETCH: 'WebFetch',
  WEB_SEARCH: 'WebSearch',
  EXIT_PLAN_MODE: 'ExitPlanMode',
} as const;

/**
 * Type for tool names (for type safety).
 */
export type ToolName = (typeof ToolNames)[keyof typeof ToolNames];

/**
 * Type for display names (for type safety).
 */
export type ToolDisplayName =
  (typeof ToolDisplayNames)[keyof typeof ToolDisplayNames];
