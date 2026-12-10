const API_BASE = "https://axon-api-staging.axontechno.workers.dev";
const $ = (id) => document.getElementById(id);

async function api(path) {
  const response = await fetch(API_BASE + path, { headers: { "Accept": "application/json" } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || body.message || "Request failed (" + response.status + ")");
  return body;
}
function showStatus(message) { $("dataStatus").textContent = message || ""; }
function number(value) { return Number(value || 0).toLocaleString("en-IN"); }
function renderList(id, items, labelKey) {
  const root = $(id); root.replaceChildren();
  if (!items?.length) { root.textContent = "No data available"; root.className = "data-list muted"; return; }
  root.className = "data-list";
  items.forEach(item => {
    const row = document.createElement("div"); row.className = "data-row";
    const label = document.createElement("span"); label.textContent = item[labelKey] || "Unknown";
    const count = document.createElement("span"); count.textContent = number(item.count ?? item.users ?? item.total);
    row.append(label, count); root.append(row);
  });
}
function drawGrowth(items = []) {
  const canvas = $("growthChart"), rect = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, rect.width * dpr); canvas.height = Math.max(1, rect.height * dpr);
  const ctx = canvas.getContext("2d"); ctx.scale(dpr, dpr);
  const w = rect.width, h = rect.height, pad = {l:34,r:12,t:12,b:30};
  ctx.clearRect(0,0,w,h);
  if (!items.length) { ctx.fillStyle="#888"; ctx.font="12px system-ui"; ctx.fillText("Growth history will appear after visitor tracking is connected.",pad.l,h/2); return; }
  const max = Math.max(1,...items.map(x => Number(x.visitors||0)));
  const x = i => pad.l + i * (w-pad.l-pad.r) / Math.max(1,items.length-1);
  const y = v => h-pad.b - Number(v||0)/max*(h-pad.t-pad.b);
  ctx.strokeStyle="#eceef1"; ctx.fillStyle="#777"; ctx.font="10px system-ui";
  for(let i=0;i<=4;i++){const yy=pad.t+i*(h-pad.t-pad.b)/4;ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.fillText(Math.round(max*(4-i)/4),2,yy+3);}
  ctx.strokeStyle="#333";ctx.lineWidth=2;ctx.beginPath();
  items.forEach((item,i)=>{const xx=x(i),yy=y(item.visitors);i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)});
  ctx.stroke();
  const step=Math.max(1,Math.ceil(items.length/6));
  items.forEach((item,i)=>{if(i%step===0||i===items.length-1){ctx.fillStyle="#777";ctx.fillText(String(item.date||"").slice(5),x(i)-13,h-8);}});
}
async function loadOverview() {
  showStatus("Connecting to AXON analytics…");
  try {
    const data = await api("/analytics/overview");
    $("activeUsers").textContent=number(data.active_users_5m);
    $("todayUsers").textContent=number(data.today_users);
    $("allTimeUsers").textContent=number(data.all_time_users);
    $("totalAccounts").textContent=number(data.total_accounts);
    drawGrowth(data.growth || []);
    renderList("countries",data.countries||[],"country");
    renderList("sources",data.sources||[],"source");
    $("updatedAt").textContent="Updated " + new Date().toLocaleTimeString();
    showStatus("Connected to AXON analytics.");
  } catch(error) {
    showStatus("Dashboard UI is ready. Backend connection pending: " + error.message);
  }
}
window.addEventListener("resize",()=>loadOverview());
loadOverview();
