import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const { url, publishableKey } = window.portalConfig;
const db = createClient(url, publishableKey);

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
    row.append(investor.investor_name, balance);
    list.append(row);
  }

  if (matches.length === 0) {
    const row = document.createElement("li");
    row.textContent = "No investors found.";
    list.append(row);
  }
}

async function loadAdminData(request) {
  try {
    const [investorResult, transactionResult] = await Promise.all([
  db.rpc("roots_admin_investors"),
  db.rpc("roots_admin_transactions")
]);

if (request !== currentRequest) return;
if (investorResult.error) throw investorResult.error;
if (transactionResult.error) throw transactionResult.error;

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
  list.replaceChildren();

  if (!session) {
    status.textContent = "Open Investor statement to sign in, then return here.";
    return;
  }

  status.textContent = "Loading investors…";
  setTimeout(() => loadAdminData(request), 0);
});