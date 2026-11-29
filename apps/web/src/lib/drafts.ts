// SHR-005: the Colorado drafts in docs/proposals/colorado, offered in the Open menu beside the samples.
import { sanitizeProposal, type Proposal, type Region } from '@rds/engine';
import summit from '../../../../docs/proposals/colorado/summit-county.json' with { type: 'json' };
import mountains from '../../../../docs/proposals/colorado/central-mountains.json' with { type: 'json' };
import statewide from '../../../../docs/proposals/colorado/colorado-statewide.json' with { type: 'json' };

const DRAFTS: unknown[] = [summit, mountains, statewide];

export const DRAFT_NAMES: string[] = DRAFTS.map((d) => String((d as { name: string }).name));

/** A fresh copy of draft i, through the same checks as any import (SHR-003). */
export function draftProposal(i: number, region?: Region): Proposal {
  return sanitizeProposal(JSON.parse(JSON.stringify(DRAFTS[i])), region);
}
