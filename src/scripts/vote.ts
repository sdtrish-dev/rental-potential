import { slugifyVoterName } from "../lib/slugify";
import { isHouseholdMember } from "../lib/household";
import { renderCardVotes } from "./domUpdates";
import type { RatingValue, Vote } from "../lib/types";

const STORAGE_KEY = "rentalPotential:voterName";

interface VoteResponse {
  votes: Vote[];
}

function getStoredName(): string {
  try {
    const name = localStorage.getItem(STORAGE_KEY) ?? "";
    // A name saved before the household list changed would match no option.
    return isHouseholdMember(name) ? name : "";
  } catch {
    return "";
  }
}

function storeName(name: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, name);
  } catch {
    // localStorage unavailable (private browsing, etc) - not fatal
  }
}

function readCardVotes(form: HTMLFormElement): Vote[] {
  const card = form.closest<HTMLElement>(".card");
  const raw = card?.dataset.votes;
  if (!raw) return [];
  try {
    return JSON.parse(raw) as Vote[];
  } catch {
    return [];
  }
}

/** Native radios do their own state-keeping; this only needs to run for
 *  prefill, where we set a rating programmatically. */
function setRating(form: HTMLFormElement, value: number | null): void {
  const inputs = form.querySelectorAll<HTMLInputElement>('input[name="rating"]');
  inputs.forEach((input) => {
    input.checked = value !== null && Number(input.value) === value;
  });
}

function getSelectedRating(form: HTMLFormElement): number | null {
  const checked = form.querySelector<HTMLInputElement>('input[name="rating"]:checked');
  return checked ? Number(checked.value) : null;
}

function getVoteSection(form: HTMLFormElement): HTMLElement | null {
  return form.closest<HTMLElement>(".vote-section");
}

function starString(rating: number): string {
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

function formatVoteSummary(vote: Pick<Vote, "rating" | "comment">): string {
  const stars = starString(vote.rating);
  return vote.comment
    ? `${stars} You rated it ${vote.rating}/5 — "${vote.comment}"`
    : `${stars} You rated it ${vote.rating}/5`;
}

function showSummary(
  form: HTMLFormElement,
  vote: Pick<Vote, "rating" | "comment">
): void {
  const section = getVoteSection(form);
  const summary = section?.querySelector<HTMLElement>("[data-vote-summary]");
  const summaryText = section?.querySelector<HTMLElement>(
    "[data-vote-summary-text]"
  );
  if (summaryText) summaryText.textContent = formatVoteSummary(vote);
  summary?.removeAttribute("hidden");
  form.setAttribute("hidden", "true");
}

function showForm(form: HTMLFormElement): void {
  const summary = getVoteSection(form)?.querySelector<HTMLElement>(
    "[data-vote-summary]"
  );
  summary?.setAttribute("hidden", "true");
  form.removeAttribute("hidden");
}

function prefillForName(form: HTMLFormElement, name: string): void {
  const trimmed = name.trim();
  const commentInput = form.querySelector<HTMLTextAreaElement>(
    "[data-comment-input]"
  );
  if (!trimmed) {
    return;
  }
  const key = slugifyVoterName(trimmed);
  const existing = readCardVotes(form).find((v) => v._key === key);

  // don't clobber a choice already made in this session
  if (getSelectedRating(form) !== null) return;

  if (existing) {
    setRating(form, existing.rating);
    if (commentInput && !commentInput.value) {
      commentInput.value = existing.comment ?? "";
    }
    updateSubmitLabel(form, true);
    showSummary(form, existing);
  } else {
    showForm(form);
  }
}

function updateSubmitLabel(form: HTMLFormElement, isUpdate: boolean): void {
  const btn = form.querySelector<HTMLButtonElement>("[data-submit-btn]");
  if (btn) btn.textContent = isUpdate ? "Update Rating" : "Submit Rating";
}

function setStatus(
  form: HTMLFormElement,
  message: string,
  state: "ok" | "error" | ""
): void {
  const el = form.querySelector<HTMLParagraphElement>("[data-vote-status]");
  if (!el) return;
  el.textContent = message;
  if (state) el.dataset.state = state;
  else el.removeAttribute("data-state");
}

async function submitVote(form: HTMLFormElement): Promise<void> {
  const propertyId = form.dataset.propertyId;
  const nameInput = form.querySelector<HTMLSelectElement>(
    "[data-voter-name-input]"
  );
  const commentInput = form.querySelector<HTMLTextAreaElement>(
    "[data-comment-input]"
  );
  const submitBtn = form.querySelector<HTMLButtonElement>("[data-submit-btn]");
  const voterName = nameInput?.value.trim() ?? "";
  const rating = getSelectedRating(form);

  if (!voterName) {
    setStatus(form, "Pick your name first.", "error");
    nameInput?.focus();
    return;
  }
  if (!rating) {
    setStatus(form, "Pick a star rating first.", "error");
    return;
  }
  if (!propertyId) return;

  submitBtn?.setAttribute("disabled", "true");
  setStatus(form, "Saving…", "");

  try {
    const res = await fetch("/api/vote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        propertyId,
        voterName,
        rating,
        comment: commentInput?.value.trim() || undefined,
      }),
    });

    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new Error(body?.error ?? `Request failed (${res.status})`);
    }

    const data = (await res.json()) as VoteResponse;
    const comment = commentInput?.value.trim() || undefined;

    storeName(voterName);
    renderCardVotes(propertyId, data.votes);
    updateSubmitLabel(form, true);
    setStatus(form, "", "");
    showSummary(form, { rating: rating as RatingValue, comment });
  } catch (err) {
    setStatus(
      form,
      err instanceof Error ? err.message : "Something went wrong. Try again.",
      "error"
    );
  } finally {
    submitBtn?.removeAttribute("disabled");
  }
}

export function initVoting(): void {
  const storedName = getStoredName();
  const forms = document.querySelectorAll<HTMLFormElement>("[data-vote-form]");

  forms.forEach((form) => {
    const nameInput = form.querySelector<HTMLSelectElement>(
      "[data-voter-name-input]"
    );
    if (nameInput && storedName) {
      nameInput.value = storedName;
      prefillForName(form, storedName);
    }

    nameInput?.addEventListener("change", () => {
      // Switching to someone else: clear the last person's rating first, so
      // prefill shows the new person's own vote (or a blank form).
      setRating(form, null);
      const commentInput = form.querySelector<HTMLTextAreaElement>(
        "[data-comment-input]"
      );
      if (commentInput) commentInput.value = "";
      updateSubmitLabel(form, false);
      setStatus(form, "", "");
      showForm(form);
      prefillForName(form, nameInput.value);
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void submitVote(form);
    });

    const changeVoteBtn = getVoteSection(form)?.querySelector<HTMLButtonElement>(
      "[data-change-vote-btn]"
    );
    changeVoteBtn?.addEventListener("click", () => {
      showForm(form);
    });
  });
}
