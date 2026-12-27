let selectedModelGetter: (() => string | undefined) | null = null;
let userPlanGetter: (() => string | undefined) | null = null;

export const registerSelectedAiModelGetter = (getter: () => string | undefined): void => {
  selectedModelGetter = getter;
};

export const getSelectedAiModel = (): string | undefined => {
  return selectedModelGetter?.();
};

export const registerUserPlanGetter = (getter: () => string | undefined): void => {
  userPlanGetter = getter;
};

export const getCurrentUserPlan = (): string => {
  return userPlanGetter?.() || 'free';
};
