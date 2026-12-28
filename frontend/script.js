const statusLabel = document.getElementById('status');
const refreshButton = document.getElementById('refresh');
const message = document.getElementById('message');

// Use the same host for Grafana, with the Compose or Kubernetes port.
const grafana = new URL(window.location.origin);
grafana.port = location.port === '30080' ? '30030' : '3000';
document.getElementById('grafana').href = grafana.href;

function showReadings(metrics) {
  for (const key of ['cpu', 'ram', 'disk']) {
    const card = document.getElementById(key);
    const bar = card.querySelector('progress');
    const value = metrics[key];
    bar.hidden = !Number.isFinite(value);
    if (bar.hidden) {
      card.querySelector('strong').textContent = '—';
    } else {
      bar.value = value;
      card.querySelector('strong').textContent = value > 0 && value < 0.1 ? '<0.1%' : value.toFixed(1) + '%';
    }
  }

  const seconds = Math.floor(metrics.uptime);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  document.getElementById('uptime').textContent = Number.isFinite(metrics.uptime)
    ? `${days}d ${hours}h ${minutes}m ${seconds % 60}s` : '—';
}

async function refresh() {
  if (refreshButton.disabled) return;
  refreshButton.disabled = true;
  let problem = 'Cannot reach the monitoring API.';
  try {
    const response = await fetch('/api/metrics', { signal: AbortSignal.timeout(7000) });
    const metrics = await response.json();
    if (!response.ok) {
      problem = metrics.error || problem;
      throw new Error(problem);
    }

    showReadings(metrics);
    const complete = ['cpu', 'ram', 'disk', 'uptime'].every(key => Number.isFinite(metrics[key]));
    statusLabel.textContent = complete ? 'Monitoring active' : 'Partial data';
    statusLabel.className = complete ? 'live' : '';
    message.hidden = complete;
    message.textContent = 'Some readings are unavailable. CPU needs two samples, about 30 seconds.';
    document.getElementById('updated').textContent = 'Last updated ' + new Date().toLocaleTimeString();
  } catch {
    showReadings({});
    statusLabel.textContent = 'Unavailable';
    statusLabel.className = 'off';
    message.textContent = problem + ' Retrying automatically.';
    message.hidden = false;
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener('click', refresh);
refresh();
setInterval(refresh, 10000);
