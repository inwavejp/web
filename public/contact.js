(() => {
  const form = document.getElementById("contact-form");
  const button = form.querySelector("button");
  const label = button.querySelector("span");
  const error = document.getElementById("contact-error");
  const done = document.querySelector(".contact-done");
  const firstTopic = form.querySelector('[name="topic"]');
  const email = form.elements.email;
  const message = form.elements.message;

  form.querySelector(".contact-policy a").addEventListener("click", () => {
    document.getElementById("privacy").open = true;
  });
  form.addEventListener("input", () => {
    error.textContent = "";
    firstTopic.setCustomValidity("");
    email.setCustomValidity("");
    form.querySelector(".note small").textContent = message.value.trim() ? "入力済み" : "任意";
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    const data = new FormData(form);
    const topics = data.getAll("topic");
    if (!topics.length) {
      firstTopic.setCustomValidity("ご相談内容を1つ以上選んでください。");
      firstTopic.reportValidity();
      return;
    }
    error.textContent = "";
    button.disabled = true;
    label.textContent = "送信中…";
    form.setAttribute("aria-busy", "true");
    form.inert = true;
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topics,
          email: email.value.trim(),
          message: message.value.trim(),
          website: data.get("website")
        })
      });
      if (response.status === 429) {
        error.textContent = "送信が続いています。1分ほど待ってからお試しください。";
      } else if (response.status === 422) {
        email.setCustomValidity("メールアドレスをご確認ください。");
      } else {
        if (!response.ok || !(await response.json()).ok) throw new Error("Not accepted");
        form.reset();
        form.hidden = true;
        done.hidden = false;
        done.focus();
        return;
      }
    } catch {
      error.textContent = "送信を確認できませんでした。時間をおいてお試しいただくか、contact@inwave.jp へご連絡ください。";
    } finally {
      form.inert = false;
      form.removeAttribute("aria-busy");
      button.disabled = false;
      label.textContent = "送信する";
    }
    if (email.validity.customError) email.reportValidity();
    else button.focus();
  });
  form.hidden = false;
})();
