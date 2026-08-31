// Client-side rendering and interaction for the Flask-backed Sudoku
const SIZE = 9;
let puzzle = [];
let timerInterval = null;
let elapsedSeconds = 0;
let currentDifficulty = 'Medium';
let hintsUsed = 0;

function getBoardInputs() {
  const boardDiv = document.getElementById('sudoku-board');
  if (!boardDiv) return [];
  return Array.from(boardDiv.getElementsByTagName('input'));
}

function updateInvalidEntries() {
  const inputs = getBoardInputs();
  inputs.forEach((input) => input.classList.remove('invalid-entry'));

  const invalidIndices = new Set();
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const index = r * SIZE + c;
      const input = inputs[index];
      if (!input || !input.value) continue;

      const value = Number(input.value);
      const boxRowStart = Math.floor(r / 3) * 3;
      const boxColStart = Math.floor(c / 3) * 3;

      for (let col = 0; col < SIZE; col++) {
        if (col === c) continue;
        const otherIndex = r * SIZE + col;
        const otherInput = inputs[otherIndex];
        if (otherInput && otherInput.value && Number(otherInput.value) === value) {
          invalidIndices.add(index);
          invalidIndices.add(otherIndex);
        }
      }

      for (let row = 0; row < SIZE; row++) {
        if (row === r) continue;
        const otherIndex = row * SIZE + c;
        const otherInput = inputs[otherIndex];
        if (otherInput && otherInput.value && Number(otherInput.value) === value) {
          invalidIndices.add(index);
          invalidIndices.add(otherIndex);
        }
      }

      for (let row = boxRowStart; row < boxRowStart + 3; row++) {
        for (let col = boxColStart; col < boxColStart + 3; col++) {
          if (row === r && col === c) continue;
          const otherIndex = row * SIZE + col;
          const otherInput = inputs[otherIndex];
          if (otherInput && otherInput.value && Number(otherInput.value) === value) {
            invalidIndices.add(index);
            invalidIndices.add(otherIndex);
          }
        }
      }
    }
  }

  invalidIndices.forEach((index) => {
    const input = inputs[index];
    if (input) input.classList.add('invalid-entry');
  });
}

function createBoardElement() {
  const boardDiv = document.getElementById('sudoku-board');
  boardDiv.innerHTML = '';
  for (let i = 0; i < SIZE; i++) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'sudoku-row';
    for (let j = 0; j < SIZE; j++) {
      const input = document.createElement('input');
      input.type = 'text';
      input.maxLength = 1;
      input.className = 'sudoku-cell';
      // apply alternating 3x3 subgrid background classes
      const blockRow = Math.floor(i / 3);
      const blockCol = Math.floor(j / 3);
      if (((blockRow + blockCol) % 2) === 0) {
        input.classList.add('subgrid-even');
      }
      input.dataset.row = i;
      input.dataset.col = j;
      input.addEventListener('input', (e) => {
        const val = e.target.value.replace(/[^1-9]/g, '');
        e.target.value = val;
        e.target.classList.remove('incorrect', 'correct');

        const r = parseInt(e.target.dataset.row, 10);
        const c = parseInt(e.target.dataset.col, 10);
        puzzle[r][c] = val ? parseInt(val, 10) : 0;

        updateInvalidEntries();
        updateHintButtonState();

        if (isBoardFull()) {
          setTimeout(() => checkSolution(), 50);
        }
      });
      rowDiv.appendChild(input);
    }
    boardDiv.appendChild(rowDiv);
  }
}

function renderPuzzle(puz) {
  puzzle = puz;
  createBoardElement();
  const boardDiv = document.getElementById('sudoku-board');
  const inputs = boardDiv.getElementsByTagName('input');
  for (let i = 0; i < SIZE; i++) {
    for (let j = 0; j < SIZE; j++) {
      const idx = i * SIZE + j;
      const val = puzzle[i][j];
      const inp = inputs[idx];
      if (val !== 0) {
        inp.value = val;
        inp.disabled = true;
        inp.classList.add('prefilled');
        inp.classList.remove('incorrect', 'correct');
      } else {
        inp.value = '';
        inp.disabled = false;
        inp.classList.remove('prefilled', 'incorrect', 'correct');
      }
    }
  }
  updateHintButtonState();
  // reset and start timer for a new game
  resetTimer();
  startTimer();
  // reset hint counter
  hintsUsed = 0;
  // store current difficulty from selector
  const sel = document.getElementById('difficulty-select');
  if (sel) currentDifficulty = sel.value || currentDifficulty;
  renderScoreboard();
}

async function newGame() {
  const select = document.getElementById('difficulty-select');
  const difficulty = select ? select.value : null;
  const url = difficulty ? '/new?difficulty=' + encodeURIComponent(difficulty) : '/new';
  const res = await fetch(url);
  const data = await res.json();
  renderPuzzle(data.puzzle);
  document.getElementById('message').innerText = '';
}

async function checkSolution() {
  const boardDiv = document.getElementById('sudoku-board');
  const inputs = boardDiv.getElementsByTagName('input');
  const board = [];
  for (let i = 0; i < SIZE; i++) {
    board[i] = [];
    for (let j = 0; j < SIZE; j++) {
      const idx = i * SIZE + j;
      const val = inputs[idx].value;
      board[i][j] = val ? parseInt(val, 10) : 0;
    }
  }
  const res = await fetch('/check', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({board})
  });
  const data = await res.json();
  const msg = document.getElementById('message');
  if (data.error) {
    msg.style.color = '#d32f2f';
    msg.innerText = data.error;
    return;
  }
  const incorrect = new Set(data.incorrect.map(x => x[0]*SIZE + x[1]));
  // Mark cells: incorrect in red, correct in green (only for editable cells)
  for (let idx = 0; idx < inputs.length; idx++) {
    const inp = inputs[idx];
    if (inp.disabled) continue;
    inp.classList.remove('incorrect', 'correct');
    if (incorrect.has(idx)) {
      inp.classList.add('incorrect');
    } else {
      // if user has entered a digit and it's not incorrect, mark as correct
      const val = inp.value;
      if (val && val.length > 0) inp.classList.add('correct');
    }
  }
  if (incorrect.size === 0) {
    msg.style.color = '#388e3c';
    // stop timer and report time
    stopTimer();
    msg.innerText = 'Congratulations! You solved it! Completed in ' + formatTime(elapsedSeconds) + '.';
    // prompt for name and save score
    setTimeout(() => promptAndSaveScore(), 150);
  } else {
    msg.style.color = '#d32f2f';
    msg.innerText = 'Some cells are incorrect.';
  }
  updateHintButtonState();
}

// Wire buttons
window.addEventListener('load', () => {
  document.getElementById('new-game').addEventListener('click', newGame);
  document.getElementById('check-solution').addEventListener('click', checkSolution);
  const hintBtn = document.getElementById('hint-button');
  if (hintBtn) hintBtn.addEventListener('click', giveHint);
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) themeToggle.addEventListener('click', toggleTheme);
  // apply saved theme
  applySavedTheme();
  // initialize
  newGame();
});


async function giveHint() {
  // Check local puzzle for empty cells first to avoid unnecessary requests
  const empties = [];
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (puzzle[r][c] === 0) empties.push([r, c]);
  const msg = document.getElementById('message');
  if (empties.length === 0) {
    msg.style.color = '#d32f2f';
    msg.innerText = 'No empty cells available for a hint.';
    updateHintButtonState();
    return;
  }
  const res = await fetch('/hint', {method: 'POST'});
  const data = await res.json();
  if (data.error) {
    msg.style.color = '#d32f2f';
    msg.innerText = data.error;
    return;
  }
  const {row, col, value} = data;
  // update local puzzle and UI
  puzzle[row][col] = value;
  const boardDiv = document.getElementById('sudoku-board');
  const inputs = boardDiv.getElementsByTagName('input');
  const idx = row * SIZE + col;
  const inp = inputs[idx];
  inp.value = value;
  inp.disabled = true;
  inp.classList.add('prefilled');
  inp.classList.remove('incorrect', 'correct');
  msg.style.color = '#388e3c';
  msg.innerText = 'Hint applied.';
  updateHintButtonState();
  // increment hint counter
  hintsUsed += 1;
  // if no empties after hint, auto-check for win
  if (!hasEmptyCells()) {
    setTimeout(() => checkSolution(), 50);
  }
}


function updateHintButtonState() {
  const hintBtn = document.getElementById('hint-button');
  if (!hintBtn) return;
  // Count empty cells in the current puzzle
  let empties = 0;
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (puzzle[r][c] === 0) empties++;
  hintBtn.disabled = empties === 0;
}


function isBoardFull() {
  for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (puzzle[r][c] === 0) return false;
  return true;
}

function hasEmptyCells() {
  return !isBoardFull();
}

function startTimer() {
  stopTimer();
  elapsedSeconds = 0;
  const el = document.getElementById('timer');
  if (el) el.innerText = formatTime(elapsedSeconds);
  timerInterval = setInterval(() => {
    elapsedSeconds += 1;
    if (el) el.innerText = formatTime(elapsedSeconds);
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function resetTimer() {
  stopTimer();
  elapsedSeconds = 0;
  const el = document.getElementById('timer');
  if (el) el.innerText = '00:00';
}

function formatTime(sec) {
  const m = Math.floor(sec / 60).toString().padStart(2, '0');
  const s = (sec % 60).toString().padStart(2, '0');
  return m + ':' + s;
}


// Scoreboard: localStorage top-10 by fastest time
const SCORE_KEY = 'sudoku_top_scores_v1';

function loadScores() {
  try {
    const raw = localStorage.getItem(SCORE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

function saveScores(list) {
  localStorage.setItem(SCORE_KEY, JSON.stringify(list));
}

function addScore(entry) {
  const list = loadScores();
  list.push(entry);
  // sort by time ascending (seconds)
  list.sort((a, b) => a.time - b.time);
  const top = list.slice(0, 10);
  saveScores(top);
  return top;
}

function renderScoreboard() {
  const tbody = document.querySelector('#score-table tbody');
  if (!tbody) return;
  const list = loadScores();
  tbody.innerHTML = '';
  for (let i = 0; i < list.length; i++) {
    const row = document.createElement('tr');
    const rank = document.createElement('td'); rank.innerText = (i + 1).toString();
    const name = document.createElement('td'); name.innerText = list[i].name;
    const time = document.createElement('td'); time.innerText = formatTime(list[i].time);
    const diff = document.createElement('td'); diff.innerText = list[i].difficulty || '';
    const hints = document.createElement('td'); hints.innerText = String(list[i].hints || 0);
    row.appendChild(rank);
    row.appendChild(name);
    row.appendChild(time);
    row.appendChild(diff);
    row.appendChild(hints);
    tbody.appendChild(row);
  }
}

function promptAndSaveScore() {
  const name = window.prompt('You solved the puzzle! Enter your name for the scoreboard:') || 'Anonymous';
  const entry = {name: name, time: elapsedSeconds, difficulty: currentDifficulty, hints: hintsUsed};
  addScore(entry);
  renderScoreboard();
}


// Theme handling
const THEME_KEY = 'sudoku_theme_v1';

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

function toggleTheme() {
  const current = localStorage.getItem(THEME_KEY) || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
}

function applySavedTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved);
}