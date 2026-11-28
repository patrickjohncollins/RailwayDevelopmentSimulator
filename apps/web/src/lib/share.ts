// WEB-011: share a proposal as a link. The fragment is "#p=" + a share code (SHR-002).
import { decodeProposal, encodeProposal, sanitizeProposal, type Proposal, type Region } from '@rds/engine';

export function proposalHash(p: Proposal): string {
  return '#p=' + encodeURIComponent(encodeProposal(p));
}

/** Reads a proposal from a location hash, or returns null if there is none or it cannot be read. */
export function proposalFromHash(hash: string, region?: Region): Proposal | null {
  if (!hash.startsWith('#p=')) return null;
  try {
    return sanitizeProposal(decodeProposal(decodeURIComponent(hash.slice(3))), region);
  } catch {
    return null;
  }
}
