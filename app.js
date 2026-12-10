const API_BASE = "https://axon-api-staging.axontechno.workers.dev";
const $ = (id) => document.getElementById(id);
let token = sessionStorage.getItem("axon_admin_token") || "";
let accountPage = 0;
const pageSize = 25;
const headers = () => ({ "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) });

async function api(path, options = {}) {
  const response = await fetch(API_BASE + path, { ...options, headers: { ...headers(), ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || body.message || "Request failed (" + response.status + ")");
  return body;
}
function showStatus(id, message) { $(id).textContent = message || ""; }
$("passwordForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("loginButton");
  button.disabled = true;
  showStatus("loginStatus", "Checking password…");
  try {
    const result = await api("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({ password: $("password").value })
    });
    token = result.access_token || "";
    if (!token) throw new Error("The server did not return an admin session.");
    sessionStorage.setItem("axon_admin_token", token);
    $("password").value = "";
    openDashboard();
  } catch (error) {
    showStatus("loginStatus", error.message);
    $("password").select();
  } finally {
    button.disabled = false;
  }
});
$("logoutButton").addEventListener("click", async () => {
  try { if (token) await api("/admin/auth/logout", { method: "POST" }); } catch {}
  token = "";
  sessionStorage.removeItem("axon_admin_token");
  $("dashboardView").hidden = true;
  $("loginView").hidden = false;
  showStatus("loginStatus", "Dashboard locked.");
});
$("loadMore").addEventListener("click", () => loadAccounts(true));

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
  const max = Math.max(1,...items.flatMap(x => [Number(x.visitors||0),Number(x.accounts||0)]));
  const x = i => pad.l + i * (w-pad.l-pad.r) / Math.max(1,items.length-1);
  const y = v => h-pad.b - Number(v||0)/max*(h-pad.t-pad.b);
  ctx.strokeStyle="#eceef1"; ctx.fillStyle="#777"; ctx.font="10px system-ui";
  for(let i=0;i<=4;i++){const yy=pad.t+i*(h-pad.t-pad.b)/4;ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(w-pad.r,yy);ctx.stroke();ctx.fillText(Math.round(max*(4-i)/4),2,yy+3);}
  [["visitors","#333"],["accounts","#9ca3af"]].forEach(([key,color])=>{ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();items.forEach((item,i)=>{const xx=x(i),yy=y(item[key]);i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)});ctx.stroke();});
  const step=Math.max(1,Math.ceil(items.length/6));
  items.forEach((item,i)=>{if(i%step===0||i===items.length-1){ctx.fillStyle="#777";ctx.fillText(String(item.date||"").slice(5),x(i)-13,h-8);}});
}
async function loadOverview() {
  const data = await api("/admin/analytics/overview");
  $("activeUsers").textContent=number(data.active_users_5m);
  $("todayUsers").textContent=number(data.today_users);
  $("allTimeUsers").textContent=number(data.all_time_users);
  $("totalAccounts").textContent=number(data.total_accounts);
  drawGrowth(data.growth || []);
  renderList("countries",data.countries||[],"country");
  renderList("sources",data.sources||[],"source");
  $("updatedAt").textContent="Updated " + new Date().toLocaleTimeString();
}
async function loadAccounts(append = false) {
  const data = await api("/admin/analytics/accounts?page="+accountPage+"&limit="+pageSize);
  const body = $("accountsBody");
  if (!append) body.replaceChildren();
  (data.accounts||[]).forEach(account => {
    const tr=document.createElement("tr");
    [account.email,account.created_at].forEach((value,index)=>{const td=document.createElement("td");td.textContent=index===0?(value||"—"):(value?new Date(value).toLocaleString():"—");tr.append(td);});
    body.append(tr);
  });
  $("accountsCount").textContent="Showing "+body.rows.length+" of "+number(data.total);
  $("loadMore").hidden=body.rows.length>=Number(data.total||0);
  accountPage++;
}
async function openDashboard() {
  $("loginView").hidden=true; $("dashboardView").hidden=false;
  accountPage=0;
  showStatus("dataStatus","Loading analytics…");
  try {
    await Promise.all([loadOverview(),loadAccounts(false)]);
    showStatus("dataStatus","");
  } catch(error) {
    showStatus("dataStatus",error.message);
    if (/session|unauthori[sz]ed|sign in/i.test(error.message)) {
      token=""; sessionStorage.removeItem("axon_admin_token");
      $("dashboardView").hidden=true; $("loginView").hidden=false;
      showStatus("loginStatus","Session expired. Enter the dashboard password again.");
    }
  }
}
window.addEventListener("resize",()=>{ if(!$("dashboardView").hidden) loadOverview().catch(()=>{}); });
if(token) openDashboard();