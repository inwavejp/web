(() => {
  const owners = ["佐藤 直樹", "小林 美月", "鈴木 遼", "清水 彩"];
  const phases = ["初回相談", "提案中", "見積提出", "受注"];
  const won = phases.indexOf("受注");
  const views = { home: "ダッシュボード", deals: "案件一覧", tasks: "タスク" };
  // Each month is an independent demo snapshot. The same records drive all views.
  const examples = {
    11: [
      ["顧客ポータルの構築", "日和デザイン", 1, 2, 1680000, 30, "見積書の回答を確認"],
      ["倉庫の入出庫管理", "北庭ロジスティクス", 0, 1, 2150000, 30, "画面案を共有"],
      ["採用サイトの更新", "小森工房", 3, 3, 680000, 29, "初回打ち合わせを設定"],
      ["請求書の自動発行", "青葉プランニング", 2, 0, 780000, 28, "現行の請求書を確認"],
      ["在庫データ連携", "光野商会", 2, 3, 1560000, 26],
      ["店舗別の売上集計", "草木ダイニング", 1, 2, 920000, 25, "対象店舗のリストを確認"],
      ["会員サイト構築", "風見出版", 0, 3, 2240000, 24],
      ["日報管理アプリ", "大原設備企画", 0, 1, 1300000, 21, "試作の日報フォームを送付"],
      ["見積・受注の一元化", "北庭ロジスティクス", 3, 3, 1840000, 19],
      ["予約システム連携", "すみれアトリエ", 3, 0, 640000, 18],
      ["営業資料の検索", "光野商会", 2, 3, 820000, 16],
      ["社内申請の電子化", "小森工房", 1, 3, 1640000, 13],
      ["データ移行支援", "草木ダイニング", 0, 3, 540000, 12],
      ["問い合わせの分類", "青葉プランニング", 2, 1, 490000, 10],
      ["配送状況の通知", "北庭ロジスティクス", 1, 3, 1260000, 9],
      ["ブランドサイト制作", "青葉プランニング", 3, 3, 720000, 6],
      ["商品データ整備", "すみれアトリエ", 0, 3, 880000, 4],
      ["レポートの自動化", "川瀬オフィス", 1, 3, 660000, 2]
    ],
    10: [
      ["受注データ取込", "東雲商事", 0, 3, 1260000, 31],
      ["製品カタログ制作", "三原家具", 1, 2, 880000, 30, "撮影日程を確認"],
      ["会議メモの要約", "日和デザイン", 2, 3, 380000, 27],
      ["部品の発注管理", "森崎電装", 3, 3, 1820000, 25],
      ["予約フォームの改修", "川瀬オフィス", 3, 1, 360000, 22, "希望項目を確認"],
      ["シフト管理ツール", "朝凪サービス", 1, 3, 1380000, 21],
      ["新商品紹介ページ", "三原家具", 2, 3, 420000, 18],
      ["管理台帳の統合", "森崎電装", 0, 3, 2010000, 14],
      ["問い合わせ管理", "草木ダイニング", 3, 0, 890000, 12, "担当者に日程候補を送付"],
      ["イベント申込管理", "日和デザイン", 1, 3, 1020000, 9],
      ["顧客情報の移行", "東雲商事", 2, 3, 1490000, 7],
      ["週報集計の自動化", "風見出版", 3, 3, 650000, 2]
    ]
  };

  function sampleData() {
    const months = {};
    for (const [key, rows] of Object.entries(examples)) {
      months[key] = rows.map(([title, client, owner, stage, amount, day, task = ""]) =>
        ({ title, client, owner, stage, amount, day, task, done: false }));
    }
    return months;
  }

  const app = document.querySelector(".desk");
  const get = selector => app.querySelector(selector);
  const editor = document.getElementById("editor");
  const form = editor.querySelector("form");
  const search = get(".search input");
  const month = get("#month");
  const stageFilter = get("#stage-filter");
  const ownerFilter = get("#owner-filter");
  const expand = document.getElementById("try-demo");
  const modal = document.getElementById("demo-modal");
  const host = document.querySelector(".app-host");
  const yen = new Intl.NumberFormat("ja-JP", { style: "currency", currency: "JPY" });
  let data = sampleData();
  let view = "home";
  let editing = null;
  let previousFocus;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function avatar(id) {
    const image = element("span", "avatar");
    image.dataset.person = id;
    return image;
  }

  function revenueSeries(rows, days) {
    const totals = Array(days).fill(0);
    for (const row of rows) {
      if (row.stage === won) totals[row.day - 1] += row.amount;
    }
    for (let i = 1; i < days; i++) totals[i] += totals[i - 1];
    return totals;
  }

  const canvas = get("#sales-chart");
  const ctx = canvas.getContext("2d");
  const range = get(".chart input");
  const tooltip = get(".tooltip");
  let current, previous;

  function drawChart() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!ctx || !width || !height || !current) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    const ceiling = Math.max(current.at(-1), previous.at(-1) || 0, 10000);
    const step = Math.ceil(ceiling / 3 / 10000) * 10000;
    const bottom = height - 22;
    const x = i => 2 + i / (current.length - 1) * (width - 9);
    const y = amount => bottom - (bottom - 8) * amount / (step * 3);
    ctx.font = "11px " + getComputedStyle(canvas).fontFamily;
    ctx.fillStyle = "#797f8f";
    ctx.strokeStyle = "#e6e9ee";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, y(step * i));
      ctx.lineTo(width, y(step * i));
      ctx.stroke();
    }
    for (const day of [1, 7, 14, 21, current.length]) {
      ctx.textAlign = day === 1 ? "left" : day === current.length ? "right" : "center";
      ctx.fillText(month.value + "/" + day, x(day - 1), height - 3);
    }
    function line(series, comparison) {
      ctx.beginPath();
      // Keep each month's final balance at the right edge, including 31-day months.
      series.forEach((amount, index) => {
        const position = index / (series.length - 1) * (current.length - 1);
        ctx.lineTo(x(position), y(amount));
      });
      ctx.lineJoin = "round";
      ctx.lineWidth = comparison ? 1.6 : 2.3;
      ctx.strokeStyle = comparison ? "#b3bbcc" : "#4163ee";
      ctx.setLineDash(comparison ? [4, 4] : []);
      ctx.stroke();
      if (!comparison) {
        const gradient = ctx.createLinearGradient(0, 0, 0, bottom);
        gradient.addColorStop(0, "rgba(87,122,255,0.23)");
        gradient.addColorStop(1, "rgba(87,122,255,0.01)");
        ctx.lineTo(x(series.length - 1), bottom);
        ctx.lineTo(x(0), bottom);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
      }
    }
    if (previous.length) line(previous, true);
    line(current, false);
    const index = tooltip.hidden ? current.length - 1 : Number(range.value) - 1;
    ctx.beginPath();
    ctx.arc(x(index), y(current[index]), 4.2, 0, Math.PI * 2);
    ctx.fillStyle = "#4163ee";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const summary = month.value + "月" + (index + 1) + "日　" + yen.format(current[index]);
    range.setAttribute("aria-valuetext", summary);
    tooltip.textContent = summary;
    tooltip.style.left = Math.min(Math.max(x(index) - 72, 0), width - tooltip.offsetWidth) + "px";
    tooltip.style.top = Math.max(y(current[index]) - 42, -10) + "px";
  }

  function updateRevenue(rows) {
    current = revenueSeries(rows, month.value === "11" ? 30 : 31);
    previous = month.value === "11" ? revenueSeries(data[10], 31) : [];
    const total = current.at(-1);
    const comparison = get("#comparison");
    get("#revenue").textContent = yen.format(total);
    get(".chart-key").hidden = !previous.length;
    comparison.hidden = !previous.at(-1);
    if (!comparison.hidden) {
      const percent = (total / previous.at(-1) - 1) * 100;
      comparison.textContent = "前月比 " + (percent > 0 ? "+" : "") + percent.toFixed(1) + "%";
      comparison.classList.toggle("negative", percent < 0);
    }
    range.max = current.length;
    range.value = current.length;
    tooltip.hidden = true;
    drawChart();
  }

  function updatePipeline(rows) {
    const bar = get(".distribution");
    const list = get("#by-stage");
    get("#total").textContent = "全" + rows.length + "件";
    bar.replaceChildren();
    list.replaceChildren();
    phases.forEach((label, i) => {
      const matches = rows.filter(row => row.stage === i);
      const sum = matches.reduce((total, row) => total + row.amount, 0);
      if (matches.length) {
        const segment = element("span");
        segment.dataset.phase = i;
        segment.style.flex = matches.length;
        bar.append(segment);
      }
      const button = element("button");
      button.dataset.phase = i;
      button.append(element("span", "dot"), element("span", "", label),
        element("span", "count", matches.length + "件"), element("span", "value", yen.format(sum)));
      button.addEventListener("click", () => {
        stageFilter.value = i;
        navigate("deals");
      });
      list.append(button);
    });
  }

  function caseRow(deal) {
    const row = element("tr");
    const first = element("th");
    first.scope = "row";
    const link = element("button", "deal-link", deal.title);
    link.addEventListener("click", () => openEditor(deal));
    first.append(link, element("small", "", deal.client));
    const owner = element("td", "owner");
    owner.append(avatar(deal.owner), owners[deal.owner]);
    const badge = element("span", "badge", phases[deal.stage]);
    badge.dataset.phase = deal.stage;
    const status = element("td");
    status.append(badge);
    const date = month.value + "/" + deal.day;
    row.append(first, element("td", "company", deal.client), owner,
      element("td", "amount", yen.format(deal.amount)), status, element("td", "date", date));
    return row;
  }

  function taskRow(deal) {
    const row = element("div", "task-item");
    const label = element("label");
    const check = element("input");
    check.type = "checkbox";
    check.checked = deal.done;
    label.append(check, element("span", "", deal.task));
    check.addEventListener("change", () => {
      deal.done = check.checked;
      updateTaskCount();
    });
    const go = element("button", "deal-link", deal.title);
    go.addEventListener("click", () => openEditor(deal));
    row.append(label, go, avatar(deal.owner));
    return row;
  }

  function updateTaskCount() {
    get("#task-count").textContent = data[month.value].filter(deal => deal.task && !deal.done).length;
  }

  function render() {
    const rows = data[month.value];
    const dashboard = view === "home";
    const tasks = view === "tasks";
    get("#deal-count").textContent = rows.length;
    updateTaskCount();
    get("#view-name").textContent = get("#view-title").textContent = views[view];
    app.querySelectorAll("[data-view]").forEach(item => {
      if (item.dataset.view === view) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    get(".analytics").hidden = !dashboard;
    if (dashboard) {
      updateRevenue(rows);
      updatePipeline(rows);
    }
    get(".all-deals").hidden = !dashboard;
    get(".filters").hidden = dashboard;
    get(".case-table").hidden = tasks;
    get(".task-list").hidden = !tasks;
    const query = search.value.trim().toLowerCase();
    const matches = rows.filter(deal => {
      if (tasks && !deal.task) return false;
      if (stageFilter.value && deal.stage !== Number(stageFilter.value)) return false;
      if (ownerFilter.value && deal.owner !== Number(ownerFilter.value)) return false;
      return [deal.title, deal.client, owners[deal.owner], deal.task].some(text => text.toLowerCase().includes(query));
    });
    get("#list-heading").textContent = dashboard ? "最近の案件" : matches.length + "件";
    get(".empty").hidden = matches.length > 0;
    get(".empty").textContent = tasks ? "該当するタスクはありません。" : "該当する案件はありません。";
    if (tasks) get(".task-list").replaceChildren(...matches.map(taskRow));
    else get("tbody").replaceChildren(...(dashboard ? matches.slice(0, 4) : matches).map(caseRow));
    get(".table-wrap").scrollTop = 0;
  }

  function navigate(destination) {
    const leavingDashboard = view === "home" && destination !== view;
    view = destination;
    render();
    if (leavingDashboard && app.getBoundingClientRect().top < 0) {
      app.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function clearFilters() {
    stageFilter.value = ownerFilter.value = search.value = "";
  }

  function openEditor(deal) {
    editing = deal;
    previousFocus = document.activeElement;
    const fields = form.elements;
    editor.querySelector("h3").textContent = deal ? "案件の詳細" : "新規案件";
    fields.title.value = deal?.title || "";
    fields.client.value = deal?.client || "";
    fields.owner.value = deal?.owner ?? (ownerFilter.value || 0);
    fields.stage.value = deal?.stage ?? (stageFilter.value || 0);
    fields.amount.value = deal?.amount ?? "";
    fields.task.value = deal?.task || "";
    editor.showModal();
  }

  editor.querySelector(".desk-icon").addEventListener("click", () => editor.close());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const fields = form.elements;
    const rows = data[month.value];
    const task = fields.task.value.trim();
    const deal = {
      title: fields.title.value.trim(),
      client: fields.client.value.trim(),
      owner: Number(fields.owner.value),
      stage: Number(fields.stage.value),
      amount: Number(fields.amount.value),
      day: month.value === "11" ? 30 : 31,
      task,
      done: Boolean(editing?.done && editing.task === task)
    };
    if (editing) rows.splice(rows.indexOf(editing), 1);
    rows.unshift(deal);
    editor.close();
    clearFilters();
    navigate(view === "tasks" && !deal.task ? "deals" : view);
    get(".sales-message").textContent = deal.title + "の変更を反映しました。";
    const target = previousFocus?.isConnected ? previousFocus : get(".deal-link");
    target?.focus({ preventScroll: true });
  });

  phases.forEach((phase, i) => {
    stageFilter.add(new Option(phase, i));
    form.elements.stage.add(new Option(phase, i));
  });
  owners.forEach((name, i) => {
    ownerFilter.add(new Option(name, i));
    form.elements.owner.add(new Option(name, i));
    const member = element("button");
    member.append(avatar(i), name);
    member.addEventListener("click", () => {
      clearFilters();
      ownerFilter.value = i;
      navigate("deals");
    });
    get("#owners").append(member);
  });

  app.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
      clearFilters();
      navigate(button.dataset.view);
    });
  });
  get(".all-deals").addEventListener("click", () => navigate("deals"));
  get(".new-deal").addEventListener("click", () => openEditor(null));
  get(".sidebar-toggle").addEventListener("click", (event) => {
    const collapsed = app.classList.toggle("collapsed");
    event.currentTarget.setAttribute("aria-expanded", String(!collapsed));
  });
  get(".reset").addEventListener("click", () => {
    data = sampleData();
    month.value = "11";
    clearFilters();
    navigate("home");
    get(".sales-message").textContent = "デモを初期状態に戻しました。";
  });
  search.addEventListener("input", () => navigate(view === "home" ? "deals" : view));
  for (const select of [stageFilter, ownerFilter, month]) {
    select.addEventListener("change", render);
  }

  function showDay(day) {
    range.value = day;
    tooltip.hidden = false;
    drawChart();
  }
  range.addEventListener("input", () => showDay(range.value));
  range.addEventListener("focus", () => showDay(range.value));
  range.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") showDay(1 + Math.round(event.offsetX / range.clientWidth * (current.length - 1)));
  });
  for (const eventName of ["pointerleave", "blur"]) {
    range.addEventListener(eventName, () => {
      tooltip.hidden = true;
      range.value = current.length;
      drawChart();
    });
  }
  let opener;
  function expandDemo(event) {
    event.preventDefault();
    opener = event.currentTarget;
    host.style.minHeight = host.offsetHeight + "px";
    modal.append(app);
    modal.showModal();
    get(".close-demo").focus({ preventScroll: true });
  }
  expand.addEventListener("click", expandDemo);
  document.querySelectorAll("[data-open-demo]").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", expandDemo);
  });
  get(".close-demo").addEventListener("click", () => modal.close());
  modal.addEventListener("close", () => {
    host.append(app);
    host.style.minHeight = "";
    opener.focus({ preventScroll: true });
  });

  render();
  host.querySelector(".poster").hidden = true;
  app.hidden = false;
  expand.hidden = false;
  new ResizeObserver(drawChart).observe(canvas);
})();
