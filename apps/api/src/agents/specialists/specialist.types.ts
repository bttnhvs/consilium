import type { Effort, ModelTier } from '../../providers/llm/llm.types';
import type { AgentToolName } from '../tools/agent-tools';

/** One specialist agent (docs/ARCHITECTURE.md, Szerepkör-definíció). */
export interface Specialist {
  id: string;
  name: { hu: string; en: string };
  /** Role and focus; the shared rules are added by the runner. */
  systemPrompt: string;
  tools: readonly AgentToolName[];
  modelTier: ModelTier;
  effort: Effort;
}
