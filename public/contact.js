(() => {
  const form = document.getElementById("contact-form");
  const button = form.querySelector("button");
  const label = button.querySelector("span");
  const submitText = label.textContent;
  const error = document.getElementById("contact-error");
  const done = document.querySelector(".contact-done");
  const email = form.elements.email;
  const contactName = form.elements.namedItem("name");
  const message = form.elements.message;
  const defaultExample = message.placeholder;

  function updateExample() {
    const topic = form.querySelector('[name="topic"]:checked');
    message.placeholder = topic?.dataset.example || defaultExample;
  }
  form.querySelector(".topics").addEventListener("change", updateExample);
  window.addEventListener("pageshow", updateExample);

  // Carry the service into the form without clearing the visitor's other choices.
  for (const link of document.querySelectorAll(".offers a[data-topic]")) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || form.hidden) return;
      const topic = form.querySelector(`input[value="${link.dataset.topic}"]`);
      if (topic) {
        topic.checked = true;
        updateExample();
      }
    });
  }

  form.querySelector(".contact-policy a").addEventListener("click", () => {
    document.getElementById("privacy").open = true;
  });
  form.addEventListener("input", () => {
    error.textContent = "";
    email.setCustomValidity("");
    const hasNote = contactName.value.trim() || message.value.trim();
    form.querySelector(".note small").textContent = hasNote ? "入力済み" : "任意";
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    const data = new FormData(form);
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
          topics: data.getAll("topic"),
          email: email.value.trim(),
          name: contactName.value.trim(),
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
      label.textContent = submitText;
    }
    if (email.validity.customError) email.reportValidity();
    else button.focus();
  });
  form.hidden = false;
})();
