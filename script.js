document.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector(".inline-form");
  const progressText = document.getElementById("progress-text");
  const tasksContainer = document.querySelector(".tasks-container-grid");
  const progressPercent = document.getElementById("progress-percent");
  const progressFill = document.getElementById("progress-fill");

  const STORAGE_KEY = "task_master";

  // main tasks array (the "brain")
  let tasks = [];
  let lastAddedId = null; // for insertion animation

  const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

  // modal elements
  const modal = document.getElementById("modal");
  const modalForm = document.getElementById("edit-form");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalDue = document.getElementById("modal-due");
  const modalPriority = document.getElementById("modal-priority");
  const modalCancel = document.getElementById("modal-cancel");
  let editingId = null;

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (e) {
      
        alert("Failed to save task. Your changes may not persist.");
        console.error("Save error:", e);

    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        tasks = JSON.parse(raw);
        return;
      }
      else{
        console.warn("No saved tasks found. ");
      }
    } catch (e) {
      /* ignore parse */
      alert("Failed to load saved tasks. Starting with an empty list.");
    console.error("Load error:", e);
    }

    // fallback: read existing cards
    const domCards = Array.from(document.querySelectorAll(".task-card"));
    tasks = domCards.map((card, i) => {
      const idAttr = card.getAttribute("task-id") || `seed-${i}-${Date.now()}`;
      const titleEl = card.querySelector("h3");
      const title = titleEl ? titleEl.textContent.trim() : `Task ${i + 1}`;
      const badge = card.querySelector(".priority-badge");
      const priority = badge
        ? (badge.textContent || "medium").toLowerCase()
        : "medium";
      const cb = card.querySelector('input[type="checkbox"]');
      const isCompleted = cb ? cb.checked : false;
      const due = (() => {
        const p = card.querySelector("p strong");
        return p
          ? card.querySelector("p").textContent.replace("Due Date:", "").trim()
          : "";
      })();
      const descEl = Array.from(card.querySelectorAll("p")).find(
        (p) => !p.querySelector("strong"),
      );
      const description = descEl ? descEl.textContent.trim() : "";
      return {
        id: idAttr,
        text: title,
        priority,
        isCompleted,
        dueDate: due,
        description,
      };
    });
    save();
  }

  function sortTasks() {
    tasks.sort((a, b) => {
      const pa = PRIORITY_WEIGHT[a.priority] || 0;
      const pb = PRIORITY_WEIGHT[b.priority] || 0;
      if (pa !== pb) return pb - pa;
      return (b.id || 0) - (a.id || 0);
    });
  }

  function render() {
    sortTasks();
    save();
    tasksContainer.innerHTML = "";

    if (tasks.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.innerHTML = `<p>You're all caught up! Enjoy your day.</p>`;
      tasksContainer.appendChild(empty);
      updateProgress();
      return;
    }

    tasks.forEach((task, index) => {
      const card = document.createElement("div");
      card.className = "task-card";
      card.dataset.id = task.id;
      card.style.setProperty("--i", index + 1);
      const priorityClass =
        task.priority === "high"
          ? "priority-high"
          : task.priority === "medium"
            ? "priority-medium"
            : "priority-low";
      card.innerHTML = `
                <span class="priority-badge ${priorityClass}">${capitalize(task.priority)}</span>
                <h3>${escapeHtml(task.text)}</h3>
                ${task.description ? `<p>${escapeHtml(task.description)}</p>` : ""}
                ${task.dueDate ? `<p><strong>Due Date:</strong> ${escapeHtml(task.dueDate)}</p>` : ""}
                <div class="Actions" data-id="${task.id}">
                    <button class="edit-btn" data-action="edit">Edit</button>
                    <button class="delete-btn" data-action="delete">Delete</button>
                    <input type="checkbox" class="complete-toggle" ${task.isCompleted ? "checked" : ""} aria-label="Mark complete">
                </div>
            `;
      tasksContainer.appendChild(card);
      if (lastAddedId && String(task.id) === String(lastAddedId)) {
        card.classList.add("inserted");
        setTimeout(() => card.classList.remove("inserted"), 500);
        lastAddedId = null;
      }
    });
    updateProgress();
  }

  function updateProgress() {
    const total = tasks.length;
    const completed = tasks.filter((t) => t.isCompleted).length;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);
    progressText.textContent = `${completed} of ${total} tasks completed`;
    progressPercent.textContent = `${percent}%`;
    progressFill.style.width = `${percent}%`;
  }

  tasksContainer.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    const action = btn.dataset.action;
    const card = btn.closest(".task-card");
    if (!card) return;
    const id = card.dataset.id;

    if (action === "delete") {
      card.classList.add("removing");
      card.addEventListener(
        "animationend",
        () => {
          tasks = tasks.filter((t) => String(t.id) !== String(id));
          render();
        },
        { once: true },
      );
    } else if (action === "edit") {
      openModal(id);
    }
  });

  tasksContainer.addEventListener("change", (e) => {
    const cb = e.target.closest(".complete-toggle");
    if (!cb) return;
    const card = cb.closest(".task-card");
    const id = card && card.dataset.id;
    const task = tasks.find((t) => String(t.id) === String(id));
    if (!task) return;
    task.isCompleted = !!cb.checked;
    save();
    updateProgress();
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("task-title").value.trim();
    const date = document.getElementById("due-date").value;
    const priority = document.getElementById("priority").value || "medium";
    if (!title) return;
    const newTask = {
      id: Date.now(),
      text: title,
      priority,
      isCompleted: false,
      dueDate: date,
      description: "",
    };
    tasks.push(newTask);
    lastAddedId = newTask.id;
    render();
    form.reset();
  });

  function openModal(id) {
    editingId = id;
    const task = tasks.find((t) => String(t.id) === String(id));
    if (!task) return;
    modalTitle.value = task.text;
    modalDesc.value = task.description || "";
    modalDue.value = task.dueDate || "";
    modalPriority.value = task.priority || "medium";
    modal.classList.add("visible");
  }

  function closeModal() {
    modal.classList.remove("visible");
    editingId = null;
    modalForm.reset();
  }

  modalCancel.addEventListener("click", (e) => {
    e.preventDefault();
    closeModal();
  });
  modalForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!editingId) return;
    const task = tasks.find((t) => String(t.id) === String(editingId));
    if (!task) return;
    task.text = modalTitle.value.trim();
    task.description = modalDesc.value.trim();
    task.dueDate = modalDue.value;
    task.priority = modalPriority.value;
    render();
    closeModal();
  });

  function escapeHtml(str) {
    return String(str).replace(
      /[&<>"']/g,
      (m) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[m],
    );
  }
  function capitalize(s) {
    return String(s).charAt(0).toUpperCase() + String(s).slice(1);
  }

  load();
  render();
});
