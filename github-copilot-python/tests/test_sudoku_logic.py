import os
import importlib.util
import random


def load_module():
    path = os.path.join(os.path.dirname(__file__), "..", "starter", "sudoku_logic.py")
    path = os.path.abspath(path)
    spec = importlib.util.spec_from_file_location("sudoku_logic", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def assert_valid_filled_board(board):
    SIZE = 9
    expected = set(range(1, SIZE + 1))
    # rows
    for row in board:
        assert set(row) == expected
    # cols
    for c in range(SIZE):
        assert set(board[r][c] for r in range(SIZE)) == expected
    # boxes
    for br in range(0, SIZE, 3):
        for bc in range(0, SIZE, 3):
            vals = set()
            for r in range(3):
                for c in range(3):
                    vals.add(board[br + r][bc + c])
            assert vals == expected


def test_create_empty_and_deep_copy():
    mod = load_module()
    board = mod.create_empty_board()
    assert len(board) == 9
    assert all(len(row) == 9 for row in board)
    assert all(cell == mod.EMPTY for row in board for cell in row)

    copy = mod.deep_copy(board)
    # modifying original must not change the deep copy
    board[0][0] = 7
    assert copy[0][0] == mod.EMPTY


def test_is_safe_row_col_box():
    mod = load_module()
    board = mod.create_empty_board()
    # put a 5 at (0,0)
    board[0][0] = 5
    # same row
    assert not mod.is_safe(board, 0, 1, 5)
    # same col
    assert not mod.is_safe(board, 1, 0, 5)
    # same box (2,2)
    assert not mod.is_safe(board, 2, 2, 5)
    # safe position
    assert mod.is_safe(board, 0, 1, 6)


def test_fill_board_and_validity():
    mod = load_module()
    random.seed(0)
    board = mod.create_empty_board()
    ok = mod.fill_board(board)
    assert ok is True
    # no EMPTYs remain
    assert all(cell != mod.EMPTY for row in board for cell in row)
    # board must be a valid filled sudoku
    assert_valid_filled_board(board)


def test_remove_cells_and_clues_count():
    mod = load_module()
    random.seed(1)
    board = mod.create_empty_board()
    assert mod.fill_board(board)
    solution = mod.deep_copy(board)
    clues = 30
    mod.remove_cells(board, clues)
    # count non-empty cells == clues
    non_empty = sum(1 for r in range(9) for c in range(9) if board[r][c] != mod.EMPTY)
    assert non_empty == clues
    # where puzzle has values, they must match the solution
    for r in range(9):
        for c in range(9):
            if board[r][c] != mod.EMPTY:
                assert board[r][c] == solution[r][c]


def test_generate_puzzle_returns_puzzle_and_solution():
    mod = load_module()
    random.seed(2)
    clues = 35
    puzzle, solution = mod.generate_puzzle(clues=clues)
    # solution must be a filled valid board
    assert all(cell != mod.EMPTY for row in solution for cell in row)
    assert_valid_filled_board(solution)
    # puzzle must have exactly `clues` filled cells
    non_empty = sum(1 for r in range(9) for c in range(9) if puzzle[r][c] != mod.EMPTY)
    assert non_empty == clues
    # puzzle values must match the solution where present
    for r in range(9):
        for c in range(9):
            if puzzle[r][c] != mod.EMPTY:
                assert puzzle[r][c] == solution[r][c]
    # puzzle must have a single unique solution
    assert mod.count_solutions(mod.deep_copy(puzzle), limit=2) == 1
