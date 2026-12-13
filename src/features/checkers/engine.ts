export type CheckersSide = 'white' | 'black'
export type CheckersPosition = { row: number; col: number }
export type CheckersPiece = { id: string; side: CheckersSide; king: boolean }
export type CheckersBoard = (CheckersPiece | null)[][]
export type CheckersMove = { from: CheckersPosition; to: CheckersPosition; capture: CheckersPosition | null }
export type CheckersTurn = CheckersMove[]
export type CheckersDifficulty = 'easy' | 'medium' | 'hard' | 'expert'

const directions = [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const
const inside = (row: number, col: number) => row >= 0 && row < 8 && col >= 0 && col < 8
const opponent = (side: CheckersSide): CheckersSide => side === 'white' ? 'black' : 'white'

export function createCheckersBoard(): CheckersBoard {
  return Array.from({ length: 8 }, (_, row) => Array.from({ length: 8 }, (_, col) => {
    if ((row + col) % 2 === 0) return null
    if (row < 3) return { id: `black-${row}-${col}`, side: 'black', king: false }
    if (row > 4) return { id: `white-${row}-${col}`, side: 'white', king: false }
    return null
  }))
}

function movesFrom(board: CheckersBoard, from: CheckersPosition, capturesOnly = false): CheckersMove[] {
  const piece = board[from.row]?.[from.col]
  if (!piece) return []
  const moves: CheckersMove[] = []
  const forward = piece.side === 'white' ? -1 : 1

  for (const [dr, dc] of directions) {
    const row = from.row + dr
    const col = from.col + dc
    if (!capturesOnly && (piece.king || dr === forward) && inside(row, col) && !board[row][col]) {
      moves.push({ from, to: { row, col }, capture: null })
    }
    const landingRow = from.row + dr * 2
    const landingCol = from.col + dc * 2
    if (inside(row, col) && inside(landingRow, landingCol) && board[row][col]?.side === opponent(piece.side) && !board[landingRow][landingCol]) {
      moves.push({ from, to: { row: landingRow, col: landingCol }, capture: { row, col } })
    }
  }
  return moves
}

export function legalCheckersMoves(board: CheckersBoard, side: CheckersSide, forcedFrom: CheckersPosition | null = null): CheckersMove[] {
  if (forcedFrom) return movesFrom(board, forcedFrom, true)
  const captures: CheckersMove[] = []
  const steps: CheckersMove[] = []
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    if (board[row][col]?.side !== side) continue
    const moves = movesFrom(board, { row, col })
    captures.push(...moves.filter(move => move.capture))
    steps.push(...moves.filter(move => !move.capture))
  }
  return captures.length ? captures : steps
}

function captureSequences(board: CheckersBoard, move: CheckersMove, path: CheckersTurn): CheckersTurn[] {
  const result = applyCheckersMove(board, move)
  const nextPath = [...path, move]
  if (result.promoted) return [nextPath]
  const continuations = movesFrom(result.board, move.to, true)
  return continuations.length ? continuations.flatMap(next => captureSequences(result.board, next, nextPath)) : [nextPath]
}

export function legalCheckersTurns(board: CheckersBoard, side: CheckersSide, forcedFrom: CheckersPosition | null = null): CheckersTurn[] {
  const moves = legalCheckersMoves(board, side, forcedFrom)
  return moves.flatMap(move => move.capture ? captureSequences(board, move, []) : [[move]])
}

export function applyCheckersMove(board: CheckersBoard, move: CheckersMove): { board: CheckersBoard; promoted: boolean } {
  const next = board.map(row => row.map(piece => piece ? { ...piece } : null))
  const piece = next[move.from.row][move.from.col]
  if (!piece) return { board: next, promoted: false }
  next[move.from.row][move.from.col] = null
  if (move.capture) next[move.capture.row][move.capture.col] = null
  const promotionRow = piece.side === 'white' ? 0 : 7
  const promoted = !piece.king && move.to.row === promotionRow
  next[move.to.row][move.to.col] = { ...piece, king: piece.king || promoted }
  return { board: next, promoted }
}

export function applyCheckersTurn(board: CheckersBoard, turn: CheckersTurn) {
  let position = board
  for (const move of turn) position = applyCheckersMove(position, move).board
  return position
}

function evaluate(board: CheckersBoard, side: CheckersSide) {
  let score = 0
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const piece = board[row][col]
    if (!piece) continue
    const advance = piece.side === 'white' ? 7 - row : row
    const center = 3.5 - Math.abs(3.5 - col) + 3.5 - Math.abs(3.5 - row)
    const value = (piece.king ? 185 : 100 + advance * 5) + center * 2
    score += piece.side === side ? value : -value
  }
  return score
}

function search(board: CheckersBoard, turn: CheckersSide, root: CheckersSide, depth: number, alpha: number, beta: number, stats: { nodes: number; limit: number }, ply: number): number {
  if (stats.nodes++ >= stats.limit) return evaluate(board, root)
  const ownPieces = board.some(row => row.some(piece => piece?.side === turn))
  const rivalPieces = board.some(row => row.some(piece => piece?.side === opponent(turn)))
  if (!rivalPieces) return turn === root ? 100_000 - ply : -100_000 + ply
  // En el horizonte basta con evaluar; generar todas las respuestas aquí era costoso.
  if (depth === 0) return evaluate(board, root)
  const moves = ownPieces ? legalCheckersTurns(board, turn) : []
  if (!moves.length) return turn === root ? -100_000 + ply : 100_000 - ply

  const maximizing = turn === root
  let best = maximizing ? -Infinity : Infinity
  for (const candidate of moves) {
    const value = search(applyCheckersTurn(board, candidate), opponent(turn), root, depth - 1, alpha, beta, stats, ply + 1)
    if (maximizing) { best = Math.max(best, value); alpha = Math.max(alpha, best) }
    else { best = Math.min(best, value); beta = Math.min(beta, best) }
    if (beta <= alpha || stats.nodes >= stats.limit) break
  }
  return best
}

export function chooseCheckersMove(board: CheckersBoard, side: CheckersSide, difficulty: CheckersDifficulty, forcedFrom: CheckersPosition | null = null): CheckersMove | null {
  const turns = legalCheckersTurns(board, side, forcedFrom)
  if (!turns.length) return null
  if (difficulty === 'easy') return turns[Math.floor(Math.random() * turns.length)][0]

  const profile = difficulty === 'medium'
    ? { depth: 2, limit: 500, variety: 75 }
    : difficulty === 'hard'
      ? { depth: 3, limit: 2_500, variety: 0 }
      : { depth: 4, limit: 6_000, variety: 0 }
  const ranked = turns.map(candidate => ({
    candidate,
    score: search(applyCheckersTurn(board, candidate), opponent(side), side, profile.depth - 1, -Infinity, Infinity, { nodes: 0, limit: Math.max(40, Math.floor(profile.limit / turns.length)) }, 1),
  })).sort((a, b) => b.score - a.score)
  const close = profile.variety ? ranked.filter(move => move.score >= ranked[0].score - profile.variety) : []
  const choice = close.length ? close[Math.floor(Math.random() * close.length)] : ranked[0]
  return choice.candidate[0]
}

export function positionName({ row, col }: CheckersPosition) {
  return `${String.fromCharCode(97 + col)}${8 - row}`
}
