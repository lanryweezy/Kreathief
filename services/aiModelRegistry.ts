let selectedModelGetter: (() => string | undefined) | null = null;

export const registerSelectedAiModelGetter = (getter: () => string | undefined): void => {
  selectedModelGetter = getter;
};

export const getSelectedAiModel = (): string | undefined => {
  return selectedModelGetter?.();
};
