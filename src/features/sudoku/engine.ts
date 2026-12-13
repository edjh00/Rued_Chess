export type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert'
export type SudokuGrid = number[][]
export type SudokuPuzzle = { puzzle: SudokuGrid; solution: SudokuGrid }

export const sudokuDifficulties: Record<SudokuDifficulty, { label: string; description: string; blanks: number }> = {
  easy: { label: 'Fácil', description: 'Un inicio amable para aprender el ritmo.', blanks: 34 },
  medium: { label: 'Medio', description: 'Un reto equilibrado para seguir practicando.', blanks: 43 },
  hard: { label: 'Difícil', description: 'Más casillas vacías y menos pistas obvias.', blanks: 51 },
  expert: { label: 'Experto', description: 'El desafío más exigente de Rued Games.', blanks: 56 },
}

const shuffled = <T,>(values: T[]) => {
  const result = [...values]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function countSolutions(grid: SudokuGrid, limit = 2): number {
  let bestRow = -1
  let bestCol = -1
  let bestCandidates: number[] = []
  for (let row = 0; row < 9; row++) for (let col = 0; col < 9; col++) {
    if (grid[row][col]) continue
    const boxRow = Math.floor(row / 3) * 3
    const boxCol = Math.floor(col / 3) * 3
    const used = new Set<number>()
    for (let i = 0; i < 9; i++) { used.add(grid[row][i]); used.add(grid[i][col]) }
    for (let r = boxRow; r < boxRow + 3; r++) for (let c = boxCol; c < boxCol + 3; c++) used.add(grid[r][c])
    const candidates = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(value => !used.has(value))
    if (!candidates.length) return 0
    if (bestRow < 0 || candidates.length < bestCandidates.length) {
      bestRow = row
      bestCol = col
      bestCandidates = candidates
      if (candidates.length === 1) break
    }
  }
  if (bestRow < 0) return 1
  let count = 0
  for (const value of bestCandidates) {
    grid[bestRow][bestCol] = value
    count += countSolutions(grid, limit - count)
    grid[bestRow][bestCol] = 0
    if (count >= limit) break
  }
  return count
}

export function generateSudoku(difficulty: SudokuDifficulty): SudokuPuzzle {
  const bands = shuffled([0, 1, 2]).flatMap(band => shuffled([0, 1, 2]).map(row => band * 3 + row))
  const stacks = shuffled([0, 1, 2]).flatMap(stack => shuffled([0, 1, 2]).map(col => stack * 3 + col))
  const digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9])
  const solution = bands.map(row => stacks.map(col => digits[(row * 3 + Math.floor(row / 3) + col) % 9]))
  const puzzle = solution.map(row => [...row])
  const cells = shuffled(Array.from({ length: 81 }, (_, index) => index))
  let blanks = 0
  for (const index of cells) {
    if (blanks >= sudokuDifficulties[difficulty].blanks) break
    const row = Math.floor(index / 9)
    const col = index % 9
    puzzle[row][col] = 0
    if (countSolutions(copyGrid(puzzle)) === 1) blanks++
    else puzzle[row][col] = solution[row][col]
  }
  return { puzzle, solution }
}

const copyGrid = (grid: SudokuGrid) => grid.map(row => [...row])

export function findConflicts(grid: SudokuGrid): Set<number> {
  const conflicts = new Set<number>()
  const checkGroup = (cells: Array<[number, number]>) => {
    const seen = new Map<number, number[]>()
    for (const [row, col] of cells) {
      const value = grid[row][col]
      if (!value) continue
      const indexes = seen.get(value) ?? []
      indexes.push(row * 9 + col)
      seen.set(value, indexes)
    }
    for (const indexes of seen.values()) if (indexes.length > 1) indexes.forEach(index => conflicts.add(index))
  }
  for (let i = 0; i < 9; i++) {
    checkGroup(Array.from({ length: 9 }, (_, j) => [i, j]))
    checkGroup(Array.from({ length: 9 }, (_, j) => [j, i]))
  }
  for (let boxRow = 0; boxRow < 3; boxRow++) for (let boxCol = 0; boxCol < 3; boxCol++) {
    checkGroup(Array.from({ length: 9 }, (_, index) => [boxRow * 3 + Math.floor(index / 3), boxCol * 3 + index % 3]))
  }
  return conflicts
}

export function isSudokuComplete(grid: SudokuGrid, solution: SudokuGrid): boolean {
  return grid.every((row, r) => row.every((value, c) => value === solution[r][c]))
}
