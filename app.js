const API_BASE = "https://axon-api-staging.axontechno.workers.dev";
const $ = (id) => document.getElementById(id);

async function api(path, options = {}) {
  const response = await fetch(API_BASE + path, { cache: "no-store", ...options, credentials: "include", headers: { "Accept": "application/json", ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || body.message || "Request failed (" + response.status + ")");
  return body;
}
let latestGrowth = [];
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
    latestGrowth = data.growth || [];
    drawGrowth(latestGrowth);
    renderList("countries",data.countries||[],"country");
    renderList("sources",data.sources||[],"source");
    await loadAccounts();
    $("updatedAt").textContent="Updated " + new Date().toLocaleTimeString();
    showStatus("Connected to AXON analytics.");
  } catch(error) {
    if (error.message.includes("sign-in") || error.message.includes("sign in") || error.message.includes("401")) {
      showLogin();
      return;
    }
    showStatus("Backend connection error: " + error.message);
  }
}
async function loadAccounts() {
  const data = await api("/analytics/accounts");
  const body = $("accountsTable");
  body.replaceChildren();
  (data.accounts || []).forEach(account => {
    const tr = document.createElement("tr");
    const id = document.createElement("td"); id.textContent = account.user_id || "—";
    const email = document.createElement("td"); email.textContent = account.email || "—";
    tr.append(id, email); body.append(tr);
  });
  if (!body.children.length) {
    const tr = document.createElement("tr"), td = document.createElement("td");
    td.colSpan = 2; td.textContent = "No registered accounts found."; td.className = "muted";
    tr.append(td); body.append(tr);
  }
}
function showLogin(message = "") {
  $("dashboardView").hidden = true;
  $("loginView").hidden = false;
  $("loginStatus").textContent = message;
  $("adminPassword").value = "";
}
function showDashboard() {
  $("loginView").hidden = true;
  $("dashboardView").hidden = false;
}
$("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("loginButton"), status = $("loginStatus");
  button.disabled = true; status.textContent = "Signing in…";
  try {
    await api("/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: $("adminPassword").value })
    });
    showDashboard();
    await loadOverview();
  } catch(error) {
    status.textContent = error.message;
  } finally { button.disabled = false; }
});
$("logoutButton").addEventListener("click", async () => {
  try { await api("/admin/logout", { method: "POST" }); } catch {}
  showLogin("You have signed out.");
});
window.addEventListener("resize",()=> {
  if (!$("dashboardView").hidden) drawGrowth(latestGrowth);
});
$("refreshButton")?.addEventListener("click", () => loadOverview());
window.setInterval(() => {
  if (!$("dashboardView").hidden && document.visibilityState === "visible") loadOverview();
}, 60 * 1000);
// Restore the server-validated admin session on page load.
// The overview endpoint validates the HttpOnly cookie; no password is stored client-side.
showDashboard();
loadOverview();
