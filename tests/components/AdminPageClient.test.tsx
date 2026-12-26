import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, act, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/lib/firebase", () => ({ firebaseAuth: {}, firebaseFirestore: {} }));

const auth = vi.hoisted(() => ({ listener: null as ((u: unknown) => Promise<void>) | null }));
vi.mock("firebase/auth", () => ({
  onAuthStateChanged: (_a: unknown, cb: (u: unknown) => Promise<void>) => {
    auth.listener = cb;
    return () => {};
  },
}));

// Snapshots mirror the SDK: exists()/data() are methods.
class FakeSnapshot {
  constructor(private readonly value: Record<string, unknown> | undefined) {}
  exists() { return this.value !== undefined; }
  data() { return this.value; }
}

const fs = vi.hoisted(() => ({
  doc: vi.fn((_db: unknown, ...path: string[]) => ({ path: path.join("/") })),
  collection: vi.fn((_db: unknown, path: string) => ({ path })),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  updateDoc: vi.fn(),
}));
vi.mock("firebase/firestore", () => fs);

import AdminPageClient from "@/components/AdminPageClient";
import { getDictionary } from "@/lib/i18n";

const dictionary = getDictionary("en");
const t = dictionary.adminPage;

const sub = (id: string, status: string, amount: number) => ({
  id, status, amount,
  planName: "Essential Care",
  price_id: "price_1",
  currency: "cad",
  interval: "month",
  current_period_end: { seconds: 1_762_592_000 },
  cancel_at: null,
  canceled_at: null,
  websitePackage: null,
  domain: null,
});

const users = [
  { uid: "a", email: "alice@example.com", displayName: "Alice", role: "User", createdAt: null, stripeCustomerId: "cus_a",
    subscriptions: { sub_a: sub("sub_a", "active", 4950) } },
  { uid: "b", email: "bruno@example.com", displayName: "Bruno", role: "User", createdAt: null, stripeCustomerId: "cus_b",
    subscriptions: { sub_b1: sub("sub_b1", "active", 12450), sub_b2: sub("sub_b2", "canceled", 24950) } },
  { uid: "d", email: "dana@example.com", displayName: "Dana", role: "User", createdAt: null, stripeCustomerId: "cus_d",
    subscriptions: {
      sub_d: { ...sub("sub_d", "past_due", 4950),
        paymentFailure: { invoiceId: "in_d", attempt: 1, nextAttempt: { seconds: 1_798_505_709 }, amount: 4950, currency: "cad", livemode: true } },
    } },
  { uid: "e", email: "eli@example.com", displayName: "Eli", role: "User", createdAt: null, stripeCustomerId: "cus_e",
    subscriptions: {
      sub_e: { ...sub("sub_e", "past_due", 4950),
        paymentFailure: { invoiceId: "in_e", attempt: 4, nextAttempt: null, amount: 4950, currency: "cad", livemode: false } },
    } },
  { uid: "c", email: "nosub@example.com", displayName: "No Sub", role: "User", createdAt: null, stripeCustomerId: null,
    subscriptions: null },
];

async function renderAs(role: string | undefined) {
  fs.getDoc.mockResolvedValue(new FakeSnapshot(role ? { role } : undefined));
  fs.getDocs.mockResolvedValue({ docs: users.map((u) => new FakeSnapshot(u)) });
  render(<AdminPageClient dictionary={dictionary} locale="en" />);
  await act(async () => { await auth.listener?.({ uid: "me" }); });
}

beforeEach(() => {
  for (const fn of Object.values(fs)) fn.mockClear();
  fs.updateDoc.mockResolvedValue(undefined);
});

describe("AdminPageClient", () => {
  it.each([["User"], [undefined]])("denies access to role %s without listing users", async (role) => {
    await renderAs(role);
    expect(screen.getByText(t.accessDenied)).toBeInTheDocument();
    expect(fs.getDocs).not.toHaveBeenCalled();
  });

  it("lists only users that have subscriptions", async () => {
    await renderAs("Administrator");
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Bruno")).toBeInTheDocument();
    expect(screen.queryByText("No Sub")).not.toBeInTheDocument();
  });

  it("computes MRR from active subscriptions only, keeping the cents", async () => {
    await renderAs("Administrator");
    const mrrCard = screen.getByText("MRR").parentElement!;
    // 49.50 + 124.50 = 174.00 (the canceled 249.50 is excluded)
    expect(mrrCard.textContent).toMatch(/174[.,]00/);
    const activeCard = screen.getByText("Active subscriptions").parentElement!;
    expect(activeCard.textContent).toContain("2");
  });

  it("filters by name/email search", async () => {
    await renderAs("Administrator");
    await userEvent.type(screen.getByPlaceholderText("Search by name or email…"), "ALICE");
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.queryByText("Bruno")).not.toBeInTheDocument();
    expect(screen.getByText(/\(1 of 4\)/)).toBeInTheDocument();
  });

  it("filters by subscription status", async () => {
    await renderAs("Administrator");
    await userEvent.selectOptions(screen.getByDisplayValue("All statuses"), "canceled");
    expect(screen.getByText("Bruno")).toBeInTheDocument();
    expect(screen.queryByText("Alice")).not.toBeInTheDocument();
  });

  it("shows an empty-search message", async () => {
    await renderAs("Administrator");
    await userEvent.type(screen.getByPlaceholderText("Search by name or email…"), "zzz");
    expect(screen.getByText("No results match your search.")).toBeInTheDocument();
  });

  it("flags failing renewals on the user row and shows the next retry in the subscription card", async () => {
    await renderAs("Administrator");
    const row = (name: string) => screen.getByText(name).closest("button")!;
    expect(within(row("Dana")).getByText("Payment failed")).toBeInTheDocument();
    expect(within(row("Alice")).queryByText("Payment failed")).toBeNull();

    await userEvent.click(screen.getByText("Dana"));
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent(/Payment failed · CA\$49\.50 · attempt 1/);
    const expected = new Date(1_798_505_709_000).toLocaleString(undefined, {
      weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
    });
    expect(notice).toHaveTextContent(`Next retry: ${expected}`);
    expect(within(notice).getByRole("link", { name: "Open the invoice in Stripe" }))
      .toHaveAttribute("href", "https://dashboard.stripe.com/invoices/in_d");
  });

  it("says there is no retry left after the final attempt", async () => {
    await renderAs("Administrator");
    await userEvent.click(screen.getByText("Eli"));
    const notice = screen.getByRole("status");
    expect(notice).toHaveTextContent("attempt 4");
    expect(notice).toHaveTextContent("No retry left: the last automatic attempt failed.");
    expect(within(notice).getByRole("link")).toHaveAttribute("href", "https://dashboard.stripe.com/test/invoices/in_e");
  });

  it("shows no failure notice for a healthy subscription", async () => {
    await renderAs("Administrator");
    await userEvent.click(screen.getByText("Alice"));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("saves a subscription's domain and package as nested fields of the user document", async () => {
    await renderAs("Administrator");
    await userEvent.click(screen.getByText("Alice"));

    const card = screen.getByPlaceholderText("example.com").closest("div.rounded-2xl") as HTMLElement;
    await userEvent.type(within(card).getByPlaceholderText("example.com"), "  alice.ca ");
    await userEvent.click(within(card).getByRole("button", { name: "Save" }));
    expect(fs.updateDoc).toHaveBeenCalledWith({ path: "users/a" }, { "subscriptions.sub_a.domain": "alice.ca" });

    await userEvent.selectOptions(within(card).getByDisplayValue("— Not assigned —"), "business");
    expect(fs.updateDoc).toHaveBeenLastCalledWith(
      { path: "users/a" },
      { "subscriptions.sub_a.websitePackage": "business" },
    );
    expect(within(card).getByText(/\$2,000 – \$4,000 CAD/)).toBeInTheDocument();
  });
});
