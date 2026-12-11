const el = id => document.getElementById(id);
const usd = cents => (cents / 100).toLocaleString("en-US", {style:"currency", currency:"USD"});
const monthlyCents = balance => Math.round(balance * 2 / 100);
const dates = ["2026-12-01","2026-12-04","2026-12-11","2026-12-18","2026-12-25"];

function statement(name, rows) {
  el("identity").textContent = name;
  const balance = rows.reduce((sum, row) => sum + row.cents, 0);
  el("balance").textContent = usd(balance);
  el("owed").textContent = usd(monthlyCents(balance));
  el("ledger").replaceChildren(...rows.map(row => {
    const item = document.createElement("li");
    const amount = document.createElement("strong");
    amount.textContent = usd(row.cents);
    item.append(row.posted_on, amount);
    return item;
  }));
  el("account").hidden = false;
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
  const db = createClient(url,publishableKey,{auth:{persistSession:false}});
  el("login").hidden = false;
  el("auth").onsubmit = async event => {
    event.preventDefault();
    const button = event.target.querySelector("button");
    button.disabled = true;
    try {
      el("status").textContent = "Opening statement…";
      const {data,error} = await db.auth.signInWithPassword({email:el("email").value.trim(),password:el("password").value});
      if (error) throw error;
      el("password").value = "";
      const result = await db.from("sample_contributions").select("posted_on,cents").gte("posted_on","2026-12-01").lt("posted_on","2027-01-01").order("posted_on");
      if (result.error) throw result.error;
      const investorName =
        data.user.user_metadata?.full_name || data.user.email;

      statement(`Welcome, ${investorName}`, result.data);
      el("login").hidden = true;
      el("logout").hidden = false;
      el("status").textContent = result.data.length ? "" : "No December sample contributions for this account.";
    } catch (err) {
      el("status").textContent = err.message;
    } finally { button.disabled = false; }
  };
  el("logout").onclick = () => location.reload();
}
start().catch(err => {el("status").textContent = err.message;});
