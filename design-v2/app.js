const bills = [
  { month: "Mayıs", short: "MAY", year: "2026", electric: "284 kWh", electricCost: "₺ 862,40", water: "8,4 m³", waterCost: "₺ 246,00", note: "Bu ay elektrik tüketimin geçen aya göre %8 azaldı." },
  { month: "Nisan", short: "NİS", year: "2026", electric: "320 kWh", electricCost: "₺ 971,20", water: "9,6 m³", waterCost: "₺ 281,50", note: "Baharın ilk günlerinde tüketimin dengeli seyretti." },
  { month: "Mart", short: "MAR", year: "2026", electric: "348 kWh", electricCost: "₺ 1.054,60", water: "10,1 m³", waterCost: "₺ 296,00", note: "Bu ay evde daha fazla zaman geçirdin." },
  { month: "Şubat", short: "ŞUB", year: "2026", electric: "365 kWh", electricCost: "₺ 1.103,30", water: "9,8 m³", waterCost: "₺ 288,40", note: "Kış günlerinde ısınma tüketimin biraz arttı." },
  { month: "Ocak", short: "OCA", year: "2026", electric: "396 kWh", electricCost: "₺ 1.184,90", water: "11,2 m³", waterCost: "₺ 324,10", note: "Yeni yıla küçük tasarruf hedefleriyle başladın." },
  { month: "Aralık", short: "ARA", year: "2025", electric: "374 kWh", electricCost: "₺ 1.126,50", water: "10,5 m³", waterCost: "₺ 307,70", note: "Yılın son ayında tüketimini takip ettin." },
  { month: "Kasım", short: "KAS", year: "2025", electric: "342 kWh", electricCost: "₺ 1.035,00", water: "9,3 m³", waterCost: "₺ 274,20", note: "İlk hikâyen burada başlıyor." },
];
const usage = [342, 374, 396, 365, 348, 320, 284];
const labels = ["KAS", "ARA", "OCA", "ŞUB", "MAR", "NİS", "MAY"];
const views = {
  overview: ["Genel bakış", "Bu ay evinin özeti ve küçük kazanımların."],
  consumption: ["Tüketimin", "Elektrik ve su kullanımın, ay ay anlaşılır bir görünümde."],
  bills: ["Fatura hikâyelerin", "Geçmiş ayların küçük dairelerde saklı."],
  games: ["Oyun molası", "Kısa oyunlarla enerji bilgini tazele, puanını artır."],
  credits: ["Enerji puanların", "Puanların küçük oyunlarla ve sürdürülebilir alışkanlıklarla büyür."],
  plans: ["Kredi planları", "Haftalık ya da aylık planını seç; kredilerin sana göre yenilensin."],
  goals: ["Bu haftanın hedefleri", "Küçük adımlarla daha hafif bir enerji izi."],
  profile: ["Profilin", "Döngü deneyimini kendine göre düzenle."],
  settings: ["Ayarlar", "Hatırlatmalarını ve görünümünü düzenle."],
};
let credits = Number(localStorage.getItem("dongu-demo-credits") || 1240);
let gameSolved = localStorage.getItem("dongu-demo-game-solved") === "true";
let toastTimer;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const storyList = $("#story-list");
const chart = $("#usage-chart");
const creditTotal = $("#credit-total");
const storyDialog = $("#story-dialog");
const gameDialog = $("#game-dialog");
const planDialog = $("#plan-dialog");

function renderStories(filter = "") {
  storyList.replaceChildren();
  bills.filter((bill) => `${bill.month} ${bill.short} ${bill.year}`.toLocaleLowerCase("tr").includes(filter.toLocaleLowerCase("tr"))).forEach((bill) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "story-item";
    button.setAttribute("aria-label", `${bill.month} ${bill.year} fatura hikâyesini aç`);
    button.innerHTML = `<span class="story-ring"><span class="story-inner">${bill.short}</span></span><span class="story-label">${bill.month}</span>`;
    button.addEventListener("click", () => openBill(bill));
    storyList.append(button);
  });
  if (!storyList.children.length) storyList.innerHTML = '<p class="story-empty">Bu aya ait bir hikâye bulamadım.</p>';
}

function renderChart() {
  chart.replaceChildren();
  const peak = Math.max(...usage);
  usage.forEach((value, index) => {
    const bar = document.createElement("button");
    bar.type = "button";
    bar.className = `chart-bar${index === usage.length - 1 ? " is-current" : ""}`;
    bar.style.setProperty("--bar-height", `${Math.round((value / peak) * 94)}px`);
    bar.dataset.label = labels[index];
    bar.setAttribute("aria-label", `${labels[index]} ayında ${value} kilovatsaat`);
    bar.title = `${labels[index]} · ${value} kWh`;
    bar.addEventListener("click", () => showToast(`${labels[index]} ayında ${value} kWh elektrik kullandın.`));
    chart.append(bar);
  });
}

function openBill(bill) {
  $("#dialog-title").textContent = `${bill.month} ${bill.year}`;
  $("#dialog-description").textContent = bill.note;
  $("#dialog-electric").textContent = bill.electric;
  $("#dialog-electric-cost").textContent = bill.electricCost;
  $("#dialog-water").textContent = bill.water;
  $("#dialog-water-cost").textContent = bill.waterCost;
  storyDialog.showModal();
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function goToView(view) {
  const [title, message] = views[view] || views.overview;
  $$(".nav-bubble").forEach((button) => button.classList.toggle("is-active", button.dataset.view === view));
  if (view === "games") {
    gameSolved ? showToast("Bu mini oyunu tamamladın. Yeni oyun yakında!") : gameDialog.showModal();
    return;
  }
  if (view === "plans") {
    $("#plan-result").textContent = "";
    $("#plan-balance").textContent = credits.toLocaleString("tr-TR");
    planDialog.showModal();
    return;
  }
  if (view === "bills") $("#stories-title").textContent = title;
  else $("#stories-title").textContent = "Fatura hikâyelerin";
  if (view === "plans") {
    showToast("Demo görünümü · Gerçek bir üyelik veya ödeme başlatılmadı.");
  } else if (view !== "overview" && view !== "consumption" && view !== "bills") {
    showToast(`${title} · ${message}`);
  } else if (view === "consumption") {
    $("#consumption-card").scrollIntoView({ behavior: "smooth", block: "center" });
  }
}

function updateCredits() {
  creditTotal.textContent = credits.toLocaleString("tr-TR");
  $("#plan-balance").textContent = credits.toLocaleString("tr-TR");
  localStorage.setItem("dongu-demo-credits", String(credits));
}

function setupGame() {
  const result = $("#game-result");
  $$("[data-answer]", gameDialog).forEach((answer) => answer.addEventListener("click", () => {
    if (gameSolved) return;
    const correct = answer.dataset.answer === "right";
    answer.classList.add(correct ? "is-correct" : "is-wrong");
    if (correct) {
      credits += 30;
      gameSolved = true;
      localStorage.setItem("dongu-demo-game-solved", "true");
      updateCredits();
      result.textContent = "Doğru! 30 puan hesabına eklendi. ✦";
      showToast("Tebrikler, 30 enerji puanı kazandın!");
      $$("[data-answer]", gameDialog).forEach((button) => { button.disabled = true; });
    } else {
      result.textContent = "Bir kez daha düşün; cihazlar beklemede de enerji kullanabilir.";
    }
  }));
}

function setupPlans() {
  $$('[data-plan]', planDialog).forEach((button) => button.addEventListener("click", () => {
    const cost = Number(button.dataset.cost);
    const label = button.dataset.plan === "weekly" ? "Haftalık" : "Aylık";
    const result = $("#plan-result");
    if (credits < cost) {
      result.textContent = "Bu plan için biraz daha puan gerekiyor. Mini oyunda puan kazanabilirsin.";
      return;
    }
    credits -= cost;
    updateCredits();
    localStorage.setItem("dongu-demo-plan", button.dataset.plan);
    result.textContent = `${label} demo planı ${cost.toLocaleString("tr-TR")} puanla etkinleştirildi.`;
    showToast(`${label} planı demo olarak etkinleştirildi.`);
  }));
}

function setupNavigation() {
  $$('[data-view]').forEach((button) => button.addEventListener("click", () => goToView(button.dataset.view)));
  $$('[data-close-dialog]').forEach((button) => button.addEventListener("click", () => button.closest("dialog")?.close()));
  [storyDialog, gameDialog].forEach((dialog) => dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }));
  planDialog.addEventListener("click", (event) => { if (event.target === planDialog) planDialog.close(); });
  $("#search-toggle").addEventListener("click", () => {
    const field = $("#search-field");
    const open = field.classList.toggle("is-open");
    if (open) $("#bill-search").focus();
    else { $("#bill-search").value = ""; renderStories(); }
  });
  $("#bill-search").addEventListener("input", (event) => renderStories(event.target.value.trim()));
  $("#range-picker").addEventListener("click", () => showToast("Grafik şu an son 6 ayı gösteriyor."));
}

function setupAmbientLines() {
  const canvas = $("#ambient");
  const ctx = canvas.getContext("2d", { alpha: true });
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pointer = { x: innerWidth * .5, y: innerHeight * .5, tx: innerWidth * .5, ty: innerHeight * .5 };
  let width = 0, height = 0, dpr = 1, raf = 0;
  const points = [];
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    width = innerWidth; height = innerHeight;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    points.length = 0;
    const step = width < 700 ? 37 : 44;
    for (let y = -step; y < height + step; y += step) {
      for (let x = -step; x < width + step; x += step) points.push({ x: x + (Math.random() - .5) * 13, y: y + (Math.random() - .5) * 13, phase: Math.random() * 7, tint: Math.random() });
    }
  }
  function draw(time = 0) {
    ctx.clearRect(0, 0, width, height);
    pointer.x += (pointer.tx - pointer.x) * .035;
    pointer.y += (pointer.ty - pointer.y) * .035;
    for (const p of points) {
      const dx = pointer.x - p.x, dy = pointer.y - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const influence = Math.max(0, 1 - dist / 260);
      const drift = reducedMotion ? 0 : Math.sin(time * .00035 + p.phase) * 2;
      const bendX = p.x + dx * influence * .055;
      const bendY = p.y + dy * influence * .055 + drift;
      const alpha = .12 + influence * .28;
      ctx.strokeStyle = p.tint > .72 ? `rgba(133,125,224,${alpha})` : `rgba(77,171,164,${alpha})`;
      ctx.lineWidth = .7 + influence * .45;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + dx * influence * .018, p.y + dy * influence * .018, bendX, bendY);
      ctx.stroke();
      ctx.fillStyle = `rgba(112,156,183,${.2 + influence * .3})`;
      ctx.beginPath(); ctx.arc(bendX, bendY, 1.05 + influence * .45, 0, Math.PI * 2); ctx.fill();
    }
    if (!reducedMotion) raf = requestAnimationFrame(draw);
  }
  window.addEventListener("pointermove", (event) => { pointer.tx = event.clientX; pointer.ty = event.clientY; }, { passive: true });
  window.addEventListener("resize", resize, { passive: true });
  resize(); draw();
  if (reducedMotion) window.addEventListener("pointermove", () => draw(), { passive: true });
  window.addEventListener("pagehide", () => cancelAnimationFrame(raf), { once: true });
}

renderStories();
renderChart();
updateCredits();
setupGame();
setupPlans();
setupNavigation();
setupAmbientLines();
