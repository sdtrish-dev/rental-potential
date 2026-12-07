import { classifyGroup } from "../lib/grouping";
import type { PropertyStatus, Vote } from "../lib/types";

/**
 * Moves a card into its Ranked / Unrated / etc. grid when a live vote
 * pushes it across a group boundary (only "unrated" -> "ranked", in
 * practice, since votes are only ever added or changed, never removed),
 * and shows/hides each section's heading to match. Section grids always
 * exist in the DOM (see index.astro) even when empty, so there's always a
 * target to move into.
 */
function regroupCard(
  card: HTMLElement,
  average: number | null,
  count: number
): void {
  const status = card.dataset.status as PropertyStatus | undefined;
  card.dataset.ratingAvg = String(average ?? 0);
  card.dataset.ratingCount = String(count);
  if (!status) return;

  const nextGroup = classifyGroup(status, count);
  const groupChanged = card.dataset.group !== nextGroup;

  if (groupChanged) {
    const targetGrid = document.querySelector<HTMLElement>(
      `[data-group-grid="${nextGroup}"]`
    );
    if (!targetGrid) return;

    targetGrid.appendChild(card);
    card.dataset.group = nextGroup;

    document.querySelectorAll<HTMLElement>("[data-group-section]").forEach((section) => {
      const grid = section.querySelector<HTMLElement>("[data-group-grid]");
      section.hidden = !grid || grid.children.length === 0;
    });
  }

  if (nextGroup === "ranked") sortRankedGroup();
}

/** Keeps the Ranked group ordered by highest average rating first (ties
 *  broken by vote count) as live votes come in. */
function sortRankedGroup(): void {
  const grid = document.querySelector<HTMLElement>('[data-group-grid="ranked"]');
  if (!grid) return;

  const cards = Array.from(grid.children) as HTMLElement[];
  cards.sort((a, b) => {
    const avgDiff =
      Number(b.dataset.ratingAvg ?? 0) - Number(a.dataset.ratingAvg ?? 0);
    if (avgDiff !== 0) return avgDiff;
    return Number(b.dataset.ratingCount ?? 0) - Number(a.dataset.ratingCount ?? 0);
  });
  cards.forEach((c) => grid.appendChild(c));
}

/**
 * Full re-render of one card's rating summary + vote list from a fresh
 * votes array. Shared by the local optimistic update (vote.ts, after your
 * own submit) and the realtime listener (live.ts, for everyone else's
 * votes) so both paths stay visually consistent.
 */
export function renderCardVotes(propertyId: string, votes: Vote[]): void {
  const card = document.querySelector<HTMLElement>(
    `.card[data-property-id="${CSS.escape(propertyId)}"]`
  );
  if (!card) return;

  card.dataset.votes = JSON.stringify(votes);

  const count = votes.length;
  const average =
    count > 0 ? votes.reduce((sum, v) => sum + v.rating, 0) / count : null;
  regroupCard(card, average, count);

  const shownEl = card.querySelector<HTMLElement>("[data-rating-shown]");
  const noRatingEl = card.querySelector<HTMLElement>("[data-no-rating]");
  const starDisplay = card.querySelector<HTMLElement>("[data-star-display]");
  const starValue = card.querySelector<HTMLElement>("[data-star-value]");
  const countEl = card.querySelector<HTMLElement>("[data-rating-count]");

  if (shownEl) shownEl.hidden = count === 0;
  if (noRatingEl) noRatingEl.hidden = count > 0;

  if (count > 0 && average !== null) {
    const pct = Math.max(0, Math.min(100, (average / 5) * 100));
    if (starDisplay) {
      starDisplay.style.setProperty("--fill", `${pct}%`);
      starDisplay.setAttribute("aria-label", `${average.toFixed(1)} out of 5 stars`);
    }
    if (starValue) starValue.textContent = average.toFixed(1);
    if (countEl) countEl.textContent = `${count} ${count === 1 ? "vote" : "votes"}`;
  }

  const list = card.querySelector<HTMLUListElement>("[data-votes-list]");
  if (list) {
    const sorted = [...votes].sort(
      (a, b) => new Date(b.votedAt).getTime() - new Date(a.votedAt).getTime()
    );

    list.innerHTML = "";
    for (const v of sorted) {
      const li = document.createElement("li");
      li.className = "vote-item";
      li.dataset.key = v._key;

      const stars = document.createElement("span");
      stars.className = "vote-stars";
      stars.textContent = "★".repeat(v.rating) + "☆".repeat(5 - v.rating);

      const name = document.createElement("span");
      name.className = "vote-name";
      name.textContent = v.voterName;

      li.append(stars, name);

      if (v.comment) {
        const comment = document.createElement("span");
        comment.className = "vote-comment";
        comment.textContent = v.comment;
        li.append(comment);
      }

      list.appendChild(li);
    }
  }

  const heading = card.querySelector<HTMLElement>(".votes-heading");
  if (heading) {
    const existingNoVotes = heading.querySelector<HTMLElement>(".no-votes");
    if (votes.length > 0) {
      existingNoVotes?.remove();
    } else if (!existingNoVotes) {
      const span = document.createElement("span");
      span.className = "no-votes";
      span.textContent = " — no ratings yet, be the first!";
      heading.appendChild(span);
    }
  }
}
