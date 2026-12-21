import { db as supabase, isSupabaseConfigured } from '../lib/supabase/client';
import { ReviewApprovalRecord } from '../types';
import { log } from '../utils/log';
import { getReviewSessionToken } from '../utils/shareUtils';

async function buildReviewRequestHeaders(
  shareSlug?: string,
  includeJsonContentType = false
): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  const reviewToken = getReviewSessionToken(shareSlug);
  if (reviewToken) {
    headers['X-Review-Token'] = reviewToken;
  }
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }
  } catch {
    // Guest reviewers without a Supabase session authenticate via X-Review-Token
  }
  return headers;
}

export interface DBComment {
  id: string;
  project_id: string;
  user_id: string;
  user_name: string;
  user_avatar_url: string | null;
  text: string;
  position: any;
  layer_id: string | null;
  parent_id: string | null;
  resolved: boolean;
  created_at: string;
  updated_at: string;
}

export interface CanvasComment {
  id: string;
  x: number;
  y: number;
  content: string;
  author: { name: string; avatar?: string };
  userId: string;
  createdAt: number;
  resolved: boolean;
  parentId?: string | null;
  artboardId?: string;
  layerId?: string;
  pinNumber?: number;
  resolvedByAi?: boolean;
}

export interface DesignComment {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  text: string;
  timestamp: number;
}

export interface ReviewNotificationSummary {
  emailSent: boolean;
  webhookSent: boolean;
  errors: string[];
}

const LOCAL_COMMENTS_PREFIX = 'kreathief_review_comments_v1_';
const LOCAL_APPROVAL_PREFIX = 'kreathief_review_approval_v1_';

function readLocalComments(scopeKey: string): CanvasComment[] {
  if (typeof localStorage === 'undefined') {
    return [];
  }
  try {
    const raw = localStorage.getItem(`${LOCAL_COMMENTS_PREFIX}${scopeKey}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalComments(scopeKey: string, comments: CanvasComment[]) {
  if (typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(`${LOCAL_COMMENTS_PREFIX}${scopeKey}`, JSON.stringify(comments.slice(-100)));
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalApproval(scopeKey: string): ReviewApprovalRecord | null {
  if (typeof localStorage === 'undefined') {
    return null;
  }
  try {
    const raw = localStorage.getItem(`${LOCAL_APPROVAL_PREFIX}${scopeKey}`);
    return raw ? (JSON.parse(raw) as ReviewApprovalRecord) : null;
  } catch {
    return null;
  }
}

function writeLocalApproval(scopeKey: string, approval: ReviewApprovalRecord) {
  if (typeof localStorage === 'undefined') {
    return;
  }
  try {
    localStorage.setItem(`${LOCAL_APPROVAL_PREFIX}${scopeKey}`, JSON.stringify(approval));
  } catch {
    // Ignore storage quota errors
  }
}

export const commentService = {
  // ========== Canvas Comments (pin-style, positioned on canvas) ==========

  async getCanvasComments(projectId: string): Promise<CanvasComment[]> {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (
      !isSupabaseConfigured ||
      !projectId ||
      !uuidRe.test(projectId) ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    ) {
      return [];
    }
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*')
        .eq('project_id', projectId)
        .is('parent_id', null)
        .order('created_at', { ascending: true });

      if (error) {
        throw error;
      }

      return (Array.isArray(data) ? data : []).map((c: DBComment, index: number) => ({
        id: c.id,
        x: c.position?.x ?? 0,
        y: c.position?.y ?? 0,
        artboardId: c.position?.artboardId || undefined,
        pinNumber: typeof c.position?.pinNumber === 'number' ? c.position.pinNumber : index + 1,
        layerId: c.layer_id || undefined,
        content: c.text,
        author: { name: c.user_name, avatar: c.user_avatar_url || undefined },
        userId: c.user_id,
        createdAt: new Date(c.created_at).getTime(),
        resolved: c.resolved,
        parentId: c.parent_id,
      }));
    } catch (error) {
      log.error('[CommentService] Get canvas comments failed', error);
      return [];
    }
  },

  async addCanvasComment(
    projectId: string,
    userId: string,
    userName: string,
    userAvatar: string | null,
    x: number,
    y: number,
    content: string,
    extra?: { artboardId?: string; layerId?: string; pinNumber?: number }
  ): Promise<CanvasComment | null> {
    if (!isSupabaseConfigured) {
      return null;
    }
    try {
      const id = crypto.randomUUID();
      const { error } = await (supabase.from('comments') as any).insert({
        id,
        project_id: projectId,
        user_id: userId,
        user_name: userName,
        user_avatar_url: userAvatar,
        text: content,
        position: {
          x,
          y,
          ...(extra?.artboardId ? { artboardId: extra.artboardId } : {}),
          ...(extra?.pinNumber ? { pinNumber: extra.pinNumber } : {}),
        },
        layer_id: extra?.layerId || null,
        resolved: false,
      });

      if (error) {
        throw error;
      }

      return {
        id,
        x,
        y,
        content,
        author: { name: userName, avatar: userAvatar || undefined },
        userId,
        createdAt: Date.now(),
        resolved: false,
        artboardId: extra?.artboardId,
        layerId: extra?.layerId,
        pinNumber: extra?.pinNumber,
      };
    } catch (error) {
      log.error('[CommentService] Add canvas comment failed', error);
      return null;
    }
  },

  async resolveCanvasComment(commentId: string): Promise<boolean> {
    if (!isSupabaseConfigured) {
      return false;
    }
    try {
      const { data, error: fetchError } = await supabase
        .from('comments')
        .select('resolved')
        .eq('id', commentId)
        .single();

      if (fetchError) {
        throw fetchError;
      }

      const { error } = await (supabase.from('comments') as any)
        .update({ resolved: !(data as any).resolved, updated_at: new Date().toISOString() } as any)
        .eq('id', commentId);

      if (error) {
        throw error;
      }
      return true;
    } catch (error) {
      log.error('[CommentService] Resolve comment failed', error);
      return false;
    }
  },

  async deleteCanvasComment(commentId: string): Promise<boolean> {
    if (!isSupabaseConfigured) {
      return false;
    }
    try {
      const { error } = await supabase.from('comments').delete().eq('id', commentId);
      if (error) {
        throw error;
      }
      return true;
    } catch (error) {
      log.error('[CommentService] Delete comment failed', error);
      return false;
    }
  },

  // ========== Pillar 4: Server-Backed Review Feedback, Pins & Sign-Off ==========

  async getReviewFeedback(params: {
    projectId: string;
    shareSlug?: string;
  }): Promise<{ comments: CanvasComment[]; approval: ReviewApprovalRecord | null }> {
    const scopeKey = params.shareSlug || params.projectId || 'active-project';
    let serverComments: CanvasComment[] = [];
    let approval: ReviewApprovalRecord | null = null;

    if (params.shareSlug || params.projectId) {
      try {
        const qs = new URLSearchParams();
        if (params.shareSlug) {
          qs.set('slug', params.shareSlug);
        }
        if (params.projectId) {
          qs.set('projectId', params.projectId);
        }
        const headers = await buildReviewRequestHeaders(params.shareSlug, false);
        const res = await fetch(
          `/api/review-feedback?${qs.toString()}`,
          Object.keys(headers).length > 0 ? { headers } : undefined
        );
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data?.comments)) {
            serverComments = data.comments;
          }
          if (data?.approval) {
            approval = data.approval as ReviewApprovalRecord;
            writeLocalApproval(scopeKey, approval);
          }
        }
      } catch {
        // Offline / local fallback handled below
      }
    }

    if (serverComments.length === 0 && params.projectId) {
      const legacy = await this.getCanvasComments(params.projectId);
      if (legacy.length > 0) {
        serverComments = legacy;
      }
    }

    const localComments = readLocalComments(scopeKey);
    const mergedMap = new Map<string, CanvasComment>();
    for (const c of serverComments) {
      mergedMap.set(c.id, c);
    }
    for (const c of localComments) {
      if (!mergedMap.has(c.id)) {
        mergedMap.set(c.id, c);
      }
    }
    const merged = Array.from(mergedMap.values()).sort((a, b) => a.createdAt - b.createdAt);
    writeLocalComments(scopeKey, merged);

    if (!approval) {
      approval = readLocalApproval(scopeKey);
    }

    return { comments: merged, approval };
  },

  async postReviewComment(params: {
    projectId: string;
    projectName?: string;
    shareSlug?: string;
    userId: string;
    userName: string;
    userAvatar: string | null;
    x: number;
    y: number;
    artboardId?: string;
    layerId?: string;
    pinNumber: number;
    content: string;
  }): Promise<{ comment: CanvasComment; notification?: ReviewNotificationSummary; persisted: boolean }> {
    const scopeKey = params.shareSlug || params.projectId || 'active-project';
    const localComment: CanvasComment = {
      id: `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      x: Math.round(params.x),
      y: Math.round(params.y),
      content: params.content,
      author: { name: params.userName, avatar: params.userAvatar || undefined },
      userId: params.userId,
      createdAt: Date.now(),
      resolved: false,
      artboardId: params.artboardId,
      layerId: params.layerId,
      pinNumber: params.pinNumber,
    };

    try {
      const headers = await buildReviewRequestHeaders(params.shareSlug, true);
      const res = await fetch('/api/review-feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'comment',
          projectId: params.projectId,
          projectName: params.projectName,
          shareSlug: params.shareSlug,
          authorId: params.userId,
          authorName: params.userName,
          authorAvatar: params.userAvatar,
          x: Math.round(params.x),
          y: Math.round(params.y),
          artboardId: params.artboardId,
          layerId: params.layerId,
          pinNumber: params.pinNumber,
          content: params.content,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const saved = (data?.comment as CanvasComment) || localComment;
        const nextList = [...readLocalComments(scopeKey).filter((c) => c.id !== saved.id), saved];
        writeLocalComments(scopeKey, nextList);
        return { comment: saved, notification: data?.notification, persisted: true };
      }
    } catch {
      // Fallback below
    }

    const legacySaved = await this.addCanvasComment(
      params.projectId,
      params.userId,
      params.userName,
      params.userAvatar,
      Math.round(params.x),
      Math.round(params.y),
      params.content,
      { artboardId: params.artboardId, layerId: params.layerId, pinNumber: params.pinNumber }
    );
    const finalComment = legacySaved || localComment;
    writeLocalComments(scopeKey, [
      ...readLocalComments(scopeKey).filter((c) => c.id !== finalComment.id),
      finalComment,
    ]);
    return { comment: finalComment, persisted: Boolean(legacySaved) };
  },

  async resolveReviewComment(params: {
    commentId: string;
    projectId: string;
    shareSlug?: string;
    resolved?: boolean;
    resolvedByAi?: boolean;
  }): Promise<boolean> {
    const scopeKey = params.shareSlug || params.projectId || 'active-project';
    const nextResolved = params.resolved !== false;
    const updatedLocal = readLocalComments(scopeKey).map((c) =>
      c.id === params.commentId
        ? { ...c, resolved: nextResolved, ...(params.resolvedByAi ? { resolvedByAi: true } : {}) }
        : c
    );
    writeLocalComments(scopeKey, updatedLocal);

    try {
      const headers = await buildReviewRequestHeaders(params.shareSlug, true);
      const res = await fetch('/api/review-feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'resolve',
          commentId: params.commentId,
          projectId: params.projectId,
          shareSlug: params.shareSlug,
          resolved: nextResolved,
          resolvedByAi: Boolean(params.resolvedByAi),
        }),
      });
      if (res.ok) {
        return true;
      }
    } catch {
      // Fallback to legacy table toggle
    }
    return this.resolveCanvasComment(params.commentId);
  },

  async submitReviewSignoff(params: {
    projectId: string;
    projectName?: string;
    shareSlug?: string;
    decision: 'approved' | 'changes_requested';
    clientName: string;
    versionHash: string;
    note?: string;
  }): Promise<{ approval: ReviewApprovalRecord; notification?: ReviewNotificationSummary; persisted: boolean }> {
    const scopeKey = params.shareSlug || params.projectId || 'active-project';
    const localRecord: ReviewApprovalRecord = {
      status: params.decision,
      clientName: params.clientName,
      timestamp: Date.now(),
      versionHash: params.versionHash,
      note: params.note,
      shareSlug: params.shareSlug,
      projectId: params.projectId,
    };

    try {
      const headers = await buildReviewRequestHeaders(params.shareSlug, true);
      const res = await fetch('/api/review-feedback', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'signoff',
          projectId: params.projectId,
          projectName: params.projectName,
          shareSlug: params.shareSlug,
          decision: params.decision,
          clientName: params.clientName,
          versionHash: params.versionHash,
          note: params.note,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const saved = (data?.approval as ReviewApprovalRecord) || localRecord;
        writeLocalApproval(scopeKey, saved);
        return { approval: saved, notification: data?.notification, persisted: true };
      }
    } catch {
      // Cache locally when offline or before migration 016
    }

    writeLocalApproval(scopeKey, localRecord);
    return { approval: localRecord, persisted: false };
  },

  // ========== Design Comments (chat-style, general messages) ==========

  async getDesignComments(projectId: string): Promise<DesignComment[]> {
    if (!isSupabaseConfigured) {
      return [];
    }
    try {
      const { data, error } = await supabase
        .from('comments')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });

      if (error) {
        throw error;
      }

      return (Array.isArray(data) ? data : []).map((c: DBComment) => ({
        id: c.id,
        projectId: c.project_id,
        userId: c.user_id,
        userName: c.user_name,
        userAvatar: c.user_avatar_url || undefined,
        text: c.text,
        timestamp: new Date(c.created_at).getTime(),
      }));
    } catch (error) {
      log.error('[CommentService] Get design comments failed', error);
      return [];
    }
  },

  async addDesignComment(
    projectId: string,
    userId: string,
    userName: string,
    userAvatar: string | null,
    text: string
  ): Promise<DesignComment | null> {
    if (!isSupabaseConfigured) {
      return null;
    }
    try {
      const id = crypto.randomUUID();
      const { error } = await (supabase.from('comments') as any).insert({
        id,
        project_id: projectId,
        user_id: userId,
        user_name: userName,
        user_avatar_url: userAvatar,
        text,
        resolved: false,
      });

      if (error) {
        throw error;
      }

      return {
        id,
        projectId,
        userId,
        userName,
        userAvatar: userAvatar || undefined,
        text,
        timestamp: Date.now(),
      };
    } catch (error) {
      log.error('[CommentService] Add design comment failed', error);
      return null;
    }
  },
};
