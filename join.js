import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const { url, publishableKey } = window.portalConfig;
const db = createClient(url, publishableKey,  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: window.sessionStorage
    }
  });

const form = document.getElementById("join-form");
const button = document.getElementById("join-submit");
const status = document.getElementById("join-status");
const password = document.getElementById("join-password");
const confirmation = document.getElementById("confirm-password");

button.disabled = false;

confirmation.addEventListener("input", () => confirmation.setCustomValidity(""));
password.addEventListener("input", () => confirmation.setCustomValidity(""));

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (password.value !== confirmation.value) {
    confirmation.setCustomValidity("Enter the same password in both fields.");
    confirmation.reportValidity();
    return;
  }

  button.disabled = true;
  status.textContent = "Submitting your application…";

  try {
    const firstName = document.getElementById("first-name").value.trim();
    const lastName = document.getElementById("last-name").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const country = document.getElementById("country").value.trim();

    if (!firstName || !lastName || !phone || !country) {
      throw new Error("Please complete your name, phone number, and country.");
    }

    const { error } = await db.auth.signUp({
      email: document.getElementById("join-email").value.trim(),
      password: password.value,
      options: {
        emailRedirectTo: new URL("dashboard.html", window.location.href).href,
        data: {
          first_name: firstName,
          last_name: lastName,
          full_name: `${firstName} ${lastName}`,
          phone,
          country_of_residence: country
        }
      }
    });

    if (error) throw error;

    form.reset();
    status.textContent =
      "Check your inbox for a verification link. If you already have a Roots account, use Sign in.";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});