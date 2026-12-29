import type { AgentDto } from '@consilium/shared';
import type { Effort, ModelTier } from '../../providers/llm/llm.types';
import type { AgentToolName } from '../tools/agent-tools';

/** One specialist agent (docs/ARCHITECTURE.md, Szerepkör-definíció). */
export interface Specialist extends AgentDto {
  /** What to send here; the router reads it. */
  description: string;
  /** Role and focus; the shared rules are added by the runner. */
  systemPrompt: string;
  tools: readonly AgentToolName[];
  modelTier: ModelTier;
  effort: Effort;
}
