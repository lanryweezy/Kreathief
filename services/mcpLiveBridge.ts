/**
 * Kreathief Live MCP-to-Studio Browser Bridge (v4.0)
 *
 * Subscribes an open Kreathief Studio browser tab to a Supabase Realtime Broadcast
 * channel (`kreathief:mcp:<ROOM_CODE>`) so edits pushed by Claude Code, Cursor, or
 * ChatGPT via `sync_to_live_canvas` appear on the live canvas in real time.
 */

import { supabase } from '../lib/supabase/client';
import { useStore } from '../store/useStore';
import { log } from '../utils/log';

let activeChannel: ReturnType<typeof supabase.channel> | null = null;
let activeRoomCode: string | null = null;

export function generateMcpRoomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'KT-';
  for (let i = 0; i < 6; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function getActiveMcpRoomCode(): string | null {
  return activeRoomCode;
}

export function disconnectMcpLiveBridge(): void {
  if (activeChannel) {
    try {
      void supabase.removeChannel(activeChannel);
    } catch {
      // Ignore cleanup errors
    }
    activeChannel = null;
  }
  activeRoomCode = null;
}

export function connectMcpLiveBridge(
  roomCode: string,
  onSyncReceived?: (meta: { projectName: string; artboardCount: number }) => void
): { roomCode: string; channelName: string } {
  disconnectMcpLiveBridge();
  const cleanCode = roomCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
  const channelName = `kreathief:mcp:${cleanCode}`;
  activeRoomCode = cleanCode;

  const channel = supabase.channel(channelName, {
    config: { broadcast: { self: false } },
  });

  channel
    .on('broadcast', { event: 'canvas_sync' }, ({ payload }: { payload: any }) => {
      const project = payload?.project;
      if (!project || !Array.isArray(project.artboards) || project.artboards.length === 0) {
        return;
      }
      log.info('[McpLiveBridge] Received live canvas sync from MCP client', {
        roomCode: cleanCode,
        artboards: project.artboards.length,
      });
      useStore.setState({
        artboards: project.artboards,
        activeArtboardId: project.activeArtboardId || project.artboards[0].id,
        hasUnsavedChanges: true,
      } as any);
      (useStore.getState() as any).addToast?.(`Synced "${project.name || 'MCP Design'}" live from MCP client`, 'info');
      onSyncReceived?.({
        projectName: project.name || 'MCP Design',
        artboardCount: project.artboards.length,
      });
    })
    .subscribe();

  activeChannel = channel;
  return { roomCode: cleanCode, channelName };
}
