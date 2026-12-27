export interface AIModel {
  id: string;
  name: string;
  provider: string;
  category: 'fast' | 'quality' | 'creative';
  maxTokens: number;
  supportsImages: boolean;
  icon: string;
}

export const AI_MODELS: AIModel[] = [
  // Fast models — quick generation, lower cost
  {
    id: 'anthropic/claude-haiku-5.5',
    name: 'Claude Haiku 5.5',
    provider: 'Anthropic',
    category: 'fast',
    maxTokens: 16384,
    supportsImages: true,
    icon: 'FAST',
  },
  {
    id: 'google/gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash Lite',
    provider: 'Google',
    category: 'fast',
    maxTokens: 16384,
    supportsImages: true,
    icon: 'FAST',
  },
  {
    id: 'google/gemini-3.8-flash',
    name: 'Gemini 3.8 Flash',
    provider: 'Google',
    category: 'fast',
    maxTokens: 16384,
    supportsImages: true,
    icon: 'FAST',
  },
  {
    id: 'openai/gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'OpenAI',
    category: 'fast',
    maxTokens: 16384,
    supportsImages: true,
    icon: 'FAST',
  },

  // Quality models — balanced speed and quality
  {
    id: 'anthropic/claude-sonnet-5.6',
    name: 'Claude Sonnet 5.6',
    provider: 'Anthropic',
    category: 'quality',
    maxTokens: 32000,
    supportsImages: true,
    icon: 'PRO',
  },
  {
    id: 'anthropic/claude-sonnet-5.5',
    name: 'Claude Sonnet 5.5',
    provider: 'Anthropic',
    category: 'quality',
    maxTokens: 32000,
    supportsImages: true,
    icon: 'PRO',
  },
  {
    id: 'google/gemini-4-hydrogen',
    name: 'Gemini 4 Hydrogen',
    provider: 'Google',
    category: 'quality',
    maxTokens: 65536,
    supportsImages: true,
    icon: 'PRO',
  },
  {
    id: 'openai/gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    category: 'quality',
    maxTokens: 16384,
    supportsImages: true,
    icon: 'PRO',
  },

  // Creative models — best for design tasks
  {
    id: 'anthropic/claude-opus-5.6',
    name: 'Claude Opus 5.6',
    provider: 'Anthropic',
    category: 'creative',
    maxTokens: 32000,
    supportsImages: true,
    icon: 'MAX',
  },
  {
    id: 'openai/gpt-6.3-astra',
    name: 'GPT-6.3 Astra',
    provider: 'OpenAI',
    category: 'creative',
    maxTokens: 32000,
    supportsImages: true,
    icon: 'MAX',
  },
  {
    id: 'google/gemini-4-neon',
    name: 'Gemini 4 Neon',
    provider: 'Google',
    category: 'creative',
    maxTokens: 65536,
    supportsImages: true,
    icon: 'MAX',
  },
  {
    id: 'anthropic/claude-opus-5.5',
    name: 'Claude Opus 5.5',
    provider: 'Anthropic',
    category: 'creative',
    maxTokens: 32000,
    supportsImages: true,
    icon: 'MAX',
  },
  {
    id: 'openai/o3',
    name: 'o3',
    provider: 'OpenAI',
    category: 'creative',
    maxTokens: 100000,
    supportsImages: true,
    icon: 'MAX',
  },
];

export const DEFAULT_MODEL = 'anthropic/claude-sonnet-5.6';

export const MODEL_CATEGORIES = {
  fast: { label: 'Fast', description: 'Quick generation' },
  quality: { label: 'Quality', description: 'Balanced' },
  creative: { label: 'Creative', description: 'Best for design' },
} as const;
