import type { AppSettings } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  appName: 'PortXGPT',
  welcomeHeadline: 'Build legendary scripts.',
  welcomeSubtitle:
    'Your scripting-only AI architect for Roblox Luau, Python, JavaScript, and game systems. Ask for any mechanic, animated UI, or full admin panel.',
  announcement: '',
  announcementEnabled: false,
  systemPrompt:
    'Focus on clean, complete, copy-paste-ready game and app scripts with clear setup steps and helpful comments.',
  starterPrompts: [
    'Create a complete admin system with animated UI for Roblox',
    'Script a smooth dash & stamina system in Luau with FOV zoom',
    'Build an animated shop & inventory system with DataStore saving',
    'Create a sleek Discord moderation bot with slash commands in Python',
    'Code a round-based obby game manager with checkpoints',
    'Script a custom animated settings menu with tabs & keybinds',
  ],
  updatedAt: null,
  updatedBy: 'system',
};
