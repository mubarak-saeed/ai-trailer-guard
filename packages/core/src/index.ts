export { KNOWN_TOOLS, matchTool, trailerForm } from "./signatures.js";
export type { ToolSignature, TrailerForm } from "./signatures.js";
export { detect, strip } from "./detect.js";
export type { DetectOptions, Finding } from "./detect.js";
export { applyPolicy, parsePolicy, DEFAULT_POLICY } from "./policy.js";
export type { Mode, Policy, PolicyResult } from "./policy.js";
