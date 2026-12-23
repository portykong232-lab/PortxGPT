import type { AppSettings } from '../types';

export const DEFAULT_SETTINGS: AppSettings = {
  appName: 'PortXGPT',
  welcomeHeadline: 'Ask anything. Build legendary scripts.',
  welcomeSubtitle:
    'Ask any question—from math and ideas to full Roblox Luau, Python, and JavaScript systems. Upgrade to V10 for our fastest answers.',
  announcement: '',
  announcementEnabled: false,
  systemPrompt:
    'Answer every question clearly and helpfully. For scripts, provide complete, copy-paste-ready code with exact setup steps.',
  starterPrompts: [
    'Create a complete admin system with animated UI for Roblox',
    'Script a smooth dash & stamina system in Luau with FOV zoom',
    'Explain how to balance speed and damage in my game',
    'Build an animated shop & inventory system with DataStore saving',
    'Solve this step by step: 3x + 7 = 22',
    'Script a custom animated settings menu with tabs & keybinds',
  ],
  updatedAt: null,
  updatedBy: 'system',
};
