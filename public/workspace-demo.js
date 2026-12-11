const workspace = document.querySelector(".workspace");
const fields = workspace.querySelectorAll(".phase-field");
const chart = workspace.querySelector(".phase-chart");
const legend = workspace.querySelectorAll(".phase-key li");
const picker = document.getElementById("phase-picker").content.querySelector("select");

function updateOverview() {
  const counts = { new: 0, active: 0, done: 0 };
  for (const field of fields) {
    const phase = field.querySelector("select").value;
    field.dataset.phase = phase;
    counts[phase] += 1;
  }
  for (const item of legend) {
    item.querySelector("[data-count]").textContent = counts[item.dataset.phase];
  }
  chart.querySelector("[data-total]").textContent = fields.length;
  chart.style.setProperty("--new-end", `${100 * counts.new / fields.length}%`);
  chart.style.setProperty("--active-end", `${100 * (counts.new + counts.active) / fields.length}%`);
  return counts;
}

for (const field of fields) {
  const control = picker.cloneNode(true);
  const rowTitle = field.closest("tr").querySelector('th[scope="row"]');
  control.value = field.dataset.phase;
  control.setAttribute("aria-labelledby", rowTitle.id + " phase-title");
  control.addEventListener("change", () => {
    const counts = updateOverview();
    workspace.querySelector("[data-feedback]").textContent =
      `進捗の内訳は、受付${counts.new}件、対応中${counts.active}件、完了${counts.done}件です。`;
  });
  field.replaceChildren(control);
}

updateOverview();
window.addEventListener("pageshow", updateOverview);
