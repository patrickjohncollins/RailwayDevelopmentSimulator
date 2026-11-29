// SHR-005: the Colorado draft in docs/proposals/colorado, offered in the proposal list (UI-024).
import { sanitizeProposal, type Proposal, type Region } from '@rds/engine';
import statewide from '../../../../docs/proposals/colorado/colorado-statewide.json' with { type: 'json' };

const DRAFTS: unknown[] = [statewide];

export const DRAFT_NAMES: string[] = DRAFTS.map((d) => String((d as { name: string }).name));

/** A fresh copy of draft i, through the same checks as any import (SHR-003). */
export function draftProposal(i: number, region?: Region): Proposal {
  return sanitizeProposal(JSON.parse(JSON.stringify(DRAFTS[i])), region);
}
