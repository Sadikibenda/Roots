import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const { url, publishableKey } = window.portalConfig;
const db = createClient(url, publishableKey,  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: window.sessionStorage
    }
  });

  const { enableIdleSignOut } = await import("./idle-signout.js");

if (!(await enableIdleSignOut(db))) {
  throw new Error("Session expired. Returning to sign-in.");
}

const status = document.getElementById("admin-status");
const content = document.getElementById("admin-content");
const search = document.getElementById("investor-search");
const list = document.getElementById("investor-list");

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

let investors = [];
let transactions = [];
const transactionList = document.getElementById("transaction-list");
let currentRequest = 0;

function showInvestorList() {
  const query = search.value.trim().toLowerCase();
  const matches = investors.filter(investor =>
    investor.investor_name.toLowerCase().includes(query)
  );

  list.replaceChildren();

  for (const investor of matches) {
    const row = document.createElement("li");
    const balance = document.createElement("strong");

    balance.textContent = dollars.format(investor.total_cents / 100);
    const profile = document.createElement("details");
const name = document.createElement("summary");
const body = document.createElement("div");

name.textContent = investor.investor_name;
profile.append(name, body);
row.append(profile, balance);
list.append(row);

let loading = false;
let loaded = false;

profile.addEventListener("toggle", async () => {
  if (!profile.open || loading || loaded) return;

  loading = true;
  body.textContent = "Loading profile…";

  try {
    const { data, error } = await db
      .rpc("roots_admin_investor_profile", {
        p_investor_id: investor.investor_id
      })
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error("This investor profile could not be found.");
    if (!row.isConnected) return;

    body.replaceChildren();

    const fields = [
      ["Email", data.email],
      ["Phone", data.phone],
      ["Country of residence", data.country_of_residence],
      ["Application status", data.investor_status]
    ];

    for (const [label, value] of fields) {
      const line = document.createElement("p");
      line.textContent = `${label}: ${value || "Not provided"}`;
      body.append(line);
    }

    const heading = document.createElement("h3");
    heading.textContent = "Contribution history";
    body.append(heading);

    const history = transactions.filter(
      transaction => transaction.investor_id === investor.investor_id
    );

    if (history.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "No contributions recorded yet.";
      body.append(empty);
    } else {
      const entries = document.createElement("ul");

      for (const transaction of history) {
        const entry = document.createElement("li");
        const amount = dollars.format(transaction.amount_cents / 100);
        entry.textContent = `${transaction.posted_on} · ${amount}`;
        entries.append(entry);
      }

      body.append(entries);
    }

    loaded = true;
  } catch (error) {
    body.textContent = `${error.message} Close and reopen the profile to retry.`;
  } finally {
    loading = false;
  }
});
  }

  if (matches.length === 0) {
    const row = document.createElement("li");
    row.textContent = "No investors found.";
    list.append(row);
  }
}

function showPendingApplications(applications) {
  const list = document.getElementById("pending-applications");
  list.replaceChildren();

  if (applications.length === 0) {
    const row = document.createElement("li");
    row.textContent = "No applications waiting for review.";
    list.append(row);
    return;
  }

  for (const application of applications) {
    const row = document.createElement("li");
    const details = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = application.applicant_name;
    details.append(name);

    const fields = [
      ["Email", application.email],
      ["Phone", application.phone],
      ["Country of residence", application.country_of_residence],
      ["Applied", new Date(application.applied_at).toLocaleDateString()]
    ];

    for (const [label, value] of fields) {
      const line = document.createElement("div");
      line.textContent = `${label}: ${value || "Not provided"}`;
      details.append(line);
    }

   const actions = document.createElement("div");
actions.className = "review-actions";

const feedback = document.createElement("p");
feedback.setAttribute("role", "status");

for (const [label, decision] of [
  ["Approve", "approved"],
  ["Decline", "declined"]
]) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;

  button.addEventListener("click", async () => {
    const confirmed = window.confirm(
      `${label} the application for ${application.applicant_name}?`
    );
    if (!confirmed) return;

    const buttons = actions.querySelectorAll("button");
    buttons.forEach(item => { item.disabled = true; });
    feedback.textContent = "Saving decision…";

    try {
      const { error } = await db.rpc("roots_admin_review_application", {
        p_applicant_id: application.applicant_id,
        p_decision: decision
      });

      if (error) throw error;

      await loadAdminData(currentRequest);
    } catch (error) {
      feedback.textContent = `${error.message} Refresh to check the current status.`;
      buttons.forEach(item => { item.disabled = false; });
    }
  });

  actions.append(button);
}

details.append(actions, feedback);
row.append(details);
list.append(row);
  }
}

async function loadAdminData(request) {
  try {
    const [investorResult, transactionResult, applicationResult] = await Promise.all([
  db.rpc("roots_admin_investors"),
  db.rpc("roots_admin_transactions"),
  db.rpc("roots_admin_pending_applications")
]);

if (request !== currentRequest) return;
if (investorResult.error) throw investorResult.error;
if (transactionResult.error) throw transactionResult.error;
if (applicationResult.error) throw applicationResult.error;

showPendingApplications(applicationResult.data);

investors = investorResult.data;
transactions = transactionResult.data;
const openingBalances = new Map();

for (const transaction of transactions) {
  if (transaction.posted_on < "2027-01-01") {
    const previousCents = openingBalances.get(transaction.investor_id) ?? 0;
    openingBalances.set(
      transaction.investor_id,
      previousCents + transaction.amount_cents
    );
  }
}

let januaryPayoutCents = 0;
for (const balanceCents of openingBalances.values()) {
  januaryPayoutCents += Math.round(balanceCents * 2 / 100);
}

document.getElementById("january-payout").textContent =
  dollars.format(januaryPayoutCents / 100);
showTransactionList();
    const totalCents = investors.reduce(
      (sum, investor) => sum + Number(investor.total_cents),
      0
    );

    document.getElementById("investor-count").textContent = investors.length;
    document.getElementById("total-contributions").textContent =
      dollars.format(totalCents / 100);

    showInvestorList();
    status.textContent = "";
    content.hidden = false;
  } catch (error) {
    if (request !== currentRequest) return;
    status.textContent = error.code === "42501"
      ? "Roots admin access required."
      : `Could not load investor data. ${error.message}`;
  }
}

function showTransactionList() {
  const query = search.value.trim().toLowerCase();
  const matches = transactions.filter(transaction =>
    transaction.investor_name.toLowerCase().includes(query)
  );

  transactionList.replaceChildren();

  for (const transaction of matches) {
    const row = document.createElement("li");
    const amount = document.createElement("strong");

    amount.textContent = dollars.format(transaction.amount_cents / 100);
    row.append(`${transaction.posted_on} · ${transaction.investor_name}`, amount);
    transactionList.append(row);
  }

  if (matches.length === 0) {
    const row = document.createElement("li");
    row.textContent = query
      ? "No transactions match your search."
      : "No contributions recorded yet.";
    transactionList.append(row);
  }
}

search.addEventListener("input", () => {
  showInvestorList();
  showTransactionList();
});

db.auth.onAuthStateChange((event, session) => {
  if (!["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT"].includes(event)) return;

  const request = ++currentRequest;
  content.hidden = true;
  investors = [];
  transactions = [];
  transactionList.replaceChildren();
  document.getElementById("pending-applications").replaceChildren();
  list.replaceChildren();

  if (!session) {
    status.textContent = "Open Investor statement to sign in, then return here.";
    return;
  }

  status.textContent = "Loading investors…";
  setTimeout(() => loadAdminData(request), 0);
});