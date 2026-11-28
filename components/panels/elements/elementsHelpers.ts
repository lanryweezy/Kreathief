export const RECENT_SHAPES_KEY = 'kreathief_recent_shapes';
export const MAX_RECENT_SHAPES = 10;

export const getRecentShapes = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT_SHAPES_KEY) || '[]');
  } catch {
    return [];
  }
};

export const saveRecentShape = (name: string): void => {
  const recent = getRecentShapes().filter((n) => n !== name);
  recent.unshift(name);
  localStorage.setItem(RECENT_SHAPES_KEY, JSON.stringify(recent.slice(0, MAX_RECENT_SHAPES)));
};
