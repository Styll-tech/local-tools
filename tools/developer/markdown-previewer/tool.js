import { copyToClipboard } from '../../../components/copy.js';
import { downloadBlob } from '../../../components/download.js';
import { showToast } from '../../../components/toast.js';
import DOMPurify from '../../../vendor/dompurify/purify.es.mjs';
import { marked } from '../../../vendor/marked/marked.esm.js';

const SAMPLE_MD = `# Markdown Previewer

Write **Markdown** on the left and inspect the sanitized HTML preview on the right.

## Features
- GitHub Flavored Markdown (tables, task lists, strikethrough)
- 100% local rendering with \`marked\` + \`DOMPurify\`
- Export as \`.html\` or \`.md\`

> Everything runs locally in your browser.

\`\`\`js
function greet(name) {
  return \`Hello, \${name}!\`;
}
\`\`\`

| Tool | Status |
|---|---|
| Markdown | Ready |
| Sanitizer | Active |
`;

export default {
  id: 'markdown-previewer',
  name: 'Markdown Previewer',
  category: 'developer',
  description: 'Write Markdown and preview formatted HTML safely in your browser.',
  keywords: ['markdown', 'md', 'preview', 'html', 'editor', 'gfm', 'export'],
  icon: 'MD',
  render(container) {
    let currentHtml = '';

    const root = document.createElement('div');
    root.className = 'stack';

    const controls = document.createElement('div');
    controls.className = 'row';

    const sampleBtn = document.createElement('button');
    sampleBtn.type = 'button';
    sampleBtn.className = 'btn btn-secondary';
    sampleBtn.textContent = 'Sample';

    const loadBtn = document.createElement('button');
    loadBtn.type = 'button';
    loadBtn.className = 'btn btn-ghost';
    loadBtn.textContent = 'Load .md';

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.md,.markdown,.txt,text/markdown,text/plain';
    fileInput.className = 'sr-only';
    fileInput.tabIndex = -1;

    const copyHtmlBtn = document.createElement('button');
    copyHtmlBtn.type = 'button';
    copyHtmlBtn.className = 'btn btn-secondary';
    copyHtmlBtn.textContent = 'Copy HTML';

    const copyMdBtn = document.createElement('button');
    copyMdBtn.type = 'button';
    copyMdBtn.className = 'btn btn-secondary';
    copyMdBtn.textContent = 'Copy Markdown';

    const dlHtmlBtn = document.createElement('button');
    dlHtmlBtn.type = 'button';
    dlHtmlBtn.className = 'btn btn-primary';
    dlHtmlBtn.textContent = 'Download .html';

    const dlMdBtn = document.createElement('button');
    dlMdBtn.type = 'button';
    dlMdBtn.className = 'btn btn-secondary';
    dlMdBtn.textContent = 'Download .md';

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'btn btn-ghost';
    clearBtn.textContent = 'Clear';

    controls.append(
      sampleBtn,
      loadBtn,
      fileInput,
      copyHtmlBtn,
      copyMdBtn,
      dlHtmlBtn,
      dlMdBtn,
      clearBtn
    );

    const split = document.createElement('div');
    split.className = 'tool-split';

    const editorField = document.createElement('div');
    editorField.className = 'field';
    const editorLabel = document.createElement('label');
    editorLabel.className = 'field-label';
    editorLabel.htmlFor = 'md-editor-input';
    editorLabel.textContent = 'Markdown (type or drop a .md file)';
    const editorArea = document.createElement('textarea');
    editorArea.id = 'md-editor-input';
    editorArea.className = 'textarea mono-area';
    editorArea.style.minHeight = '340px';
    editorArea.value = SAMPLE_MD;
    editorArea.placeholder = '# Hello Markdown...';
    editorField.append(editorLabel, editorArea);

    const previewField = document.createElement('div');
    previewField.className = 'field';
    const previewLabel = document.createElement('span');
    previewLabel.className = 'field-label';
    previewLabel.textContent = 'Preview';
    const previewBox = document.createElement('div');
    previewBox.className = 'markdown-preview';
    previewField.append(previewLabel, previewBox);

    split.append(editorField, previewField);

    const status = document.createElement('div');
    status.className = 'alert';
    status.setAttribute('role', 'status');

    function setStatus(message, kind = 'info') {
      if (kind === 'error') {
        status.className = 'alert alert-error';
      } else if (kind === 'success') {
        status.className = 'alert alert-success';
      } else {
        status.className = 'alert';
      }
      status.textContent = message;
    }

    function renderMarkdown() {
      const raw = editorArea.value;
      if (!raw.trim()) {
        currentHtml = '';
        const empty = document.createElement('p');
        empty.className = 'muted';
        empty.textContent = 'Start typing Markdown on the left to see the live preview.';
        previewBox.replaceChildren(empty);
        setStatus('Ready. Enter Markdown or load a .md file.');
        return;
      }

      try {
        const parsed = marked.parse(raw, { gfm: true, breaks: false });
        currentHtml = DOMPurify.sanitize(parsed);
        previewBox.innerHTML = currentHtml;
        const words = raw.trim().split(/\s+/).length;
        setStatus(`Rendered ${words} ${words === 1 ? 'word' : 'words'} (${currentHtml.length} HTML chars).`, 'success');
      } catch {
        currentHtml = '';
        setStatus('Could not render Markdown input.', 'error');
      }
    }

    function handleSample() {
      editorArea.value = SAMPLE_MD;
      renderMarkdown();
    }

    function handleClear() {
      editorArea.value = '';
      renderMarkdown();
      editorArea.focus();
    }

    function handleCopyHtml() {
      copyToClipboard(currentHtml, {
        emptyMessage: 'Enter Markdown before copying HTML.'
      });
    }

    function handleCopyMd() {
      copyToClipboard(editorArea.value, {
        emptyMessage: 'Enter Markdown before copying.'
      });
    }

    function handleDownloadHtml() {
      if (!currentHtml) {
        showToast('Enter Markdown before downloading HTML.', 'warning');
        return;
      }
      const doc = [
        '<!DOCTYPE html>',
        '<html lang="en">',
        '<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Markdown Export</title></head>',
        `<body>\n${currentHtml}\n</body>`,
        '</html>'
      ].join('\n');
      downloadBlob(new Blob([doc], { type: 'text/html;charset=utf-8' }), 'document.html');
    }

    function handleDownloadMd() {
      if (!editorArea.value) {
        showToast('Enter Markdown before downloading.', 'warning');
        return;
      }
      downloadBlob(new Blob([editorArea.value], { type: 'text/markdown;charset=utf-8' }), 'document.md');
    }

    async function loadFile(file) {
      if (!file) return;
      try {
        editorArea.value = await file.text();
        renderMarkdown();
      } catch {
        setStatus('Could not read the selected file.', 'error');
      }
    }

    function handleLoadClick() {
      fileInput.click();
    }

    function handleFileChange() {
      const file = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      loadFile(file);
    }

    function handleDragOver(event) {
      event.preventDefault();
    }

    function handleDrop(event) {
      const files = event.dataTransfer && event.dataTransfer.files;
      if (!files || files.length === 0) return;
      event.preventDefault();
      loadFile(files[0]);
    }

    editorArea.addEventListener('input', renderMarkdown);
    editorArea.addEventListener('dragover', handleDragOver);
    editorArea.addEventListener('drop', handleDrop);
    sampleBtn.addEventListener('click', handleSample);
    loadBtn.addEventListener('click', handleLoadClick);
    fileInput.addEventListener('change', handleFileChange);
    copyHtmlBtn.addEventListener('click', handleCopyHtml);
    copyMdBtn.addEventListener('click', handleCopyMd);
    dlHtmlBtn.addEventListener('click', handleDownloadHtml);
    dlMdBtn.addEventListener('click', handleDownloadMd);
    clearBtn.addEventListener('click', handleClear);

    root.append(controls, split, status);
    container.replaceChildren(root);
    renderMarkdown();

    return () => {
      editorArea.removeEventListener('input', renderMarkdown);
      editorArea.removeEventListener('dragover', handleDragOver);
      editorArea.removeEventListener('drop', handleDrop);
      sampleBtn.removeEventListener('click', handleSample);
      loadBtn.removeEventListener('click', handleLoadClick);
      fileInput.removeEventListener('change', handleFileChange);
      copyHtmlBtn.removeEventListener('click', handleCopyHtml);
      copyMdBtn.removeEventListener('click', handleCopyMd);
      dlHtmlBtn.removeEventListener('click', handleDownloadHtml);
      dlMdBtn.removeEventListener('click', handleDownloadMd);
      clearBtn.removeEventListener('click', handleClear);
    };
  }
};
