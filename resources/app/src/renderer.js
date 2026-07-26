const welcomeScreen = document.getElementById('welcome-screen');
const markdownContent = document.getElementById('markdown-content');
const markdownEditor = document.getElementById('markdown-editor');
const splitPane = document.getElementById('split-pane');
const markdownEditorSplit = document.getElementById('markdown-editor-split');
const markdownContentSplit = document.getElementById('markdown-content-split');
const fileBreadcrumb = document.getElementById('file-breadcrumb');
const statusText = document.getElementById('status-text');
const wordCountEl = document.getElementById('word-count');
const dropOverlay = document.getElementById('drop-overlay');
const btnOpen = document.getElementById('btn-open');
const btnEdit = document.getElementById('btn-edit');
const btnSave = document.getElementById('btn-save');
const btnSplit = document.getElementById('btn-split');
const fontControls = document.getElementById('font-controls');
const btnFontUp = document.getElementById('btn-font-up');
const btnFontDown = document.getElementById('btn-font-down');
const fontSizeLabel = document.getElementById('font-size-label');
const btnOpenWelcome = document.getElementById('btn-open-welcome');

let currentFilePath = null;
let currentContent = '';
let isEditMode = false;
let isSplitView = false;
let previewFontSize = 16;

// Window controls - use mousedown to prevent drag interference
function setupWinBtn(id, action) {
  const btn = document.getElementById(id);
  btn.style.webkitAppRegion = 'no-drag';
  btn.addEventListener('mousedown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    action();
  });
}

setupWinBtn('btn-minimize', () => window.electronAPI.minimizeWindow());
const btnMaximize = document.getElementById('btn-maximize');
setupWinBtn('btn-maximize', () => window.electronAPI.maximizeWindow());

window.electronAPI.onMaximizedChanged((isMaximized) => {
  if (isMaximized) {
    btnMaximize.classList.add('maximized');
    btnMaximize.innerHTML = '<svg width="10" height="10" viewBox="0 0 10 10"><rect x="1.5" y="2.5" width="7" height="6" fill="none" stroke="currentColor" stroke-width="1"/><line x1="3.5" y1="1.5" x2="8.5" y2="1.5" stroke="currentColor" stroke-width="1"/></svg>';
  } else {
    btnMaximize.classList.remove('maximized');
    btnMaximize.innerHTML = '<svg width="10" height="10" viewBox="0 0 10 10"><rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1.2"/></svg>';
  }
});
setupWinBtn('btn-close', () => window.electronAPI.closeWindow());

async function openFile() {
  try {
    const result = await window.electronAPI.openFileDialog();
    if (result) {
      renderMarkdown(result.content, result.filePath);
    }
  } catch (err) {
    statusText.textContent = `Error: ${err.message}`;
  }
}

async function renderMarkdown(content, filePath) {
  try {
    const html = await window.electronAPI.renderMarkdown(content);

    welcomeScreen.classList.add('hidden');

    if (isSplitView) {
      markdownEditorSplit.value = content;
      markdownContentSplit.innerHTML = html;
      wrapTables(markdownContentSplit);
      splitPane.classList.remove('hidden');
      markdownContent.classList.add('hidden');
      markdownEditor.classList.add('hidden');
    } else {
      markdownContent.innerHTML = html;
      wrapTables(markdownContent);
      markdownContent.classList.remove('hidden');
      markdownEditor.classList.add('hidden');
      splitPane.classList.add('hidden');
    }

    const fileName = filePath.split(/[\\/]/).pop();
    fileBreadcrumb.textContent = fileName;
    fileBreadcrumb.title = filePath;

    updateWordCount(content);

    statusText.textContent = `Opened: ${fileName}`;
    document.getElementById('content-area').scrollTop = 0;

    if (filePath && filePath.startsWith('/')) {
      currentFilePath = null;
      currentContent = content;
      btnEdit.classList.add('hidden');
      btnSave.classList.add('hidden');
      btnSplit.classList.add('hidden');
      fontControls.classList.add('hidden');
    } else {
      currentFilePath = filePath || null;
      currentContent = content;
      btnEdit.classList.remove('hidden');
      btnSave.classList.add('hidden');
      btnSplit.classList.remove('hidden');
      fontControls.classList.remove('hidden');
    }

    if (isEditMode) {
      exitEditMode();
    }
  } catch (err) {
    statusText.textContent = `Error rendering: ${err.message}`;
  }
}

function wrapTables(container) {
  container.querySelectorAll('table').forEach(table => {
    const wrapper = document.createElement('div');
    wrapper.style.overflowX = 'auto';
    table.parentNode.insertBefore(wrapper, table);
    wrapper.appendChild(table);
  });
}

function updateWordCount(content) {
  const words = content.trim().split(/\s+/).length;
  const lines = content.split('\n').length;
  wordCountEl.textContent = `${words} words · ${lines} lines`;
}

let dragCounter = 0;

document.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  dropOverlay.classList.remove('hidden');
});

document.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter--;
  if (dragCounter === 0) {
    dropOverlay.classList.add('hidden');
  }
});

document.addEventListener('dragover', (e) => {
  e.preventDefault();
});

document.addEventListener('drop', async (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropOverlay.classList.add('hidden');

  const files = e.dataTransfer.files;
  if (files.length > 0) {
    const file = files[0];
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const content = ev.target.result;
        renderMarkdown(content, file.name);
      } catch (err) {
        statusText.textContent = `Error: ${err.message}`;
      }
    };
    reader.readAsText(file);
  }
});

function enterEditMode() {
  if (!currentFilePath && !currentContent) return;
  isEditMode = true;
  markdownEditor.value = currentContent;
  markdownContent.classList.add('hidden');
  splitPane.classList.add('hidden');
  markdownEditor.classList.remove('hidden');
  btnEdit.classList.add('hidden');
  btnSave.classList.remove('hidden');
  statusText.textContent = 'Editing...';
  document.getElementById('content-area').scrollTop = 0;
}

function exitEditMode() {
  isEditMode = false;
  if (isSplitView) {
    splitPane.classList.remove('hidden');
  } else {
    markdownContent.classList.remove('hidden');
  }
  markdownEditor.classList.add('hidden');
  btnEdit.classList.remove('hidden');
  btnSave.classList.add('hidden');
}

async function saveAndRender() {
  const editedContent = isSplitView ? markdownEditorSplit.value : markdownEditor.value;
  currentContent = editedContent;

  if (currentFilePath) {
    try {
      await window.electronAPI.saveFile(currentFilePath, editedContent);
      statusText.textContent = 'Saved';
    } catch (err) {
      statusText.textContent = `Save error: ${err.message}`;
      return;
    }
  }

  const html = await window.electronAPI.renderMarkdown(editedContent);

  if (isSplitView) {
    markdownContentSplit.innerHTML = html;
    wrapTables(markdownContentSplit);
  } else {
    markdownContent.innerHTML = html;
    wrapTables(markdownContent);
    exitEditMode();
  }

  updateWordCount(editedContent);
  document.getElementById('content-area').scrollTop = 0;
}

async function toggleSplitView() {
  isSplitView = !isSplitView;
  btnSplit.classList.toggle('active', isSplitView);

  if (isSplitView) {
    markdownEditorSplit.value = currentContent;
    const html = await window.electronAPI.renderMarkdown(currentContent);
    markdownContentSplit.innerHTML = html;
    wrapTables(markdownContentSplit);
    splitPane.classList.remove('hidden');
    markdownContent.classList.add('hidden');
    markdownEditor.classList.add('hidden');
    btnEdit.classList.add('hidden');
    btnSave.classList.remove('hidden');
    statusText.textContent = 'Split view';
  } else {
    splitPane.classList.add('hidden');
    if (isEditMode) {
      markdownEditor.classList.remove('hidden');
    } else {
      const html = await window.electronAPI.renderMarkdown(currentContent);
      markdownContent.innerHTML = html;
      wrapTables(markdownContent);
      markdownContent.classList.remove('hidden');
    }
    btnEdit.classList.remove('hidden');
    btnSave.classList.add('hidden');
    statusText.textContent = 'Preview';
  }
}

let splitPreviewTimeout = null;

async function updateSplitPreview() {
  if (!isSplitView) return;
  const content = markdownEditorSplit.value;
  currentContent = content;

  if (splitPreviewTimeout) clearTimeout(splitPreviewTimeout);
  splitPreviewTimeout = setTimeout(async () => {
    try {
      const html = await window.electronAPI.renderMarkdown(content);
      markdownContentSplit.innerHTML = html;
      wrapTables(markdownContentSplit);
      updateWordCount(content);
    } catch (err) {
      statusText.textContent = `Render error: ${err.message}`;
    }
  }, 300);
}

function setFontSize(size) {
  previewFontSize = Math.max(10, Math.min(32, size));
  fontSizeLabel.textContent = `${previewFontSize}px`;
  markdownContent.style.fontSize = `${previewFontSize}px`;
  markdownContentSplit.style.fontSize = `${previewFontSize}px`;
}

const splitDivider = document.querySelector('.split-divider');
let isDraggingDivider = false;

splitDivider.addEventListener('mousedown', (e) => {
  isDraggingDivider = true;
  splitDivider.classList.add('dragging');
  e.preventDefault();
});

document.addEventListener('mousemove', (e) => {
  if (!isDraggingDivider) return;
  const paneRect = splitPane.getBoundingClientRect();
  const offsetX = e.clientX - paneRect.left;
  const pct = Math.max(20, Math.min(80, (offsetX / paneRect.width) * 100));
  markdownEditorSplit.style.flex = `${pct}`;
  markdownContentSplit.style.flex = `${100 - pct}`;
});

document.addEventListener('mouseup', () => {
  if (isDraggingDivider) {
    isDraggingDivider = false;
    splitDivider.classList.remove('dragging');
  }
});

btnOpen.addEventListener('mousedown', (e) => e.stopPropagation());
btnOpen.addEventListener('click', openFile);
btnEdit.addEventListener('click', enterEditMode);
btnSave.addEventListener('click', saveAndRender);
btnSplit.addEventListener('click', toggleSplitView);
btnFontUp.addEventListener('click', () => setFontSize(previewFontSize + 1));
btnFontDown.addEventListener('click', () => setFontSize(previewFontSize - 1));
btnOpenWelcome.addEventListener('click', openFile);

markdownEditorSplit.addEventListener('input', updateSplitPreview);

window.electronAPI.onTriggerOpen(openFile);

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'o') {
    e.preventDefault();
    openFile();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
    e.preventDefault();
    if (!isEditMode) enterEditMode();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault();
    if (isEditMode || isSplitView) saveAndRender();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
    e.preventDefault();
    toggleSplitView();
  }
});
