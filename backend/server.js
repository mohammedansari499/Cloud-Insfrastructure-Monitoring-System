const express = require('express');
const app = express();
const prometheus = process.env.PROMETHEUS_URL || 'http://prometheus:9090';

// Ask Prometheus for one current value. A missing sample is different from zero.
async function query(expression) {
  const url = new URL('/api/v1/query', prometheus);
  url.searchParams.set('query', expression);
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`Prometheus returned HTTP ${response.status}`);

  const { data } = await response.json();
  const value = Number(data.result[0]?.value[1]);
  return Number.isFinite(value) ? value : null;
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/metrics', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const [up, cpu, ram, disk, uptime] = await Promise.all([
      query('up{job="node"}'),
      query('clamp(100 - 100 * avg(rate(node_cpu_seconds_total{job="node",mode="idle"}[1m])), 0, 100)'),
      query('100 * (1 - node_memory_MemAvailable_bytes{job="node"} / node_memory_MemTotal_bytes{job="node"})'),
      query('100 * (1 - node_filesystem_avail_bytes{job="node",mountpoint="/"} / node_filesystem_size_bytes{job="node",mountpoint="/"})'),
      query('time() - node_boot_time_seconds{job="node"}')
    ]);

    if (up !== 1) {
      const error = up === 0 ? 'Prometheus cannot reach Node Exporter.' : 'Waiting for the first Prometheus sample.';
      return res.status(503).json({ error });
    }
    // CPU needs two scrapes. Other readings can be displayed immediately.
    res.json({ cpu, ram, disk, uptime });
  } catch (error) {
    console.error('Metrics request failed:', error.message);
    res.status(503).json({ error: 'Prometheus is unavailable.' });
  }
});

app.listen(5000, '0.0.0.0', () => console.log('Monitoring API running on port 5000'));
