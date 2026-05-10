const form = document.getElementById('chat-form');
const input = document.getElementById('user-input');
const chatBox = document.getElementById('chat-box');
const submitButton = form.querySelector('button[type="submit"]');

const conversation = [];

form.addEventListener('submit', async function (event) {
  event.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  appendMessage('user', userMessage);
  conversation.push({ role: 'user', text: userMessage });
  input.value = '';
  input.focus();

  const thinkingMessage = appendMessage('model', 'Thinking...');
  setLoading(true);

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ conversation }),
    });

    if (!response.ok) {
      throw new Error(`Server responded with status ${response.status}`);
    }

    const data = await response.json();
    const aiReply = typeof data.result === 'string' ? data.result.trim() : '';

    if (!aiReply) {
      thinkingMessage.textContent = 'Sorry, no response received.';
      thinkingMessage.classList.add('error');
      return;
    }

    thinkingMessage.innerHTML = renderMarkdown(aiReply);
    conversation.push({ role: 'model', text: aiReply });
  } catch (error) {
    console.error('Chat request failed:', error);
    thinkingMessage.textContent = 'Failed to get response from server.';
    thinkingMessage.classList.add('error');
  } finally {
    setLoading(false);
  }
});

function appendMessage(role, text, isMarkdown = false) {
  const message = document.createElement('div');
  message.classList.add('message', role === 'user' ? 'user' : 'bot');

  if (isMarkdown) {
    message.innerHTML = renderMarkdown(text);
  } else {
    message.textContent = text;
  }

  chatBox.appendChild(message);
  chatBox.scrollTop = chatBox.scrollHeight;
  return message;
}

function renderMarkdown(text) {
  const escaped = escapeHtml(text);

  const markdown = escaped
    .replace(/```([\s\S]*?)```/g, (_, code) => `<pre><code>${code}</code></pre>`)
    .replace(/^(#{1,6})\s*(.+)$/gm, (_, hashes, content) => {
      const level = Math.min(hashes.length, 6);
      return `<h${level}>${content}</h${level}>`;
    })
    .replace(/^>\s*(.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`\n]+)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\(([^)]+)\)/g, (_, text, url) => {
      const safeUrl = sanitizeUrl(url);
      return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    });

  const listProcessed = markdown.replace(/(^|\n)((?:\s*(?:[-*+]|\d+\.)\s+.+(?:\n|$))+)/g, (_, prefix, block) => {
    const lines = block.trim().split(/\n+/);
    const isOrdered = /^\s*\d+\./.test(lines[0]);
    const items = lines
      .map((line) => line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, ''))
      .map((item) => `<li>${item}</li>`)
      .join('');
    return `${prefix}<${isOrdered ? 'ol' : 'ul'}>${items}</${isOrdered ? 'ol' : 'ul'}>`;
  });

  const paragraphs = listProcessed
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      if (/^<(?:h[1-6]|ul|pre|blockquote)/.test(paragraph)) {
        return paragraph;
      }
      return `<p>${paragraph.replace(/\n/g, '<br>')}</p>`;
    })
    .join('');

  return paragraphs;
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (char) => {
    const map = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[char] || char;
  });
}

function sanitizeUrl(url) {
  const trimmed = url.trim();
  if (/^(https?:|mailto:|\/|#)/i.test(trimmed)) {
    return trimmed;
  }
  return '#';
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  input.disabled = isLoading;
}
