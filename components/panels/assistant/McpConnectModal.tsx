/**
 * Kreathief MCP Connect Modal — 1-click setup for Claude Code, Cursor, ChatGPT & Antigravity.
 */

import React, { useState } from 'react';
import {
  connectMcpLiveBridge,
  disconnectMcpLiveBridge,
  generateMcpRoomCode,
  getActiveMcpRoomCode,
} from '../../../services/mcpLiveBridge';

interface McpConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const REMOTE_ENDPOINT = 'https://www.kreathief.com/api/mcp';

const SNIPPETS = {
  claudeCode: `claude mcp add kreathief --transport http ${REMOTE_ENDPOINT}`,
  cursorJson: JSON.stringify(
    {
      mcpServers: {
        kreathief: {
          url: REMOTE_ENDPOINT,
        },
      },
    },
    null,
    2
  ),
  localStdio: 'node mcp/kreathief-mcp-server.mjs --project ./flyer.kreathief.json',
};

export const McpConnectModal: React.FC<McpConnectModalProps> = ({ isOpen, onClose }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pingStatus, setPingStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [pingDetail, setPingDetail] = useState<string>('');
  const [liveRoomCode, setLiveRoomCode] = useState<string | null>(() => getActiveMcpRoomCode());
  const [lastSyncedLabel, setLastSyncedLabel] = useState<string>('');

  const handleToggleLiveBridge = () => {
    if (liveRoomCode) {
      disconnectMcpLiveBridge();
      setLiveRoomCode(null);
      setLastSyncedLabel('');
      return;
    }
    const code = generateMcpRoomCode();
    connectMcpLiveBridge(code, (meta) => {
      setLastSyncedLabel(`Synced "${meta.projectName}" (${meta.artboardCount} artboard(s))`);
    });
    setLiveRoomCode(code);
  };

  if (!isOpen) {
    return null;
  }

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleTestConnection = async () => {
    setPingStatus('checking');
    setPingDetail('');
    try {
      const res = await fetch('/api/mcp', { method: 'GET' });
      if (!res.ok) {
        setPingStatus('error');
        setPingDetail(`HTTP ${res.status}`);
        return;
      }
      const data = await res.json();
      const version = data?.server?.version || '3.5.0';
      const toolCount = data?.capabilities?.toolCount ?? data?.tools?.length ?? 24;
      setPingStatus('ok');
      setPingDetail(`Online (v${version}, ${toolCount} tools ready)`);
    } catch {
      setPingStatus('error');
      setPingDetail('Could not reach /api/mcp (use local stdio mode offline)');
    }
  };

  return (
    <div
      data-testid="mcp-connect-modal"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#12131a] text-zinc-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div>
            <h3 className="text-sm font-bold text-white">Connect Kreathief MCP Server (v4.0)</h3>
            <p className="text-[11px] text-zinc-400">
              25 design tools, 1,300+ 3D cutouts, Live Canvas Sync, Studio Rules, campaign packs &amp; CSS tokens.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-2 py-1 text-xs rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300"
          >
            Close
          </button>
        </div>

        <div className="p-4 space-y-3.5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Live Canvas Sync Bridge */}
          <div className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold text-white">Live Canvas Sync (Real-Time Bridge)</div>
                <div className="text-[10px] text-zinc-400">
                  Watch Claude Code, Cursor, or ChatGPT design live in this tab via sync_to_live_canvas.
                </div>
              </div>
              <button
                type="button"
                data-testid="mcp-live-bridge-toggle"
                onClick={handleToggleLiveBridge}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  liveRoomCode
                    ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                    : 'bg-white text-black hover:bg-zinc-200'
                }`}
              >
                {liveRoomCode ? 'Live ON' : 'Enable Live Sync'}
              </button>
            </div>
            {liveRoomCode && (
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded-lg bg-black/50 border border-emerald-500/30 px-2.5 py-1.5 font-mono text-xs font-bold text-emerald-300">
                  Room Code: {liveRoomCode}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy('room', liveRoomCode)}
                  className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white"
                >
                  {copiedKey === 'room' ? 'Copied' : 'Copy Code'}
                </button>
              </div>
            )}
            {lastSyncedLabel && <div className="text-[10px] text-emerald-300">{lastSyncedLabel}</div>}
          </div>

          {/* Remote Endpoint + Live Ping */}
          <div className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Remote Streamable HTTP Endpoint (ChatGPT / Claude / Cursor)
              </span>
              <button
                type="button"
                onClick={() => void handleTestConnection()}
                className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] font-semibold text-white"
              >
                {pingStatus === 'checking' ? 'Testing...' : 'Test Connection'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded-lg bg-black/50 border border-white/10 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300 truncate">
                {REMOTE_ENDPOINT}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy('endpoint', REMOTE_ENDPOINT)}
                className="px-2.5 py-1.5 rounded-lg bg-white text-black text-[11px] font-bold hover:bg-zinc-200"
              >
                {copiedKey === 'endpoint' ? 'Copied' : 'Copy'}
              </button>
            </div>
            {pingDetail && (
              <div className={`text-[11px] font-medium ${pingStatus === 'ok' ? 'text-emerald-400' : 'text-amber-300'}`}>
                {pingDetail}
              </div>
            )}
          </div>

          {/* Claude Code CLI */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-300">Claude Code CLI</span>
              <button
                type="button"
                onClick={() => void handleCopy('claude', SNIPPETS.claudeCode)}
                className="text-[10px] font-semibold text-zinc-400 hover:text-white"
              >
                {copiedKey === 'claude' ? 'Copied' : 'Copy command'}
              </button>
            </div>
            <pre className="rounded-lg bg-black/50 border border-white/10 p-2.5 font-mono text-[11px] text-zinc-200 overflow-x-auto">
              {SNIPPETS.claudeCode}
            </pre>
          </div>

          {/* Cursor / Antigravity JSON */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-300">Cursor / Antigravity (.cursor/mcp.json)</span>
              <button
                type="button"
                onClick={() => void handleCopy('cursor', SNIPPETS.cursorJson)}
                className="text-[10px] font-semibold text-zinc-400 hover:text-white"
              >
                {copiedKey === 'cursor' ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="rounded-lg bg-black/50 border border-white/10 p-2.5 font-mono text-[11px] text-zinc-200 overflow-x-auto">
              {SNIPPETS.cursorJson}
            </pre>
          </div>

          {/* Local Stdio Offline */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-zinc-300">
                Local Stdio CLI (Offline + Sharp PNG Export)
              </span>
              <button
                type="button"
                onClick={() => void handleCopy('stdio', SNIPPETS.localStdio)}
                className="text-[10px] font-semibold text-zinc-400 hover:text-white"
              >
                {copiedKey === 'stdio' ? 'Copied' : 'Copy command'}
              </button>
            </div>
            <pre className="rounded-lg bg-black/50 border border-white/10 p-2.5 font-mono text-[11px] text-zinc-200 overflow-x-auto">
              {SNIPPETS.localStdio}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
