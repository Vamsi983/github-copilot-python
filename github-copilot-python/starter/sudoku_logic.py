import copy
import random

SIZE = 9
EMPTY = 0

def deep_copy(board):
    return copy.deepcopy(board)

def create_empty_board():
    return [[EMPTY for _ in range(SIZE)] for _ in range(SIZE)]

def is_safe(board, row, col, num):
    # Check row and column
    for x in range(SIZE):
        if board[row][x] == num or board[x][col] == num:
            return False
    # Check 3x3 box
    start_row = row - row % 3
    start_col = col - col % 3
    for i in range(3):
        for j in range(3):
            if board[start_row + i][start_col + j] == num:
                return False
    return True

def fill_board(board):
    for row in range(SIZE):
        for col in range(SIZE):
            if board[row][col] == EMPTY:
                possible = list(range(1, SIZE + 1))
                random.shuffle(possible)
                for candidate in possible:
                    if is_safe(board, row, col, candidate):
                        board[row][col] = candidate
                        if fill_board(board):
                            return True
                        board[row][col] = EMPTY
                return False
    return True

def remove_cells(board, clues):
    # Attempt to remove cells while preserving a unique solution.
    # Shuffle cell positions and try removing each one; if removing
    # creates multiple solutions, restore the cell.
    positions = [(r, c) for r in range(SIZE) for c in range(SIZE)]
    random.shuffle(positions)
    # target non-empty cells
    target = clues
    def non_empty_count(b):
        return sum(1 for r in range(SIZE) for c in range(SIZE) if b[r][c] != EMPTY)

    for (row, col) in positions:
        if non_empty_count(board) <= target:
            break
        if board[row][col] == EMPTY:
            continue
        backup = board[row][col]
        board[row][col] = EMPTY
        # if more than one solution, revert
        if count_solutions(deep_copy(board), limit=2) != 1:
            board[row][col] = backup

def generate_puzzle(clues=35, difficulty=None):
    """
    Generate a puzzle and solution.

    Backwards-compatible: callers may pass `clues` (int). If `difficulty`
    is provided (one of 'Easy', 'Medium', 'Hard'), it overrides `clues` with
    a reasonable default number of clues for that level.
    """
    # Map difficulty to number of clues if provided
    if difficulty is not None and clues is None:
        clues_map = {
            'easy': 40,
            'medium': 35,
            'hard': 28,
        }
        clues = clues_map.get(str(difficulty).lower(), 35)
    # If clues was passed explicitly as None, default to 35
    if clues is None:
        clues = 35

    board = create_empty_board()
    fill_board(board)
    solution = deep_copy(board)
    # Remove cells but ensure the resulting puzzle has a unique solution.
    remove_cells(board, clues)
    puzzle = deep_copy(board)
    return puzzle, solution


def count_solutions(board, limit=2):
    """Count number of solutions for the given board up to `limit`.

    Uses backtracking and stops early when count reaches `limit`.
    """
    def find_empty(b):
        for i in range(SIZE):
            for j in range(SIZE):
                if b[i][j] == EMPTY:
                    return i, j
        return None

    count = 0

    def backtrack(b):
        nonlocal count
        if count >= limit:
            return
        empty = find_empty(b)
        if not empty:
            count += 1
            return
        r, c = empty
        for num in range(1, SIZE + 1):
            if is_safe(b, r, c, num):
                b[r][c] = num
                backtrack(b)
                b[r][c] = EMPTY
                if count >= limit:
                    return

    backtrack(board)
    return count
