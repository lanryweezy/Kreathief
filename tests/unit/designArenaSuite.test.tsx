import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { ArenaPage } from '../../components/pages/ArenaPage';
import { applyEloVote, createSeedArenaState } from '../../data/designArenaData';
import arenaHandler from '../../api/_routes/arena';

describe('Kreathief Design Arena (/arena & /api/arena)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.scrollTo = vi.fn();
  });

  it('computes deterministic Elo updates and increments head-to-head counters', () => {
    const seed = createSeedArenaState();
    const { nextState, leftDelta, rightDelta } = applyEloVote(seed, {
      battleId: 'battle-maison-noir',
      battleTitle: 'Maison Noir',
      leftModelId: 'gpt-6-3-astra',
      rightModelId: 'claude-opus-5-6',
      outcome: 'right',
    });

    expect(nextState.totalRounds).toBe(seed.totalRounds + 1);
    expect(rightDelta).toBeGreaterThan(0);
    expect(leftDelta).toBeLessThan(0);
    expect(nextState.ratings['claude-opus-5-6'].wins).toBe(seed.ratings['claude-opus-5-6'].wins + 1);
    expect(nextState.headToHead['claude-opus-5-6::gpt-6-3-astra'].wins).toBe(
      seed.headToHead['claude-opus-5-6::gpt-6-3-astra'].wins + 1
    );
  });

  it('hides model identities until blind vote, reveals telemetry, and posts vote to /api/arena', async () => {
    const seed = createSeedArenaState();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (String(input).includes('/api/arena') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        const { nextState, leftDelta, rightDelta } = applyEloVote(seed, {
          battleId: body.battleId,
          battleTitle: 'Maison Noir',
          leftModelId: body.leftModelId,
          rightModelId: body.rightModelId,
          outcome: body.outcome,
        });
        return new Response(JSON.stringify({ state: nextState, leftDelta, rightDelta }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify(seed), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(
      <HelmetProvider>
        <MemoryRouter initialEntries={['/arena']}>
          <ArenaPage />
        </MemoryRouter>
      </HelmetProvider>
    );

    expect(screen.getByTestId('arena-page')).toBeInTheDocument();
    expect(screen.getByTestId('arena-card-left')).toHaveTextContent('Model A');
    expect(screen.getByTestId('arena-card-left')).toHaveTextContent('Identity Hidden Until Vote');

    fireEvent.click(screen.getByTestId('arena-vote-left'));

    await waitFor(() => {
      expect(screen.getByTestId('arena-vote-revealed')).toBeInTheDocument();
    });

    expect(screen.getByTestId('arena-card-left')).toHaveTextContent('GPT-6.3 Astra');
    expect(screen.getByTestId('arena-card-right')).toHaveTextContent('Claude Opus 5.6');
    expect(fetchMock).toHaveBeenCalledWith('/api/arena', expect.objectContaining({ method: 'POST' }));

    // Switch category tab cleanly
    fireEvent.click(screen.getByTestId('arena-cat-streetwear'));
    expect(screen.getByTestId('arena-cat-streetwear')).toHaveAttribute('aria-selected', 'true');
  });

  it('validates /api/arena Edge route GET and POST payloads cleanly', async () => {
    const getRes = await arenaHandler(new Request('https://www.kreathief.com/api/arena', { method: 'GET' }));
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.totalRounds).toBeGreaterThan(0);

    const badRes = await arenaHandler(
      new Request('https://www.kreathief.com/api/arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leftModelId: 'fake-model', rightModelId: 'claude-opus-5-6', outcome: 'left' }),
      })
    );
    expect(badRes.status).toBe(400);

    const postRes = await arenaHandler(
      new Request('https://www.kreathief.com/api/arena', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          battleId: 'battle-maison-noir',
          leftModelId: 'gpt-6-3-astra',
          rightModelId: 'claude-opus-5-6',
          outcome: 'right',
        }),
      })
    );
    expect(postRes.status).toBe(200);
    const postData = await postRes.json();
    expect(postData.rightDelta).toBeGreaterThan(0);
  });
});
