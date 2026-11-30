const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Lưu trữ trạng thái mới nhất và lịch sử trong RAM
let latestData = {
  device: "esp32s3-a7680c",
  status: "Đang chờ tín hiệu từ trạm giám sát...",
  alert: false,
  chainsaw_avg: 0,
  gps_valid: false,
  lat: 0.0,
  lng: 0.0,
  sat: 0,
  seq: 0,
  updated_at: null
};

let logs = [];
const MAX_LOGS = 50;

// API nhận dữ liệu HTTP POST từ ESP32-S3 + SIM 4G A7680C
app.post('/api/update', (req, res) => {
  const body = req.body || {};
  const nowIso = new Date().toISOString();

  latestData = {
    device: body.device || "esp32s3-a7680c",
    status: body.status || "Đã nhận gói tin",
    alert: Boolean(body.alert),
    chainsaw_avg: Number(body.chainsaw_avg) || 0,
    gps_valid: Boolean(body.gps_valid),
    lat: Number(body.lat) || 0.0,
    lng: Number(body.lng) || 0.0,
    sat: Number(body.sat) || 0,
    seq: Number(body.seq) || (latestData.seq + 1),
    updated_at: nowIso
  };

  logs.unshift({ ...latestData });
  if (logs.length > MAX_LOGS) {
    logs.pop();
  }

  console.log(`[${nowIso}] #${latestData.seq} | Alert: ${latestData.alert} | Avg: ${latestData.chainsaw_avg}% | GPS: ${latestData.lat}, ${latestData.lng}`);
  res.status(200).json({ ok: true, seq: latestData.seq });
});

// API trả dữ liệu JSON cho giao diện web tự động làm mới
app.get('/api/data', (req, res) => {
  res.json({ latest: latestData, logs });
});

// Nút xóa lịch sử trên giao diện
app.post('/api/clear', (req, res) => {
  logs = [];
  res.json({ ok: true });
});

// Giao diện Dashboard chính
app.get('/', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hệ Thống Cảnh Báo Phá Rừng - Edge AI & 4G</title>
  <style>
    :root {
      --bg: #0f172a;
      --card: #1e293b;
      --border: #334155;
      --text: #f8fafc;
      --muted: #94a3b8;
      --safe: #10b981;
      --safe-bg: rgba(16, 185, 129, 0.15);
      --danger: #ef4444;
      --danger-bg: rgba(239, 68, 68, 0.2);
      --accent: #38bdf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.5;
      padding: 20px 16px 40px;
    }
    .container { max-width: 960px; margin: 0 auto; }
    
    /* Header */
    header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid var(--border);
    }
    .title-group h1 { font-size: 1.35rem; font-weight: 700; letter-spacing: -0.01em; }
    .title-group p { color: var(--muted); font-size: 0.875rem; }
    .live-badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--card);
      border: 1px solid var(--border);
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 0.8rem;
      color: var(--muted);
    }
    .dot {
      width: 8px; height: 8px; border-radius: 50%;
      background: var(--safe);
      box-shadow: 0 0 8px var(--safe);
      animation: pulse 2s infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.35; }
    }

    /* Banner Trạng thái chính */
    .status-banner {
      background: var(--card);
      border: 1px solid var(--border);
      border-left: 6px solid var(--safe);
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 20px;
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      transition: all 0.3s ease;
    }
    .status-banner.alert {
      border-color: var(--danger);
      border-left-width: 6px;
      background: linear-gradient(90deg, var(--danger-bg) 0%, var(--card) 100%);
      animation: alertFlash 1.5s infinite;
    }
    @keyframes alertFlash {
      0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.35); }
      50% { box-shadow: 0 0 20px 2px rgba(239, 68, 68, 0.45); }
    }
    .status-pill {
      display: inline-block;
      font-size: 0.78rem;
      font-weight: 700;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 6px;
      background: var(--safe-bg);
      color: var(--safe);
      margin-bottom: 6px;
    }
    .status-banner.alert .status-pill {
      background: var(--danger);
      color: #fff;
    }
    .status-text { font-size: 1.15rem; font-weight: 600; }
    .meta-time { font-size: 0.82rem; color: var(--muted); margin-top: 4px; }

    /* Lưới thông số */
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 18px;
    }
    .card-label {
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
      margin-bottom: 8px;
    }
    .card-value { font-size: 1.65rem; font-weight: 700; }
    .card-sub { font-size: 0.85rem; color: var(--muted); margin-top: 6px; }

    /* Thanh đo AI */
    .progress-bg {
      width: 100%; height: 10px;
      background: #0f172a;
      border-radius: 999px;
      overflow: hidden;
      margin-top: 10px;
    }
    .progress-fill {
      height: 100%; width: 0%;
      background: var(--safe);
      transition: width 0.4s ease, background 0.3s ease;
    }
    .progress-fill.high { background: var(--danger); }

    /* Nút bấm */
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 0.85rem;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      border: 1px solid var(--border);
      background: #0f172a;
      color: var(--text);
      transition: 0.2s;
      margin-top: 10px;
    }
    .btn:hover { border-color: var(--accent); color: var(--accent); }
    .btn.disabled { opacity: 0.45; pointer-events: none; }
    .btn-sm { padding: 5px 10px; font-size: 0.78rem; margin-top: 0; }

    /* Bảng lịch sử */
    .table-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }
    .table-header h2 { font-size: 1.05rem; }
    .table-wrap {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 12px;
      overflow-x: auto;
    }
    table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    th, td { padding: 12px 14px; text-align: left; border-bottom: 1px solid var(--border); }
    th { color: var(--muted); font-weight: 600; font-size: 0.78rem; text-transform: uppercase; background: rgba(15, 23, 42, 0.4); }
    tr:last-child td { border-bottom: none; }
    .badge-ok { color: var(--safe); font-weight: 600; }
    .badge-err { color: var(--danger); font-weight: 700; }
    .empty-row { text-align: center; color: var(--muted); padding: 24px; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="title-group">
        <h1>🌲 Giám Sát Chống Phá Rừng (Edge AI + 4G)</h1>
        <p>Trạm nút cảm biến ESP32-S3 • INMP441 • NEO-6M • SIM A7680C</p>
      </div>
      <div class="live-badge">
        <span class="dot"></span>
        <span id="connText">Đang đồng bộ trực tiếp</span>
      </div>
    </header>

    <div id="statusBanner" class="status-banner">
      <div>
        <span id="statusPill" class="status-pill">MÔI TRƯỜNG BÌNH THƯỜNG</span>
        <div id="statusText" class="status-text">Đang chờ tín hiệu từ SIM 4G...</div>
        <div id="updatedAt" class="meta-time">Chưa có dữ liệu gửi lên</div>
      </div>
      <div style="text-align: right;">
        <div style="font-size: 0.8rem; color: var(--muted);">Mã thiết bị</div>
        <div id="deviceId" style="font-weight: 700; font-family: monospace;">esp32s3-a7680c</div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="card-label">Độ tin cậy máy cưa (TB trượt 5 mẫu)</div>
        <div class="card-value"><span id="avgScore">0.0</span>%</div>
        <div class="progress-bg">
          <div id="scoreBar" class="progress-fill"></div>
        </div>
        <div class="card-sub">Ngưỡng kích hoạt cảnh báo: ≥ 70.0% (tối thiểu 3/5 mẫu)</div>
      </div>

      <div class="card">
        <div class="card-label">Định vị vệ tinh GPS (NEO-6M)</div>
        <div id="gpsCoords" class="card-value" style="font-size: 1.25rem;">Chưa định vị (NOFIX)</div>
        <div id="gpsMeta" class="card-sub">Số vệ tinh: 0</div>
        <a id="mapBtn" class="btn disabled" href="#" target="_blank" rel="noopener">📍 Mở trên Google Maps</a>
      </div>

      <div class="card">
        <div class="card-label">Thống kê truyền dẫn 4G</div>
        <div class="card-value">#<span id="seqNum">0</span></div>
        <div class="card-sub">Tổng số gói tin đã tiếp nhận qua HTTP POST</div>
      </div>
    </div>

    <div class="table-header">
      <h2>Lịch sử gói tin nhận qua 4G</h2>
      <button class="btn btn-sm" onclick="clearLogs()">Xóa lịch sử</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#Seq</th>
            <th>Thời gian</th>
            <th>Trạng thái</th>
            <th>AI TB</th>
            <th>Tọa độ GPS</th>
          </tr>
        </thead>
        <tbody id="logBody">
          <tr><td colspan="5" class="empty-row">Chưa có gói tin nào được ghi nhận</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <script>
    function formatTime(iso) {
      if (!iso) return 'Chưa có dữ liệu';
      const d = new Date(iso);
      return d.toLocaleTimeString('vi-VN') + ' ' + d.toLocaleDateString('vi-VN');
    }

    async function fetchDashboard() {
      try {
        const res = await fetch('/api/data');
        const data = await res.json();
        const latest = data.latest;
        const logs = data.logs || [];

        // Cập nhật banner trạng thái
        const banner = document.getElementById('statusBanner');
        const pill = document.getElementById('statusPill');
        if (latest.alert) {
          banner.classList.add('alert');
          pill.textContent = '🚨 CẢNH BÁO PHÁT HIỆN MÁY CƯA';
        } else {
          banner.classList.remove('alert');
          pill.textContent = '✅ MÔI TRƯỜNG BÌNH THƯỜNG';
        }

        document.getElementById('statusText').textContent = latest.status;
        document.getElementById('deviceId').textContent = latest.device;
        document.getElementById('updatedAt').textContent = 'Cập nhật lúc: ' + formatTime(latest.updated_at);
        document.getElementById('seqNum').textContent = latest.seq;

        // Cập nhật AI score
        const score = Number(latest.chainsaw_avg || 0).toFixed(1);
        document.getElementById('avgScore').textContent = score;
        const bar = document.getElementById('scoreBar');
        bar.style.width = Math.min(100, Math.max(0, score)) + '%';
        if (latest.alert || score >= 70) {
          bar.classList.add('high');
        } else {
          bar.classList.remove('high');
        }

        // Cập nhật GPS
        const gpsCoords = document.getElementById('gpsCoords');
        const gpsMeta = document.getElementById('gpsMeta');
        const mapBtn = document.getElementById('mapBtn');
        if (latest.gps_valid && (latest.lat !== 0 || latest.lng !== 0)) {
          const latStr = Number(latest.lat).toFixed(6);
          const lngStr = Number(latest.lng).toFixed(6);
          gpsCoords.textContent = latStr + ', ' + lngStr;
          gpsMeta.textContent = 'Trạng thái: Đã khóa tọa độ (FIX) • Vệ tinh: ' + (latest.sat || 0);
          mapBtn.href = 'https://www.google.com/maps?q=' + latStr + ',' + lngStr;
          mapBtn.classList.remove('disabled');
        } else {
          gpsCoords.textContent = 'Chưa định vị (NOFIX)';
          gpsMeta.textContent = 'Số vệ tinh: ' + (latest.sat || 0) + ' (Đưa module GPS ra nơi thoáng trời)';
          mapBtn.href = '#';
          mapBtn.classList.add('disabled');
        }

        // Cập nhật bảng lịch sử
        const tbody = document.getElementById('logBody');
        if (logs.length === 0) {
          tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Chưa có gói tin nào được ghi nhận</td></tr>';
        } else {
          tbody.innerHTML = logs.map(item => {
            const stateHtml = item.alert
              ? '<span class="badge-err">CẢNH BÁO</span>'
              : '<span class="badge-ok">Bình thường</span>';
            const gpsText = (item.gps_valid && (item.lat !== 0 || item.lng !== 0))
              ? Number(item.lat).toFixed(5) + ', ' + Number(item.lng).toFixed(5)
              : 'NOFIX';
            return '<tr>' +
              '<td>#' + item.seq + '</td>' +
              '<td>' + formatTime(item.updated_at) + '</td>' +
              '<td>' + stateHtml + '</td>' +
              '<td>' + Number(item.chainsaw_avg || 0).toFixed(1) + '%</td>' +
              '<td>' + gpsText + '</td>' +
            '</tr>';
          }).join('');
        }
      } catch (e) {
        document.getElementById('connText').textContent = 'Mất kết nối tới server';
      }
    }

    async function clearLogs() {
      await fetch('/api/clear', { method: 'POST' });
      fetchDashboard();
    }

    fetchDashboard();
    setInterval(fetchDashboard, 2000);
  </script>
</body>
</html>`);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});