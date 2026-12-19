'use strict';

const STORAGE_KEY = 'studyflow_tasks_v1';
const elements = {
  todayDate: document.getElementById('todayDate'),
  totalCount: document.getElementById('totalCount'),
  pendingCount: document.getElementById('pendingCount'),
  completedCount: document.getElementById('completedCount'),
  progressPercent: document.getElementById('progressPercent'),
  progressFill: document.getElementById('progressFill'),
  progressCaption: document.getElementById('progressCaption'),
  taskList: document.getElementById('taskList'),
  emptyState: document.getElementById('emptyState'),
  searchInput: document.getElementById('searchInput'),
  modal: document.getElementById('taskModal'),
  form: document.getElementById('taskForm'),
  modalTitle: document.getElementById('modalTitle'),
  taskId: document.getElementById('taskId'),
  taskTitle: document.getElementById('taskTitle'),
  taskDescription: document.getElementById('taskDescription'),
  taskSubject: document.getElementById('taskSubject'),
  taskDueDate: document.getElementById('taskDueDate'),
  toast: document.getElementById('toast')
};

let tasks = loadTasks();
let activeFilter = 'all';
let toastTimer;

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(task => task && typeof task.id === 'string' && typeof task.title === 'string') : [];
  } catch (error) {
    console.warn('Saved tasks could not be read.', error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    showToast('Unable to save. Check your browser storage settings.');
  }
}

function formatDate(dateString) {
  if (!dateString) return 'No due date';
  const date = new Date(`${dateString}T00:00:00`);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function getTodayString() {
  const now = new Date();
  const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function renderStats() {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;
  const pending = total - completed;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  elements.totalCount.textContent = total;
  elements.pendingCount.textContent = pending;
  elements.completedCount.textContent = completed;
  elements.progressPercent.textContent = `${percent}%`;
  elements.progressFill.style.width = `${percent}%`;
  elements.progressCaption.textContent = total ? `${completed} of ${total} tasks completed` : 'Your progress starts here';
}

function renderTasks() {
  const searchTerm = elements.searchInput.value.trim().toLowerCase();
  const visibleTasks = tasks.filter(task => {
    const matchesFilter = activeFilter === 'all' || (activeFilter === 'completed' ? task.completed : !task.completed);
    const matchesSearch = `${task.title} ${task.description || ''} ${task.subject || ''}`.toLowerCase().includes(searchTerm);
    return matchesFilter && matchesSearch;
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  elements.taskList.replaceChildren();
  elements.emptyState.hidden = visibleTasks.length > 0;

  visibleTasks.forEach(task => {
    const item = document.createElement('article');
    item.className = `task-item${task.completed ? ' completed' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-check';
    checkbox.checked = Boolean(task.completed);
    checkbox.setAttribute('aria-label', `Mark ${task.title} as ${task.completed ? 'pending' : 'completed'}`);
    checkbox.addEventListener('change', () => toggleTask(task.id));

    const main = document.createElement('div');
    main.className = 'task-main';
    const title = document.createElement('h3');
    title.className = 'task-title';
    title.textContent = task.title;
    main.append(title);

    if (task.description) {
      const description = document.createElement('p');
      description.className = 'task-description';
      description.textContent = task.description;
      main.append(description);
    }

    const meta = document.createElement('div');
    meta.className = 'task-meta';
    if (task.subject) {
      const subject = document.createElement('span');
      subject.className = 'subject-tag';
      subject.textContent = task.subject;
      meta.append(subject);
    }
    const due = document.createElement('span');
    due.className = 'due-date';
    if (!task.completed && task.dueDate < getTodayString()) due.classList.add('overdue');
    due.textContent = `Due ${formatDate(task.dueDate)}`;
    meta.append(due);
    main.append(meta);

    const actions = document.createElement('div');
    actions.className = 'task-actions';
    const editButton = makeActionButton('✎', `Edit ${task.title}`, () => openModal(task));
    const deleteButton = makeActionButton('⌫', `Delete ${task.title}`, () => deleteTask(task.id));
    deleteButton.classList.add('delete');
    actions.append(editButton, deleteButton);
    item.append(checkbox, main, actions);
    elements.taskList.append(item);
  });
  renderStats();
}

function makeActionButton(symbol, label, action) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'icon-btn';
  button.textContent = symbol;
  button.setAttribute('aria-label', label);
  button.addEventListener('click', action);
  return button;
}

function openModal(task = null) {
  elements.form.reset();
  elements.taskId.value = task ? task.id : '';
  elements.modalTitle.textContent = task ? 'Edit task' : 'Create a task';
  elements.taskTitle.value = task ? task.title : '';
  elements.taskDescription.value = task ? task.description || '' : '';
  elements.taskSubject.value = task ? task.subject || '' : '';
  elements.taskDueDate.value = task ? task.dueDate : getTodayString();
  elements.modal.hidden = false;
  elements.taskTitle.focus();
}

function closeModal() {
  elements.modal.hidden = true;
  elements.form.reset();
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 2400);
}

function toggleTask(id) {
  tasks = tasks.map(task => task.id === id ? { ...task, completed: !task.completed } : task);
  saveTasks();
  renderTasks();
  showToast('Task status updated.');
}

function deleteTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task || !window.confirm(`Delete "${task.title}"?`)) return;
  tasks = tasks.filter(item => item.id !== id);
  saveTasks();
  renderTasks();
  showToast('Task deleted.');
}

elements.form.addEventListener('submit', event => {
  event.preventDefault();
  if (!elements.form.reportValidity()) return;
  const id = elements.taskId.value;
  const taskData = {
    id: id || (window.crypto && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`),
    title: elements.taskTitle.value.trim(),
    description: elements.taskDescription.value.trim(),
    subject: elements.taskSubject.value.trim(),
    dueDate: elements.taskDueDate.value,
    completed: id ? Boolean(tasks.find(task => task.id === id)?.completed) : false
  };
  if (!taskData.title || !taskData.dueDate) return;
  if (id) {
    tasks = tasks.map(task => task.id === id ? taskData : task);
    showToast('Task updated successfully.');
  } else {
    tasks.push(taskData);
    showToast('New task added.');
  }
  saveTasks();
  closeModal();
  renderTasks();
});

document.getElementById('addTaskBtn').addEventListener('click', () => openModal());
document.getElementById('emptyAddBtn').addEventListener('click', () => openModal());
document.getElementById('closeModalBtn').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);
elements.modal.addEventListener('click', event => { if (event.target === elements.modal) closeModal(); });
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !elements.modal.hidden) closeModal(); });
elements.searchInput.addEventListener('input', renderTasks);
document.querySelectorAll('.filter-btn').forEach(button => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll('.filter-btn').forEach(item => item.classList.toggle('selected', item === button));
    renderTasks();
  });
});

elements.todayDate.textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
renderTasks();
