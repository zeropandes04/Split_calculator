const STORAGE_KEY = 'household-split-state';

function getDefaultState() {
  return {
    screen: 'dashboard',
    users: [
      {
        name: 'User 1',
        salary: '2000',
        expenses: [
          { label: 'Rent', amount: '500' },
          { label: 'Bills', amount: '200' },
          { label: 'Food', amount: '300' },
        ],
      },
      {
        name: 'User 2',
        salary: '1000',
        expenses: [
          { label: 'Internet', amount: '300' },
          { label: 'School', amount: '600' },
          { label: 'Food', amount: '100' },
        ],
      },
    ],
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    // ignore corrupted storage, fall back to defaults
  }
  return getDefaultState();
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();

// ---------- calculations ----------

function num(v) {
  const n = parseFloat(v);
  return Number.isNaN(n) ? 0 : n;
}

function fmt(n) {
  return (n < 0 ? '-' : '') + '€' + Math.abs(Math.round(n)).toLocaleString('en-US');
}

function computeDerived() {
  const users = state.users;
  const totalIncome = users.reduce((sum, u) => sum + num(u.salary), 0);
  const userSpent = users.map(u => u.expenses.reduce((sum, e) => sum + num(e.amount), 0));
  const totalExpenses = userSpent.reduce((a, b) => a + b, 0);
  const shares = users.map(u => (totalIncome > 0 ? num(u.salary) / totalIncome : 0));
  const fair = shares.map(s => s * totalExpenses);

  // Settle debts: whoever spent less than their fair share owes whoever spent more.
  const debtors = users
    .map((u, i) => ({ name: u.name, amt: fair[i] - userSpent[i] }))
    .filter(d => d.amt > 0.5)
    .sort((a, b) => b.amt - a.amt);
  const creditors = users
    .map((u, i) => ({ name: u.name, amt: userSpent[i] - fair[i] }))
    .filter(c => c.amt > 0.5)
    .sort((a, b) => b.amt - a.amt);

  const settlements = [];
  let di = 0, ci = 0;
  while (di < debtors.length && ci < creditors.length) {
    const pay = Math.min(debtors[di].amt, creditors[ci].amt);
    settlements.push({ from: debtors[di].name, to: creditors[ci].name, amount: pay });
    debtors[di].amt -= pay;
    creditors[ci].amt -= pay;
    if (debtors[di].amt < 0.5) di++;
    if (creditors[ci].amt < 0.5) ci++;
  }

  return { totalIncome, userSpent, totalExpenses, shares, fair, settlements };
}

// ---------- rendering ----------

const app = document.getElementById('app');

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

const BADGE_CLASSES = ['badge-blue', 'badge-green'];

function renderDashboard(d) {
  const userCards = state.users.map((u, i) => `
    <div class="user-card">
      <input class="user-name-input" data-action="set-name" data-user="${i}" value="${escapeHtml(u.name)}" />
      <div class="subgroup">
        <div class="row">
          <span class="row-label">Income share</span>
          <span class="badge ${BADGE_CLASSES[i % 2]}">${(d.shares[i] * 100).toFixed(1)}%</span>
        </div>
      </div>
      <div class="subgroup">
        <div class="row">
          <span class="row-label strong">Total spent</span>
          <span class="row-value">${fmt(d.userSpent[i])}</span>
        </div>
        <div class="row">
          <span class="row-label">Fair share of expenses</span>
          <span class="row-value">${fmt(d.fair[i])}</span>
        </div>
      </div>
    </div>
  `).join('');

  let settlementHtml = '';
  if (d.settlements.length > 0) {
    settlementHtml = `
      <div class="settle-banner">
        <div class="settle-header">
          <span class="settle-icon">⇄</span>
          <span class="settle-title">Settle up</span>
        </div>
        <div class="settle-items">
          ${d.settlements.map(s => `
            <div class="settle-item">
              <span class="settle-item-label">${escapeHtml(s.from)} owes ${escapeHtml(s.to)}</span>
              <span class="settle-item-amount">${fmt(s.amount)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else if (d.totalExpenses > 0) {
    settlementHtml = `
      <div class="settled-banner">
        <span class="settled-icon">✓</span>
        <div class="settled-text">Everyone paid their fair share.</div>
      </div>
    `;
  }

  return `
    <div class="header">
      <div class="header-title">Household split</div>
      <div class="header-subtitle">Proportional to income</div>
    </div>
    <div class="stat-grid">
      <div class="stat-card">
        <div class="stat-label">Household income</div>
        <div class="stat-value">${fmt(d.totalIncome)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Shared expenses</div>
        <div class="stat-value">${fmt(d.totalExpenses)}</div>
      </div>
    </div>
    ${userCards}
    ${settlementHtml}
  `;
}

function renderEdit() {
  const canRemove = state.users.length > 2;

  const userCards = state.users.map((u, i) => `
    <div class="edit-card">
      <div class="edit-card-header">
        <input class="edit-name-input" data-action="set-name" data-user="${i}" value="${escapeHtml(u.name)}" />
        ${canRemove ? `<button class="remove-user-btn" data-action="remove-user" data-user="${i}">Remove</button>` : ''}
      </div>

      <div class="field-group">
        <div class="field-label">Monthly income</div>
        <div class="input-with-prefix">
          <span class="prefix">€</span>
          <input type="text" inputmode="decimal" data-action="set-salary" data-user="${i}" value="${escapeHtml(u.salary)}" placeholder="0" />
        </div>
      </div>

      <div class="expenses-label">Expenses paid</div>
      <div class="expenses-list">
        ${u.expenses.map((e, j) => `
          <div class="expense-row">
            <input class="expense-label-input" data-action="set-expense-label" data-user="${i}" data-expense="${j}" value="${escapeHtml(e.label)}" placeholder="Label" />
            <div class="expense-amount-wrap">
              <span class="prefix">€</span>
              <input type="text" inputmode="decimal" data-action="set-expense-amount" data-user="${i}" data-expense="${j}" value="${escapeHtml(e.amount)}" placeholder="0" />
            </div>
            <button class="expense-remove-btn" data-action="remove-expense" data-user="${i}" data-expense="${j}">×</button>
          </div>
        `).join('')}
      </div>

      <button class="add-expense-btn" data-action="add-expense" data-user="${i}">+ Add expense</button>
    </div>
  `).join('');

  return `
    <div class="header">
      <div class="header-title">Edit details</div>
      <div class="header-subtitle">Salary &amp; expenses per person</div>
    </div>
    ${userCards}
    <button class="add-person-btn" data-action="add-user">+ Add person</button>
  `;
}

function renderTabBar() {
  const isDashboard = state.screen === 'dashboard';
  return `
    <div class="tab-bar">
      <button class="tab-btn ${isDashboard ? 'active' : ''}" data-action="go-dashboard">
        <span class="tab-icon square"></span>
        <span class="tab-label">Summary</span>
      </button>
      <button class="tab-btn ${!isDashboard ? 'active' : ''}" data-action="go-edit">
        <span class="tab-icon circle"></span>
        <span class="tab-label">Edit</span>
      </button>
    </div>
  `;
}

function render() {
  const derived = computeDerived();
  app.innerHTML = `
    <div class="content">
      ${state.screen === 'dashboard' ? renderDashboard(derived) : renderEdit()}
    </div>
    ${renderTabBar()}
  `;
}

// ---------- focus-preserving re-render ----------
// Typing into an input updates state and re-renders the whole tree, which
// would otherwise drop focus/cursor position on every keystroke.

function rerenderPreservingFocus() {
  const active = document.activeElement;
  let focusInfo = null;
  if (active && app.contains(active) && active.dataset.action) {
    focusInfo = {
      action: active.dataset.action,
      user: active.dataset.user,
      expense: active.dataset.expense,
      selectionStart: active.selectionStart,
      selectionEnd: active.selectionEnd,
    };
  }

  render();

  if (focusInfo) {
    let selector = `[data-action="${focusInfo.action}"]`;
    if (focusInfo.user !== undefined) selector += `[data-user="${focusInfo.user}"]`;
    if (focusInfo.expense !== undefined) selector += `[data-expense="${focusInfo.expense}"]`;
    const el = app.querySelector(selector);
    if (el) {
      el.focus();
      if (typeof focusInfo.selectionStart === 'number') {
        el.setSelectionRange(focusInfo.selectionStart, focusInfo.selectionEnd);
      }
    }
  }
}

// ---------- event handling ----------

app.addEventListener('input', e => {
  const target = e.target;
  const action = target.dataset.action;
  if (!action) return;

  const userIdx = Number(target.dataset.user);
  const expIdx = target.dataset.expense !== undefined ? Number(target.dataset.expense) : null;

  switch (action) {
    case 'set-name':
      state.users[userIdx].name = target.value;
      break;
    case 'set-salary':
      state.users[userIdx].salary = target.value;
      break;
    case 'set-expense-label':
      state.users[userIdx].expenses[expIdx].label = target.value;
      break;
    case 'set-expense-amount':
      state.users[userIdx].expenses[expIdx].amount = target.value;
      break;
    default:
      return;
  }

  saveState();
  rerenderPreservingFocus();
});

app.addEventListener('click', e => {
  const target = e.target.closest('[data-action]');
  if (!target) return;

  const action = target.dataset.action;
  const userIdx = target.dataset.user !== undefined ? Number(target.dataset.user) : null;
  const expIdx = target.dataset.expense !== undefined ? Number(target.dataset.expense) : null;

  switch (action) {
    case 'go-dashboard':
      state.screen = 'dashboard';
      break;
    case 'go-edit':
      state.screen = 'edit';
      break;
    case 'add-user':
      state.users.push({ name: `User ${state.users.length + 1}`, salary: '', expenses: [{ label: '', amount: '' }] });
      break;
    case 'remove-user':
      if (state.users.length > 2) state.users.splice(userIdx, 1);
      break;
    case 'add-expense':
      state.users[userIdx].expenses.push({ label: '', amount: '' });
      break;
    case 'remove-expense':
      state.users[userIdx].expenses.splice(expIdx, 1);
      break;
    default:
      return;
  }

  saveState();
  render();
});

render();
