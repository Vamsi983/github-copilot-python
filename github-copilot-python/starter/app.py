from flask import Flask, render_template, jsonify, request
import random
import sudoku_logic

app = Flask(__name__)

# Keep a simple in-memory store for current puzzle and solution
CURRENT = {
    'puzzle': None,
    'solution': None
}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/new')
def new_game():
    # Accept either `clues` (int) or `difficulty` ('Easy'|'Medium'|'Hard')
    difficulty = request.args.get('difficulty')
    clues_param = request.args.get('clues')
    if difficulty:
        puzzle, solution = sudoku_logic.generate_puzzle(difficulty=difficulty)
    else:
        clues = int(clues_param) if clues_param is not None else 35
        puzzle, solution = sudoku_logic.generate_puzzle(clues=clues)
    CURRENT['puzzle'] = puzzle
    CURRENT['solution'] = solution
    return jsonify({'puzzle': puzzle})

@app.route('/check', methods=['POST'])
def check_solution():
    data = request.json
    board = data.get('board')
    solution = CURRENT.get('solution')
    if solution is None:
        return jsonify({'error': 'No game in progress'}), 400
    incorrect = []
    for i in range(sudoku_logic.SIZE):
        for j in range(sudoku_logic.SIZE):
            if board[i][j] != solution[i][j]:
                incorrect.append([i, j])
    return jsonify({'incorrect': incorrect})


@app.route('/hint', methods=['POST'])
def hint():
    # Provide one hint by filling a single empty cell from the solution.
    puzzle = CURRENT.get('puzzle')
    solution = CURRENT.get('solution')
    if puzzle is None or solution is None:
        return jsonify({'error': 'No game in progress'}), 400
    # find empty cells
    empty_cells = [(i, j) for i in range(sudoku_logic.SIZE) for j in range(sudoku_logic.SIZE) if puzzle[i][j] == sudoku_logic.EMPTY]
    if not empty_cells:
        return jsonify({'error': 'No empty cells available'}), 400
    # pick a random empty cell
    row, col = random.choice(empty_cells)
    val = solution[row][col]
    # update the stored puzzle so future checks/hints reflect this
    puzzle[row][col] = val
    CURRENT['puzzle'] = puzzle
    return jsonify({'row': row, 'col': col, 'value': val})

if __name__ == '__main__':
    app.run(debug=True)