type SortDir = "asc" | "desc";

function parseNumeric(value: string): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : -Infinity;
}

export function initCompareSort(): void {
  const table = document.querySelector<HTMLTableElement>("[data-compare-table]");
  const tbody = table?.querySelector("tbody");
  if (!table || !tbody) return;

  const headers = table.querySelectorAll<HTMLTableCellElement>("[data-sort-key]");

  headers.forEach((header) => {
    header.addEventListener("click", () => {
      const key = header.dataset.sortKey;
      if (!key) return;

      const currentDir = (header.dataset.dir as SortDir | undefined) ?? "desc";
      const nextDir: SortDir = currentDir === "asc" ? "desc" : "asc";

      headers.forEach((h) => {
        h.removeAttribute("data-dir");
        h.querySelector(".sort-arrow")?.remove();
      });
      header.dataset.dir = nextDir;
      const arrow = document.createElement("span");
      arrow.className = "sort-arrow";
      arrow.textContent = nextDir === "asc" ? " ↑" : " ↓";
      header.appendChild(arrow);

      const rows = Array.from(tbody.querySelectorAll<HTMLTableRowElement>("tr"));
      rows.sort((a, b) => {
        const aVal = parseNumeric(a.dataset[key] ?? "");
        const bVal = parseNumeric(b.dataset[key] ?? "");
        return nextDir === "asc" ? aVal - bVal : bVal - aVal;
      });

      rows.forEach((row) => tbody.appendChild(row));
    });
  });
}
