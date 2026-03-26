// DOM Elements
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const chatMessages = document.getElementById('chatMessages');
const newChatBtn = document.querySelector('.new-chat-btn');
const modelSelect = document.getElementById('modelSelect');

const attachBtn = document.getElementById('attachBtn');
const fileInput = document.getElementById('fileInput');
const attachmentsPreview = document.getElementById('attachmentsPreview');
const micBtn = document.getElementById('micBtn');
const fineTuneBtn = document.getElementById('fineTuneBtn');
const fineTuneModal = document.getElementById('fineTuneModal');
const closeFineTune = document.getElementById('closeFineTune');
const startFineTuneBtn = document.getElementById('startFineTuneBtn');

let currentAttachments = [];
let mediaRecorder;
let audioChunks = [];
let isRecording = false;

// Log any page reloads
window.addEventListener('beforeunload', () => {
    console.error('🔴 PAGE IS RELOADING!');
});

// Configuration
const API_URL = 'http://localhost:5000/api/chat';
const RESET_URL = 'http://localhost:5000/api/reset';
const HISTORY_URL = 'http://localhost:5000/api/conversations';
let currentConversationId = generateId();
let conversationHistory = [];  // Store full history locally

console.log('🚀 App initialized with conversation ID:', currentConversationId);

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    console.log('📄 DOM loaded');
    setupEventListeners();
    checkServerConnection();
    loadConversationHistory();
});

function setupEventListeners() {
    // Prevent default form submit (if exists)
    const form = document.getElementById('messageForm');
    if (form) {
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            sendMessage();
        });
    }

    // Send button click
    sendBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sendMessage();
    });

    // Enter key to send
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });

    // Auto-resize textarea
    messageInput.addEventListener('input', () => {
        messageInput.style.height = 'auto';
        messageInput.style.height = Math.min(messageInput.scrollHeight, 200) + 'px';
    });

    // New chat button
    newChatBtn.addEventListener('click', startNewChat);

    // Multimodal Features
    if(attachBtn) attachBtn.addEventListener('click', () => fileInput.click());
    if(fileInput) fileInput.addEventListener('change', handleFileSelect);
    if(micBtn) micBtn.addEventListener('click', toggleRecording);

    // Fine-Tune Modal
    if (fineTuneBtn && fineTuneModal) {
        fineTuneBtn.addEventListener('click', () => fineTuneModal.style.display = 'block');
        closeFineTune.addEventListener('click', () => fineTuneModal.style.display = 'none');
        window.addEventListener('click', (e) => {
            if (e.target === fineTuneModal) fineTuneModal.style.display = 'none';
        });
        startFineTuneBtn.addEventListener('click', () => {
            alert('Fine-tuning job mocked! (Requires uploading dataset to specific provider API)');
            fineTuneModal.style.display = 'none';
        });
    }
}

// === Audio & File Handling ===

async function handleFileSelect(e) {
    const files = Array.from(e.target.files);
    for (const file of files) {
        if (file.type.startsWith('image/')) {
            const base64 = await readFileAsBase64(file);
            currentAttachments.push({ type: 'image', name: file.name, data: base64 });
        } else {
            const text = await readFileAsText(file);
            currentAttachments.push({ type: 'text', name: file.name, data: text });
        }
    }
    renderAttachmentsPreview();
    fileInput.value = '';
}

function readFileAsBase64(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(file);
    });
}

function readFileAsText(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsText(file);
    });
}

function renderAttachmentsPreview() {
    attachmentsPreview.innerHTML = '';
    currentAttachments.forEach((att, index) => {
        const div = document.createElement('div');
        div.className = 'attachment-item';
        
        if (att.type === 'image') {
            const img = document.createElement('img');
            img.src = att.data;
            div.appendChild(img);
        } else {
            const span = document.createElement('span');
            span.textContent = '📄 ' + att.name;
            div.appendChild(span);
        }

        const removeBtn = document.createElement('button');
        removeBtn.className = 'attachment-remove';
        removeBtn.textContent = '×';
        removeBtn.onclick = () => {
            currentAttachments.splice(index, 1);
            renderAttachmentsPreview();
        };

        div.appendChild(removeBtn);
        attachmentsPreview.appendChild(div);
    });
}

async function toggleRecording() {
    if (isRecording) {
        mediaRecorder.stop();
        isRecording = false;
        micBtn.classList.remove('recording');
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];

        mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
        mediaRecorder.onstop = async () => {
            const audioBlob = new Blob(audioChunks, { type: 'audio/webm' });
            await transcribeAudio(audioBlob);
            stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        isRecording = true;
        micBtn.classList.add('recording');
    } catch (err) {
        console.error('Error accessing microphone:', err);
        alert('Could not access microphone.');
    }
}

async function transcribeAudio(blob) {
    const formData = new FormData();
    formData.append('audio', blob, 'recording.webm');
    
    try {
        messageInput.placeholder = 'Transcribing...';
        const res = await fetch('http://localhost:5000/api/transcribe', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (data.text) {
            messageInput.value += (messageInput.value ? ' ' : '') + data.text;
        }
    } catch (err) {
        console.error('Transcription error:', err);
    } finally {
        messageInput.placeholder = 'Send a message...';
    }
}

async function playTTS(text) {
    try {
        const res = await fetch('http://localhost:5000/api/synthesize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
        });
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.play();
    } catch (err) {
        console.error('TTS error:', err);
    }
}

async function loadConversationHistory() {
    try {
        console.log('📚 Loading conversation history... current ID:', currentConversationId);
        const response = await fetch(HISTORY_URL);
        if (!response.ok) {
            console.error('Failed to load conversations');
            return;
        }

        const data = await response.json();
        const conversations = data.conversations || [];
        const chatHistoryContainer = document.querySelector('.chat-history');

        // Clear old items
        chatHistoryContainer.querySelectorAll('.history-item[data-conversation-id]').forEach(item => item.remove());

        conversations.forEach(conv => {
            const item = document.createElement('div');
            item.className = 'history-item';
            item.dataset.conversationId = conv.id;
            if (conv.id === currentConversationId) item.classList.add('active');

            const textSpan = document.createElement('span');
            textSpan.className = 'history-text';
            textSpan.textContent = conv.title || 'New Chat';
            textSpan.title = new Date(conv.updatedAt).toLocaleString();

            const deleteIcon = document.createElement('span');
            deleteIcon.className = 'delete-icon';
            deleteIcon.textContent = '×';

            item.appendChild(textSpan);
            item.appendChild(deleteIcon);

            item.addEventListener('click', (e) => {
                if (e.target.classList.contains('delete-icon')) {
                    deleteHistoryItem(item);
                    return;
                }
                selectHistoryItem(item);
            });

            chatHistoryContainer.appendChild(item);
        });
        console.log('✅ Conversation history loaded');
    } catch (error) {
        console.error('Error loading conversation history:', error);
    }
}

async function sendMessage() {
    const message = messageInput.value.trim();
    if (!message && currentAttachments.length === 0) return;
    if (sendBtn.disabled) return;

    sendBtn.disabled = true;
    const model = modelSelect ? modelSelect.value : 'openai/gpt-3.5-turbo';
    
    const payloadAttachments = [...currentAttachments];
    
    // Optimistically push to UI
    let userMessageContent = message || '';
    if (payloadAttachments.length > 0) {
        // Find first image if exists to render, else null
        const img = payloadAttachments.find(a => a.type === 'image');
        addMessage(message + (payloadAttachments.length ? ` [${payloadAttachments.length} attachments]` : ''), 'user', img ? img.data : null);
    } else {
        addMessage(message, 'user');
    }
    
    conversationHistory.push({ role: 'user', content: message });

    messageInput.value = '';
    messageInput.style.height = 'auto';
    currentAttachments = [];
    renderAttachmentsPreview();
    
    const ctrls = document.querySelector('.chat-controls');
    if (ctrls) ctrls.remove();

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message, conversationId: currentConversationId, model, attachments: payloadAttachments }),
        });
        await handleChatResponse(response);
    } catch (error) {
        console.error('Error:', error);
        addMessage(`Error: ${error.message}`, 'assistant');
    } finally {
        sendBtn.disabled = false;
        messageInput.focus();
    }
}

async function handleChatResponse(response) {
    if (!response.ok) {
        let errorMsg = 'Failed to get response';
        try {
            const errorData = await response.json();
            errorMsg = errorData.error || errorData.details || errorMsg;
        } catch(e) {
            errorMsg = `Server Error ${response.status}`;
        }
        throw new Error(errorMsg);
    }

    const contentType = response.headers.get('content-type');
    if (contentType && contentType.includes('application/json')) {
        const data = await response.json();
        addMessage(data.message, 'assistant', data.image_url);
        conversationHistory.push({ role: 'assistant', content: data.message, image_url: data.image_url });
    } else {
        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");
        
        const messageDiv = addMessage('', 'assistant');
        const contentDiv = messageDiv.querySelector('.message-content');
        let assistantMessage = '';

        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                
                const chunk = decoder.decode(value, { stream: true });
                const lines = chunk.split('\n');
                
                for (const line of lines) {
                    const trimmedLine = line.trim();
                    if (trimmedLine.startsWith('data: ')) {
                        const dataStr = trimmedLine.substring(6);
                        if (dataStr === '[DONE]') break;
                        try {
                            const data = JSON.parse(dataStr);
                            if (data.text) {
                                assistantMessage += data.text;
                                contentDiv.textContent = assistantMessage;
                                chatMessages.scrollTop = chatMessages.scrollHeight;
                            }
                        } catch (e) {}
                    }
                }
            }
        } catch (streamErr) {
            console.error("Stream disrupted:", streamErr);
        }

        conversationHistory.push({ role: 'assistant', content: assistantMessage, image_url: null });
        
        if (assistantMessage) {
            const ttsBtn = document.createElement('button');
            ttsBtn.className = 'tts-btn';
            ttsBtn.textContent = '🔊';
            ttsBtn.title = 'Read aloud';
            ttsBtn.onclick = () => playTTS(assistantMessage);
            contentDiv.appendChild(ttsBtn);
        }
    }

    renderChatControls();
    loadConversationHistory();
}

function renderChatControls() {
    const existing = document.querySelector('.chat-controls');
    if (existing) existing.remove();
    if (conversationHistory.length === 0) return;

    const controls = document.createElement('div');
    controls.className = 'chat-controls';
    controls.innerHTML = `
        <button onclick="editLastPrompt()" class="action-btn-small">✏️ Edit Last Prompt</button>
        <button onclick="deleteLastPrompt()" class="action-btn-small">🗑️ Delete Last Prompt</button>
        <button onclick="regenerateLast()" class="action-btn-small">🔄 Re-generate</button>
    `;
    chatMessages.appendChild(controls);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function editLastPrompt() {
    const res = await fetch('http://localhost:5000/api/chat/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: currentConversationId, undoType: 'prompt' })
    });
    const data = await res.json();
    if (data.lastPrompt) {
        let text = typeof data.lastPrompt.content === 'string' ? data.lastPrompt.content : data.lastPrompt.content.find(c => c.type === 'text')?.text || '';
        messageInput.value = text;
        messageInput.focus();
    }
    await reloadCurrentChat();
}

async function deleteLastPrompt() {
    await fetch('http://localhost:5000/api/chat/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId: currentConversationId, undoType: 'prompt' })
    });
    await reloadCurrentChat();
}

async function regenerateLast() {
    if (conversationHistory.length === 0) return;
    
    // Visually pop the old items
    const ctrls = document.querySelector('.chat-controls');
    if (ctrls) ctrls.remove();
    
    const asstNodes = chatMessages.querySelectorAll('.message.assistant');
    if (asstNodes.length > 0) asstNodes[asstNodes.length - 1].remove();

    if (conversationHistory[conversationHistory.length - 1].role === 'assistant') {
        conversationHistory.pop();
    }

    const model = modelSelect ? modelSelect.value : 'openai/gpt-3.5-turbo';
    
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ isRegenerate: true, conversationId: currentConversationId, model })
        });
        await handleChatResponse(response);
    } catch(err) {
        console.error(err);
        addMessage(`Error: ${err.message}`, 'assistant');
    }
}

async function reloadCurrentChat() {
    try {
        const response = await fetch(`${HISTORY_URL}/${currentConversationId}`);
        if (!response.ok) throw new Error('Failed to load conversation');

        const data = await response.json();
        const conversation = data.conversation;
        conversationHistory = conversation.messages || [];

        chatMessages.innerHTML = '';
        
        if (conversationHistory.length === 0) {
            chatMessages.innerHTML = `
                <div class="message-welcome">
                    <h1>ChatGPT</h1>
                    <p>Start a conversation</p>
                </div>
            `;
            const ctrls = document.querySelector('.chat-controls');
            if (ctrls) ctrls.remove();
        } else {
            conversation.messages.forEach(msg => {
                const role = msg.role === 'assistant' || msg.role === 'user' ? msg.role : 'assistant';
                
                // Re-render UI string structure properly from multimodal content
                let text = typeof msg.content === 'string' ? msg.content : msg.content.find(c => c.type === 'text')?.text || '';
                let innerImg = msg.image_url || (Array.isArray(msg.content) ? msg.content.find(c => c.type === 'image_url')?.image_url?.url : null);
                
                addMessage(text, role, innerImg);
            });
            renderChatControls();
        }
        messageInput.focus();
    } catch (error) {
        console.error('Error reloading conversation:', error);
        chatMessages.innerHTML = `
            <div class="message-welcome">
                <h1>ChatGPT</h1>
                <p>Start a conversation</p>
            </div>
        `;
        const ctrls = document.querySelector('.chat-controls');
        if (ctrls) ctrls.remove();
        conversationHistory = [];
    }
}

function addMessage(text, sender, imageUrl = null) {
    const welcome = chatMessages.querySelector('.message-welcome');
    if (welcome) welcome.remove();

    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}`;

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = sender === 'user' ? '👤' : '✨';

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.textContent = text;
    
    if (imageUrl) {
        const img = document.createElement('img');
        img.src = imageUrl;
        img.className = 'message-image';
        contentDiv.appendChild(img);
    }

    if (sender === 'assistant' && text) {
        const ttsBtn = document.createElement('button');
        ttsBtn.className = 'tts-btn';
        ttsBtn.textContent = '🔊';
        ttsBtn.title = 'Read aloud';
        ttsBtn.onclick = () => playTTS(text);
        contentDiv.appendChild(ttsBtn);
    }

    if (sender === 'user') {
        messageDiv.appendChild(contentDiv);
        messageDiv.appendChild(avatar);
    } else {
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(contentDiv);
    }

    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return messageDiv;
}

async function startNewChat() {
    const oldId = currentConversationId;
    currentConversationId = generateId();
    conversationHistory = [];

    chatMessages.innerHTML = `
        <div class="message-welcome">
            <h1>ChatGPT</h1>
            <p>Start a conversation</p>
        </div>
    `;

    document.querySelectorAll('.history-item').forEach(item => item.classList.remove('active'));
    messageInput.value = '';
    messageInput.style.height = 'auto';
    messageInput.focus();
}

function selectHistoryItem(item) {
    const conversationId = item.dataset.conversationId;
    document.querySelectorAll('.history-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    loadPreviousConversation(item);
}

async function loadPreviousConversation(historyItem) {
    const conversationId = historyItem.dataset.conversationId;
    if (!conversationId || conversationId === currentConversationId) return;

    try {
        const response = await fetch(`${HISTORY_URL}/${conversationId}`);
        if (!response.ok) throw new Error('Failed to load conversation');

        const data = await response.json();
        const conversation = data.conversation;
        currentConversationId = conversation.id;
        conversationHistory = conversation.messages || [];

        chatMessages.innerHTML = '';
        conversation.messages.forEach(msg => {
            const role = msg.role === 'assistant' || msg.role === 'user' ? msg.role : 'assistant';
            
            // Re-render UI string structure properly from multimodal content
            let text = typeof msg.content === 'string' ? msg.content : msg.content.find(c => c.type === 'text')?.text || '';
            let innerImg = msg.image_url || (Array.isArray(msg.content) ? msg.content.find(c => c.type === 'image_url')?.image_url?.url : null);
            
            addMessage(text, role, innerImg);
        });
        messageInput.focus();
        renderChatControls();
    } catch (error) {
        console.error('Error loading conversation:', error);
        addMessage(`Error loading conversation: ${error.message}`, 'assistant');
    }
}

async function deleteHistoryItem(item) {
    const conversationId = item.dataset.conversationId;
    try {
        if (conversationId) {
            const response = await fetch(`${HISTORY_URL}/${conversationId}`, { method: 'DELETE' });
            if (!response.ok) throw new Error('Failed to delete conversation');
        }
        if (item.classList.contains('active')) startNewChat();
        item.remove();
    } catch (error) {
        console.error('Error deleting conversation:', error);
        if (item.classList.contains('active')) startNewChat();
        item.remove();
    }
}

function generateId() {
    return `chat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

async function checkServerConnection() {
    try {
        const response = await fetch('http://localhost:5000/api/health');
        if (!response.ok) showServerWarning();
    } catch {
        showServerWarning();
    }
}

function showServerWarning() {
    const warning = document.createElement('div');
    warning.style.cssText = `
        position: fixed; top: 10px; right: 10px; 
        background-color: #fca5a5; color: #991b1b; 
        padding: 12px 16px; border-radius: 8px; font-size: 14px; z-index: 1000;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    `;
    warning.textContent = '⚠️ Server not running. Start it with: npm start';
    document.body.appendChild(warning);
    setTimeout(() => warning.remove(), 5000);
}

// Focus input on load
messageInput.focus();