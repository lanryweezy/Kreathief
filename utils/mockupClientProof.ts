/**
 * Interactive Client Proof Link Engine (Pillar 2, Item 16)
 *
 * Generates zero-account view-only shareable URLs (`/mockup-proof?id=...`) where clients
 * inspect Front / Back / Sleeve / Packaging angles, click to leave numbered pinned approval
 * comments, and click Approve or Request Revisions without creating a Kreathief account.
 */

export interface MockupProofViewItem {
  id: string;
  label: string;
  imageUrl: string;
  notes?: string;
}

export interface MockupProofPinComment {
  id: string;
  viewId: string;
  xPct: number;
  yPct: number;
  author: string;
  text: string;
  createdAt: string;
  resolved?: boolean;
}

export type MockupProofApprovalStatus = 'pending' | 'approved' | 'changes_requested';

export interface MockupClientProof {
  id: string;
  title: string;
  brandName: string;
  createdAt: string;
  status: MockupProofApprovalStatus;
  approvedBy?: string;
  approvedAt?: string;
  specs: {
    productName: string;
    garmentColorHex?: string;
    fabricWash?: string;
    printFinish?: string;
    dpiSummary?: string;
    secondaryZone?: string;
  };
  views: MockupProofViewItem[];
  comments: MockupProofPinComment[];
}

const CLIENT_PROOFS_STORAGE_KEY = 'kreathief_client_mockup_proofs_v1';

function readProofMap(): Record<string, MockupClientProof> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(CLIENT_PROOFS_STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, MockupClientProof>) : {};
  } catch {
    return {};
  }
}

function writeProofMap(map: Record<string, MockupClientProof>): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    // Keep most recent 15 proofs to prevent quota bloat
    const entries = Object.entries(map)
      .sort((a, b) => (b[1].createdAt || '').localeCompare(a[1].createdAt || ''))
      .slice(0, 15);
    window.localStorage.setItem(CLIENT_PROOFS_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota issues on private browsers
  }
}

function encodeBase64Url(input: string): string {
  try {
    const bytes = new TextEncoder().encode(input);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    return '';
  }
}

function decodeBase64Url(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((token.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Downscales a blob/data URL to a crisp <=720px JPEG for lightweight proof storage/sharing.
 */
export async function compressProofImageForShare(src: string, maxDim = 760): Promise<string> {
  if (!src) {
    return '';
  }
  if (/^https?:\/\//i.test(src)) {
    return src;
  }
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Failed to load proof image'));
      img.src = src;
    });
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || maxDim) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || maxDim) * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (!ctx) {
      return src;
    }
    ctx.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.82);
  } catch {
    return src;
  }
}

export function createClientProofRecord(input: {
  title: string;
  brandName: string;
  specs: MockupClientProof['specs'];
  views: MockupProofViewItem[];
}): { proof: MockupClientProof; sharePath: string; shareUrl: string } {
  const id = `proof_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const proof: MockupClientProof = {
    id,
    title: input.title.trim() || 'Mockup Approval Proof',
    brandName: input.brandName.trim() || 'Kreathief Studio',
    createdAt: new Date().toISOString(),
    status: 'pending',
    specs: input.specs,
    views: input.views,
    comments: [],
  };

  const map = readProofMap();
  map[id] = proof;
  writeProofMap(map);

  // Include compact hash payload when total JSON is small enough for cross-device URL sharing (<18KB)
  const serialized = JSON.stringify(proof);
  const hashSuffix = serialized.length < 18000 ? `#payload=${encodeBase64Url(serialized)}` : '';
  const sharePath = `/mockup-proof?id=${encodeURIComponent(id)}${hashSuffix}`;
  const origin =
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://kreathief.com';
  return {
    proof,
    sharePath,
    shareUrl: `${origin}${sharePath}`,
  };
}

export function loadClientProof(id: string | null, hashStr = ''): MockupClientProof | null {
  const map = readProofMap();
  if (id && map[id]) {
    return map[id];
  }
  const match = (hashStr || '').match(/payload=([A-Za-z0-9_-]+)/);
  if (match?.[1]) {
    try {
      const parsed = JSON.parse(decodeBase64Url(match[1])) as MockupClientProof;
      if (parsed && parsed.id && Array.isArray(parsed.views)) {
        map[parsed.id] = parsed;
        writeProofMap(map);
        return parsed;
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function addPinCommentToClientProof(
  proofId: string,
  comment: Omit<MockupProofPinComment, 'id' | 'createdAt'>
): MockupClientProof | null {
  const map = readProofMap();
  const proof = map[proofId];
  if (!proof) {
    return null;
  }
  const clampedX = Math.max(2, Math.min(98, Number(comment.xPct.toFixed(1))));
  const clampedY = Math.max(2, Math.min(98, Number(comment.yPct.toFixed(1))));
  const nextComment: MockupProofPinComment = {
    ...comment,
    xPct: clampedX,
    yPct: clampedY,
    author: comment.author.trim() || 'Client Reviewer',
    text: comment.text.trim(),
    id: `pin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const updated: MockupClientProof = {
    ...proof,
    comments: [...proof.comments, nextComment],
  };
  map[proofId] = updated;
  writeProofMap(map);
  return updated;
}

export function setClientProofDecision(
  proofId: string,
  status: MockupProofApprovalStatus,
  reviewerName: string
): MockupClientProof | null {
  const map = readProofMap();
  const proof = map[proofId];
  if (!proof) {
    return null;
  }
  const updated: MockupClientProof = {
    ...proof,
    status,
    approvedBy: reviewerName.trim() || 'Client Reviewer',
    approvedAt: new Date().toISOString(),
  };
  map[proofId] = updated;
  writeProofMap(map);
  return updated;
}
