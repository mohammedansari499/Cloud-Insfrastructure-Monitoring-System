const express = require('express');
const os = require('node:os');
const fs = require('node:fs/promises');

const app = express();
let previousCpu;
let cpuUsage = null;
let cpuCores = null;

// CPU times are cumulative. Compare two samples to measure the last second.
function sampleCpu() {
  try {
    const cores = os.cpus();
    cpuCores = cores.length || null;
    let idle = 0;
    let total = 0;
    for (const { times } of cores) {
      idle += times.idle;
      total += times.user + times.nice + times.sys + times.idle + times.irq;
    }

    cpuUsage = null;
    if (previousCpu && previousCpu.cores === cpuCores) {
      const elapsed = total - previousCpu.total;
      const idleTime = idle - previousCpu.idle;
      if (elapsed > 0 && idleTime >= 0 && idleTime <= elapsed) {
        cpuUsage = 100 * (elapsed - idleTime) / elapsed;
      }
    }
    previousCpu = { idle, total, cores: cpuCores };
  } catch (error) {
    console.error('CPU sample unavailable:', error.message);
    previousCpu = null;
    cpuUsage = null;
    cpuCores = null;
  }
}

// Linux includes reclaimable cache in MemAvailable. Other systems report free RAM.
async function readMemory() {
  const total = os.totalmem();
  let available = os.freemem();
  if (os.platform() === 'linux') {
    try {
      const info = await fs.readFile('/proc/meminfo', 'utf8');
      const match = info.match(/^MemAvailable:\s+(\d+)/m);
      if (match) available = Number(match[1]) * 1024;
    } catch {
      // Some containers restrict /proc. Keep the os.freemem() reading.
    }
  }

  if (total <= 0 || available < 0 || available > total) {
    return { ram: null, totalRamBytes: null, usedRamBytes: null, availableRamBytes: null };
  }
  const used = total - available;
  return {
    ram: 100 * used / total,
    totalRamBytes: total,
    usedRamBytes: used,
    availableRamBytes: available
  };
}

// statfs reports blocks for the filesystem containing this application.
async function readDisk() {
  try {
    const { bsize, blocks, bavail } = await fs.statfs(__dirname);
    if (bsize > 0 && blocks > 0 && bavail >= 0 && bavail <= blocks) {
      return {
        disk: 100 * (blocks - bavail) / blocks,
        totalDiskBytes: blocks * bsize,
        availableDiskBytes: bavail * bsize
      };
    }
  } catch (error) {
    console.error('Disk statistics unavailable:', error.message);
  }
  return { disk: null, totalDiskBytes: null, availableDiskBytes: null };
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/metrics', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const memory = await readMemory();
    const disk = await readDisk();
    res.json({
      cpu: cpuUsage,
      ...memory,
      ...disk,
      uptime: Math.floor(os.uptime()),
      hostname: os.hostname(),
      os: os.type() + ' ' + os.release(),
      cpuCores
    });
  } catch (error) {
    console.error('Cannot read system metrics:', error.message);
    res.status(500).json({ error: 'System metrics are temporarily unavailable.' });
  }
});

sampleCpu();
setInterval(sampleCpu, 1000);
app.listen(5000, '0.0.0.0', () => console.log('Cloud Monitor API listening on port 5000'));
