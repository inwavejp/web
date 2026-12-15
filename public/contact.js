(() => {
  const form = document.getElementById("contact-form");
  const interests = document.getElementById("contact-interests");
  const details = document.getElementById("contact-details");
  const steps = form.querySelectorAll(".contact-progress li");
  const button = form.querySelector('[type="submit"]');
  const label = button.querySelector("span");
  const submitText = label.textContent;
  const error = document.getElementById("contact-error");
  const done = document.querySelector(".contact-done");
  const email = form.elements.email;
  const phone = form.elements.phone;
  const message = form.elements.message;
  const defaultExample = message.placeholder;

  function showStep(step) {
    const next = step === details;
    interests.hidden = next;
    details.hidden = details.disabled = !next;
    steps[next ? 0 : 1].removeAttribute("aria-current");
    steps[next ? 1 : 0].setAttribute("aria-current", "step");
    error.textContent = "";
    step.querySelector("legend").focus({ preventScroll: true });
    const top = form.getBoundingClientRect().top;
    if (top < document.querySelector(".site-header").offsetHeight || top > innerHeight / 3) {
      form.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }
  document.getElementById("contact-next").addEventListener("click", () => showStep(details));
  document.getElementById("contact-back").addEventListener("click", () => showStep(interests));

  function updateExample() {
    const topic = form.querySelector('[name="topic"]:checked');
    message.placeholder = topic?.dataset.example || defaultExample;
  }
  form.querySelector(".topics").addEventListener("change", updateExample);
  window.addEventListener("pageshow", updateExample);

  // Carry the chosen topic into the form without clearing the visitor's other choices.
  for (const link of document.querySelectorAll('a[href="#contact"][data-topic]')) {
    link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || form.hidden || form.inert) return;
      const topic = form.querySelector(`input[value="${link.dataset.topic}"]`);
      if (topic) {
        topic.checked = true;
        updateExample();
        if (interests.hidden) showStep(interests);
      }
    });
  }

  form.querySelector(".contact-policy a").addEventListener("click", () => {
    document.getElementById("privacy").open = true;
  });
  form.addEventListener("input", event => {
    error.textContent = "";
    event.target.setCustomValidity("");
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (details.hidden || button.disabled) return;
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
          name: data.get("name").trim(),
          phone: phone.value.trim(),
          message: message.value.trim(),
          website: data.get("website")
        })
      });
      if (response.status === 429) {
        error.textContent = "送信が続いています。1分ほど待ってからお試しください。";
      } else if (response.status === 422) {
        const { field } = await response.json();
        if (field === "phone") phone.setCustomValidity("電話番号を7〜15桁の数字で入力してください。");
        else email.setCustomValidity("メールアドレスをご確認ください。");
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
    if (form.reportValidity()) button.focus();
  });
  form.hidden = false;
})();
