/** Names of the Code Mode tools. Single source: permissions and registration both read these. */
export const CODE_SEARCH_TOOL = "pve_search";
export const CODE_EXECUTE_TOOL = "pve_execute";
export const CODE_EXECUTE_CONFIRMED_TOOL = "pve_execute_confirmed";

/** Code Mode tools that put a human in front of the call (see `humanGateMeta`). */
export const codeModeHumanGateToolNames = [CODE_EXECUTE_CONFIRMED_TOOL] as const;
