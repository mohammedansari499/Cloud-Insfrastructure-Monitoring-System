const byId = id => document.getElementById(id);
const refreshButton = byId('refresh');
const message = byId('message');
let lastUpdated;

function showUsage(id, percent) {
  const card = byId(id);
  const bar = card.querySelector('progress');
  const label = card.querySelector('strong');

  // Never display a missing reading as 0%.
  bar.hidden = !Number.isFinite(percent);
  if (bar.hidden) {
    label.textContent = '—';
    return;
  }
  label.textContent = percent > 0 && percent < 0.1 ? '<0.1%' : percent.toFixed(1) + '%';
  bar.value = percent;
  bar.className = percent >= 90 ? 'critical' : percent >= 70 ? 'warning' : 'normal';
}

function formatUptime(seconds) {
  if (!Number.isFinite(seconds)) return '—';
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  return days ? `${days}d ${hours}h ${minutes}m` : `${hours}h ${minutes}m ${seconds % 60}s`;
}

function formatSize(bytes) {
  return Number.isFinite(bytes) ? (bytes / 1024 ** 3).toFixed(1) + ' GiB' : '—';
}

function showMetrics(data) {
  showUsage('cpu', data.cpu);
  showUsage('ram', data.ram);
  showUsage('disk', data.disk);
  byId('uptime').textContent = formatUptime(data.uptime);
  byId('hostname').textContent = data.hostname || '—';
  byId('os').textContent = data.os || '—';
  byId('cores').textContent = data.cpuCores ?? '—';
  byId('memorySize').textContent = formatSize(data.totalRamBytes);
  byId('diskSize').textContent = formatSize(data.totalDiskBytes);
}

function showConnection(connected, receivedMetrics) {
  byId('status').textContent = receivedMetrics ? 'Live' : connected ? 'No data' : 'Offline';
  byId('connection').textContent = connected ? 'Connected' : 'Disconnected';
  byId('status').className = receivedMetrics ? 'live' : 'off';
  byId('connection').className = connected ? 'live' : 'off';
  byId('updated').textContent = lastUpdated ? 'Last updated ' + lastUpdated : 'Waiting for data';
}

async function refresh() {
  if (refreshButton.disabled) return;
  refreshButton.disabled = true;
  const options = { signal: AbortSignal.timeout(4000), cache: 'no-store' };
  let connected = false;
  let receivedMetrics = false;
  try {
    const health = await fetch('/api/health', options);
    if (!health.ok || !(await health.json()).ok) throw new Error('API unavailable');
    connected = true;

    const response = await fetch('/api/metrics', options);
    if (!response.ok) throw new Error('Metrics unavailable');
    const metrics = await response.json();
    showMetrics(metrics);
    receivedMetrics = true;
    lastUpdated = new Date().toLocaleTimeString();

    message.hidden = Object.values(metrics).every(value => value !== null);
    message.textContent = 'Some readings are unavailable. CPU needs two samples after startup.';
  } catch {
    showMetrics({});
    message.hidden = false;
    message.textContent = connected
      ? 'Could not load metrics. Retrying in 5 seconds.'
      : 'Cannot reach the API. Retrying in 5 seconds.';
  } finally {
    showConnection(connected, receivedMetrics);
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener('click', refresh);
refresh();
setInterval(refresh, 5000);
