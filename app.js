// Lógica Principal do Cantinho do Mel - Finanças Fofas do Casal
(function () {
  const CATEGORIES = {
    docinhos:    { label: 'Docinhos & Café', emoji: '🍫', color: '#EE789E' },
    mercado:     { label: 'Mercado & Feira', emoji: '🛒', color: '#F4A61D' },
    restaurante: { label: 'Lanche & Restaurante', emoji: '🍔', color: '#E2554F' },
    casa:        { label: 'Casa & Contas', emoji: '🏡', color: '#5B9EAD' },
    mimos:       { label: 'Mimos, Roupa & Beleza', emoji: '🌸', color: '#C589E8' },
    transporte:  { label: 'Transporte & Uber', emoji: '🚗', color: '#68A357' },
    saude:       { label: 'Saúde & Farmácia', emoji: '💊', color: '#4DB6AC' },
    lazer:       { label: 'Passeios & Lazer', emoji: '🎈', color: '#FF8A65' },
    outros:      { label: 'Presentes & Outros', emoji: '🎁', color: '#A1887F' }
  };

  const REASONS = {
    rotina:     { label: 'Rotina / Mercado', emoji: '🧺', color: '#F4A61D' },
    essencial:  { label: 'Necessidade da Casa', emoji: '🏡', color: '#5B9EAD' },
    mimo:       { label: 'Docinho / Mimo Feliz', emoji: '🍫', color: '#EE789E' },
    juntos:     { label: 'Momento Juntinhos', emoji: '💑', color: '#E2554F' },
    bemestar:   { label: 'Saúde & Cuidado', emoji: '🌷', color: '#68A357' },
    imprevisto: { label: 'Imprevisto / Urgência', emoji: '☔', color: '#9575CD' }
  };

  const PAYMENTS = ['Pix', 'Cartão de Crédito', 'Débito', 'Vale / VR', 'Dinheiro'];

  const MONTH_NAMES = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  // Estado da Interface
  const now = new Date();
  let selectedLoginRole = 'her';
  let activeTab = 'overview';
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth(); // 0..11
  let viewAllMonths = false;

  // Instâncias dos gráficos Chart.js
  let categoryChartInstance = null;
  let whyChartInstance = null;
  let wealthChartInstance = null;

  // Utilitários
  function uid(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function parseBRL(raw) {
    if (typeof raw === 'number') return isNaN(raw) ? 0 : raw;
    let s = String(raw || '').trim().replace(/[R$\s]/g, '');
    if (!s) return 0;
    if (s.includes(',')) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      s = s.replace(/\./g, '');
    }
    const n = parseFloat(s);
    return isNaN(n) ? 0 : Math.round(n * 100) / 100;
  }

  function formatBRL(value) {
    const num = Number(value || 0);
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function toLocalInputDateTime(dateObj = new Date()) {
    const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatDateTimeBR(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} às ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg, icon = '🍯') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<span>${icon}</span><span>${escapeHtml(msg)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.transition = 'all 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 3100);
  }

  function matchesSelectedPeriod(isoDateStr) {
    if (viewAllMonths) return true;
    if (!isoDateStr) return true;
    const d = new Date(isoDateStr);
    if (isNaN(d.getTime())) return true;
    return d.getFullYear() === viewYear && d.getMonth() === viewMonth;
  }

  function getPersonInfo(who) {
    const couple = window.HoneySync.data.couple || {};
    const herName = couple.herName || 'Luiza';
    const himName = couple.himName || 'Matheus';
    if (who === 'him') return { label: `${himName} 🐷`, badgeClass: 'badge-her' };
    if (who === 'both') return { label: 'Nós dois 💑', badgeClass: 'badge-both' };
    return { label: `${herName} 🍯`, badgeClass: 'badge-him' };
  }

  // ============ INICIALIZAÇÃO DE ILUSTRAÇÕES E EVENTOS ============
  function initStaticArtAndFilters() {
    document.getElementById('login-bear-art').innerHTML = window.PoohArt.bearWithHoney;
    document.getElementById('banner-bear-art').innerHTML = window.PoohArt.bearWithHoney;
    document.getElementById('login-avatar-her').innerHTML = window.PoohArt.avatarHer;
    document.getElementById('login-avatar-him').innerHTML = window.PoohArt.avatarHim;
    document.getElementById('goals-balloon-art').innerHTML = window.PoohArt.redBalloon;

    // Preenche selects de filtro na aba de gastos
    const catSelect = document.getElementById('filter-category');
    Object.entries(CATEGORIES).forEach(([key, cfg]) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = `${cfg.emoji} ${cfg.label}`;
      catSelect.appendChild(opt);
    });

    const whySelect = document.getElementById('filter-why');
    Object.entries(REASONS).forEach(([key, cfg]) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = `${cfg.emoji} ${cfg.label}`;
      whySelect.appendChild(opt);
    });
  }

  // ============ TELA DE LOGIN ============
  function setupLoginEvents() {
    const pickHer = document.getElementById('pick-her');
    const pickHim = document.getElementById('pick-him');
    const usernameInput = document.getElementById('login-username');
    const passwordInput = document.getElementById('login-password');

    pickHer.addEventListener('click', () => {
      selectedLoginRole = 'her';
      pickHer.classList.add('selected');
      pickHim.classList.remove('selected');
      const herName = (window.HoneySync.data.couple && window.HoneySync.data.couple.herName) || 'Luiza';
      usernameInput.value = herName;
      passwordInput.focus();
    });

    pickHim.addEventListener('click', () => {
      selectedLoginRole = 'him';
      pickHim.classList.add('selected');
      pickHer.classList.remove('selected');
      const himName = (window.HoneySync.data.couple && window.HoneySync.data.couple.himName) || 'Matheus';
      usernameInput.value = himName;
      passwordInput.focus();
    });

    usernameInput.addEventListener('input', () => {
      const val = usernameInput.value.trim().toLowerCase();
      if (val === 'matheus') {
        selectedLoginRole = 'him';
        pickHim.classList.add('selected');
        pickHer.classList.remove('selected');
      } else if (val === 'luiza') {
        selectedLoginRole = 'her';
        pickHer.classList.add('selected');
        pickHim.classList.remove('selected');
      }
    });

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('login-error');
      const btn = document.getElementById('login-submit-btn');
      errBox.classList.add('hidden');

      const username = usernameInput.value;
      const password = passwordInput.value;
      const remember = document.getElementById('login-remember').checked;
      const potCode = document.getElementById('login-pot-code').value;

      btn.disabled = true;
      btn.textContent = 'Abrindo o potinho... 🍯';

      try {
        const session = await window.HoneySync.login({
          username,
          password,
          remember,
          potCode
        });
        passwordInput.value = '';
        const welcomeName = session.role === 'him' ? 'Matheus 🐷' : 'Luiza 🍯';
        showToast(`Bem-vindo(a), ${welcomeName}!`, '🍯');
      } catch (err) {
        errBox.textContent = err.message || 'Não foi possível entrar.';
        errBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Entrar no Nosso Cantinho 🍯';
      }
    });
  }

  // ============ NAVEGAÇÃO E MÊS ============
  function switchTab(tabId) {
    activeTab = tabId;
    document.querySelectorAll('.tab-panel').forEach(panel => {
      panel.classList.toggle('hidden', panel.id !== `tab-${tabId}`);
    });
    document.querySelectorAll('.tab-btn, .mob-nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    // Esconde seletor de mês nas abas atemporais (Metas / Configurações)
    const monthBox = document.getElementById('month-switcher-box');
    monthBox.style.visibility = (tabId === 'goals' || tabId === 'settings') ? 'hidden' : 'visible';
    renderAll();
  }

  function setupNavigationEvents() {
    document.querySelectorAll('.tab-btn, .mob-nav-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('prev-month-btn').addEventListener('click', () => {
      viewAllMonths = false;
      viewMonth--;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      renderAll();
    });

    document.getElementById('next-month-btn').addEventListener('click', () => {
      viewAllMonths = false;
      viewMonth++;
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      renderAll();
    });

    document.getElementById('toggle-all-months-btn').addEventListener('click', () => {
      viewAllMonths = !viewAllMonths;
      renderAll();
    });

    document.getElementById('see-all-expenses-btn').addEventListener('click', () => switchTab('expenses'));
    document.getElementById('see-wealth-btn').addEventListener('click', () => switchTab('wealth'));
    document.getElementById('sync-status-btn').addEventListener('click', () => switchTab('settings'));

    // Troca rápida de perfil no topo
    document.getElementById('active-user-btn').addEventListener('click', () => {
      openProfileQuickMenu();
    });

    // Botões de adicionar gasto
    document.getElementById('banner-add-expense-btn').addEventListener('click', () => openExpenseModal());
    document.getElementById('expenses-add-btn').addEventListener('click', () => openExpenseModal());
    document.getElementById('fab-add-expense').addEventListener('click', () => openExpenseModal());

    // Chips rápidos (Chocolate, Mercado, Padaria...)
    document.querySelectorAll('.preset-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const [title, category, why] = chip.dataset.preset.split('|');
        openExpenseModal({ title, category, why });
      });
    });

    // Filtros de gastos
    ['filter-search', 'filter-category', 'filter-why', 'filter-who'].forEach(id => {
      document.getElementById(id).addEventListener('input', () => renderExpensesTab());
      document.getElementById(id).addEventListener('change', () => renderExpensesTab());
    });

    // Renda, Fixa, Variável e Metas
    document.getElementById('add-income-btn').addEventListener('click', () => openIncomeModal());
    document.getElementById('add-fixed-btn').addEventListener('click', () => openFixedModal());
    document.getElementById('add-variable-btn').addEventListener('click', () => openVariableModal());
    document.getElementById('add-goal-btn').addEventListener('click', () => openGoalModal());

    // Configurações e Nuvem
    setupSettingsAndCloudEvents();
  }

  // ============ SISTEMA DE MODAIS ============
  function openModal(html) {
    const backdrop = document.getElementById('modal-backdrop');
    const content = document.getElementById('modal-content');
    content.innerHTML = html;
    backdrop.classList.remove('hidden');

    const closeBtn = content.querySelector('[data-close-modal]');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);
  }

  function closeModal() {
    document.getElementById('modal-backdrop').classList.add('hidden');
    document.getElementById('modal-content').innerHTML = '';
  }

  document.getElementById('modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  // Menu rápido do perfil logado
  function openProfileQuickMenu() {
    const state = window.HoneySync.getState();
    const couple = state.data.couple || {};
    const currentRole = (state.session && state.session.role) || 'her';
    const currentName = currentRole === 'her' ? (couple.herName || 'Luiza') : (couple.himName || 'Matheus');
    const currentAvatar = currentRole === 'her' ? window.PoohArt.avatarHer : window.PoohArt.avatarHim;
    const currentTag = currentRole === 'her' ? 'Ursinho Pooh 🍯' : 'Leitão 🐷';

    openModal(`
      <div class="modal-header">
        <h3 class="card-title"><span>🍯</span><span>Perfil Conectado</span></h3>
        <button type="button" class="icon-btn" data-close-modal>✕</button>
      </div>
      <div style="display:flex;align-items:center;gap:14px;background:var(--bg-honey-soft);padding:14px 16px;border-radius:18px;margin-bottom:16px;">
        <div style="width:56px;height:56px;flex-shrink:0;">${currentAvatar}</div>
        <div>
          <div style="font-family:'Fredoka',sans-serif;font-size:1.2rem;font-weight:600;">${escapeHtml(currentName)}</div>
          <div style="font-size:0.84rem;color:var(--cocoa-700);font-weight:700;">${currentTag}</div>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-soft btn-sm" id="modal-goto-settings">⚙️ Nuvem & Configurações</button>
        <button type="button" class="btn btn-primary btn-sm" id="modal-logout-btn">🔄 Trocar Login / Sair</button>
      </div>
    `);

    document.getElementById('modal-goto-settings').addEventListener('click', () => {
      closeModal();
      switchTab('settings');
    });

    document.getElementById('modal-logout-btn').addEventListener('click', () => {
      closeModal();
      window.HoneySync.logout();
    });
  }

  // ============ MODAL 1: LANÇAR / EDITAR GASTO ============
  function openExpenseModal(prefill = {}) {
    const state = window.HoneySync.getState();
    const couple = state.data.couple || {};
    const isEdit = Boolean(prefill.id);

    let chosenCat = prefill.category || 'docinhos';
    let chosenWhy = prefill.why || 'mimo';
    let chosenWho = prefill.who || ((state.session && state.session.role) || 'her');

    const catButtonsHtml = Object.entries(CATEGORIES).map(([key, cfg]) => `
      <button type="button" class="choice-pill ${chosenCat === key ? 'active' : ''}" data-cat="${key}">
        ${cfg.emoji} ${cfg.label}
      </button>
    `).join('');

    const whyButtonsHtml = Object.entries(REASONS).map(([key, cfg]) => `
      <button type="button" class="choice-pill ${chosenWhy === key ? 'active' : ''}" data-why="${key}">
        ${cfg.emoji} ${cfg.label}
      </button>
    `).join('');

    const paymentOptionsHtml = PAYMENTS.map(p => `
      <option value="${p}" ${prefill.payment === p ? 'selected' : ''}>${p}</option>
    `).join('');

    openModal(`
      <div class="modal-header">
        <h3 class="card-title">${isEdit ? '✏️ Editar Gastinho' : '🍫 Anotar Novo Gastinho'}</h3>
        <button type="button" class="icon-btn" data-close-modal>✕</button>
      </div>
      <form id="expense-modal-form">
        <div style="display:grid;grid-template-columns:1.25fr 0.75fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">O que comprou? 🛍️</label>
            <input type="text" id="exp-title" class="form-input" placeholder="Ex: Chocolate, Mercado..." value="${escapeHtml(prefill.title || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Valor (R$) 💰</label>
            <input type="text" inputmode="decimal" id="exp-amount" class="form-input" placeholder="Ex: 12,90" value="${prefill.amount ? String(prefill.amount).replace('.', ',') : ''}" required />
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Com o quê foi? (Categoria)</label>
          <div class="category-pills" id="exp-cat-pills">${catButtonsHtml}</div>
        </div>

        <div class="form-group">
          <label class="form-label">Por que compramos? 💭</label>
          <div class="why-pills" id="exp-why-pills">${whyButtonsHtml}</div>
        </div>

        <div class="form-group">
          <label class="form-label">Quem comprou?</label>
          <div class="who-toggle" id="exp-who-toggle">
            <button type="button" class="who-btn ${chosenWho === 'her' ? 'active' : ''}" data-who="her">${escapeHtml(couple.herName || 'Luiza')} 🍯</button>
            <button type="button" class="who-btn ${chosenWho === 'him' ? 'active' : ''}" data-who="him">${escapeHtml(couple.himName || 'Matheus')} 🐷</button>
            <button type="button" class="who-btn ${chosenWho === 'both' ? 'active' : ''}" data-who="both">Juntos 💑</button>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Dia e Hora exata 🕰️</label>
            <input type="datetime-local" id="exp-datetime" class="form-input" value="${toLocalInputDateTime(prefill.dateTime ? new Date(prefill.dateTime) : new Date())}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Pagamento 💳</label>
            <select id="exp-payment" class="form-select">${paymentOptionsHtml}</select>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Observação fofa (opcional)</label>
          <input type="text" id="exp-note" class="form-input" placeholder="Ex: Estava com vontade depois do almoço 😋" value="${escapeHtml(prefill.note || '')}" />
        </div>

        <button type="submit" class="btn btn-primary btn-block">
          ${isEdit ? 'Salvar Alterações 🍯' : 'Guardar no Diário 🍯'}
        </button>
      </form>
    `);

    // Interações dos seletores
    document.querySelectorAll('#exp-cat-pills .choice-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenCat = btn.dataset.cat;
        document.querySelectorAll('#exp-cat-pills .choice-pill').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.querySelectorAll('#exp-why-pills .choice-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenWhy = btn.dataset.why;
        document.querySelectorAll('#exp-why-pills .choice-pill').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.querySelectorAll('#exp-who-toggle .who-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenWho = btn.dataset.who;
        document.querySelectorAll('#exp-who-toggle .who-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    // Foco automático no valor se já veio com título de chip rápido
    setTimeout(() => {
      const targetInput = prefill.title && !isEdit
        ? document.getElementById('exp-amount')
        : document.getElementById('exp-title');
      if (targetInput) targetInput.focus();
    }, 60);

    document.getElementById('expense-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseBRL(document.getElementById('exp-amount').value);
      if (amount <= 0) {
        showToast('Coloque um valor maior que zero 😊', '⚠️');
        return;
      }
      const title = document.getElementById('exp-title').value.trim();
      const dtVal = document.getElementById('exp-datetime').value;
      const isoDate = dtVal ? new Date(dtVal).toISOString() : new Date().toISOString();
      const payment = document.getElementById('exp-payment').value;
      const note = document.getElementById('exp-note').value.trim();

      window.HoneySync.mutate(d => {
        const entry = {
          id: isEdit ? prefill.id : uid('exp'),
          title,
          amount,
          category: chosenCat,
          why: chosenWhy,
          who: chosenWho,
          dateTime: isoDate,
          payment,
          note,
          updatedAt: Date.now()
        };
        if (isEdit) {
          d.expenses = d.expenses.map(x => x.id === prefill.id ? entry : x);
        } else {
          d.expenses.unshift(entry);
        }
        d.expenses.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));
      });

      closeModal();
      showToast(isEdit ? 'Gastinho atualizado!' : 'Gastinho anotado com dia e hora!', '🍫');
    });
  }

  // ============ MODAL 2: ADICIONAR RENDA ============
  function openIncomeModal(prefill = {}) {
    const state = window.HoneySync.getState();
    const couple = state.data.couple || {};
    const isEdit = Boolean(prefill.id);
    let chosenWho = prefill.who || ((state.session && state.session.role) || 'her');

    openModal(`
      <div class="modal-header">
        <h3 class="card-title">${isEdit ? '✏️ Editar Renda' : '🌼 Adicionar Renda do Casal'}</h3>
        <button type="button" class="icon-btn" data-close-modal>✕</button>
      </div>
      <form id="income-modal-form">
        <div class="form-group">
          <label class="form-label">Descrição da entrada</label>
          <input type="text" id="inc-title" class="form-input" placeholder="Ex: Salário do mês, Hora extra, Bônus..." value="${escapeHtml(prefill.title || '')}" required />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Valor (R$)</label>
            <input type="text" inputmode="decimal" id="inc-amount" class="form-input" placeholder="Ex: 4.500,00" value="${prefill.amount ? String(prefill.amount).replace('.', ',') : ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Data e Hora</label>
            <input type="datetime-local" id="inc-datetime" class="form-input" value="${toLocalInputDateTime(prefill.dateTime ? new Date(prefill.dateTime) : new Date())}" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">De quem é essa entrada?</label>
          <div class="who-toggle" id="inc-who-toggle">
            <button type="button" class="who-btn ${chosenWho === 'her' ? 'active' : ''}" data-who="her">${escapeHtml(couple.herName || 'Luiza')} 🍯</button>
            <button type="button" class="who-btn ${chosenWho === 'him' ? 'active' : ''}" data-who="him">${escapeHtml(couple.himName || 'Matheus')} 🐷</button>
            <button type="button" class="who-btn ${chosenWho === 'both' ? 'active' : ''}" data-who="both">Casal 💑</button>
          </div>
        </div>
        <button type="submit" class="btn btn-honey btn-block">Salvar Renda 🌼</button>
      </form>
    `);

    document.querySelectorAll('#inc-who-toggle .who-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenWho = btn.dataset.who;
        document.querySelectorAll('#inc-who-toggle .who-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('income-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseBRL(document.getElementById('inc-amount').value);
      if (amount <= 0) return showToast('Informe um valor válido!', '⚠️');
      const title = document.getElementById('inc-title').value.trim();
      const dtVal = document.getElementById('inc-datetime').value;
      const isoDate = dtVal ? new Date(dtVal).toISOString() : new Date().toISOString();

      window.HoneySync.mutate(d => {
        const item = {
          id: isEdit ? prefill.id : uid('inc'),
          title,
          amount,
          who: chosenWho,
          dateTime: isoDate,
          updatedAt: Date.now()
        };
        if (isEdit) {
          d.incomes = d.incomes.map(x => x.id === prefill.id ? item : x);
        } else {
          d.incomes.unshift(item);
        }
      });
      closeModal();
      showToast('Renda adicionada ao nosso bosque!', '🌼');
    });
  }

  // ============ MODAL 3: RENDA FIXA ============
  function openFixedModal(prefill = {}) {
    const state = window.HoneySync.getState();
    const couple = state.data.couple || {};
    const isEdit = Boolean(prefill.id);
    let chosenWho = prefill.who || 'both';

    openModal(`
      <div class="modal-header">
        <h3 class="card-title">${isEdit ? '✏️ Atualizar Renda Fixa' : '🛡️ Novo Pote de Renda Fixa'}</h3>
        <button type="button" class="icon-btn" data-close-modal>✕</button>
      </div>
      <form id="fixed-modal-form">
        <div class="form-group">
          <label class="form-label">Nome do investimento</label>
          <input type="text" id="fix-title" class="form-input" placeholder="Ex: Reserva Caixinha Nubank, Tesouro Selic, CDB..." value="${escapeHtml(prefill.title || '')}" required />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Saldo atual guardado (R$)</label>
            <input type="text" inputmode="decimal" id="fix-amount" class="form-input" placeholder="Ex: 5.000,00" value="${prefill.amount ? String(prefill.amount).replace('.', ',') : ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Rendimento / Banco</label>
            <input type="text" id="fix-rate" class="form-input" placeholder="Ex: 100% CDI • Nubank" value="${escapeHtml(prefill.rate || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">De quem é este potinho?</label>
          <div class="who-toggle" id="fix-who-toggle">
            <button type="button" class="who-btn ${chosenWho === 'both' ? 'active' : ''}" data-who="both">Casal 💑</button>
            <button type="button" class="who-btn ${chosenWho === 'her' ? 'active' : ''}" data-who="her">${escapeHtml(couple.herName || 'Luiza')} 🍯</button>
            <button type="button" class="who-btn ${chosenWho === 'him' ? 'active' : ''}" data-who="him">${escapeHtml(couple.himName || 'Matheus')} 🐷</button>
          </div>
        </div>
        <button type="submit" class="btn btn-honey btn-block">Guardar na Renda Fixa 🛡️</button>
      </form>
    `);

    document.querySelectorAll('#fix-who-toggle .who-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenWho = btn.dataset.who;
        document.querySelectorAll('#fix-who-toggle .who-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('fixed-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = parseBRL(document.getElementById('fix-amount').value);
      if (amount < 0) return;
      const title = document.getElementById('fix-title').value.trim();
      const rate = document.getElementById('fix-rate').value.trim();

      window.HoneySync.mutate(d => {
        const item = {
          id: isEdit ? prefill.id : uid('fix'),
          title,
          amount,
          rate,
          who: chosenWho,
          dateTime: new Date().toISOString(),
          updatedAt: Date.now()
        };
        if (isEdit) {
          d.fixedInvestments = d.fixedInvestments.map(x => x.id === prefill.id ? item : x);
        } else {
          d.fixedInvestments.unshift(item);
        }
      });
      closeModal();
      showToast('Pote de Renda Fixa salvo!', '🛡️');
    });
  }

  // ============ MODAL 4: RENDA VARIÁVEL ============
  function openVariableModal(prefill = {}) {
    const state = window.HoneySync.getState();
    const couple = state.data.couple || {};
    const isEdit = Boolean(prefill.id);
    let chosenWho = prefill.who || 'both';

    openModal(`
      <div class="modal-header">
        <h3 class="card-title">${isEdit ? '✏️ Atualizar Renda Variável' : '🌱 Novo Ativo de Renda Variável'}</h3>
        <button type="button" class="icon-btn" data-close-modal>✕</button>
      </div>
      <form id="var-modal-form">
        <div style="display:grid;grid-template-columns:1.3fr 0.7fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Ativo / Nome (ex: MXRF11, Itaú, IVVB11)</label>
            <input type="text" id="var-title" class="form-input" placeholder="Ex: FII MXRF11" value="${escapeHtml(prefill.title || '')}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Tipo</label>
            <select id="var-type" class="form-select">
              <option value="FIIs" ${prefill.assetType === 'FIIs' ? 'selected' : ''}>🏢 FIIs</option>
              <option value="Ações" ${prefill.assetType === 'Ações' ? 'selected' : ''}>📈 Ações</option>
              <option value="ETFs" ${prefill.assetType === 'ETFs' ? 'selected' : ''}>🌎 ETFs</option>
              <option value="Cripto" ${prefill.assetType === 'Cripto' ? 'selected' : ''}>🪙 Cripto</option>
              <option value="Outros" ${prefill.assetType === 'Outros' ? 'selected' : ''}>✨ Outros</option>
            </select>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Quanto colocamos (R$)</label>
            <input type="text" inputmode="decimal" id="var-invested" class="form-input" placeholder="Ex: 1.000,00" value="${prefill.investedAmount ? String(prefill.investedAmount).replace('.', ',') : ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Valor atual hoje (R$)</label>
            <input type="text" inputmode="decimal" id="var-current" class="form-input" placeholder="Ex: 1.085,00" value="${prefill.amount ? String(prefill.amount).replace('.', ',') : ''}" required />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">De quem é?</label>
          <div class="who-toggle" id="var-who-toggle">
            <button type="button" class="who-btn ${chosenWho === 'both' ? 'active' : ''}" data-who="both">Casal 💑</button>
            <button type="button" class="who-btn ${chosenWho === 'her' ? 'active' : ''}" data-who="her">${escapeHtml(couple.herName || 'Luiza')} 🍯</button>
            <button type="button" class="who-btn ${chosenWho === 'him' ? 'active' : ''}" data-who="him">${escapeHtml(couple.himName || 'Matheus')} 🐷</button>
          </div>
        </div>
        <button type="submit" class="btn btn-honey btn-block">Salvar na Renda Variável 🌱</button>
      </form>
    `);

    document.querySelectorAll('#var-who-toggle .who-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenWho = btn.dataset.who;
        document.querySelectorAll('#var-who-toggle .who-btn').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('var-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const investedAmount = parseBRL(document.getElementById('var-invested').value);
      const amount = parseBRL(document.getElementById('var-current').value);
      const title = document.getElementById('var-title').value.trim();
      const assetType = document.getElementById('var-type').value;

      window.HoneySync.mutate(d => {
        const item = {
          id: isEdit ? prefill.id : uid('var'),
          title,
          assetType,
          investedAmount,
          amount,
          who: chosenWho,
          dateTime: new Date().toISOString(),
          updatedAt: Date.now()
        };
        if (isEdit) {
          d.variableInvestments = d.variableInvestments.map(x => x.id === prefill.id ? item : x);
        } else {
          d.variableInvestments.unshift(item);
        }
      });
      closeModal();
      showToast('Ativo de Renda Variável salvo!', '🌱');
    });
  }

  // ============ MODAL 5: METAS & SONHOS DO CASAL ============
  function openGoalModal(prefill = {}) {
    const isEdit = Boolean(prefill.id);
    const icons = ['🏡', '✈️', '🛋️', '📺', '🚗', '💍', '🍼', '🍽️', '💻', '🎁', '🧸', '🍯'];
    let chosenEmoji = prefill.emoji || '🌟';

    openModal(`
      <div class="modal-header">
        <h3 class="card-title">${isEdit ? '✏️ Editar Meta' : '🌟 Novo Sonho / Compra do Casal'}</h3>
        <button type="button" class="icon-btn" data-close-modal>✕</button>
      </div>
      <form id="goal-modal-form">
        <div class="form-group">
          <label class="form-label">O que estamos pensando em comprar / fazer?</label>
          <input type="text" id="goal-title" class="form-input" placeholder="Ex: Geladeira Nova, Viagem Romântica, Sofá Fofinho..." value="${escapeHtml(prefill.title || '')}" required />
        </div>

        <div class="form-group">
          <label class="form-label">Escolha um ícone fofo</label>
          <div style="display:flex;gap:6px;flex-wrap:wrap;" id="goal-emoji-picker">
            ${icons.map(ic => `
              <button type="button" class="choice-pill ${chosenEmoji === ic ? 'active' : ''}" data-emoji="${ic}" style="font-size:1.2rem;padding:6px 10px;">${ic}</button>
            `).join('')}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Quanto vai custar? (R$)</label>
            <input type="text" inputmode="decimal" id="goal-target" class="form-input" placeholder="Ex: 3.200,00" value="${prefill.targetAmount ? String(prefill.targetAmount).replace('.', ',') : ''}" required />
          </div>
          <div class="form-group">
            <label class="form-label">Quanto já guardamos? (R$)</label>
            <input type="text" inputmode="decimal" id="goal-saved" class="form-input" placeholder="Ex: 500,00" value="${prefill.savedAmount !== undefined ? String(prefill.savedAmount).replace('.', ',') : '0'}" />
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Prioridade</label>
            <select id="goal-priority" class="form-select">
              <option value="Sonho Principal 💖" ${prefill.priority === 'Sonho Principal 💖' ? 'selected' : ''}>Sonho Principal 💖</option>
              <option value="Em breve ✨" ${prefill.priority === 'Em breve ✨' ? 'selected' : ''}>Em breve ✨</option>
              <option value="Ideia futura 🌸" ${prefill.priority === 'Ideia futura 🌸' ? 'selected' : ''}>Ideia futura 🌸</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Lembrete / Motivo</label>
            <input type="text" id="goal-note" class="form-input" placeholder="Ex: Pra nossa sala ficar linda!" value="${escapeHtml(prefill.note || '')}" />
          </div>
        </div>

        <button type="submit" class="btn btn-pink btn-block">Guardar na Lista de Sonhos 💖</button>
      </form>
    `);

    document.querySelectorAll('#goal-emoji-picker .choice-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        chosenEmoji = btn.dataset.emoji;
        document.querySelectorAll('#goal-emoji-picker .choice-pill').forEach(b => b.classList.toggle('active', b === btn));
      });
    });

    document.getElementById('goal-modal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const targetAmount = parseBRL(document.getElementById('goal-target').value);
      if (targetAmount <= 0) return showToast('Coloque o valor estimado da meta!', '⚠️');
      const savedAmount = parseBRL(document.getElementById('goal-saved').value);
      const title = document.getElementById('goal-title').value.trim();
      const priority = document.getElementById('goal-priority').value;
      const note = document.getElementById('goal-note').value.trim();

      window.HoneySync.mutate(d => {
        const item = {
          id: isEdit ? prefill.id : uid('goal'),
          title,
          emoji: chosenEmoji,
          targetAmount,
          savedAmount,
          priority,
          note,
          completed: savedAmount >= targetAmount ? true : Boolean(prefill.completed),
          createdAt: prefill.createdAt || new Date().toISOString(),
          updatedAt: Date.now()
        };
        if (isEdit) {
          d.goals = d.goals.map(x => x.id === prefill.id ? item : x);
        } else {
          d.goals.unshift(item);
        }
      });
      closeModal();
      showToast('Sonho salvo com carinho!', '🌟');
    });
  }

  // Modal rápido de colocar dinheiro numa meta
  function openDepositGoalModal(goal) {
    openModal(`
      <div class="modal-header">
        <h3 class="card-title"><span>🍯</span><span>Guardar Mel: ${escapeHtml(goal.title)}</span></h3>
        <button type="button" class="icon-btn" data-close-modal>✕</button>
      </div>
      <p style="font-size:0.9rem;color:var(--cocoa-700);margin-bottom:14px;">
        Já temos <strong>${formatBRL(goal.savedAmount)}</strong> de <strong>${formatBRL(goal.targetAmount)}</strong>! Quanto vamos somar hoje?
      </p>
      <form id="deposit-goal-form">
        <div class="form-group">
          <label class="form-label">Valor para somar no potinho (R$)</label>
          <input type="text" inputmode="decimal" id="deposit-goal-val" class="form-input" placeholder="Ex: 150,00" required />
        </div>
        <button type="submit" class="btn btn-honey btn-block">Somar no Potinho 🍯</button>
      </form>
    `);

    setTimeout(() => document.getElementById('deposit-goal-val')?.focus(), 60);

    document.getElementById('deposit-goal-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const add = parseBRL(document.getElementById('deposit-goal-val').value);
      if (add <= 0) return;

      window.HoneySync.mutate(d => {
        d.goals = d.goals.map(g => {
          if (g.id !== goal.id) return g;
          const nextSaved = Math.round(((g.savedAmount || 0) + add) * 100) / 100;
          return {
            ...g,
            savedAmount: nextSaved,
            completed: nextSaved >= g.targetAmount,
            updatedAt: Date.now()
          };
        });
      });
      closeModal();
      showToast('Mais mel guardado para o sonho de vocês!', '🎉');
    });
  }

  // ============ CONFIGURAÇÕES E NUVEM ============
  function setupSettingsAndCloudEvents() {
    document.getElementById('couple-settings-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const coupleTitle = document.getElementById('set-couple-title').value;
      const herName = document.getElementById('set-her-name').value;
      const himName = document.getElementById('set-him-name').value;
      const newHerPassword = document.getElementById('set-her-password').value;
      const newHimPassword = document.getElementById('set-him-password').value;

      await window.HoneySync.updateCoupleSettings({ coupleTitle, herName, himName, newHerPassword, newHimPassword });
      document.getElementById('set-her-password').value = '';
      document.getElementById('set-him-password').value = '';
      showToast('Perfis salvos com carinho!', '💑');
    });

    document.getElementById('create-gist-cloud-btn').addEventListener('click', async () => {
      const token = document.getElementById('github-token-input').value;
      const btn = document.getElementById('create-gist-cloud-btn');
      btn.disabled = true;
      btn.textContent = 'Criando cofre...';
      try {
        await window.HoneySync.createNewGistCloud(token);
        document.getElementById('github-token-input').value = '';
        showToast('Nuvem ativada! Agora envie o Link Mágico no WhatsApp 💕', '☁️');
      } catch (err) {
        showToast(err.message || 'Erro ao criar nuvem', '⚠️');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Criar Pote na Nuvem ☁️';
      }
    });

    document.getElementById('connect-pot-btn').addEventListener('click', async () => {
      const code = document.getElementById('settings-pot-input').value;
      try {
        await window.HoneySync.connectWithPotCode(code);
        document.getElementById('settings-pot-input').value = '';
        showToast('Aparelho conectado ao Pote na Nuvem!', '☁️');
      } catch (err) {
        showToast(err.message, '⚠️');
      }
    });

    document.getElementById('connect-firebase-btn').addEventListener('click', async () => {
      const url = document.getElementById('firebase-url-input').value;
      try {
        await window.HoneySync.connectFirebaseUrl(url);
        document.getElementById('firebase-url-input').value = '';
        showToast('Conectado ao Firebase com sucesso!', '🔥');
      } catch (err) {
        showToast(err.message, '⚠️');
      }
    });

    document.getElementById('copy-magic-link-btn').addEventListener('click', () => {
      const link = window.HoneySync.getMagicLink();
      navigator.clipboard.writeText(link).then(() => showToast('Link Mágico copiado! Envie para o seu amor 💕', '🔗'));
    });

    document.getElementById('share-whatsapp-btn').addEventListener('click', () => {
      const link = window.HoneySync.getMagicLink();
      const msg = `Oi amor! 🍯🐻 Criei o nosso Cantinho do Mel pra gente cuidar das nossas finanças e sonhos juntos! Toque nesse link mágico pra conectar o seu celular:\n\n${link}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
    });

    document.getElementById('copy-pot-code-btn').addEventListener('click', () => {
      const code = window.HoneySync.getInviteCode();
      navigator.clipboard.writeText(code).then(() => showToast('Código do Pote copiado!', '📋'));
    });

    document.getElementById('force-sync-btn').addEventListener('click', () => {
      window.HoneySync.syncNow();
      showToast('Sincronizando com a nuvem...', '🔄');
    });

    document.getElementById('disconnect-cloud-btn').addEventListener('click', () => {
      if (confirm('Deseja desconectar a sincronização em nuvem apenas deste aparelho? Os dados salvos permanecem seguros.')) {
        window.HoneySync.saveCloudConfig(null);
        showToast('Nuvem desconectada deste aparelho.', '📱');
      }
    });

    // Exportar CSV
    document.getElementById('export-csv-btn').addEventListener('click', () => {
      const exps = window.HoneySync.data.expenses || [];
      const rows = [['Data e Hora', 'Item', 'Categoria', 'Por que', 'Quem', 'Pagamento', 'Valor (R$)', 'Observacao']];
      exps.forEach(e => {
        rows.push([
          formatDateTimeBR(e.dateTime),
          `"${(e.title || '').replace(/"/g, '""')}"`,
          (CATEGORIES[e.category] && CATEGORIES[e.category].label) || e.category,
          (REASONS[e.why] && REASONS[e.why].label) || e.why,
          getPersonInfo(e.who).label,
          e.payment || '',
          String(e.amount || 0).replace('.', ','),
          `"${(e.note || '').replace(/"/g, '""')}"`
        ]);
      });
      const csv = '\uFEFF' + rows.map(r => r.join(';')).join('\n');
      downloadBlob(csv, 'gastos-cantinho-do-mel.csv', 'text/csv;charset=utf-8;');
      showToast('Planilha baixada com sucesso!', '📊');
    });

    // Exportar JSON
    document.getElementById('export-json-btn').addEventListener('click', () => {
      const json = window.HoneySync.exportJson();
      downloadBlob(json, 'backup-cantinho-do-mel.json', 'application/json');
      showToast('Backup salvo!', '💾');
    });

    // Importar JSON
    document.getElementById('import-json-file').addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          window.HoneySync.importJson(reader.result);
          showToast('Backup restaurado e mesclado com carinho!', '🎉');
        } catch (err) {
          showToast('Arquivo inválido!', '⚠️');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
      window.HoneySync.logout();
    });
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ============ RENDERIZAÇÃO COMPLETA ============
  function renderAll() {
    const state = window.HoneySync.getState();
    const { data, session, cloud, syncStatus } = state;
    const couple = data.couple || {};
    const herName = couple.herName || 'Luiza';
    const himName = couple.himName || 'Matheus';
    const coupleTitle = couple.coupleTitle || 'Nosso Cantinho do Mel';

    // Atualiza tela de login
    document.getElementById('login-couple-title').textContent = coupleTitle;
    document.getElementById('login-name-her').textContent = herName;
    document.getElementById('login-name-him').textContent = himName;
    document.getElementById('login-cloud-banner').classList.toggle('hidden', !cloud);
    document.getElementById('login-device-details').classList.toggle('hidden', Boolean(cloud));

    // Verifica se está logado
    if (!session) {
      document.getElementById('login-screen').classList.remove('hidden');
      document.getElementById('app-shell').classList.add('hidden');
      return;
    }

    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');

    // Cabeçalho
    document.getElementById('header-couple-title').textContent = coupleTitle;
    const isHer = session.role !== 'him';
    const activeName = isHer ? herName : himName;
    document.getElementById('header-user-name').textContent = activeName;
    document.getElementById('header-user-avatar').innerHTML = isHer ? window.PoohArt.avatarHer : window.PoohArt.avatarHim;
    document.getElementById('header-greeting').textContent = isHer
      ? `Oi, ${herName} 🍯! Que o seu dia seja doce como mel!`
      : `Oi, ${himName} 🐷! Cuidando do nosso bosque com carinho!`;

    // Nomes nos filtros
    document.getElementById('filter-who-her').textContent = `Só ${herName} 🍯`;
    document.getElementById('filter-who-him').textContent = `Só ${himName} 🐷`;

    // Status de Sincronização
    const syncBtn = document.getElementById('sync-status-btn');
    const syncDot = document.getElementById('sync-status-dot');
    const syncText = document.getElementById('sync-status-text');
    syncBtn.className = 'sync-pill';
    if (!cloud) {
      syncDot.textContent = '📱';
      syncText.textContent = 'Local • Ativar Nuvem';
    } else if (syncStatus === 'syncing') {
      syncBtn.classList.add('syncing');
      syncDot.textContent = '🔄';
      syncText.textContent = 'Sincronizando...';
    } else if (syncStatus === 'error') {
      syncBtn.classList.add('error');
      syncDot.textContent = '⚠️';
      syncText.textContent = 'Erro na Nuvem';
    } else if (syncStatus === 'offline') {
      syncDot.textContent = '🌙';
      syncText.textContent = 'Offline (salvo no celular)';
    } else {
      syncBtn.classList.add('synced');
      syncDot.textContent = '☁️';
      syncText.textContent = 'Nuvem Sincronizada';
    }

    // Rótulo do mês
    document.getElementById('current-month-label').textContent = viewAllMonths
      ? 'Todos os Meses'
      : `${MONTH_NAMES[viewMonth]} ${viewYear}`;
    document.getElementById('toggle-all-months-btn').textContent = viewAllMonths
      ? 'Ver Mês Atual'
      : 'Ver Tudo';

    // Renderiza a aba ativa
    renderOverviewTab();
    if (activeTab === 'expenses') renderExpensesTab();
    if (activeTab === 'wealth') renderWealthTab();
    if (activeTab === 'goals') renderGoalsTab();
    if (activeTab === 'settings') renderSettingsTab();
  }

  // ============ ABA 1: VISÃO GERAL & GRÁFICOS ============
  function renderOverviewTab() {
    const data = window.HoneySync.data;
    const periodExpenses = (data.expenses || []).filter(e => matchesSelectedPeriod(e.dateTime));
    const periodIncomes = (data.incomes || []).filter(i => matchesSelectedPeriod(i.dateTime));

    const totalIncome = periodIncomes.reduce((acc, x) => acc + Number(x.amount || 0), 0);
    const totalExpense = periodExpenses.reduce((acc, x) => acc + Number(x.amount || 0), 0);
    const balance = totalIncome - totalExpense;

    const totalFixed = (data.fixedInvestments || []).reduce((acc, x) => acc + Number(x.amount || 0), 0);
    const totalVariable = (data.variableInvestments || []).reduce((acc, x) => acc + Number(x.amount || 0), 0);
    const totalInvested = totalFixed + totalVariable;

    document.getElementById('kpi-income').textContent = formatBRL(totalIncome);
    document.getElementById('kpi-income-sub').textContent = `${periodIncomes.length} entrada(s) no período`;

    document.getElementById('kpi-expense').textContent = formatBRL(totalExpense);
    document.getElementById('kpi-expense-sub').textContent = `${periodExpenses.length} compra(s) anotada(s)`;

    document.getElementById('kpi-balance').textContent = formatBRL(balance);
    document.getElementById('kpi-balance-sub').textContent = balance >= 0
      ? 'Pote positivo e tranquilo! ✨'
      : 'Atenção carinhosa aos gastos 🍯';

    document.getElementById('kpi-investments').textContent = formatBRL(totalInvested);
    document.getElementById('kpi-investments-sub').textContent = `Fixa: ${formatBRL(totalFixed)} • Var: ${formatBRL(totalVariable)}`;

    renderCategoryAndWhyCharts(periodExpenses, totalExpense);
    renderWealthAndGoalsOverview(totalFixed, totalVariable, data.goals || []);
    renderRecentExpenses(periodExpenses.slice(0, 6));
  }

  function renderCategoryAndWhyCharts(expenses, totalExpense) {
    // Agregação por Categoria ("Com o quê?")
    const byCat = {};
    const byWhy = {};

    expenses.forEach(e => {
      const cat = CATEGORIES[e.category] ? e.category : 'outros';
      const why = REASONS[e.why] ? e.why : 'rotina';
      byCat[cat] = (byCat[cat] || 0) + Number(e.amount || 0);
      byWhy[why] = (byWhy[why] || 0) + Number(e.amount || 0);
    });

    const catEntries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const whyEntries = Object.entries(byWhy).sort((a, b) => b[1] - a[1]);

    // Lista de barras Categoria
    const catListEl = document.getElementById('category-breakdown-list');
    if (catEntries.length === 0) {
      catListEl.innerHTML = `<div class="empty-state"><div class="empty-emoji">🍯</div>Ainda não há gastinhos neste período. Quando comprar um chocolate ou algo no mercado, anote ali em cima!</div>`;
    } else {
      catListEl.innerHTML = catEntries.slice(0, 5).map(([key, val]) => {
        const cfg = CATEGORIES[key];
        const pct = totalExpense > 0 ? Math.round((val / totalExpense) * 100) : 0;
        return `
          <div class="breakdown-item">
            <div class="breakdown-row">
              <span>${cfg.emoji} ${cfg.label}</span>
              <span>${formatBRL(val)} (${pct}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%;background:${cfg.color};"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Lista de barras Por quê
    const whyListEl = document.getElementById('why-breakdown-list');
    if (whyEntries.length === 0) {
      whyListEl.innerHTML = `<div class="empty-state"><div class="empty-emoji">💭</div>Aqui vocês vão enxergar com clareza o motivo de cada gasto (rotina, casa, docinho feliz ou passeio juntos).</div>`;
    } else {
      whyListEl.innerHTML = whyEntries.map(([key, val]) => {
        const cfg = REASONS[key];
        const pct = totalExpense > 0 ? Math.round((val / totalExpense) * 100) : 0;
        return `
          <div class="breakdown-item">
            <div class="breakdown-row">
              <span>${cfg.emoji} ${cfg.label}</span>
              <span>${formatBRL(val)} (${pct}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%;background:${cfg.color};"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Render Chart.js se carregado
    if (typeof window.Chart === 'undefined') return;

    const catCanvas = document.getElementById('categoryChart');
    const whyCanvas = document.getElementById('whyChart');
    catCanvas.parentElement.classList.toggle('hidden', catEntries.length === 0);
    whyCanvas.parentElement.classList.toggle('hidden', whyEntries.length === 0);

    if (categoryChartInstance) categoryChartInstance.destroy();
    if (catEntries.length > 0) {
      categoryChartInstance = new Chart(catCanvas, {
        type: 'doughnut',
        data: {
          labels: catEntries.map(([k]) => `${CATEGORIES[k].emoji} ${CATEGORIES[k].label}`),
          datasets: [{
            data: catEntries.map(([, v]) => v),
            backgroundColor: catEntries.map(([k]) => CATEGORIES[k].color),
            borderColor: '#FFFFFF',
            borderWidth: 3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: { position: 'bottom', labels: { font: { family: 'Nunito', weight: '700', size: 11 }, color: '#4A311E', boxWidth: 12 } },
            tooltip: { callbacks: { label: ctx => ` ${formatBRL(ctx.raw)}` } }
          }
        }
      });
    }

    if (whyChartInstance) whyChartInstance.destroy();
    if (whyEntries.length > 0) {
      whyChartInstance = new Chart(whyCanvas, {
        type: 'polarArea',
        data: {
          labels: whyEntries.map(([k]) => `${REASONS[k].emoji} ${REASONS[k].label}`),
          datasets: [{
            data: whyEntries.map(([, v]) => v),
            backgroundColor: whyEntries.map(([k]) => REASONS[k].color + 'CC'),
            borderColor: '#FFFFFF',
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: { r: { ticks: { display: false }, grid: { color: '#F3E2C3' } } },
          plugins: {
            legend: { position: 'bottom', labels: { font: { family: 'Nunito', weight: '700', size: 11 }, color: '#4A311E', boxWidth: 12 } },
            tooltip: { callbacks: { label: ctx => ` ${formatBRL(ctx.raw)}` } }
          }
        }
      });
    }
  }

  function renderWealthAndGoalsOverview(totalFixed, totalVariable, goals) {
    const wrap = document.getElementById('wealth-chart-wrap');
    const hasWealth = (totalFixed + totalVariable) > 0;
    wrap.classList.toggle('hidden', !hasWealth);

    if (typeof window.Chart !== 'undefined') {
      if (wealthChartInstance) wealthChartInstance.destroy();
      if (hasWealth) {
        wealthChartInstance = new Chart(document.getElementById('wealthChart'), {
          type: 'bar',
          data: {
            labels: ['🛡️ Renda Fixa', '🌱 Renda Variável'],
            datasets: [{
              data: [totalFixed, totalVariable],
              backgroundColor: ['#F4A61D', '#68A357'],
              borderRadius: 14,
              barThickness: 44
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: { callbacks: { label: ctx => ` ${formatBRL(ctx.raw)}` } }
            },
            scales: {
              y: { beginAtZero: true, grid: { color: '#F6ECD6' }, ticks: { callback: v => 'R$ ' + Number(v).toLocaleString('pt-BR') } },
              x: { grid: { display: false }, ticks: { font: { family: 'Fredoka', size: 13 }, color: '#4A311E' } }
            }
          }
        });
      }
    }

    const miniGoalsEl = document.getElementById('overview-goals-mini');
    if (goals.length === 0) {
      miniGoalsEl.innerHTML = `
        <div class="empty-state" style="padding:14px;">
          <div class="empty-emoji">🌟</div>
          Que tal cadastrar a primeira meta ou compra que vocês estão planejando na aba <strong>Metas & Sonhos</strong>?
        </div>
      `;
    } else {
      miniGoalsEl.innerHTML = goals.slice(0, 3).map(g => {
        const pct = g.targetAmount > 0 ? Math.min(100, Math.round(((g.savedAmount || 0) / g.targetAmount) * 100)) : 0;
        return `
          <div class="breakdown-item">
            <div class="breakdown-row">
              <span>${escapeHtml(g.emoji || '🌟')} ${escapeHtml(g.title)}</span>
              <span>${formatBRL(g.savedAmount || 0)} / ${formatBRL(g.targetAmount)} (${pct}%)</span>
            </div>
            <div class="progress-track">
              <div class="progress-fill" style="width:${pct}%;background:linear-gradient(90deg,#FFC43D,#EE789E);"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function buildExpenseRowHtml(e) {
    const cat = CATEGORIES[e.category] || CATEGORIES.outros;
    const why = REASONS[e.why] || REASONS.rotina;
    const person = getPersonInfo(e.who);

    return `
      <div class="entry-item">
        <div class="entry-left">
          <div class="entry-emoji" style="background:${cat.color}22;">${cat.emoji}</div>
          <div class="entry-info">
            <div class="entry-title">
              <span>${escapeHtml(e.title)}</span>
              <span class="badge ${person.badgeClass}">${escapeHtml(person.label)}</span>
              <span class="badge badge-why">${why.emoji} ${why.label}</span>
            </div>
            <div class="entry-meta">
              <span>🗓️ ${formatDateTimeBR(e.dateTime)}</span>
              <span>• ${cat.label}</span>
              ${e.payment ? `<span>• ${escapeHtml(e.payment)}</span>` : ''}
              ${e.note ? `<span>• 💬 "${escapeHtml(e.note)}"</span>` : ''}
            </div>
          </div>
        </div>
        <div class="entry-right">
          <div class="entry-amount expense">- ${formatBRL(e.amount)}</div>
          <button type="button" class="icon-btn" data-edit-exp="${e.id}" title="Editar">✏️</button>
          <button type="button" class="icon-btn" data-del-exp="${e.id}" title="Apagar">🗑️</button>
        </div>
      </div>
    `;
  }

  function bindExpenseActionButtons(container) {
    container.querySelectorAll('[data-edit-exp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const exp = (window.HoneySync.data.expenses || []).find(x => x.id === btn.dataset.editExp);
        if (exp) openExpenseModal(exp);
      });
    });
    container.querySelectorAll('[data-del-exp]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('Deseja apagar este gastinho do diário?')) {
          window.HoneySync.deleteItem('expenses', btn.dataset.delExp);
          showToast('Gastinho removido.', '🗑️');
        }
      });
    });
  }

  function renderRecentExpenses(list) {
    const el = document.getElementById('recent-expenses-list');
    if (list.length === 0) {
      el.innerHTML = `<div class="empty-state"><div class="empty-emoji">🍫</div>Nenhum gasto anotado ainda neste período!</div>`;
      return;
    }
    el.innerHTML = list.map(buildExpenseRowHtml).join('');
    bindExpenseActionButtons(el);
  }

  // ============ ABA 2: DIÁRIO COMPLETO DE GASTOS ============
  function renderExpensesTab() {
    const search = (document.getElementById('filter-search').value || '').trim().toLowerCase();
    const catFilter = document.getElementById('filter-category').value;
    const whyFilter = document.getElementById('filter-why').value;
    const whoFilter = document.getElementById('filter-who').value;

    const filtered = (window.HoneySync.data.expenses || []).filter(e => {
      if (!matchesSelectedPeriod(e.dateTime)) return false;
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (whyFilter !== 'all' && e.why !== whyFilter) return false;
      if (whoFilter !== 'all' && e.who !== whoFilter) return false;
      if (search) {
        const hay = `${e.title || ''} ${e.note || ''} ${e.payment || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const total = filtered.reduce((acc, x) => acc + Number(x.amount || 0), 0);
    document.getElementById('filtered-count-label').textContent = `${filtered.length} lançamento(s)`;
    document.getElementById('filtered-total-label').textContent = `Total: ${formatBRL(total)}`;

    const listEl = document.getElementById('full-expenses-list');
    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state"><div class="empty-emoji">🧺</div>Nenhum gasto encontrado para esse filtro.</div>`;
      return;
    }
    listEl.innerHTML = filtered.map(buildExpenseRowHtml).join('');
    bindExpenseActionButtons(listEl);
  }

  // ============ ABA 3: RENDA, RENDA FIXA E RENDA VARIÁVEL ============
  function renderWealthTab() {
    const data = window.HoneySync.data;
    const incomes = (data.incomes || []).filter(i => matchesSelectedPeriod(i.dateTime));
    const fixed = data.fixedInvestments || [];
    const variable = data.variableInvestments || [];

    const sumIncome = incomes.reduce((a, x) => a + Number(x.amount || 0), 0);
    const sumFixed = fixed.reduce((a, x) => a + Number(x.amount || 0), 0);
    const sumVarCurrent = variable.reduce((a, x) => a + Number(x.amount || 0), 0);
    const sumVarInvested = variable.reduce((a, x) => a + Number(x.investedAmount || 0), 0);
    const varDiff = sumVarCurrent - sumVarInvested;

    document.getElementById('wealth-kpi-income').textContent = formatBRL(sumIncome);
    document.getElementById('wealth-kpi-fixed').textContent = formatBRL(sumFixed);
    document.getElementById('wealth-kpi-variable').textContent = formatBRL(sumVarCurrent);
    document.getElementById('wealth-kpi-var-diff').textContent = sumVarInvested > 0
      ? `Investido: ${formatBRL(sumVarInvested)} (${varDiff >= 0 ? '+' : ''}${formatBRL(varDiff)})`
      : 'Ações, FIIs e ativos';

    // Lista de Rendas
    const incEl = document.getElementById('incomes-list');
    if (incomes.length === 0) {
      incEl.innerHTML = `<div class="empty-state"><div class="empty-emoji">🌼</div>Adicione aqui os salários ou entradas do período!</div>`;
    } else {
      incEl.innerHTML = incomes.map(inc => {
        const person = getPersonInfo(inc.who);
        return `
          <div class="entry-item">
            <div class="entry-left">
              <div class="entry-emoji" style="background:#EDF7E8;">🌼</div>
              <div class="entry-info">
                <div class="entry-title">
                  <span>${escapeHtml(inc.title)}</span>
                  <span class="badge ${person.badgeClass}">${escapeHtml(person.label)}</span>
                </div>
                <div class="entry-meta">🗓️ ${formatDateTimeBR(inc.dateTime)}</div>
              </div>
            </div>
            <div class="entry-right">
              <div class="entry-amount income">+ ${formatBRL(inc.amount)}</div>
              <button type="button" class="icon-btn" data-edit-inc="${inc.id}">✏️</button>
              <button type="button" class="icon-btn" data-del-inc="${inc.id}">🗑️</button>
            </div>
          </div>
        `;
      }).join('');

      incEl.querySelectorAll('[data-edit-inc]').forEach(b => b.addEventListener('click', () => {
        const item = (data.incomes || []).find(x => x.id === b.dataset.editInc);
        if (item) openIncomeModal(item);
      }));
      incEl.querySelectorAll('[data-del-inc]').forEach(b => b.addEventListener('click', () => {
        if (confirm('Remover esta entrada de renda?')) window.HoneySync.deleteItem('incomes', b.dataset.delInc);
      }));
    }

    // Lista de Renda Fixa
    const fixEl = document.getElementById('fixed-list');
    if (fixed.length === 0) {
      fixEl.innerHTML = `<div class="empty-state"><div class="empty-emoji">🛡️</div>Nenhum potinho de Renda Fixa cadastrado ainda (ex: Caixinha, Tesouro, CDB).</div>`;
    } else {
      fixEl.innerHTML = fixed.map(f => {
        const person = getPersonInfo(f.who);
        return `
          <div class="entry-item">
            <div class="entry-left">
              <div class="entry-emoji">🛡️</div>
              <div class="entry-info">
                <div class="entry-title">
                  <span>${escapeHtml(f.title)}</span>
                  <span class="badge ${person.badgeClass}">${escapeHtml(person.label)}</span>
                </div>
                <div class="entry-meta">
                  ${f.rate ? `<span>📈 ${escapeHtml(f.rate)} • </span>` : ''}
                  <span>Atualizado em ${formatDateTimeBR(f.dateTime)}</span>
                </div>
              </div>
            </div>
            <div class="entry-right">
              <div class="entry-amount invest">${formatBRL(f.amount)}</div>
              <button type="button" class="icon-btn" data-edit-fix="${f.id}" title="Atualizar saldo">✏️</button>
              <button type="button" class="icon-btn" data-del-fix="${f.id}" title="Remover">🗑️</button>
            </div>
          </div>
        `;
      }).join('');

      fixEl.querySelectorAll('[data-edit-fix]').forEach(b => b.addEventListener('click', () => {
        const item = fixed.find(x => x.id === b.dataset.editFix);
        if (item) openFixedModal(item);
      }));
      fixEl.querySelectorAll('[data-del-fix]').forEach(b => b.addEventListener('click', () => {
        if (confirm('Remover este pote de Renda Fixa?')) window.HoneySync.deleteItem('fixedInvestments', b.dataset.delFix);
      }));
    }

    // Lista de Renda Variável
    const varEl = document.getElementById('variable-list');
    if (variable.length === 0) {
      varEl.innerHTML = `<div class="empty-state"><div class="empty-emoji">🌱</div>Nenhum ativo de Renda Variável ainda (ex: Ações, FIIs, ETFs).</div>`;
    } else {
      varEl.innerHTML = variable.map(v => {
        const person = getPersonInfo(v.who);
        const diff = Number(v.amount || 0) - Number(v.investedAmount || 0);
        const pct = v.investedAmount > 0 ? ((diff / v.investedAmount) * 100).toFixed(1) : '0.0';
        const diffColor = diff >= 0 ? '#3E772E' : '#C93F39';
        return `
          <div class="entry-item">
            <div class="entry-left">
              <div class="entry-emoji" style="background:#EEF7FA;">🌱</div>
              <div class="entry-info">
                <div class="entry-title">
                  <span>${escapeHtml(v.title)}</span>
                  <span class="badge badge-why">${escapeHtml(v.assetType || 'Ativo')}</span>
                  <span class="badge ${person.badgeClass}">${escapeHtml(person.label)}</span>
                </div>
                <div class="entry-meta">
                  <span>Aplicado: ${formatBRL(v.investedAmount)}</span>
                  <span style="color:${diffColor};font-weight:800;">(${diff >= 0 ? '+' : ''}${pct}%)</span>
                </div>
              </div>
            </div>
            <div class="entry-right">
              <div class="entry-amount invest">${formatBRL(v.amount)}</div>
              <button type="button" class="icon-btn" data-edit-var="${v.id}" title="Atualizar valor">✏️</button>
              <button type="button" class="icon-btn" data-del-var="${v.id}" title="Remover">🗑️</button>
            </div>
          </div>
        `;
      }).join('');

      varEl.querySelectorAll('[data-edit-var]').forEach(b => b.addEventListener('click', () => {
        const item = variable.find(x => x.id === b.dataset.editVar);
        if (item) openVariableModal(item);
      }));
      varEl.querySelectorAll('[data-del-var]').forEach(b => b.addEventListener('click', () => {
        if (confirm('Remover este ativo de Renda Variável?')) window.HoneySync.deleteItem('variableInvestments', b.dataset.delVar);
      }));
    }
  }

  // ============ ABA 4: METAS & SONHOS DO CASAL ============
  function renderGoalsTab() {
    const goals = window.HoneySync.data.goals || [];
    const grid = document.getElementById('goals-grid');

    if (goals.length === 0) {
      grid.innerHTML = `
        <div class="card" style="grid-column: 1 / -1;">
          <div class="empty-state">
            <div class="empty-emoji">🧸🍯</div>
            <h3 style="margin-bottom:6px;">Qual é o próximo sonho de vocês dois?</h3>
            <p>Coloque aqui o que estão pensando em comprar, quanto vai custar e acompanhem o potinho de mel enchendo aos poucos!</p>
          </div>
        </div>
      `;
      return;
    }

    grid.innerHTML = goals.map(g => {
      const saved = Number(g.savedAmount || 0);
      const target = Number(g.targetAmount || 1);
      const remaining = Math.max(0, target - saved);
      const pct = Math.min(100, Math.round((saved / target) * 100));

      return `
        <div class="goal-card ${g.completed || pct >= 100 ? 'completed' : ''}">
          <div>
            <div class="goal-top">
              <div>
                <span class="badge badge-her" style="margin-bottom:6px;">${escapeHtml(g.priority || 'Sonho 💖')}</span>
                <h3 class="card-title" style="font-size:1.15rem;">
                  <span>${escapeHtml(g.emoji || '🌟')}</span>
                  <span>${escapeHtml(g.title)}</span>
                </h3>
                ${g.note ? `<p style="font-size:0.84rem;color:var(--cocoa-700);margin-top:4px;">"${escapeHtml(g.note)}"</p>` : ''}
              </div>
              <div class="goal-meter-wrap">
                ${window.PoohArt.honeyPotMeter(pct)}
              </div>
            </div>

            <div class="goal-numbers" style="margin-top:12px;">
              <div>
                <div style="font-size:0.74rem;color:var(--cocoa-500);">Valor da Meta</div>
                <div style="font-size:0.98rem;color:var(--cocoa-900);">${formatBRL(target)}</div>
              </div>
              <div style="text-align:right;">
                <div style="font-size:0.74rem;color:var(--cocoa-500);">${remaining === 0 ? 'Conquistado! 🎉' : 'Faltam'}</div>
                <div style="font-size:0.98rem;color:${remaining === 0 ? '#3E772E' : 'var(--berry-600)'};">
                  ${remaining === 0 ? 'Pote Cheio! 🍯' : formatBRL(remaining)}
                </div>
              </div>
            </div>

            <div style="font-size:0.8rem;color:var(--cocoa-700);font-weight:700;margin-top:8px;">
              Já guardamos: <strong>${formatBRL(saved)}</strong>
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1.5px dashed var(--border-warm);">
            <button type="button" class="btn btn-honey btn-sm" data-dep-goal="${g.id}" style="flex:1;">
              + Guardar Mel 🍯
            </button>
            <button type="button" class="icon-btn" data-edit-goal="${g.id}" title="Editar meta">✏️</button>
            <button type="button" class="icon-btn" data-del-goal="${g.id}" title="Excluir meta">🗑️</button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('[data-dep-goal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const g = goals.find(x => x.id === btn.dataset.depGoal);
        if (g) openDepositGoalModal(g);
      });
    });

    grid.querySelectorAll('[data-edit-goal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const g = goals.find(x => x.id === btn.dataset.editGoal);
        if (g) openGoalModal(g);
      });
    });

    grid.querySelectorAll('[data-del-goal]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('Deseja remover esta meta da lista?')) {
          window.HoneySync.deleteItem('goals', btn.dataset.delGoal);
        }
      });
    });
  }

  // ============ ABA 5: CASAL & NUVEM ============
  function renderSettingsTab() {
    const { data, cloud } = window.HoneySync.getState();
    const couple = data.couple || {};

    document.getElementById('set-couple-title').value = couple.coupleTitle || 'Nosso Cantinho do Mel';
    document.getElementById('set-her-name').value = couple.herName || 'Luiza';
    document.getElementById('set-him-name').value = couple.himName || 'Matheus';

    const connectedBox = document.getElementById('cloud-connected-box');
    const setupBox = document.getElementById('cloud-setup-box');

    if (cloud) {
      connectedBox.classList.remove('hidden');
      setupBox.classList.add('hidden');
      document.getElementById('display-pot-code').value = window.HoneySync.getInviteCode();
    } else {
      connectedBox.classList.add('hidden');
      setupBox.classList.remove('hidden');
    }
  }

  // Inicialização geral
  initStaticArtAndFilters();
  setupLoginEvents();
  setupNavigationEvents();
  window.HoneySync.onChange(() => renderAll());
  renderAll();
})();
