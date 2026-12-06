export const screenStates = ["loading", "empty", "error", "success"] as const;

export type ScreenState = (typeof screenStates)[number];

export function getScreenState(value: string | string[] | undefined): ScreenState {
  const state = Array.isArray(value) ? value[0] : value;
  return screenStates.includes(state as ScreenState)
    ? (state as ScreenState)
    : "success";
}
