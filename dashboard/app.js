// Educational Cybersecurity measures purposes: sanitized for safe sharing, review, and classroom-style inspection of the code here.

/**
 * DOM Helpers
 */
const $ = (id) => document.getElementById(id);
const setText = (id, value) => {
  const el = $(id);
  if (!el) return;
  const str = String(value ?? '0');
  if (el.textContent !== str) {
    el.textContent = str;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }
};

const formatUptime = (seconds) => {
  const s = Number(seconds || 0);
  const mins = Math.floor(s / 60);
  const hrs = Math.floor(mins / 60);
  if (hrs > 0) return `${hrs}h ${mins % 60}m`;
  if (mins > 0) return `${mins}m ${Math.floor(s % 60)}s`;
  return `${Math.floor(s)}s`;
};

const formatTtl = (seconds) => {
  const s = Number(seconds || 0);
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  if (s >= 60) return `${Math.floor(s / 60)} min`;
  return `${Math.floor(s)}s`;
};

const setMeter = (id, percent) => {
  const el = $(id);
  if (!el) return;
  const clamped = Math.max(0, Math.min(100, percent));
  el.style.width = `${clamped}%`;
};

/**
 * Render Token List
 */
const renderTokens = (tokens) => {
  const list = document.getElementById('tokenList');
  if (!list) return;

  if (!tokens || tokens.length === 0) {
    list.innerHTML = '<div class="empty-state">No tokens in queue</div>';
    return;
  }

  const fragment = document.createDocumentFragment();
  const items = tokens.slice(0, 24);

  items.forEach((item, index) => {
    const token = item.token || 'token';
    const age = item.age ?? item.age_seconds ?? 0;

    const row = document.createElement('div');
    row.className = 'token-row';
    row.style.animationDelay = `${Math.min(index, 12) * 50}ms`;

    const textSpan = document.createElement('span');
    textSpan.className = 'token-text';
    textSpan.textContent = token;

    const ageSpan = document.createElement('span');
    ageSpan.className = 'token-age';
    ageSpan.textContent = `${age}s`;

    row.appendChild(textSpan);
    row.appendChild(ageSpan);
    fragment.appendChild(row);
  });

  list.replaceChildren(fragment);
};

/**
 * Set Status
 */
const setStatus = (state) => {
  const label = document.getElementById('stateLabel');
  if (!label) return;

  const states = {
    live: { text: 'Live', className: '' },
    offline: { text: 'Offline', className: 'offline' },
    error: { text: 'Error', className: 'error' },
    syncing: { text: 'Synchronizing', className: '' },
  };

  const current = states[state] || states.syncing;
  label.textContent = current.text;
  label.className = 'status-indicator';
  if (current.className) {
    label.classList.add(current.className);
  }
};

/**
 * Refresh Dashboard
 */
const refreshDashboard = async () => {
  try {
    const response = await fetch('/stats', { cache: 'no-store' });
    if (!response.ok) throw new Error('Status fetch failed');

    const data = await response.json();

    const queueSize = data.queue_size || 0;
    const peak = Math.max(data.peak_queue || 0, queueSize, 1);
    const fill = Math.min(100, Math.round((queueSize / peak) * 100));

    setText('queueSize', queueSize);
    setText('received', data.total_received || 0);
    setText('served', data.total_served || 0);
    setText('expired', data.total_expired || 0);
    setText('duplicates', data.total_duplicates || 0);
    setText('peakQueue', data.peak_queue || 0);
    setText('rate', Number(data.tokens_per_minute || 0).toFixed(2));
    setText('workers', data.workers_active || 0);
    setText('ttl', formatTtl(data.token_ttl_seconds || 0));
    setText('uptime', formatUptime(data.uptime_seconds));

    setMeter('queueMeter', fill);

    const ttl = data.token_ttl_seconds || 0;
    const oldest = data.oldest_age_seconds || 0;
    setMeter('ttlMeter', ttl ? (oldest / ttl) * 100 : 0);

    const ttlCopy = document.getElementById('ttlCopy');
    if (ttlCopy) {
      ttlCopy.textContent = `Each token expires after ${formatTtl(ttl)}`;
    }

    renderTokens(data.recent_tokens || []);
    setStatus('live');

  } catch (error) {
    console.error('Refresh failed:', error);
    setStatus('offline');
  }
};

/**
 * Get Single Token
 */
const getToken = async () => {
  const button = document.getElementById('getTokenBtn');
  const result = document.getElementById('tokenResult');
  const value = document.getElementById('tokenValue');

  try {
    button.disabled = true;
    button.querySelector('span:last-child').textContent = 'Fetching...';

    const response = await fetch('/get-token', { cache: 'no-store' });
    const data = await response.json();

    if (response.ok && data && data.token) {
      result.hidden = false;
      value.textContent = data.token;
      setStatus('live');
      await refreshDashboard();
    } else {
      result.hidden = true;
      value.textContent = '';
      setStatus('error');
    }
  } catch (error) {
    console.error('Get token failed:', error);
    result.hidden = true;
    setStatus('error');
  } finally {
    button.disabled = false;
    button.querySelector('span:last-child').textContent = 'Get Token';
  }
};

/**
 * Copy Token
 */
const copyToken = async () => {
  const value = document.getElementById('tokenValue');
  if (!value || !value.textContent) return;

  try {
    await navigator.clipboard.writeText(value.textContent);
    const btn = document.getElementById('copyTokenBtn');
    if (btn) btn.classList.add('copied');
    setTimeout(() => btn && btn.classList.remove('copied'), 1200);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(value);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
};

/**
 * Initialize
 */
document.addEventListener('DOMContentLoaded', () => {
  setStatus('syncing');

  document.getElementById('refreshBtn')?.addEventListener('click', refreshDashboard);
  document.getElementById('getTokenBtn')?.addEventListener('click', getToken);
  document.getElementById('copyTokenBtn')?.addEventListener('click', copyToken);

  refreshDashboard();
  window.setInterval(refreshDashboard, 3000);
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    refreshDashboard();
  }
});
