const API_COINLORE = 'https://api.coinlore.net/api';
const API_FX = 'https://api.frankfurter.dev/v1/latest';

const state = {
  alerts: [],
  prices: {},
  coins: [],
  coinMap: {},
  timers: {},
  lastUpdated: null,
  tickersStart: 0,
  tickersLimit: 100,
  loadingTickers: false,
  fxCache: {},
};

const elements = {
  form: document.getElementById('alertForm'),
  globalSearch: document.getElementById('globalSearch'),
  globalSearchBtn: document.getElementById('globalSearchBtn'),
  marketDataCard: document.getElementById('marketDataCard'),
  coin: document.getElementById('coinSelect'),
  alertType: document.getElementById('alertType'),
  direction: document.getElementById('direction'),
  target: document.getElementById('target'),
  targetLabel: document.getElementById('targetLabel'),
  marketCapTarget: document.getElementById('marketCapTarget'),
  changePercent: document.getElementById('changePercent'),
  changeWindow: document.getElementById('changeWindow'),
  volatilityPercent: document.getElementById('volatilityPercent'),
  volatilityWindow: document.getElementById('volatilityWindow'),
  volumeSpike: document.getElementById('volumeSpike'),
  srType: document.getElementById('srType'),
  srLevel: document.getElementById('srLevel'),
  interval: document.getElementById('interval'),
  list: document.getElementById('alertsList'),
  empty: document.getElementById('emptyState'),
  count: document.getElementById('alertsCount'),
  prices: document.getElementById('prices'),
  lastUpdated: document.getElementById('lastUpdated'),
  status: document.getElementById('status'),
  toast: document.getElementById('toast'),
  demoBtn: document.getElementById('demoBtn'),
  notifyToggleBtn: document.getElementById('notifyToggleBtn'),
  notifyStatus: document.getElementById('notifyStatus'),
  refreshMarket: document.getElementById('refreshMarket'),
  topGainers: document.getElementById('topGainers'),
  topLosers: document.getElementById('topLosers'),
  mostTraded: document.getElementById('mostTraded'),
  trending: document.getElementById('trending'),
  marketTable: document.getElementById('marketTable'),
  marketCount: document.getElementById('marketCount'),
  loadMore: document.getElementById('loadMore'),
  marketHint: document.getElementById('marketHint'),
  closeMarketData: document.getElementById('closeMarketData'),
  fxBase: document.getElementById('fxBase'),
  fxQuote: document.getElementById('fxQuote'),
  fxBtn: document.getElementById('fxBtn'),
  fxResult: document.getElementById('fxResult'),
  fxStatus: document.getElementById('fxStatus'),
  currencyList: document.getElementById('currencyList'),
};

const alertFieldGroups = Array.from(document.querySelectorAll('[data-show]'));

const currencyCodes = [
  'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD', 'CNY', 'HKD', 'SGD',
  'INR', 'KRW', 'NOK', 'SEK', 'DKK', 'RUB', 'ZAR', 'BRL', 'MXN', 'TRY', 'PLN',
  'THB', 'IDR', 'MYR', 'PHP', 'SAR', 'AED', 'ILS', 'CZK', 'HUF', 'RON', 'BGN',
  'ISK', 'CLP', 'COP', 'ARS', 'PEN', 'VND', 'PKR', 'BDT', 'LKR', 'NGN', 'EGP',
  'QAR', 'KWD', 'BHD', 'OMR', 'JOD', 'MAD', 'TWD', 'UAH', 'KES', 'GHS', 'UGX',
  'TZS', 'XOF', 'XAF', 'XCD', 'DZD', 'TND', 'JMD', 'TTD', 'BBD', 'BSD', 'BZD',
  'CRC', 'DOP', 'GTQ', 'HNL', 'NIO', 'PAB', 'SVC', 'BOB', 'PYG', 'UYU'
];


function loadState() {
  const saved = localStorage.getItem('crypto-alerts');
  if (saved) {
    const parsed = JSON.parse(saved);
    state.alerts = parsed.map((alert) => {
      if (alert.type) return alert;
      return {
        ...alert,
        type: 'price',
        direction: alert.direction || 'above',
      };
    });
  }
}

function saveState() {
  localStorage.setItem('crypto-alerts', JSON.stringify(state.alerts));
}

function loadFxCache() {
  const saved = localStorage.getItem('fx-cache');
  if (saved) {
    state.fxCache = JSON.parse(saved);
  }
}

function saveFxCache() {
  localStorage.setItem('fx-cache', JSON.stringify(state.fxCache));
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  setTimeout(() => elements.toast.classList.remove('show'), 3000);
}

function updateNotifyStatus() {
  if (!('Notification' in window)) {
    elements.notifyStatus.textContent = 'Notifications: unsupported';
    elements.notifyToggleBtn.disabled = true;
    elements.notifyToggleBtn.textContent = 'Notifications: Unsupported';
    return;
  }
  const state = Notification.permission;
  if (state === 'granted') {
    const enabled = elements.notifyToggleBtn.dataset.enabled === 'true';
    elements.notifyStatus.textContent = enabled ? 'Notifications: enabled' : 'Notifications: disabled';
    elements.notifyToggleBtn.textContent = enabled ? 'Turn Notifications Off' : 'Turn Notifications On';
    elements.notifyToggleBtn.classList.add('primary');
    elements.notifyToggleBtn.classList.remove('ghost');
    elements.notifyToggleBtn.disabled = false;
    if (elements.notifyToggleBtn.dataset.enabled === undefined) {
      elements.notifyToggleBtn.dataset.enabled = 'true';
    }
  } else if (state === 'denied') {
    elements.notifyStatus.textContent = 'Notifications: blocked';
    elements.notifyToggleBtn.textContent = 'Notifications: Blocked';
    elements.notifyToggleBtn.disabled = true;
    elements.notifyToggleBtn.dataset.enabled = 'false';
  } else {
    elements.notifyStatus.textContent = 'Notifications: permission required';
    elements.notifyToggleBtn.textContent = 'Enable Notifications';
    elements.notifyToggleBtn.classList.add('ghost');
    elements.notifyToggleBtn.classList.remove('primary');
    elements.notifyToggleBtn.disabled = false;
    if (elements.notifyToggleBtn.dataset.enabled === undefined) {
      elements.notifyToggleBtn.dataset.enabled = 'false';
    }
  }
}

async function requestNotifications() {
  if (!('Notification' in window)) {
    showToast('Browser notifications are not supported');
    updateNotifyStatus();
    return;
  }
  const permission = await Notification.requestPermission();
  if (permission === 'granted') {
    showToast('Notifications enabled');
  } else {
    showToast('Notifications not enabled');
  }
  updateNotifyStatus();
}

function sendNotification(title, body) {
  if (!('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  if (elements.notifyToggleBtn.dataset.enabled !== 'true') return;
  try {
    new Notification(title, { body });
  } catch (err) {
    console.error(err);
  }
}

function updateStatus(text, level = 'warning') {
  elements.status.querySelector('span:last-child').textContent = text;
  const dot = elements.status.querySelector('.dot');
  const color = level === 'success' ? 'var(--success)' : level === 'danger' ? 'var(--danger)' : 'var(--warning)';
  dot.style.background = color;
}

function updateFxStatus(text) {
  elements.fxStatus.textContent = text;
}

function formatCurrency(value) {
  if (value === null || value === undefined || value === '' || Number.isNaN(value)) return '—';
  return `$${Number(value).toLocaleString(undefined, { maximumFractionDigits: 6 })}`;
}

function formatNumber(value) {
  if (value === null || value === undefined || value === '' || Number.isNaN(value)) return '—';
  return Number(value).toLocaleString();
}

function formatChange(value) {
  if (value === null || value === undefined || value === '' || Number.isNaN(value)) return '—';
  const num = Number(value);
  const cls = num >= 0 ? 'up' : 'down';
  const sign = num >= 0 ? '+' : '';
  return `<span class="table-pill ${cls}">${sign}${num.toFixed(2)}%</span>`;
}

function updateAlertFields() {
  const type = elements.alertType.value;
  alertFieldGroups.forEach((field) => {
    const showFor = field.dataset.show.split(' ');
    const shouldShow = showFor.includes(type);
    field.classList.toggle('hidden', !shouldShow);
    field.querySelectorAll('input, select').forEach((input) => {
      if (shouldShow) {
        input.setAttribute('required', 'required');
      } else {
        input.removeAttribute('required');
      }
    });
  });
}

function getPercentChange(data, window) {
  if (!data) return null;
  if (window === '1h') return Number(data.percent_change_1h);
  if (window === '7d') return Number(data.percent_change_7d);
  return Number(data.percent_change_24h);
}

async function fetchTickers(start, limit) {
  const url = `${API_COINLORE}/tickers/?start=${start}&limit=${limit}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Market data fetch failed');
  const payload = await response.json();
  return payload.data || [];
}

async function fetchTickerById(id) {
  const response = await fetch(`${API_COINLORE}/ticker/?id=${id}`);
  if (!response.ok) throw new Error('Price fetch failed');
  const data = await response.json();
  return data[0];
}

function renderCoinSelect() {
  const selected = elements.coin.value;
  elements.coin.innerHTML = '';
  state.coins.forEach((coin) => {
    const option = document.createElement('option');
    option.value = coin.id;
    option.textContent = `${coin.name} (${coin.symbol})`;
    elements.coin.appendChild(option);
  });
  if (selected) elements.coin.value = selected;
}

function renderAlerts() {
  elements.list.innerHTML = '';
  elements.count.textContent = `${state.alerts.length} alerts`;
  elements.empty.style.display = state.alerts.length ? 'none' : 'block';

  state.alerts.forEach((alert) => {
    const item = document.createElement('div');
    item.className = 'alert-item';

    const meta = document.createElement('div');
    meta.className = 'alert-meta';

    const title = document.createElement('strong');
    title.textContent = getCoinLabel(alert.coin);

    const detail = document.createElement('span');
    detail.textContent = describeAlert(alert);

    const badge = document.createElement('span');
    badge.className = `badge ${alert.direction === 'below' ? 'down' : 'up'}`;
    badge.textContent = `${alert.interval}s`;

    meta.appendChild(title);
    meta.appendChild(detail);

    const actions = document.createElement('div');
    actions.className = 'alert-actions';

    const remove = document.createElement('button');
    remove.className = 'ghost';
    remove.textContent = 'Remove';
    remove.addEventListener('click', () => removeAlert(alert.id));

    actions.appendChild(badge);
    actions.appendChild(remove);

    item.appendChild(meta);
    item.appendChild(actions);

    elements.list.appendChild(item);
  });
}

function describeAlert(alert) {
  switch (alert.type) {
    case 'price':
      return `${alert.direction === 'above' ? 'Above' : 'Below'} ${formatCurrency(alert.target)}`;
    case 'percent_change':
      return `${alert.direction === 'above' ? '+' : '-'}${alert.threshold}% in ${alert.window}`;
    case 'volatility':
      return `Move ≥ ${alert.threshold}% in ${alert.window}`;
    case 'market_cap':
      return `${alert.direction === 'above' ? 'Market cap ≥' : 'Market cap ≤'} ${formatCurrency(alert.target)}`;
    case 'volume_spike':
      return `Volume +${alert.threshold}% vs baseline`;
    case 'support_resistance':
      return `${alert.levelType === 'support' ? 'Support' : 'Resistance'} at ${formatCurrency(alert.level)}`;
    default:
      return 'Custom alert';
  }
}

function renderPrices() {
  elements.prices.innerHTML = '';
  const entries = Object.entries(state.prices);
  if (!entries.length) {
    elements.prices.innerHTML = '<div class="empty">Waiting for data...</div>';
    return;
  }

  entries.forEach(([coinId, data]) => {
    const row = document.createElement('div');
    row.className = 'price-item';
    const name = document.createElement('span');
    name.textContent = getCoinLabel(coinId);
    const price = document.createElement('strong');
    price.textContent = formatCurrency(data.price_usd);
    row.appendChild(name);
    row.appendChild(price);
    elements.prices.appendChild(row);
  });
}

function renderOverview() {
  const coins = [...state.coins];
  if (!coins.length) return;

  const gainers = [...coins]
    .sort((a, b) => Number(b.percent_change_24h) - Number(a.percent_change_24h))
    .slice(0, 5);
  const losers = [...coins]
    .sort((a, b) => Number(a.percent_change_24h) - Number(b.percent_change_24h))
    .slice(0, 5);
  const traded = [...coins]
    .sort((a, b) => Number(b.volume24) - Number(a.volume24))
    .slice(0, 5);
  const trending = [...coins]
    .sort((a, b) => Math.abs(Number(b.percent_change_24h)) - Math.abs(Number(a.percent_change_24h)))
    .slice(0, 5);

  renderOverviewList(elements.topGainers, gainers, 'percent_change_24h');
  renderOverviewList(elements.topLosers, losers, 'percent_change_24h');
  renderOverviewList(elements.mostTraded, traded, 'volume24');
  renderOverviewList(elements.trending, trending, 'percent_change_24h', true);
}

function renderOverviewList(container, list, field, isPercent = false) {
  container.innerHTML = '';
  list.forEach((coin) => {
    const item = document.createElement('div');
    item.className = 'overview-item';
    const label = document.createElement('span');
    label.textContent = `${coin.symbol} · ${coin.name}`;
    const value = document.createElement('strong');
    if (isPercent) {
      const num = Number(coin[field]);
      const sign = num >= 0 ? '+' : '';
      value.textContent = `${sign}${num.toFixed(2)}%`;
      value.style.color = num >= 0 ? 'var(--success)' : 'var(--danger)';
    } else {
      value.textContent = `$${Number(coin[field]).toLocaleString()}`;
    }
    item.appendChild(label);
    item.appendChild(value);
    container.appendChild(item);
  });
}

function renderMarketTable() {
  const query = elements.globalSearch.value.trim().toLowerCase();
  const filtered = state.coins.filter((coin) => {
    if (!query) return true;
    return coin.name.toLowerCase().includes(query) || coin.symbol.toLowerCase().includes(query);
  });

  const showData = query.length > 0;
  elements.marketDataCard.classList.toggle('hidden', !showData);
  elements.marketCount.textContent = showData ? `${filtered.length} coins` : '0 coins';
  elements.marketTable.innerHTML = '';
  elements.marketHint.classList.toggle('hidden', showData);
  elements.marketTable.parentElement.classList.toggle('hidden', !showData);
  elements.loadMore.disabled = !showData;
  if (!showData) return;

  filtered.forEach((coin) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${coin.name} (${coin.symbol})</td>
      <td>${formatCurrency(coin.price_usd)}</td>
      <td>${formatCurrency(coin.market_cap_usd)}</td>
      <td>${formatCurrency(coin.volume24)}</td>
      <td>${formatNumber(coin.csupply)}</td>
      <td>${formatNumber(coin.tsupply)}</td>
      <td>${formatChange(coin.percent_change_1h)}</td>
      <td>${formatChange(coin.percent_change_24h)}</td>
      <td>${formatChange(coin.percent_change_7d)}</td>
    `;
    elements.marketTable.appendChild(row);
  });
}

function updateLastUpdated() {
  if (!state.lastUpdated) return;
  elements.lastUpdated.textContent = `Updated ${state.lastUpdated.toLocaleTimeString()}`;
}

function removeAlert(id) {
  state.alerts = state.alerts.filter((a) => a.id !== id);
  saveState();
  stopTimer(id);
  renderAlerts();
  showToast('Alert removed');
}

function stopTimer(id) {
  if (state.timers[id]) {
    clearInterval(state.timers[id]);
    delete state.timers[id];
  }
}

function startTimer(alert) {
  stopTimer(alert.id);
  state.timers[alert.id] = setInterval(() => checkAlert(alert), alert.interval * 1000);
}

async function checkAlert(alert) {
  try {
    updateStatus('Checking prices', 'warning');
    const data = await fetchTickerById(alert.coin);
    if (!data) return;

    state.prices = { ...state.prices, [alert.coin]: data };
    state.lastUpdated = new Date();
    renderPrices();
    updateLastUpdated();

    const result = evaluateAlert(alert, data);
    if (!result) return;

    if (result.triggered) {
      showToast(result.message);
      sendNotification('Crypto Alert Triggered', result.message);
      updateStatus('Alert triggered', 'success');
      if (alert.once) {
        removeAlert(alert.id);
      }
    } else {
      updateStatus('Monitoring', 'success');
    }
  } catch (err) {
    updateStatus('Offline', 'danger');
    console.error(err);
  }
}

function evaluateAlert(alert, data) {
  const price = Number(data.price_usd);
  const marketCap = Number(data.market_cap_usd);
  const volume = Number(data.volume24);
  if (Number.isNaN(price)) return null;

  switch (alert.type) {
    case 'price': {
      const triggered = alert.direction === 'above' ? price >= alert.target : price <= alert.target;
      return { triggered, message: `${getCoinLabel(alert.coin)} hit ${formatCurrency(price)}` };
    }
    case 'percent_change': {
      const change = getPercentChange(data, alert.window);
      if (Number.isNaN(change)) return null;
      const triggered = alert.direction === 'above' ? change >= alert.threshold : change <= -alert.threshold;
      return { triggered, message: `${getCoinLabel(alert.coin)} moved ${change.toFixed(2)}% in ${alert.window}` };
    }
    case 'volatility': {
      const change = getPercentChange(data, alert.window);
      if (Number.isNaN(change)) return null;
      const triggered = Math.abs(change) >= alert.threshold;
      return { triggered, message: `${getCoinLabel(alert.coin)} volatility ${change.toFixed(2)}% in ${alert.window}` };
    }
    case 'market_cap': {
      if (Number.isNaN(marketCap)) return null;
      const triggered = alert.direction === 'above' ? marketCap >= alert.target : marketCap <= alert.target;
      return { triggered, message: `${getCoinLabel(alert.coin)} market cap ${formatCurrency(marketCap)}` };
    }
    case 'volume_spike': {
      if (Number.isNaN(volume)) return null;
      if (!alert.baselineVolume || alert.baselineVolume <= 0) {
        alert.baselineVolume = volume;
        saveState();
      }
      const baseline = alert.baselineVolume || volume;
      const thresholdValue = baseline * (1 + alert.threshold / 100);
      const triggered = volume >= thresholdValue;
      return { triggered, message: `${getCoinLabel(alert.coin)} volume ${formatCurrency(volume)}` };
    }
    case 'support_resistance': {
      const triggered = alert.levelType === 'support' ? price <= alert.level : price >= alert.level;
      return { triggered, message: `${getCoinLabel(alert.coin)} touched ${formatCurrency(price)}` };
    }
    default:
      return null;
  }
}

function addAlert(alert) {
  const id = crypto.randomUUID();
  const next = { id, once: false, ...alert };
  state.alerts.push(next);
  saveState();
  renderAlerts();
  startTimer(next);
  checkAlert(next);
  showToast('Alert added');
}

function getCoinLabel(id) {
  const coin = state.coinMap[id];
  return coin ? `${coin.name} (${coin.symbol})` : `Coin ${id}`;
}

function getCoinIdBySymbol(symbol) {
  const entry = Object.values(state.coinMap).find((coin) => coin.symbol === symbol);
  return entry ? entry.id : null;
}

async function getCoinData(id) {
  return state.coinMap[id] || fetchTickerById(id);
}

async function buildAlertFromForm() {
  const type = elements.alertType.value;
  const coin = elements.coin.value;
  const interval = Number(elements.interval.value);

  if (!coin || Number.isNaN(interval)) {
    showToast('Please complete the form');
    return null;
  }

  if (type === 'price') {
    const target = Number(elements.target.value);
    if (Number.isNaN(target)) return null;
    return { type, coin, interval, direction: elements.direction.value, target };
  }

  if (type === 'market_cap') {
    const target = Number(elements.marketCapTarget.value);
    if (Number.isNaN(target)) return null;
    return { type, coin, interval, direction: elements.direction.value, target };
  }

  if (type === 'percent_change') {
    const threshold = Number(elements.changePercent.value);
    if (Number.isNaN(threshold)) return null;
    return {
      type,
      coin,
      interval,
      direction: elements.direction.value,
      threshold,
      window: elements.changeWindow.value,
    };
  }

  if (type === 'volatility') {
    const threshold = Number(elements.volatilityPercent.value);
    if (Number.isNaN(threshold)) return null;
    return { type, coin, interval, threshold, window: elements.volatilityWindow.value };
  }

  if (type === 'volume_spike') {
    const threshold = Number(elements.volumeSpike.value);
    if (Number.isNaN(threshold)) return null;
    const data = await getCoinData(coin);
    const baselineVolume = Number(data?.volume24) || 0;
    return { type, coin, interval, threshold, baselineVolume };
  }

  if (type === 'support_resistance') {
    const level = Number(elements.srLevel.value);
    if (Number.isNaN(level)) return null;
    return { type, coin, interval, levelType: elements.srType.value, level };
  }

  return null;
}

function addDemo() {
  const btcId = getCoinIdBySymbol('BTC') || '90';
  addAlert({ coin: btcId, type: 'price', direction: 'above', target: 70000, interval: 60 });
}

function hydrateTimers() {
  state.alerts.forEach((alert) => startTimer(alert));
}

function setMarketSnapshot() {
  const top = state.coins.slice(0, 6);
  const snapshot = {};
  top.forEach((coin) => { snapshot[coin.id] = coin; });
  state.prices = snapshot;
  state.lastUpdated = new Date();
  renderPrices();
  updateLastUpdated();
}

async function loadTickers({ reset = false } = {}) {
  if (state.loadingTickers) return;
  state.loadingTickers = true;
  updateStatus('Loading market data', 'warning');

  try {
    if (reset) {
      state.tickersStart = 0;
      state.coins = [];
      state.coinMap = {};
    }

    const data = await fetchTickers(state.tickersStart, state.tickersLimit);
    state.coins = [...state.coins, ...data];
    state.tickersStart += state.tickersLimit;

    data.forEach((coin) => { state.coinMap[coin.id] = coin; });

    renderCoinSelect();
    renderOverview();
    renderMarketTable();
    setMarketSnapshot();
    updateStatus('Live', 'success');
  } catch (err) {
    updateStatus('Offline', 'danger');
    console.error(err);
  } finally {
    state.loadingTickers = false;
  }
}

function populateCurrencyList() {
  elements.currencyList.innerHTML = '';
  currencyCodes.forEach((code) => {
    const option = document.createElement('option');
    option.value = code;
    elements.currencyList.appendChild(option);
  });
}

async function getForexRate() {
  const base = elements.fxBase.value.trim().toUpperCase();
  const quote = elements.fxQuote.value.trim().toUpperCase();
  if (!base || !quote) {
    showToast('Enter both base and quote currencies');
    elements.fxResult.classList.add('hidden');
    return;
  }

  updateFxStatus('Loading');
  try {
    const response = await fetch(`${API_FX}?base=${base}&symbols=${quote}`);
    if (!response.ok) throw new Error('FX rate fetch failed');
    const data = await response.json();
    const rate = data?.rates?.[quote];
    const date = data?.date;
    if (rate) {
      elements.fxResult.textContent = `${base}/${quote} = ${Number(rate).toFixed(6)} (as of ${date})`;
      state.fxCache[`${base}_${quote}`] = { rate, date };
      saveFxCache();
      updateFxStatus('Updated');
    } else {
      const cached = state.fxCache[`${base}_${quote}`];
      if (cached) {
        elements.fxResult.textContent = `${base}/${quote} = ${Number(cached.rate).toFixed(6)} (last traded ${cached.date})`;
        updateFxStatus('Last known');
      } else {
        elements.fxResult.textContent = 'No recent rate available for this pair.';
        updateFxStatus('Unavailable');
      }
    }
    elements.fxResult.classList.remove('hidden');
    elements.fxBase.value = '';
    elements.fxQuote.value = '';
  } catch (err) {
    const cached = state.fxCache[`${base}_${quote}`];
    if (cached) {
      elements.fxResult.textContent = `${base}/${quote} = ${Number(cached.rate).toFixed(6)} (last traded ${cached.date})`;
      updateFxStatus('Last known');
    } else {
      updateFxStatus('Unavailable');
      elements.fxResult.textContent = 'Unable to load rate. Check symbols or try again.';
    }
    elements.fxResult.classList.remove('hidden');
    console.error(err);
  }
}

function init() {
  loadState();
  renderAlerts();
  renderPrices();
  hydrateTimers();
  loadFxCache();
  populateCurrencyList();
  elements.fxResult.classList.add('hidden');
  updateNotifyStatus();
  updateAlertFields();
  renderMarketTable();

  elements.alertType.addEventListener('change', updateAlertFields);

  elements.form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const alert = await buildAlertFromForm();
    if (!alert) {
      showToast('Please fill in all required fields');
      return;
    }
    addAlert(alert);
    elements.form.reset();
    updateAlertFields();
  });

  elements.demoBtn.addEventListener('click', addDemo);
  elements.notifyToggleBtn.addEventListener('click', async () => {
    const enabled = elements.notifyToggleBtn.dataset.enabled === 'true';
    if (!enabled) {
      await requestNotifications();
      if (Notification.permission === 'granted') {
        elements.notifyToggleBtn.dataset.enabled = 'true';
      }
    } else {
      elements.notifyToggleBtn.dataset.enabled = 'false';
    }
    updateNotifyStatus();
  });
  elements.refreshMarket.addEventListener('click', () => loadTickers({ reset: true }));
  elements.loadMore.addEventListener('click', () => loadTickers());
  elements.fxBtn.addEventListener('click', getForexRate);
  elements.closeMarketData.addEventListener('click', () => {
    elements.marketDataCard.classList.add('hidden');
  });
  elements.globalSearchBtn.addEventListener('click', () => {
    const query = elements.globalSearch.value.trim();
    if (query && state.coins.length === 0) {
      loadTickers({ reset: true });
      return;
    }
    renderMarketTable();
  });
  elements.globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      elements.globalSearchBtn.click();
    }
  });
}

init();
