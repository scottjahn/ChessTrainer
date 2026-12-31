import { useEffect, useMemo, useState } from 'react';
import { buildAskPrompt, claudeChatUrl, legalMoves, type TriedMove } from '../lib/askClaude';
import { moveLabel, playLine } from '../lib/chessutil';
import { copyText } from '../lib/clipboard';
import type { EvalResult } from '../lib/engine';
import type { Color, Ply } from '../lib/types';

/** How many of the engine's best moves to show Claude. */
const TOP_MOVES = 3;

/**
 * Gathers the engine's case for its move and hands it to a new Claude chat.
 *
 * The search runs when the panel opens and the copying waits for a second
 * click: browsers only allow the clipboard and a new tab right after one.
 */
export function AskClaude({ plies, ply, hero, search, onClose }: {
  plies: Ply[];
  ply: number;
  hero: Color | null;
  /** Has to be stable between renders, or the search starts over. */
  search: (fen: string, multipv: number) => Promise<EvalResult>;
  onClose: () => void;
}) {
  const { fenBefore: fen, fenAfter, uci: playedUci, san: playedSan } = plies[ply];
  const [found, setFound] = useState<{ best: EvalResult; played: TriedMove } | null>(null);
  const [expectedUci, setExpectedUci] = useState('');
  const [expected, setExpected] = useState<TriedMove | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([search(fen, TOP_MOVES), search(fenAfter, 1)])
      .then(([best, reply]) => alive && setFound({ best, played: { uci: playedUci, reply } }))
      .catch((e) => alive && setError((e as Error).message));
    return () => { alive = false; };
  }, [search, fen, fenAfter, playedUci]);

  useEffect(() => {
    setExpected(null);
    setSent(null);
    const after = expectedUci && playLine(fen, [expectedUci])[0]?.fen;
    if (!after) return;
    let alive = true;
    search(after, 1)
      .then((reply) => alive && setExpected({ uci: expectedUci, reply }))
      .catch((e) => alive && setError((e as Error).message));
    return () => { alive = false; };
  }, [search, fen, expectedUci]);

  const options = useMemo(() => legalMoves(fen).filter((m) => m.uci !== playedUci), [fen, playedUci]);
  const prompt = useMemo(() => {
    if (!found || (expectedUci && expected?.uci !== expectedUci)) return null;
    return buildAskPrompt({
      startFen: plies[0].fenBefore,
      movesBefore: plies.slice(0, ply).map((p) => p.uci),
      fen,
      hero,
      ...found,
      expected,
    });
  }, [found, expected, expectedUci, plies, ply, fen, hero]);

  const send = async () => {
    if (!prompt) return;
    // Copy first: once the new tab has the focus, the clipboard is refused.
    const copied = await copyText(prompt).then(() => true, () => false);
    window.open(claudeChatUrl(prompt), '_blank', 'noopener');
    setSent(copied
      ? 'Copied. If the new chat comes up empty, paste it in.'
      : 'Could not copy. If the new chat comes up empty, copy the prompt below by hand.');
  };

  return (
    <div className="card">
      <div className="card-head">
        <h2>Ask Claude · {moveLabel(ply)} {playedSan}</h2>
        <button className="ghost small" onClick={onClose}>Close</button>
      </div>
      <label className="field">
        <span>I expected (optional)</span>
        <select value={expectedUci} onChange={(e) => setExpectedUci(e.target.value)}>
          <option value="">No other move in mind</option>
          {options.map((m) => <option key={m.uci} value={m.uci}>{m.san}</option>)}
        </select>
      </label>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="primary" disabled={!prompt} onClick={send}>
          {prompt || error ? 'Copy & open Claude ↗' : 'Engine thinking…'}
        </button>
        {sent && <span className="tiny muted">{sent}</span>}
      </div>
      {error && <div className="banner err" style={{ marginTop: 12 }}>{error}</div>}
      {prompt && (
        <details style={{ marginTop: 12 }}>
          <summary className="tiny muted">Show the prompt</summary>
          <pre className="tiny" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginBottom: 0 }}>{prompt}</pre>
        </details>
      )}
    </div>
  );
}
