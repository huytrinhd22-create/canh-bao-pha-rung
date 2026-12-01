const express = require("express");

const app = express();
const PORT = process.env.PORT || 10000;

// Doi thanh true neu chi muon luu cac goi co canh bao (alert === true) vao lich su
const ONLY_ALERT_IN_HISTORY = false;
const MAX_HISTORY_ITEMS = 100;

app.use(express.json({ limit: "64kb" }));

let latestTelemetry = {
  device: "esp32s3-a7680c",
  status: "Đang chờ tín hiệu từ trạm giám sát...",
  alert: false,
  chainsaw_avg: 0.0,
  gps_valid: false,
  lat: 0.0,
  lng: 0.0,
  sat: 0,
  dht_valid: false,
  temp: 0.0,
  hum: 0.0,
  seq: 0,
  updated_at: null,
  updated_at_vi: null
};

let historyLogs = [];

function toFiniteNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

app.post("/api/update", (req, res) => {
  console.log("[POST /api/update] Received:", JSON.stringify(req.body));

  const body = req.body || {};
  const nowIso = new Date().toISOString();
  const nowVi = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

  latestTelemetry = {
    device: typeof body.device === "string" && body.device.trim() ? body.device.trim() : "esp32s3-a7680c",
    status: typeof body.status === "string" && body.status.trim() ? body.status.trim() : "Đang hoạt động",
    alert: Boolean(body.alert),
    chainsaw_avg: toFiniteNumber(body.chainsaw_avg, 0),
    gps_valid: Boolean(body.gps_valid),
    lat: toFiniteNumber(body.lat, 0),
    lng: toFiniteNumber(body.lng, 0),
    sat: Math.max(0, Math.floor(toFiniteNumber(body.sat, 0))),
    dht_valid: Boolean(body.dht_valid),
    temp: toFiniteNumber(body.temp, 0),
    hum: toFiniteNumber(body.hum, 0),
    seq: Math.max(0, Math.floor(toFiniteNumber(body.seq, latestTelemetry.seq + 1))),
    updated_at: nowIso,
    updated_at_vi: nowVi
  };

  if (!ONLY_ALERT_IN_HISTORY || latestTelemetry.alert) {
    historyLogs.unshift({
      seq: latestTelemetry.seq,
      time: nowVi,
      status: latestTelemetry.status,
      alert: latestTelemetry.alert,
      chainsaw_avg: latestTelemetry.chainsaw_avg,
      gps_valid: latestTelemetry.gps_valid,
      lat: latestTelemetry.lat,
      lng: latestTelemetry.lng,
      sat: latestTelemetry.sat,
      dht_valid: latestTelemetry.dht_valid,
      temp: latestTelemetry.temp,
      hum: latestTelemetry.hum
    });
    if (historyLogs.length > MAX_HISTORY_ITEMS) {
      historyLogs.length = MAX_HISTORY_ITEMS;
    }
  }

  console.log("[POST /api/update] Stored seq:", latestTelemetry.seq, "history length:", historyLogs.length);
  res.status(200).json({ ok: true, seq: latestTelemetry.seq });
});

app.get("/api/status", (req, res) => {
  console.log("[GET /api/status] seq:", latestTelemetry.seq, "history length:", historyLogs.length);
  res.json({
    latest: latestTelemetry,
    history: historyLogs
  });
});

app.post("/api/clear", (req, res) => {
  historyLogs = [];
  res.json({ ok: true });
});

app.get("/", (req, res) => {
  res.type("html").send(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Giám Sát Chống Phá Rừng (Edge AI + 4G)</title>
  <style>
    :root {
      --bg: #0b111e;
      --card: #121b2e;
      --card-2: #172238;
      --border: #243352;
      --text: #e6edf7;
      --muted: #8fa1bf;
      --ok: #10b981;
      --ok-bg: rgba(16, 185, 129, 0.14);
      --warn: #ef4444;
      --warn-bg: rgba(239, 68, 68, 0.16);
      --accent: #38bdf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      padding: 20px;
      line-height: 1.45;
    }
    .container { max-width: 1160px; margin: 0 auto; }
    .header {
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
      gap: 12px; margin-bottom: 18px;
    }
    .title { font-size: 20px; font-weight: 700; }
    .subtitle { font-size: 13px; color: var(--muted); }
    .live-badge {
      display: inline-flex; align-items: center; gap: 8px;
      background: var(--card); border: 1px solid var(--border);
      padding: 7px 12px; border-radius: 999px; font-size: 13px;
    }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--ok); }
    .banner {
      background: var(--card); border: 1px solid var(--border); border-left: 5px solid var(--ok);
      border-radius: 12px; padding: 16px 18px; margin-bottom: 16px;
      display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px;
    }
    .banner.alert { border-left-color: var(--warn); background: var(--warn-bg); }
    .tag {
      display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.4px;
      padding: 4px 10px; border-radius: 6px; background: var(--ok-bg); color: var(--ok); margin-bottom: 6px;
    }
    .banner.alert .tag { background: rgba(239, 68, 68, 0.25); color: #fca5a5; }
    .status-text { font-size: 17px; font-weight: 600; }
    .meta-muted { font-size: 12px; color: var(--muted); margin-top: 4px; }
    .device-box { text-align: right; font-size: 13px; color: var(--muted); }
    .device-box strong { color: var(--text); display: block; font-size: 14px; }
    .grid {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 14px; margin-bottom: 18px;
    }
    .card {
      background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 16px;
    }
    .card-label { font-size: 12px; color: var(--muted); text-transform: uppercase; margin-bottom: 8px; }
    .card-val { font-size: 24px; font-weight: 700; margin-bottom: 6px; }
    .card-sub { font-size: 12px; color: var(--muted); }
    .bar-wrap {
      height: 8px; background: var(--card-2); border-radius: 999px; overflow: hidden; margin: 8px 0;
    }
    .bar-fill { height: 100%; width: 0%; background: var(--accent); transition: width 0.25s ease; }
    .btn {
      display: inline-flex; align-items: center; gap: 6px;
      background: var(--card-2); color: var(--text); border: 1px solid var(--border);
      padding: 7px 12px; border-radius: 8px; font-size: 12px; cursor: pointer; text-decoration: none;
      margin-top: 8px;
    }
    .btn:hover { border-color: var(--accent); }
    .history-header {
      display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;
    }
    .table-wrap {
      background: var(--card); border: 1px solid var(--border); border-radius: 12px; overflow-x: auto;
    }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 11px 14px; text-align: left; border-bottom: 1px solid var(--border); white-space: nowrap; }
    th { color: var(--muted); font-size: 12px; background: var(--card-2); }
    tr:last-child td { border-bottom: none; }
    .pill-ok { color: var(--ok); font-weight: 600; }
    .pill-warn { color: #f87171; font-weight: 700; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <div class="title">🌲 Giám Sát Chống Phá Rừng (Edge AI + 4G)</div>
        <div class="subtitle">Trạm nút cảm biến ESP32-S3 • INMP441 • DHT11 • NEO-6M • SIM A7680C</div>
      </div>
      <div class="live-badge">
        <span class="dot" id="liveDot"></span>
        <span id="liveText">Đang đồng bộ trực tiếp</span>
      </div>
    </div>

    <div class="banner" id="statusBanner">
      <div>
        <span class="tag" id="statusTag">MÔI TRƯỜNG BÌNH THƯỜNG</span>
        <div class="status-text" id="statusText">Đang chờ tín hiệu từ trạm giám sát...</div>
        <div class="meta-muted" id="updatedAt">Cập nhật lúc: Chưa có dữ liệu</div>
      </div>
      <div class="device-box">
        <span>Mã thiết bị</span>
        <strong id="deviceId">esp32s3-a7680c</strong>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <div class="card-label">Độ tin cậy máy cưa (TB trượt 5 mẫu)</div>
        <div class="card-val" id="aiAvg">0.0%</div>
        <div class="bar-wrap"><div class="bar-fill" id="aiBar"></div></div>
        <div class="card-sub">Ngưỡng kích hoạt cảnh báo: ≥ 70.0% (tối thiểu 3/5 mẫu)</div>
      </div>

      <div class="card">
        <div class="card-label">Nhiệt độ & Độ ẩm (DHT11)</div>
        <div class="card-val" id="dhtVal">-- °C / -- %</div>
        <div class="card-sub" id="dhtSub">Đang chờ cảm biến DHT11 (GPIO 2)</div>
      </div>

      <div class="card">
        <div class="card-label">Định vị vệ tinh GPS (NEO-6M)</div>
        <div class="card-val" id="gpsStatus" style="font-size: 19px;">Chưa định vị (NOFIX)</div>
        <div class="card-sub" id="gpsSub">Số vệ tinh: 0 (Đưa module GPS ra nơi thoáng trời)</div>
        <a class="btn" id="mapsLink" href="#" target="_blank" rel="noopener" style="display:none;">📍 Mở trên Google Maps</a>
      </div>

      <div class="card">
        <div class="card-label">Thống kê truyền dẫn 4G</div>
        <div class="card-val" id="seqVal">#0</div>
        <div class="card-sub">Tổng số gói tin đã tiếp nhận qua HTTP POST</div>
      </div>
    </div>

    <div class="history-header">
      <h3>Lịch sử gói tin nhận qua 4G</h3>
      <button class="btn" onclick="clearHistory()">Xóa lịch sử</button>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>#SEQ</th>
            <th>THỜI GIAN</th>
            <th>TRẠNG THÁI</th>
            <th>AI TB</th>
            <th>NHIỆT / ẨM</th>
            <th>TỌA ĐỘ GPS</th>
          </tr>
        </thead>
        <tbody id="historyBody">
          <tr><td colspan="6" style="text-align:center; color: var(--muted);">Chưa có gói tin nào được ghi nhận</td></tr>
        </tbody>
      </table>
    </div>
  </div>

  <script>
    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    async function clearHistory() {
      await fetch("/api/clear", { method: "POST" });
      refreshStatus();
    }

    async function refreshStatus() {
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        if (!res.ok) throw new Error("HTTP " + res.status);
        const data = await res.json();
        const latest = data.latest || {};
        const history = data.history || [];

        const isAlert = Boolean(latest.alert);
        const banner = document.getElementById("statusBanner");
        const tag = document.getElementById("statusTag");
        banner.classList.toggle("alert", isAlert);
        tag.textContent = isAlert ? "⚠️ CẢNH BÁO PHÁ RỪNG" : "MÔI TRƯỜNG BÌNH THƯỜNG";

        document.getElementById("statusText").textContent = latest.status || "Chưa có dữ liệu";
        document.getElementById("updatedAt").textContent = "Cập nhật lúc: " + (latest.updated_at_vi || "Chưa có dữ liệu");
        document.getElementById("deviceId").textContent = latest.device || "esp32s3-a7680c";

        const avg = Number(latest.chainsaw_avg || 0);
        document.getElementById("aiAvg").textContent = avg.toFixed(1) + "%";
        const bar = document.getElementById("aiBar");
        bar.style.width = Math.max(0, Math.min(100, avg)) + "%";
        bar.style.background = isAlert ? "#ef4444" : "#38bdf8";

        if (latest.dht_valid) {
          document.getElementById("dhtVal").textContent =
            Number(latest.temp).toFixed(1) + " °C / " + Number(latest.hum).toFixed(1) + " %";
          document.getElementById("dhtSub").textContent = "Cảm biến DHT11 hoạt động bình thường";
        } else {
          document.getElementById("dhtVal").textContent = "-- °C / -- %";
          document.getElementById("dhtSub").textContent = "Chưa có dữ liệu hợp lệ từ DHT11";
        }

        const mapsBtn = document.getElementById("mapsLink");
        if (latest.gps_valid) {
          const lat = Number(latest.lat).toFixed(6);
          const lng = Number(latest.lng).toFixed(6);
          document.getElementById("gpsStatus").textContent = lat + ", " + lng;
          document.getElementById("gpsSub").textContent = "Đã khóa vị trí (FIX) • Số vệ tinh: " + (latest.sat || 0);
          mapsBtn.href = "https://www.google.com/maps?q=" + lat + "," + lng;
          mapsBtn.style.display = "inline-flex";
        } else {
          document.getElementById("gpsStatus").textContent = "Chưa định vị (NOFIX)";
          document.getElementById("gpsSub").textContent = "Số vệ tinh: " + (latest.sat || 0) + " (Đưa module GPS ra nơi thoáng trời)";
          mapsBtn.style.display = "none";
        }

        document.getElementById("seqVal").textContent = "#" + (latest.seq || 0);

        const tbody = document.getElementById("historyBody");
        if (!history.length) {
          tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color: var(--muted);">Chưa có gói tin nào được ghi nhận</td></tr>';
        } else {
          tbody.innerHTML = history.map(item => {
            const dhtStr = item.dht_valid
              ? Number(item.temp).toFixed(1) + "°C / " + Number(item.hum).toFixed(1) + "%"
              : "--";
            const gpsStr = item.gps_valid
              ? Number(item.lat).toFixed(5) + ", " + Number(item.lng).toFixed(5)
              : "NOFIX";
            const pillClass = item.alert ? "pill-warn" : "pill-ok";
            return "<tr>" +
              "<td>#" + Number(item.seq || 0) + "</td>" +
              "<td>" + escapeHtml(item.time || "") + "</td>" +
              "<td class=\"" + pillClass + "\">" + escapeHtml(item.status || "") + "</td>" +
              "<td>" + Number(item.chainsaw_avg || 0).toFixed(1) + "%</td>" +
              "<td>" + escapeHtml(dhtStr) + "</td>" +
              "<td>" + escapeHtml(gpsStr) + "</td>" +
              "</tr>";
          }).join("");
        }

        document.getElementById("liveDot").style.background = "#10b981";
        document.getElementById("liveText").textContent = "Đang đồng bộ trực tiếp";
      } catch (e) {
        document.getElementById("liveDot").style.background = "#f59e0b";
        document.getElementById("liveText").textContent = "Đang kết nối lại máy chủ...";
      }
    }

    refreshStatus();
    setInterval(refreshStatus, 2000);
  </script>
</body>
</html>`);
});

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
