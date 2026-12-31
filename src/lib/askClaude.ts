import { Chess } from 'chess.js';
import { playLine, uciToSan } from './chessutil';
import { negate } from './classify';
import type { EvalResult } from './engine';
import type { Color, Score } from './types';

/** How far to follow each engine line, in half-moves. */
const LINE_PLIES = 10;

const sideName = (c: Color): string => (c === 'w' ? 'White' : 'Black');
const sideToMove = (fen: string): Color => (fen.split(' ')[1] === 'b' ? 'b' : 'w');

/** Every legal move in a position, as UCI and SAN, in alphabetical order. */
export function legalMoves(fen: string): { uci: string; san: string }[] {
  return new Chess(fen)
    .moves({ verbose: true })
    .map((m) => ({ uci: `${m.from}${m.to}${m.promotion ?? ''}`, san: m.san }))
    .sort((a, b) => a.san.localeCompare(b.san));
}

/** Moves from a position with their numbers: "17... Nd5 18. exd5 Qxd5". */
export function numberedLine(fen: string, ucis: string[]): string {
  let color = sideToMove(fen);
  let n = Number(fen.split(' ')[5]) || 1;
  return playLine(fen, ucis)
    .map(({ san }, i) => {
      const label = color === 'w' ? `${n}. ` : i === 0 ? `${n}... ` : '';
      if (color === 'b') n++;
      color = color === 'w' ? 'b' : 'w';
      return label + san;
    })
    .join(' ');
}

/** A score in words that cannot be misread: White-relative, naming who mates. */
function describeScore(score: Score, mover: Color): string {
  const white = mover === 'w' ? score : negate(score)!;
  if (white.type === 'mate') return `${white.value > 0 ? 'White' : 'Black'} mates in ${Math.abs(white.value)}`;
  const pawns = white.value / 100;
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

/** One move the engine was made to answer, and what it found. */
export interface TriedMove {
  uci: string;
  /** The search of the position after the move. */
  reply: EvalResult;
}

function describeTried(fen: string, { uci, reply }: TriedMove): string {
  const line = numberedLine(fen, [uci, ...reply.pv.slice(0, LINE_PLIES)]);
  if (reply.terminal) {
    return `${line} (${reply.score.type === 'mate' ? 'checkmate' : 'the game is drawn'})`;
  }
  return `${line} (${describeScore(reply.score, sideToMove(reply.fen))}, depth ${reply.depth})`;
}

export interface AskInput {
  startFen: string;
  /** The game's moves up to the position, in UCI. */
  movesBefore: string[];
  fen: string;
  /** Which side the user had, when known. */
  hero: Color | null;
  /** The engine's top moves in the position. */
  best: EvalResult;
  played: TriedMove;
  expected: TriedMove | null;
}

/**
 * A question for Claude about why the engine wants the move it wants.
 *
 * Language models explain chess ideas well but calculate badly, so the engine's
 * lines go in with the question, above all its answer to the move that was
 * played: that is usually where the reason is.
 */
export function buildAskPrompt({
  startFen, movesBefore, fen, hero, best, played, expected,
}: AskInput): string {
  const mover = sideToMove(fen);
  const san = (uci: string) => uciToSan(fen, uci) ?? uci;
  const bestSan = best.bestUci ? san(best.bestUci) : null;
  const agrees = played.uci === best.bestUci;
  const who = !hero ? sideName(mover) : hero === mover ? 'I' : 'My opponent';
  const other = expected && expected.uci !== best.bestUci ? expected : null;

  const question = [
    `Help me understand why the engine recommends ${bestSan} in this chess position.`,
    agrees
      ? `${who} played it in the game, but I don't see why it is the best move.`
      : `${who} played ${san(played.uci)} instead.`,
    other && other.uci !== played.uci ? `I expected ${san(other.uci)}.` : null,
  ].filter(Boolean).join(' ');

  const facts = [
    hero ? `I was playing ${sideName(hero)}.` : null,
    `${sideName(mover)} to move.`,
    `FEN: ${fen}`,
    movesBefore.length ? `Moves so far: ${numberedLine(startFen, movesBefore)}` : null,
  ].filter(Boolean).join('\n');

  const top = best.lines
    .map((l, i) => `${i + 1}. ${numberedLine(fen, l.pv.slice(0, LINE_PLIES))} (${describeScore(l.score, mover)})`)
    .join('\n');

  const tried = [
    agrees ? null : `The move played, with the engine's best reply:\n${describeTried(fen, played)}`,
    other && other.uci !== played.uci
      ? `The move I expected, with the engine's best reply:\n${describeTried(fen, other)}`
      : null,
  ].filter(Boolean);

  const compare = [
    ...(agrees ? [] : [san(played.uci)]),
    ...(other && other.uci !== played.uci ? [san(other.uci)] : []),
  ];
  const against = compare.length ? compare.join(' and ') : 'the other top moves';

  return [
    question,
    facts,
    `Stockfish's top moves at depth ${best.depth} (scores in pawns, positive is good for White):\n${top}`,
    ...tried,
    [
      `Explain the idea behind ${bestSan} and what it achieves that ${against} ${compare.length === 1 ? 'does' : 'do'} not.`,
      'Point to the moment in the lines above where the difference shows.',
      'Base any concrete variation on those lines rather than your own calculation, and tell me if they do not make the reason clear.',
      'If the scores are nearly equal, say so instead of inventing a big reason.',
      'I already know the basics, so keep it short and finish with the one thing to look for next time.',
    ].join(' '),
  ].join('\n\n');
}

/** A new Claude chat with the message box filled in, ready to be sent. */
export const claudeChatUrl = (prompt: string): string =>
  `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
