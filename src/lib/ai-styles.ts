// Client-safe list of AI card styles (the prompts themselves live in ai-image.ts on the server).
export const AI_STYLE_LIST = [
  { key: 'floral', name: 'Indian florals' },
  { key: 'royal', name: 'Royal palace' },
  { key: 'mandala', name: 'Gold mandala' },
  { key: 'watercolor', name: 'Soft watercolour' },
  { key: 'minimal', name: 'Modern minimal' },
  { key: 'beach', name: 'Destination' },
] as const;
