import type { AgentToolStep, ChatQuickReply } from '../../types';
import type { AgentPlan } from '../aiDirector/agentPlanMode';
import type { BestOfNCandidate } from '../aiDirector/bestOfNDirector';
import type { AgentChangeItem } from '../../utils/agentChangeSet';

export type { AgentToolStep };

export interface CopilotStreamCallbacks {
  onStatus?: (step: string) => void;
  onPartialResponse?: (text: string) => void;
  onToolStep?: (step: AgentToolStep) => void;
}

export interface CopilotAgentRunOptions {
  /** Execute an already-approved plan (bypasses Plan Mode proposal). */
  approvedPlan?: AgentPlan;
  /** When set, execute only this plan step index. */
  planStepIndex?: number | null;
  /** Force-skip Plan Mode for this turn. */
  skipPlanMode?: boolean;
  /** Force Best-of-N 3-option parallel exploration for this turn. */
  forceBestOfN?: boolean;
}

export interface CopilotTurnResult {
  response: string;
  didMutate: boolean;
  needsClarification?: boolean;
  selectionMode?: 'single' | 'multi';
  quickReplies?: ChatQuickReply[];
  toolSteps?: AgentToolStep[];
  touchedLayerIds?: string[];
  error?: string;
  agentPlan?: AgentPlan;
  awaitingPlanApproval?: boolean;
  changeSet?: AgentChangeItem[];
  bestOfNCandidates?: BestOfNCandidate[];
  activeCandidateId?: string;
}

export type AgenticActionType =
  | 'UPDATE_LAYER'
  | 'DELETE_LAYER'
  | 'ADD_TEXT'
  | 'ADD_SHAPE'
  | 'GROUP_SELECTED'
  | 'UNGROUP_SELECTED'
  | 'ALIGN_LAYERS'
  | 'APPLY_LINT_FIX'
  | 'REMOVE_BG'
  | 'CUTOUT_OBJECT'
  | 'DECOMPOSE_IMAGE'
  | 'MAGIC_ERASE_OBJECT'
  | 'OUTPAINT_IMAGE'
  | 'UPSCALE_IMAGE'
  | 'VECTORIZE_LAYER'
  | 'REMIX_IMAGE'
  | 'RECOMPOSE_CAMPAIGN_PACK'
  | 'APPLY_BRAND_KIT'
  | 'DUPLICATE_ARTBOARD'
  | 'SET_BACKGROUND';

export interface AgenticAction {
  action: AgenticActionType;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: Record<string, any>;
}
