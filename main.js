import './style.css'

const connectBtn = document.getElementById('connectBtn');
const topicInput = document.getElementById('topicInput');
const connectionStatus = document.getElementById('connectionStatus');
const publishSection = document.getElementById('publishSection');
const publishForm = document.getElementById('publishForm');
const feedContainer = document.getElementById('feedContainer');
const feedCount = document.getElementById('feedCount');

let eventSource = null;
let currentTopic = '';
let messagesCount = 0;

connectBtn.addEventListener('click', () => {
  const topic = topicInput.value.trim();
  if (!topic) return alert('Please enter a topic name');

  if (eventSource) {
    eventSource.close();
  }

  currentTopic = topic;
  connectionStatus.className = 'status disconnected';
  connectionStatus.textContent = 'Connecting...';

  // Connect to ntfy SSE
  const url = `https://ntfy.sh/${topic}/sse`;
  eventSource = new EventSource(url);

  eventSource.onopen = () => {
    connectionStatus.className = 'status connected';
    connectionStatus.textContent = `Connected to ${topic}`;
    publishSection.classList.remove('disabled');
    connectBtn.textContent = 'Reconnect';
  };

  eventSource.onmessage = (e) => {
    try {
      const data = JSON.parse(e.data);
      // ntfy sends a 'open' event initially, we only want 'message' events
      if (data.event === 'message') {
        addMessageToFeed(data);
      }
    } catch (err) {
      console.error('Error parsing message', err);
    }
  };

  eventSource.onerror = () => {
    connectionStatus.className = 'status disconnected';
    connectionStatus.textContent = 'Connection Error / Reconnecting...';
  };
});

publishForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!currentTopic) return;

  const title = document.getElementById('msgTitle').value;
  const body = document.getElementById('msgBody').value;
  const tagsStr = document.getElementById('msgTags').value;
  
  const payload = {
    topic: currentTopic,
    message: body,
  };
  if (title) payload.title = title;
  if (tagsStr) {
    payload.tags = tagsStr.split(',').map(t => t.trim()).filter(t => t);
  }

  const btn = publishForm.querySelector('button[type="submit"]');
  const originalText = btn.innerHTML;
  btn.textContent = 'Sending...';
  btn.disabled = true;

  try {
    const response = await fetch(`https://ntfy.sh/`, {
      method: 'POST',
      body: JSON.stringify(payload),
      headers: {
        'Content-Type': 'application/json'
      }
    });

    if (response.ok) {
      publishForm.reset();
    } else {
      alert('Failed to send message.');
    }
  } catch (error) {
    console.error('Error sending message:', error);
    alert('Error sending message. Check console.');
  } finally {
    btn.innerHTML = originalText;
    btn.disabled = false;
  }
});

function addMessageToFeed(msg) {
  if (messagesCount === 0) {
    feedContainer.innerHTML = ''; // clear empty state
  }

  messagesCount++;
  feedCount.textContent = messagesCount;

  const el = document.createElement('div');
  el.className = 'message-item';
  
  const titleHtml = msg.title ? `<div class="msg-title">${escapeHtml(msg.title)}</div>` : '';
  const dateStr = new Date(msg.time * 1000).toLocaleTimeString();
  
  let tagsHtml = '';
  if (msg.tags && msg.tags.length > 0) {
    tagsHtml = `<div class="msg-tags">${msg.tags.map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>`;
  }

  el.innerHTML = `
    <div class="msg-header">
      ${titleHtml}
      <div class="msg-time">${dateStr}</div>
    </div>
    <div class="msg-body">${escapeHtml(msg.message)}</div>
    ${tagsHtml}
  `;

  feedContainer.prepend(el);
}

function escapeHtml(unsafe) {
    return (unsafe || '').toString()
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}
