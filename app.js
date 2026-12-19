const el = id => document.getElementById(id);
const usd = cents => (cents / 100).toLocaleString("en-US", {style:"currency", currency:"USD"});
const monthlyCents = balance => Math.round(balance * 2 / 100);
const dates = ["2026-12-01","2026-12-04","2026-12-11","2026-12-18","2026-12-25"];

function statement(name, rows) {
  const latestMonth = "2026-12";
  const picker = el("statement-month");
  const monthFormat = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC"
  });

  function monthDate(month, offset = 0) {
    const [year, number] = month.split("-").map(Number);
    return new Date(Date.UTC(year, number - 1 + offset, 1));
  }

  function sumCents(entries) {
    return entries.reduce((total, row) => total + row.cents, 0);
  }

  const sortedRows = [...rows].sort((a, b) =>
    a.posted_on.localeCompare(b.posted_on)
  );
  const firstMonth = sortedRows[0]?.posted_on.slice(0, 7) || latestMonth;

  picker.replaceChildren();
  for (let month = latestMonth; month >= firstMonth; ) {
    picker.add(new Option(monthFormat.format(monthDate(month)), month));
    month = monthDate(month, -1).toISOString().slice(0, 7);
  }

  function showMonth() {
    const month = picker.value;
    const monthLabel = monthFormat.format(monthDate(month));
    const nextMonthLabel = monthFormat.format(monthDate(month, 1));
    const monthRows = sortedRows.filter(row => row.posted_on.startsWith(month));
    const opening = sumCents(sortedRows.filter(row => row.posted_on < `${month}-01`));
    const deposits = sumCents(monthRows);
    const closing = opening + deposits;

    el("balance-label").textContent = `Contributed balance through ${monthLabel}`;
    el("balance").textContent = usd(closing);
    el("owed-label").textContent = `${nextMonthLabel} estimated payout at 2%`;
    el("owed").textContent = usd(monthlyCents(closing));
    el("activity-heading").textContent =
      `${monthLabel} activity · ${usd(deposits)} contributed`;

    const items = monthRows.map(row => {
      const item = document.createElement("li");
      const amount = document.createElement("strong");
      amount.textContent = usd(row.cents);
      item.append(row.posted_on, amount);
      return item;
    });

    if (items.length === 0) {
      const item = document.createElement("li");
      item.textContent = "No contributions recorded this month.";
      items.push(item);
    }

    el("ledger").replaceChildren(...items);
  }

  el("identity").textContent = name;
  el("month-picker").hidden = false;
  el("account").hidden = false;
  picker.onchange = showMonth;
  showMonth();
}

function preview() {
  const field = el("weekly");
  el("outlook").hidden = !field.validity.valid || !field.value;
  if (!field.validity.valid || !field.value) {
    el("estimate").textContent = "Enter a valid dollar amount.";
    return;
  }
  const weekly = Math.round(Number(field.value) * 100);
  let contributed = 100000;
  let payouts = 0;
  for (let month = 0; month < 60; month++) {
    payouts += monthlyCents(contributed);
    const firstDay = new Date(Date.UTC(2026, 11 + month, 1)).getUTCDay();
    const days = new Date(Date.UTC(2026, 12 + month, 0)).getUTCDate();
    const firstFriday = 1 + (5 - firstDay + 7) % 7;
    contributed += weekly * (1 + Math.floor((days - firstFriday) / 7));
    if (month === 11 || month === 59) {
      el("term" + (month + 1)).textContent = usd(contributed + payouts) + " total · " + usd(contributed) + " contributed + " + usd(payouts) + " in payouts";
    }
  }
  const balance = 100000 + 4 * weekly;
  el("estimate").textContent = "January opening balance " + usd(balance) + " · January amount owed " + usd(monthlyCents(balance));
}
async function start() {
  const {url, publishableKey} = window.portalConfig;
  el("weekly").oninput = preview;
  if (!url && !publishableKey) {
    statement("Sample investor A", dates.map((posted_on,i) => ({posted_on, cents:i ? 5000 : 100000})));
    el("simulation").hidden = false;
    preview();
    return;
  }
  if (!url || !publishableKey) throw Error("Complete both settings in config.js.");
  const {createClient} = await import("https://esm.sh/@supabase/supabase-js@2.49.4");
   const db = createClient(url, publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: window.sessionStorage
    }
  });

  const { enableIdleSignOut } = await import("./idle-signout.js");
   if (!(await enableIdleSignOut(db))) return;
  // Load the investor's statement
  async function loadDashboard(user) {
        if (user.app_metadata?.investor_status !== "approved") {
      el("login").hidden = true;
      el("account").hidden = false;
      el("logout").hidden = false;
      el("admin-link").hidden = true;
      el("month-picker").hidden = true;  
      el("identity").textContent = user.user_metadata?.full_name || user.email;

      el("account").querySelector(".cards").hidden = true;
      el("account").querySelector("h2").hidden = true;
      el("ledger").replaceChildren();
      el("simulation").hidden = true;
      el("status").textContent =
      user.app_metadata?.investor_status === "declined"
        ? "Your application was declined."
        : "Pending admin approval.";
      return;
    }
    el("status").textContent = "Loading statement...";

    const { data, error } = await db
      .from("sample_contributions")
      .select("posted_on, cents")
      .eq("investor_id", user.id)
      .lt("posted_on", "2027-01-01")
      .order("posted_on");

    if (error) throw error;

    const investorName =
      user.user_metadata?.full_name || user.email;

    statement(`Welcome, ${investorName}`, data);

    el("login").hidden = true;
    el("account").hidden = false;
    el("logout").hidden = false;
    el("admin-link").hidden = user.app_metadata?.roots_role !== "admin";

    el("status").textContent = "";
  }

  // Handle manual login
  el("auth").onsubmit = async event => {
    event.preventDefault();

    const button = event.target.querySelector("button");
    button.disabled = true;

    try {
      el("sign-in-error").textContent = "";

      const { data, error } = await db.auth.signInWithPassword({
        email: el("email").value.trim(),
        password: el("password").value
      });

        if (error?.code === "invalid_credentials") {
          el("status").textContent = "";
          el("sign-in-error").textContent = "Incorrect email or password. Please try again.";
          el("password").value = "";
          el("password").focus();
          return;
        }

        if (error) throw error;

      el("password").value = "";

      await loadDashboard(data.user);

    } catch (error) {
      el("status").textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };

  // Handle sign out
  el("logout").onclick = async () => {
    const { error } = await db.auth.signOut({
      scope: "local"
    });

    if (error) {
      el("status").textContent = error.message;
      return;
    }

    location.reload();
  };

  // Restore login when the page refreshes
  const { data, error } = await db.auth.getSession();

  if (error) {
    el("login").hidden = false;
    throw error;
  }

  if (data.session) {
    try {
      await loadDashboard(data.session.user);
    } catch (error) {
      el("login").hidden = false;
      el("logout").hidden = false;
      el("account").hidden = false;
      throw error;
    }
  } else {
    el("login").hidden = false;
  }
}

start().catch(error => {
  el("status").textContent = error.message;
});