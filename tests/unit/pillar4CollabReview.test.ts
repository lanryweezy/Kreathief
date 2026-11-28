import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dispatchDesignerNotification } from '../../api/_notifications';
import { ReviewCommentsPanel } from '../../components/panels/ReviewCommentsPanel';
import { collaborationService } from '../../services/collaborationService';
import { isLayerSoftLockedByOther } from '../../store/slices/collaborationSlice';
import { useStore } from '../../store/useStore';
import type { Artboard, Project } from '../../types';
import {
  computeProjectVersionHash,
  formatShortVersionHash,
  generateShortSlug,
  hashSharePassword,
  isSafeNotificationWebhookUrl,
  isShareExpired,
  isValidShortSlug,
  verifySharePassword,
} from '../../utils/reviewUtils';
import { createShortShareLink, resolveShortShareLink } from '../../utils/shareUtils';

const SAMPLE_ARTBOARD: Artboard = {
  id: 'ab-review-1',
  name: 'Poster',
  x: 0,
  y: 0,
  width: 1080,
  height: 1350,
  backgroundColor: '#0B0B0D',
  layers: [
    {
      id: 'layer-headline-1',
      type: 'text',
      name: 'Hero Headline',
      text: 'ZARIA OUD',
      x: 120,
      y: 140,
      width: 640,
      height: 110,
      rotation: 0,
      opacity: 1,
      locked: false,
      visible: true,
      fontSize: 84,
      fontWeight: '700',
      fontFamily: 'Playfair Display',
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'left',
      color: '#F5E6CA',
      lineHeight: 1.1,
      letterSpacing: 0,
    },
  ],
};

function makeSampleProject(): Project {
  return {
    id: 'proj-p4-001',
    name: 'Zaria Campaign',
    updatedAt: 1730000000000,
    state: {
      artboards: [structuredClone(SAMPLE_ARTBOARD)],
      activeArtboardId: 'ab-review-1',
      selectedLayerIds: [],
      canvasSize: { width: 1080, height: 1350, name: 'Portrait' },
      canvasBackgroundColor: '#0B0B0D',
      brandKits: [],
      activeBrandKitId: 'default',
    },
  };
}

describe('Pillar 4 Collaboration & Client Review Workflow', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
    useStore.getState().reset();
    useStore.setState({
      projectId: 'proj-p4-001',
      projectTitle: 'Zaria Campaign',
      artboards: [structuredClone(SAMPLE_ARTBOARD)],
      activeArtboardId: 'ab-review-1',
      canvasBackgroundColor: '#0B0B0D',
      canvasSize: { width: 1080, height: 1350, name: 'Portrait' },
      user: {
        id: 'designer-user-1',
        name: 'Sulaiman',
        email: 'designer@kreathief.com',
        plan: 'pro',
      },
    } as any);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    delete process.env.RESEND_API_KEY;
  });

  it('generates valid short slugs, verifies PBKDF2 passwords, checks expiry, and computes deterministic version hashes', async () => {
    const slugA = generateShortSlug(8);
    const slugB = generateShortSlug(8);
    expect(slugA).toHaveLength(8);
    expect(slugB).toHaveLength(8);
    expect(slugA).not.toBe(slugB);
    expect(isValidShortSlug(slugA)).toBe(true);
    expect(isValidShortSlug('bad/slug')).toBe(false);

    const storedHash = await hashSharePassword('secret-brand-123');
    expect(storedHash.startsWith('pbkdf2$')).toBe(true);
    expect(await verifySharePassword('secret-brand-123', storedHash)).toBe(true);
    expect(await verifySharePassword('wrong-password', storedHash)).toBe(false);
    expect(await verifySharePassword('anything', 'invalid-hash')).toBe(false);

    expect(isShareExpired(null)).toBe(false);
    expect(isShareExpired(new Date(Date.now() - 60_000).toISOString())).toBe(true);
    expect(isShareExpired(new Date(Date.now() + 60_000).toISOString())).toBe(false);

    const hashOne = await computeProjectVersionHash({ a: 1, b: { x: 10, y: 20 } });
    const hashTwo = await computeProjectVersionHash({ b: { y: 20, x: 10 }, a: 1 });
    expect(hashOne).toBe(hashTwo);
    expect(formatShortVersionHash(hashOne)).toBe(`V-${hashOne.slice(0, 12).toUpperCase()}`);
  });

  it('creates server-backed /r/:slug links and resolves password-gated and expired links via POST unlock', async () => {
    const project = makeSampleProject();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.endsWith('/api/share-link') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body || '{}'));
        if (body.action === 'unlock') {
          if (body.password !== 'client-pass') {
            return new Response(JSON.stringify({ error: 'Incorrect password.' }), { status: 401 });
          }
          return new Response(
            JSON.stringify({
              slug: 'abc123xy',
              projectId: project.id,
              projectName: project.name,
              mode: 'comment',
              state: project.state,
              versionHash: 'a'.repeat(64),
              hasPassword: true,
              requiresPassword: false,
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            slug: 'abc123xy',
            shortUrl: 'https://kreathief.com/r/abc123xy?mode=view',
            reviewUrl: 'https://kreathief.com/r/abc123xy',
            versionHash: body.versionHash,
            expiresAt: null,
            hasPassword: Boolean(body.password),
            mode: 'comment',
            notifyConfigured: Boolean(body.notifyEmail || body.notifyWebhookUrl),
            persisted: true,
          }),
          { status: 201 }
        );
      }
      if (url.includes('/api/share-link?slug=abc123xy')) {
        return new Response(
          JSON.stringify({
            slug: 'abc123xy',
            projectName: project.name,
            mode: 'comment',
            requiresPassword: true,
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({ error: 'This review link has expired.', expired: true }), { status: 410 });
    });
    globalThis.fetch = fetchMock as any;

    const created = await createShortShareLink(project, {
      mode: 'comment',
      password: 'client-pass',
      notifyEmail: 'designer@kreathief.com',
    });
    expect(created.slug).toBe('abc123xy');
    expect(created.reviewUrl).toContain('/r/abc123xy');
    expect(created.hasPassword).toBe(true);
    expect(created.isServerBacked).toBe(true);

    const gated = await resolveShortShareLink('abc123xy');
    expect(gated.status).toBe('password_required');

    const denied = await resolveShortShareLink('abc123xy', 'wrong-pass');
    expect(denied.status).toBe('invalid_password');

    const unlocked = await resolveShortShareLink('abc123xy', 'client-pass');
    expect(unlocked.status).toBe('ok');
    if (unlocked.status === 'ok') {
      expect(unlocked.project.id).toBe(project.id);
      expect(unlocked.versionHash).toBe('a'.repeat(64));
    }

    const expired = await resolveShortShareLink('oldslug99');
    expect(expired.status).toBe('expired');
  });

  it('posts pinned (x, y) comments with layerId, passes exact coordinates to Apply with AI, and records version-locked client sign-off + drift detection', async () => {
    const resolveCommentWithAI = vi.fn().mockResolvedValue(null);
    useStore.setState({
      resolveCommentWithAI,
      pendingCommentPin: {
        x: 320,
        y: 180,
        artboardId: 'ab-review-1',
        layerId: 'layer-headline-1',
        layerName: 'Hero Headline',
      },
    } as any);

    const postedBodies: any[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (url.includes('/api/review-feedback') && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ comments: [], approval: null, persisted: true }), { status: 200 });
      }
      if (url.includes('/api/review-feedback') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body || '{}'));
        postedBodies.push(body);
        if (body.action === 'comment') {
          return new Response(
            JSON.stringify({
              ok: true,
              comment: {
                id: 'cmt-server-1',
                x: body.x,
                y: body.y,
                content: body.content,
                author: { name: body.authorName },
                userId: body.authorId,
                createdAt: Date.now(),
                resolved: false,
                artboardId: body.artboardId,
                layerId: body.layerId,
                pinNumber: body.pinNumber,
              },
              notification: { emailSent: false, webhookSent: true, errors: [] },
            }),
            { status: 201 }
          );
        }
        if (body.action === 'signoff') {
          return new Response(
            JSON.stringify({
              ok: true,
              approval: {
                status: body.decision,
                clientName: body.clientName,
                timestamp: Date.now(),
                versionHash: body.versionHash,
                note: body.note,
                projectId: body.projectId,
              },
              notification: { emailSent: true, webhookSent: false, errors: [] },
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      return new Response('{}', { status: 200 });
    }) as any;

    render(React.createElement(ReviewCommentsPanel, { projectId: 'proj-p4-001' }));

    await waitFor(() => {
      expect(screen.getByTestId('pending-pin-chip')).toHaveTextContent('(320, 180)');
    });

    fireEvent.change(screen.getByLabelText('Review feedback comment'), {
      target: { value: 'Shift headline to Champagne Gold' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Post' }));

    await waitFor(() => {
      expect(screen.getByText('Shift headline to Champagne Gold')).toBeInTheDocument();
    });
    expect(useStore.getState().pendingCommentPin).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Apply with AI' }));
    await waitFor(() => {
      expect(resolveCommentWithAI).toHaveBeenCalledWith('cmt-server-1', 'Shift headline to Champagne Gold', {
        x: 320,
        y: 180,
        layerId: 'layer-headline-1',
      });
    });

    // Click Approve for Export / Print
    fireEvent.click(screen.getByTestId('approve-for-export-btn'));
    await waitFor(() => {
      expect(useStore.getState().reviewApproval?.status).toBe('approved');
    });
    const approvedHash = useStore.getState().reviewApproval?.versionHash;
    expect(approvedHash).toMatch(/^[a-f0-9]{64}$/);
    expect(screen.queryByTestId('approval-drift-warning')).toBeNull();

    // Mutate the canvas layer -> approval drift warning must appear
    useStore.getState().updateLayer('layer-headline-1', { text: 'ZARIA LIMITED' });
    await waitFor(() => {
      expect(screen.getByTestId('approval-drift-warning')).toBeInTheDocument();
    });

    // Request Changes requires/accepts note
    fireEvent.click(screen.getByTestId('request-changes-btn'));
    fireEvent.change(screen.getByLabelText('Change request note'), {
      target: { value: 'Increase bleed margin' },
    });
    fireEvent.click(screen.getByTestId('request-changes-btn'));
    await waitFor(() => {
      expect(useStore.getState().reviewApproval?.status).toBe('changes_requested');
      expect(useStore.getState().reviewApproval?.note).toBe('Increase bleed margin');
    });
    expect(postedBodies.some((b) => b.action === 'signoff' && b.decision === 'changes_requested')).toBe(true);
  }, 15000);

  it('validates notification webhook URLs against SSRF and dispatches email/webhook notifications safely', async () => {
    expect(isSafeNotificationWebhookUrl('https://hooks.slack.com/services/T000/B000/XXXX').safe).toBe(true);
    expect(isSafeNotificationWebhookUrl('https://discord.com/api/webhooks/123/abc').safe).toBe(true);
    expect(isSafeNotificationWebhookUrl('http://127.0.0.1:8080/hook').safe).toBe(false);
    expect(isSafeNotificationWebhookUrl('http://169.254.169.254/latest/meta-data').safe).toBe(false);
    expect(isSafeNotificationWebhookUrl('https://localhost/webhook').safe).toBe(false);
    expect(isSafeNotificationWebhookUrl('https://10.0.0.5/hook').safe).toBe(false);

    const mockFetch = vi.fn(async () => new Response(JSON.stringify({ id: 'ok' }), { status: 200 }));

    // Without RESEND_API_KEY, email is skipped cleanly while webhook fires
    delete process.env.RESEND_API_KEY;
    const webhookOnly = await dispatchDesignerNotification({
      event: {
        eventType: 'comment_added',
        projectName: 'Zaria Campaign',
        projectId: 'proj-p4-001',
        shareSlug: 'abc123xy',
        actorName: 'Ade Founder',
        commentText: 'Tighten kerning on price tag',
        pinNumber: 2,
        coordinates: { x: 240, y: 520 },
      },
      notifyEmail: 'designer@kreathief.com',
      notifyWebhookUrl: 'https://hooks.slack.com/services/T000/B000/XXXX',
      fetchImpl: mockFetch as any,
    });
    expect(webhookOnly.webhookSent).toBe(true);
    expect(webhookOnly.emailSent).toBe(false);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://hooks.slack.com/services/T000/B000/XXXX',
      expect.objectContaining({
        method: 'POST',
        redirect: 'error',
      })
    );

    // With RESEND_API_KEY, email notification sends as well
    process.env.RESEND_API_KEY = 're_test_key';
    const both = await dispatchDesignerNotification({
      event: {
        eventType: 'approved',
        projectName: 'Zaria Campaign',
        projectId: 'proj-p4-001',
        actorName: 'Ade Founder',
        versionHash: 'b'.repeat(64),
      },
      notifyEmail: 'designer@kreathief.com',
      fetchImpl: mockFetch as any,
    });
    expect(both.emailSent).toBe(true);
    expect(mockFetch).toHaveBeenCalledWith('https://api.resend.com/emails', expect.anything());
  });

  it('enforces multiplayer layer soft-locks against local overwrite conflicts while allowing remote sync and lock cleanup', () => {
    const store = useStore.getState();

    // Another collaborator acquires a dragging soft-lock on layer-headline-1
    store.acquireLayerLock({
      layerId: 'layer-headline-1',
      userId: 'collab-2',
      userName: 'Ada Designer',
      color: '#4ECDC4',
      action: 'dragging',
      acquiredAt: Date.now(),
      expiresAt: Date.now() + 15000,
    });

    const detectedLock = isLayerSoftLockedByOther(
      useStore.getState().layerLocks,
      'layer-headline-1',
      'designer-user-1'
    );
    expect(detectedLock?.userName).toBe('Ada Designer');
    expect(isLayerSoftLockedByOther(useStore.getState().layerLocks, 'layer-headline-1', 'collab-2')).toBeNull();

    // Local updateLayer & updateLayers must NOT overwrite while locked by collab-2
    store.updateLayer('layer-headline-1', { x: 999 });
    expect(useStore.getState().artboards[0].layers[0].x).toBe(120);

    store.updateLayers({ 'layer-headline-1': { y: 888 } });
    expect(useStore.getState().artboards[0].layers[0].y).toBe(140);

    // Local deleteLayer must also be blocked while locked by collab-2
    store.deleteLayer('layer-headline-1');
    expect(useStore.getState().artboards[0].layers).toHaveLength(1);

    // Authoritative remote update from the lock holder IS applied cleanly
    store.updateLayer('layer-headline-1', { x: 260 }, { remoteUserId: 'collab-2' });
    expect(useStore.getState().artboards[0].layers[0].x).toBe(260);

    // Disconnecting releases all locks held by collab-2, re-enabling local edits
    store.releaseAllLocksForUser('collab-2');
    expect(isLayerSoftLockedByOther(useStore.getState().layerLocks, 'layer-headline-1', 'designer-user-1')).toBeNull();

    store.updateLayer('layer-headline-1', { x: 300 });
    expect(useStore.getState().artboards[0].layers[0].x).toBe(300);

    // Cursor broadcast includes userId when active channel is present
    const sentPayloads: any[] = [];
    vi.useFakeTimers();
    (collaborationService as any).channel = {
      send: (msg: any) => sentPayloads.push(msg),
    };
    (collaborationService as any).userId = 'designer-user-1';
    collaborationService.broadcastCursor({ x: 42, y: 84 });
    vi.advanceTimersByTime(120);
    expect(sentPayloads[0]?.payload).toEqual({
      userId: 'designer-user-1',
      cursor: { x: 42, y: 84 },
    });
    (collaborationService as any).channel = null;
    (collaborationService as any).userId = null;
    vi.useRealTimers();
  });
});
