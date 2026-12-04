const express = require("express");

const app = express();
const PORT = process.env.PORT || 10000;

const ONLY_ALERT_PACKETS = true;
const ALERT_THRESHOLD = 70.0;
const MAX_HISTORY_ITEMS = 100;

app.use(express.json({ limit: "64kb" }));

let latestAlertTelemetry = {
  device: "esp32s3-a7680c",
  status: "Chế độ chỉ nhận cảnh báo máy cưa — đang chờ tín hiệu...",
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
  alert_count: 0,
  updated_at: null,
  updated_at_vi: null
};

let historyLogs = [];

function toFiniteNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function isChainsawAlertPacket(body, chainsawAvg) {
  if (Boolean(body.alert)) return true;
  if (chainsawAvg >= ALERT_THRESHOLD) return true;
  const st = String(body.status || "").toLowerCase();
  return st.includes("cảnh báo") || st.includes("alert") || st.includes("máy cưa");
}

app.post("/api/update", (req, res) => {
  console.log("[POST /api/update] Received:", JSON.stringify(req.body));

  const body = req.body || {};
  const chainsawAvg = toFiniteNumber(body.chainsaw_avg, 0);
  const isAlert = isChainsawAlertPacket(body, chainsawAvg);

  if (ONLY_ALERT_PACKETS && !isAlert) {
    console.log("[POST /api/update] Ignored (no chainsaw alert). seq:", body.seq);
    return res.status(200).json({
      ok: true,
      accepted: false,
      ignored: true,
      reason: "Only chainsaw alert packets are accepted"
    });
  }

  const nowIso = new Date().toISOString();
  const nowVi = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  const nextSeq = Math.max(0, Math.floor(toFiniteNumber(body.seq, latestAlertTelemetry.seq + 1)));
  const nextAlertCount = latestAlertTelemetry.alert_count + 1;

  latestAlertTelemetry = {
    device: typeof body.device === "string" && body.device.trim() ? body.device.trim() : "esp32s3-a7680c",
    status: typeof body.status === "string" && body.status.trim() ? body.status.trim() : "Cảnh báo phát hiện máy cưa",
    alert: true,
    chainsaw_avg: chainsawAvg,
    gps_valid: Boolean(body.gps_valid),
    lat: toFiniteNumber(body.lat, 0),
    lng: toFiniteNumber(body.lng, 0),
    sat: Math.max(0, Math.floor(toFiniteNumber(body.sat, 0))),
    dht_valid: Boolean(body.dht_valid),
    temp: toFiniteNumber(body.temp, 0),
    hum: toFiniteNumber(body.hum, 0),
    seq: nextSeq,
    alert_count: nextAlertCount,
    updated_at: nowIso,
    updated_at_vi: nowVi
  };

  historyLogs.unshift({
    seq: latestAlertTelemetry.seq,
    time: nowVi,
    status: latestAlertTelemetry.status,
    alert: true,
    chainsaw_avg: latestAlertTelemetry.chainsaw_avg,
    gps_valid: latestAlertTelemetry.gps_valid,
    lat: latestAlertTelemetry.lat,
    lng: latestAlertTelemetry.lng,
    sat: latestAlertTelemetry.sat,
    dht_valid: latestAlertTelemetry.dht_valid,
    temp: latestAlertTelemetry.temp,
    hum: latestAlertTelemetry.hum
  });

  if (historyLogs.length > MAX_HISTORY_ITEMS) {
    historyLogs.length = MAX_HISTORY_ITEMS;
  }

  console.log("[POST /api/update] Accepted ALERT seq:", latestAlertTelemetry.seq, "total alerts:", nextAlertCount);
  res.status(200).json({
    ok: true,
    accepted: true,
    seq: latestAlertTelemetry.seq,
    alert_count: nextAlertCount
  });
});

app.get("/api/status", (req, res) => {
  res.json({
    latest: latestAlertTelemetry,
    history: historyLogs
  });
});

app.post("/api/clear", (req, res) => {
  historyLogs = [];
  latestAlertTelemetry.alert_count = 0;
  res.json({ ok: true });
});

app.get("/", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.type("html").send(
    "<!DOCTYPE html>" +
    "<html lang='vi'>" +
    "<head>" +
    "<meta charset='UTF-8' />" +
    "<meta name='viewport' content='width=device-width, initial-scale=1.0' />" +
    "<title>Giám Sát Chống Phá Rừng (Edge AI + 4G)</title>" +
    "<style>" +
    ":root{--bg:#0b111e;--card:#121b2e;--card2:#172238;--border:#243352;--text:#e6edf7;--muted:#8fa1bf;--ok:#10b981;--warn:#ef4444;--accent:#38bdf8}" +
    "*{box-sizing:border-box;margin:0;padding:0}" +
    "body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--text);padding:20px}" +
    ".wrap{max-width:1160px;margin:0 auto}" +
    ".hdr{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px}" +
    ".title{font-size:20px;font-weight:700}" +
    ".sub{font-size:13px;color:var(--muted)}" +
    ".badge{display:inline-flex;align-items:center;gap:8px;background:var(--card);border:1px solid var(--border);padding:7px 12px;border-radius:999px;font-size:13px}" +
    ".dot{width:8px;height:8px;border-radius:50%;background:var(--ok)}" +
    ".banner{background:var(--card);border:1px solid var(--border);border-left:5px solid var(--accent);border-radius:12px;padding:16px 18px;margin-bottom:16px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px}" +
    ".banner.alert{border-left-color:var(--warn);background:rgba(239,68,68,0.15)}" +
    ".tag{display:inline-block;font-size:11px;font-weight:700;padding:4px 10px;border-radius:6px;background:rgba(56,189,248,0.15);color:var(--accent);margin-bottom:6px}" +
    ".banner.alert .tag{background:rgba(239,68,68,0.25);color:#fca5a5}" +
    ".st{font-size:17px;font-weight:600}" +
    ".meta{font-size:12px;color:var(--muted);margin-top:4px}" +
    ".dev{text-align:right;font-size:13px;color:var(--muted)}" +
    ".dev strong{display:block;color:var(--text);font-size:14px}" +
    ".grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px;margin-bottom:18px}" +
    ".card{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px}" +
    ".clbl{font-size:12px;color:var(--muted);text-transform:uppercase;margin-bottom:8px}" +
    ".cval{font-size:24px;font-weight:700;margin-bottom:6px}" +
    ".csub{font-size:12px;color:var(--muted)}" +
    ".bar{height:8px;background:var(--card2);border-radius:999px;overflow:hidden;margin:8px 0}" +
    ".fill{height:100%;width:0;background:var(--warn);transition:width .25s}" +
    ".btn{display:inline-flex;align-items:center;gap:6px;background:var(--card2);color:var(--text);border:1px solid var(--border);padding:7px 12px;border-radius:8px;font-size:12px;cursor:pointer;text-decoration:none;margin-top:8px}" +
    ".h-hdr{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}" +
    ".tbl-wrap{background:var(--card);border:1px solid var(--border);border-radius:12px;overflow-x:auto}" +
    "table{width:100%;border-collapse:collapse;font-size:13px}" +
    "th,td{padding:11px 14px;text-align:left;border-bottom:1px solid var(--border);white-space:nowrap}" +
    "th{background:var(--card2);color:var(--muted);font-size:12px}" +
    ".warn{color:#f87171;font-weight:700}" +
    "</style>" +
    "</head>" +
    "<body>" +
    "<div class='wrap'>" +
    "<div class='hdr'>" +
    "<div><div class='title'>🌲 Giám Sát Chống Phá Rừng (Edge AI + 4G)</div><div class='sub'>Trạm nút cảm biến ESP32-S3 • INMP441 • DHT11 • NEO-6M • SIM A7680C • Chỉ nhận cảnh báo máy cưa</div></div>" +
    "<div class='badge'><span class='dot' id='dot'></span><span id='liveTxt'>Đang đồng bộ trực tiếp</span></div>" +
    "</div>" +
    "<div class='banner' id='banner'>" +
    "<div><span class='tag' id='tag'>CHỈ NHẬN CẢNH BÁO MÁY CƯA</span><div class='st' id='stTxt'>Chế độ chỉ nhận cảnh báo máy cưa — đang chờ tín hiệu...</div><div class='meta' id='updTxt'>Cập nhật lúc: Chưa có cảnh báo</div></div>" +
    "<div class='dev'><span>Mã thiết bị</span><strong id='devId'>esp32s3-a7680c</strong></div>" +
    "</div>" +
    "<div class='grid'>" +
    "<div class='card'><div class='clbl'>Độ tin cậy máy cưa (TB trượt 5 mẫu)</div><div class='cval' id='aiVal'>0.0%</div><div class='bar'><div class='fill' id='aiBar'></div></div><div class='csub'>Ngưỡng kích hoạt cảnh báo: ≥ 70.0% (tối thiểu 3/5 mẫu)</div></div>" +
    "<div class='card'><div class='clbl'>Nhiệt độ & Độ ẩm (DHT11)</div><div class='cval' id='dhtVal'>-- °C / -- %</div><div class='csub' id='dhtSub'>Đang chờ gói tin cảnh báo từ DHT11</div></div>" +
    "<div class='card'><div class='clbl'>Định vị vệ tinh GPS (NEO-6M)</div><div class='cval' id='gpsVal' style='font-size:19px'>Chưa định vị (NOFIX)</div><div class='csub' id='gpsSub'>Số vệ tinh: 0</div><a class='btn' id='mapBtn' href='#' target='_blank' rel='noopener' style='display:none'>📍 Mở trên Google Maps</a></div>" +
    "<div class='card'><div class='clbl'>Gói tin cảnh báo tiếp nhận</div><div class='cval' id='seqVal'>#0</div><div class='csub'>Chỉ lưu gói tin có cảnh báo máy cưa qua HTTP POST</div></div>" +
    "</div>" +
    "<div class='h-hdr'><h3>Lịch sử gói tin cảnh báo qua 4G</h3><button class='btn' id='clearBtn' type='button'>Xóa lịch sử</button></div>" +
    "<div class='tbl-wrap'><table><thead><tr><th>#SEQ</th><th>THỜI GIAN</th><th>TRẠNG THÁI</th><th>AI TB</th><th>NHIỆT / ẨM</th><th>TỌA ĐỘ GPS</th></tr></thead><tbody id='tbody'><tr><td colspan='6' style='text-align:center;color:#8fa1bf'>Chưa có gói tin cảnh báo máy cưa nào được ghi nhận</td></tr></tbody></table></div>" +
    "</div>" +
    "<script>" +
    "function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;');}" +
    "document.getElementById('clearBtn').addEventListener('click',function(){fetch('/api/clear',{method:'POST'}).then(function(){poll();});});" +
    "function poll(){" +
    "fetch('/api/status?t='+Date.now(),{cache:'no-store'})" +
    ".then(function(r){return r.json();})" +
    ".then(function(d){" +
    "var latObj=d.latest||{};var hist=(d.history||[]).filter(function(x){return Boolean(x.alert)||Number(x.chainsaw_avg||0)>=70;});" +
    "var hasAlert=Boolean(latObj.alert)||hist.length>0;" +
    "var bn=document.getElementById('banner');var tg=document.getElementById('tag');" +
    "if(hasAlert){bn.className='banner alert';tg.textContent='⚠️ CẢNH BÁO MÁY CƯA';}" +
    "else{bn.className='banner';tg.textContent='CHỈ NHẬN CẢNH BÁO MÁY CƯA';}" +
    "document.getElementById('stTxt').textContent=latObj.status||'Chế độ chỉ nhận cảnh báo máy cưa — đang chờ tín hiệu...';" +
    "document.getElementById('updTxt').textContent='Cập nhật lúc: '+(latObj.updated_at_vi||'Chưa có cảnh báo');" +
    "document.getElementById('devId').textContent=latObj.device||'esp32s3-a7680c';" +
    "var avg=Number(latObj.chainsaw_avg||0);" +
    "document.getElementById('aiVal').textContent=avg.toFixed(1)+'%';" +
    "document.getElementById('aiBar').style.width=Math.max(0,Math.min(100,avg))+'%';" +
    "if(latObj.dht_valid){document.getElementById('dhtVal').textContent=Number(latObj.temp).toFixed(1)+' °C / '+Number(latObj.hum).toFixed(1)+' %';document.getElementById('dhtSub').textContent='Cảm biến DHT11 hoạt động bình thường';}" +
    "else{document.getElementById('dhtVal').textContent='-- °C / -- %';document.getElementById('dhtSub').textContent='Chưa có dữ liệu hợp lệ từ DHT11';}" +
    "var mb=document.getElementById('mapBtn');" +
    "if(latObj.gps_valid){var la=Number(latObj.lat).toFixed(6);var lo=Number(latObj.lng).toFixed(6);document.getElementById('gpsVal').textContent=la+', '+lo;document.getElementById('gpsSub').textContent='Đã khóa vị trí (FIX) • Vệ tinh: '+(latObj.sat||0);mb.href='https://www.google.com/maps?q='+la+','+lo;mb.style.display='inline-flex';}" +
    "else{document.getElementById('gpsVal').textContent='Chưa định vị (NOFIX)';document.getElementById('gpsSub').textContent='Số vệ tinh: '+(latObj.sat||0);mb.style.display='none';}" +
    "document.getElementById('seqVal').textContent='#'+(latObj.alert_count||hist.length||0);" +
    "var tb=document.getElementById('tbody');" +
    "if(!hist.length){tb.innerHTML=\"<tr><td colspan='6' style='text-align:center;color:#8fa1bf'>Chưa có gói tin cảnh báo máy cưa nào được ghi nhận</td></tr>\";}" +
    "else{var rows='';for(var i=0;i<hist.length;i++){var it=hist[i];" +
    "var ds=it.dht_valid?(Number(it.temp).toFixed(1)+'°C / '+Number(it.hum).toFixed(1)+'%'):'--';" +
    "var gs=it.gps_valid?(Number(it.lat).toFixed(5)+', '+Number(it.lng).toFixed(5)):'NOFIX';" +
    "rows+='<tr><td>#'+Number(it.seq||0)+'</td><td>'+esc(it.time)+'</td><td class=\"warn\">'+esc(it.status)+'</td><td>'+Number(it.chainsaw_avg||0).toFixed(1)+'%</td><td>'+esc(ds)+'</td><td>'+esc(gs)+'</td></tr>';}" +
    "tb.innerHTML=rows;}" +
    "document.getElementById('dot').style.background='#10b981';document.getElementById('liveTxt').textContent='Đang đồng bộ trực tiếp';" +
    "})" +
    ".catch(function(){document.getElementById('dot').style.background='#f59e0b';document.getElementById('liveTxt').textContent='Đang kết nối lại máy chủ...';});" +
    "}" +
    "poll();setInterval(poll,2000);" +
    "</script>" +
    "</body>" +
    "</html>"
  );
});

app.listen(PORT, () => {
  console.log("Server running on port " + PORT);
});
