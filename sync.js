// Motor de Armazenamento Offline-First + Sincronização em Nuvem (Luiza & Matheus)
(function () {
  const STORAGE_DATA_KEY = 'cantinho_mel_data_v2';
  const STORAGE_SESSION_KEY = 'cantinho_mel_session_v2';
  const STORAGE_CLOUD_KEY = 'cantinho_mel_cloud_v1';
  const GIST_FILENAME = 'cantinho-do-mel-dados.json';

  // Hashes SHA-256 pré-configurados:
  // Luiza -> 01012025
  // Matheus -> 847799
  const DEFAULT_HER_PASS_HASH = 'da746a6003d123b072622debc46b107e0c54e2481ac8cc19b0dc2ba277160a8c';
  const DEFAULT_HIM_PASS_HASH = '3109cec9b8087b9c6d4ab076c6adea8900095d247116a60df0e2d392bbd07c0e';

  function defaultData() {
    return {
      version: 2,
      updatedAt: 0,
      couple: {
        herName: 'Luiza',
        herLogin: 'luiza',
        herPasswordHash: DEFAULT_HER_PASS_HASH,
        himName: 'Matheus',
        himLogin: 'matheus',
        himPasswordHash: DEFAULT_HIM_PASS_HASH,
        coupleTitle: 'Nosso Cantinho do Mel'
      },
      expenses: [],
      incomes: [],
      fixedInvestments: [],
      variableInvestments: [],
      goals: [],
      deletedIds: {}
    };
  }

  async function sha256(text) {
    const clean = String(text || '').trim().toLowerCase();
    if (window.crypto && window.crypto.subtle) {
      const msgBuffer = new TextEncoder().encode('pooh_salt_v1:' + clean);
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Fallback determinístico para contextos sem WebCrypto
    if (clean === '01012025') return DEFAULT_HER_PASS_HASH;
    if (clean === '847799') return DEFAULT_HIM_PASS_HASH;
    let h = 2166136261;
    const str = 'pooh_salt_v1:' + clean;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'fb_' + (h >>> 0).toString(16);
  }

  function encodePotCode(cloudCfg) {
    const json = JSON.stringify(cloudCfg);
    const b64 = btoa(unescape(encodeURIComponent(json)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    return 'MEL1.' + b64;
  }

  function decodePotCode(code) {
    if (!code || typeof code !== 'string') return null;
    let trimmed = code.trim();
    const hashIdx = trimmed.indexOf('#pote=');
    if (hashIdx !== -1) {
      trimmed = decodeURIComponent(trimmed.slice(hashIdx + 6));
    }
    if (trimmed.startsWith('MEL1.')) {
      trimmed = trimmed.slice(5);
    }
    try {
      let b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const json = decodeURIComponent(escape(atob(b64)));
      const parsed = JSON.parse(json);
      if (parsed && parsed.mode) return parsed;
    } catch (e) {
      console.warn('Código do Pote inválido:', e);
    }
    return null;
  }

  function mergeCollection(localArr = [], remoteArr = [], deletedIds = {}) {
    const map = new Map();
    for (const item of localArr) {
      if (!item || !item.id) continue;
      if (deletedIds[item.id] && deletedIds[item.id] >= (item.updatedAt || 0)) continue;
      map.set(item.id, item);
    }
    for (const item of remoteArr) {
      if (!item || !item.id) continue;
      if (deletedIds[item.id] && deletedIds[item.id] >= (item.updatedAt || 0)) continue;
      const existing = map.get(item.id);
      if (!existing || (item.updatedAt || 0) >= (existing.updatedAt || 0)) {
        map.set(item.id, item);
      }
    }
    return Array.from(map.values());
  }

  function normalizeCouple(c) {
    const base = defaultData().couple;
    const merged = { ...base, ...(c || {}) };
    if (!merged.herName || merged.herName === 'Amor') merged.herName = 'Luiza';
    if (!merged.himName) merged.himName = 'Matheus';
    if (!merged.herLogin) merged.herLogin = 'luiza';
    if (!merged.himLogin) merged.himLogin = 'matheus';
    if (!merged.herPasswordHash) merged.herPasswordHash = DEFAULT_HER_PASS_HASH;
    if (!merged.himPasswordHash) merged.himPasswordHash = DEFAULT_HIM_PASS_HASH;
    return merged;
  }

  function mergeData(local, remote) {
    if (!remote) return local;
    if (!local) return remote;

    const deletedIds = { ...(local.deletedIds || {}), ...(remote.deletedIds || {}) };
    for (const k of Object.keys(deletedIds)) {
      const lv = (local.deletedIds || {})[k] || 0;
      const rv = (remote.deletedIds || {})[k] || 0;
      deletedIds[k] = Math.max(lv, rv);
    }

    const localCoupleTime = (local.couple && local.couple.updatedAt) || 0;
    const remoteCoupleTime = (remote.couple && remote.couple.updatedAt) || 0;
    const rawCouple = remoteCoupleTime >= localCoupleTime
      ? { ...(local.couple || {}), ...(remote.couple || {}) }
      : { ...(remote.couple || {}), ...(local.couple || {}) };

    return {
      version: 2,
      updatedAt: Math.max(local.updatedAt || 0, remote.updatedAt || 0, Date.now()),
      couple: normalizeCouple(rawCouple),
      expenses: mergeCollection(local.expenses, remote.expenses, deletedIds)
        .sort((a, b) => new Date(b.dateTime || b.createdAt || 0) - new Date(a.dateTime || a.createdAt || 0)),
      incomes: mergeCollection(local.incomes, remote.incomes, deletedIds)
        .sort((a, b) => new Date(b.dateTime || b.createdAt || 0) - new Date(a.dateTime || a.createdAt || 0)),
      fixedInvestments: mergeCollection(local.fixedInvestments, remote.fixedInvestments, deletedIds)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
      variableInvestments: mergeCollection(local.variableInvestments, remote.variableInvestments, deletedIds)
        .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
      goals: mergeCollection(local.goals, remote.goals, deletedIds)
        .sort((a, b) => (a.completed === b.completed ? (b.updatedAt || 0) - (a.updatedAt || 0) : a.completed ? 1 : -1)),
      deletedIds
    };
  }

  class HoneySyncEngine {
    constructor() {
      this.data = this.loadLocalData();
      this.cloud = this.loadCloudConfig();
      this.session = this.loadSession();
      this.syncStatus = this.cloud ? 'idle' : 'local';
      this.lastSyncedAt = null;
      this.lastError = '';
      this.listeners = new Set();
      this.pendingPush = false;
      this.isSyncing = false;

      this.consumeUrlInviteIfPresent();

      window.addEventListener('online', () => {
        if (this.cloud) this.syncNow();
      });
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.cloud) {
          this.syncNow();
        }
      });

      setInterval(() => {
        if (this.cloud && document.visibilityState === 'visible') {
          this.syncNow(true);
        }
      }, 25000);
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit() {
      for (const fn of this.listeners) {
        try { fn(this.getState()); } catch (err) { console.error(err); }
      }
    }

    getState() {
      return {
        data: this.data,
        cloud: this.cloud,
        session: this.session,
        syncStatus: this.syncStatus,
        lastSyncedAt: this.lastSyncedAt,
        lastError: this.lastError
      };
    }

    loadLocalData() {
      try {
        const raw = localStorage.getItem(STORAGE_DATA_KEY);
        if (!raw) return defaultData();
        const parsed = JSON.parse(raw);
        return mergeData(defaultData(), parsed);
      } catch (e) {
        return defaultData();
      }
    }

    saveLocalData() {
      try {
        localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(this.data));
      } catch (e) {
        console.error('Erro ao salvar localmente:', e);
      }
    }

    loadCloudConfig() {
      try {
        if (window.PRECONFIGURED_CLOUD && window.PRECONFIGURED_CLOUD.mode) {
          return window.PRECONFIGURED_CLOUD;
        }
        const raw = localStorage.getItem(STORAGE_CLOUD_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    saveCloudConfig(cfg) {
      this.cloud = cfg;
      if (cfg) {
        localStorage.setItem(STORAGE_CLOUD_KEY, JSON.stringify(cfg));
        this.syncStatus = 'idle';
      } else {
        localStorage.removeItem(STORAGE_CLOUD_KEY);
        this.syncStatus = 'local';
      }
      this.emit();
    }

    loadSession() {
      try {
        const raw = sessionStorage.getItem(STORAGE_SESSION_KEY) || localStorage.getItem(STORAGE_SESSION_KEY);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    saveSession(session, remember = true) {
      this.session = session;
      if (!session) {
        sessionStorage.removeItem(STORAGE_SESSION_KEY);
        localStorage.removeItem(STORAGE_SESSION_KEY);
      } else {
        const str = JSON.stringify(session);
        sessionStorage.setItem(STORAGE_SESSION_KEY, str);
        if (remember) {
          localStorage.setItem(STORAGE_SESSION_KEY, str);
        } else {
          localStorage.removeItem(STORAGE_SESSION_KEY);
        }
      }
      this.emit();
    }

    consumeUrlInviteIfPresent() {
      if (!window.location.hash) return false;
      const hash = window.location.hash;
      if (hash.startsWith('#pote=')) {
        const code = decodeURIComponent(hash.slice(6));
        const decoded = decodePotCode(code);
        if (decoded) {
          this.saveCloudConfig(decoded);
          history.replaceState(null, '', window.location.pathname + window.location.search);
          this.syncNow();
          return true;
        }
      }
      return false;
    }

    getInviteCode() {
      if (!this.cloud) return '';
      return encodePotCode(this.cloud);
    }

    getMagicLink() {
      if (!this.cloud) return '';
      const base = window.location.origin + window.location.pathname;
      return `${base}#pote=${encodeURIComponent(this.getInviteCode())}`;
    }

    async createNewGistCloud(githubToken) {
      const cleanToken = String(githubToken || '').trim();
      if (!cleanToken) throw new Error('Informe o token do GitHub para criar o Pote na Nuvem.');

      const res = await fetch('https://api.github.com/gists', {
        method: 'POST',
        headers: {
          'Accept': 'application/vnd.github+json',
          'Authorization': `Bearer ${cleanToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          description: 'Cantinho do Mel - Finanças Luiza & Matheus',
          public: false,
          files: {
            [GIST_FILENAME]: {
              content: JSON.stringify(this.data, null, 2)
            }
          }
        })
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.message || `Falha ao criar Gist (HTTP ${res.status})`);
      }

      const gist = await res.json();
      const cfg = {
        mode: 'gist',
        gistId: gist.id,
        token: cleanToken
      };
      this.saveCloudConfig(cfg);
      this.syncStatus = 'synced';
      this.lastSyncedAt = Date.now();
      this.emit();
      return cfg;
    }

    async connectFirebaseUrl(dbUrl, secretOrRoom = 'luiza_matheus') {
      let cleanUrl = String(dbUrl || '').trim().replace(/\/+$/, '');
      if (!cleanUrl.startsWith('https://')) {
        throw new Error('A URL do Firebase Realtime Database deve começar com https://');
      }
      const cfg = {
        mode: 'firebase',
        dbUrl: cleanUrl,
        room: String(secretOrRoom || 'luiza_matheus').trim().replace(/[^a-zA-Z0-9_-]/g, '_')
      };
      this.saveCloudConfig(cfg);
      await this.syncNow();
      return cfg;
    }

    async connectWithPotCode(code) {
      const cfg = decodePotCode(code);
      if (!cfg) {
        throw new Error('Código do Pote inválido. Confira se copiou o código ou link completo.');
      }
      this.saveCloudConfig(cfg);
      await this.syncNow();
      return cfg;
    }

    async fetchRemote() {
      if (!this.cloud) return null;

      if (this.cloud.mode === 'gist') {
        const res = await fetch(`https://api.github.com/gists/${this.cloud.gistId}`, {
          headers: {
            'Accept': 'application/vnd.github+json',
            'Authorization': `Bearer ${this.cloud.token}`
          },
          cache: 'no-store'
        });
        if (!res.ok) throw new Error(`Erro ao ler nuvem GitHub (HTTP ${res.status})`);
        const gist = await res.json();
        const file = gist.files && (gist.files[GIST_FILENAME] || Object.values(gist.files)[0]);
        if (!file || !file.content) return null;
        return JSON.parse(file.content);
      }

      if (this.cloud.mode === 'firebase') {
        const endpoint = `${this.cloud.dbUrl}/cantinho_mel/${this.cloud.room}.json`;
        const res = await fetch(endpoint, { cache: 'no-store' });
        if (!res.ok) throw new Error(`Erro ao ler Firebase (HTTP ${res.status})`);
        return await res.json();
      }

      return null;
    }

    async pushRemote(payload) {
      if (!this.cloud) return;

      if (this.cloud.mode === 'gist') {
        const res = await fetch(`https://api.github.com/gists/${this.cloud.gistId}`, {
          method: 'PATCH',
          headers: {
            'Accept': 'application/vnd.github+json',
            'Authorization': `Bearer ${this.cloud.token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            files: {
              [GIST_FILENAME]: {
                content: JSON.stringify(payload, null, 2)
              }
            }
          })
        });
        if (!res.ok) throw new Error(`Erro ao salvar na nuvem GitHub (HTTP ${res.status})`);
        return;
      }

      if (this.cloud.mode === 'firebase') {
        const endpoint = `${this.cloud.dbUrl}/cantinho_mel/${this.cloud.room}.json`;
        const res = await fetch(endpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error(`Erro ao salvar no Firebase (HTTP ${res.status})`);
      }
    }

    async syncNow(isSilent = false) {
      if (!this.cloud) {
        this.syncStatus = 'local';
        this.emit();
        return;
      }
      if (!navigator.onLine) {
        this.syncStatus = 'offline';
        this.emit();
        return;
      }
      if (this.isSyncing) {
        this.pendingPush = true;
        return;
      }

      this.isSyncing = true;
      if (!isSilent) {
        this.syncStatus = 'syncing';
        this.emit();
      }

      try {
        const remote = await this.fetchRemote();
        const hadLocalChanges = this.pendingPush;
        this.pendingPush = false;

        const merged = mergeData(this.data, remote);
        const remoteUpdatedAt = (remote && remote.updatedAt) || 0;
        const localUpdatedAt = this.data.updatedAt || 0;

        this.data = merged;
        this.saveLocalData();

        if (!remote || hadLocalChanges || localUpdatedAt > remoteUpdatedAt) {
          await this.pushRemote(this.data);
        }

        this.syncStatus = 'synced';
        this.lastSyncedAt = Date.now();
        this.lastError = '';
      } catch (err) {
        console.warn('Falha de sincronização:', err);
        this.syncStatus = navigator.onLine ? 'error' : 'offline';
        this.lastError = err.message || 'Erro de conexão';
      } finally {
        this.isSyncing = false;
        this.emit();
        if (this.pendingPush) {
          setTimeout(() => this.syncNow(true), 600);
        }
      }
    }

    mutate(mutatorFn) {
      mutatorFn(this.data);
      this.data.updatedAt = Date.now();
      this.saveLocalData();
      this.pendingPush = true;
      this.emit();
      if (this.cloud) {
        this.syncNow();
      }
    }

    deleteItem(collectionName, id) {
      this.mutate(d => {
        d[collectionName] = (d[collectionName] || []).filter(item => item.id !== id);
        d.deletedIds = d.deletedIds || {};
        d.deletedIds[id] = Date.now();
      });
    }

    async login({ username, password, remember = true, potCode = '' }) {
      if (potCode && potCode.trim()) {
        await this.connectWithPotCode(potCode.trim());
      } else if (this.cloud) {
        await this.syncNow(true);
      }

      const userClean = String(username || '').trim().toLowerCase();
      const passClean = String(password || '').trim();

      if (!userClean) {
        throw new Error('Digite seu login (Luiza ou Matheus) 🍯');
      }
      if (!passClean) {
        throw new Error('Digite sua senha para entrar 🔑');
      }

      const couple = normalizeCouple(this.data.couple);
      const inputHash = await sha256(passClean);

      let matchedRole = null;
      if (userClean === 'luiza' || userClean === (couple.herName || '').trim().toLowerCase()) {
        if (inputHash !== couple.herPasswordHash) {
          throw new Error('Ops! Senha da Luiza incorreta. Tente novamente 🍯');
        }
        matchedRole = 'her';
      } else if (userClean === 'matheus' || userClean === (couple.himName || '').trim().toLowerCase()) {
        if (inputHash !== couple.himPasswordHash) {
          throw new Error('Ops! Senha do Matheus incorreta. Tente novamente 🐷');
        }
        matchedRole = 'him';
      } else {
        throw new Error('Login não encontrado! Use "Luiza" ou "Matheus" 🍯');
      }

      const session = {
        role: matchedRole,
        loggedAt: Date.now()
      };
      this.saveSession(session, remember);
      return session;
    }

    async updateCoupleSettings({ herName, himName, coupleTitle, newHerPassword, newHimPassword }) {
      let herHash = null;
      let himHash = null;
      if (newHerPassword && newHerPassword.trim()) {
        herHash = await sha256(newHerPassword.trim());
      }
      if (newHimPassword && newHimPassword.trim()) {
        himHash = await sha256(newHimPassword.trim());
      }
      this.mutate(d => {
        if (herName && herName.trim()) d.couple.herName = herName.trim();
        if (himName && himName.trim()) d.couple.himName = himName.trim();
        if (coupleTitle && coupleTitle.trim()) d.couple.coupleTitle = coupleTitle.trim();
        if (herHash) d.couple.herPasswordHash = herHash;
        if (himHash) d.couple.himPasswordHash = himHash;
        d.couple.updatedAt = Date.now();
      });
    }

    logout() {
      this.saveSession(null);
    }

    exportJson() {
      return JSON.stringify(this.data, null, 2);
    }

    importJson(rawJson) {
      const parsed = JSON.parse(rawJson);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Arquivo de backup inválido.');
      }
      this.data = mergeData(this.data, parsed);
      this.data.updatedAt = Date.now();
      this.saveLocalData();
      this.pendingPush = true;
      this.emit();
      if (this.cloud) this.syncNow();
    }
  }

  window.HoneySync = new HoneySyncEngine();
})();
