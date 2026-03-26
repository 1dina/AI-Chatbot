const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');
require('dotenv').config();
const ConversationDB = require('./db');
const multer = require('multer');
const fs = require('fs');

const upload = multer({ dest: 'uploads/' });

const app = express();
const PORT = process.env.PORT || 5000;
app.use(cors());
app.use(express.json({ limit: '200mb' }));
app.use(express.urlencoded({ limit: '200mb', extended: true }));
app.use(express.static('./'));

// Initialize OpenRouter (OpenAI-compatible)
const openai = new OpenAI({
    apiKey: process.env.OPENROUTER_API_KEY,
    baseURL: 'https://openrouter.ai/api/v1',
});

// Store conversation history in memory (for API calls)
const conversations = {};

// Chat endpoint
app.post('/api/chat', async (req, res) => {
    try {
        const { message, conversationId, model, attachments, isRegenerate } = req.body;

        if (!isRegenerate && !message && (!attachments || attachments.length === 0)) {
            return res.status(400).json({ error: 'Message or attachment is required' });
        }

        if (!process.env.OPENROUTER_API_KEY) {
            return res.status(400).json({ error: 'OpenRouter API key not configured' });
        }

        // Initialize conversation history from database if memory is wiped (server restart)
        if (!conversations[conversationId]) {
            const dbConv = ConversationDB.getConversation(conversationId);
            conversations[conversationId] = dbConv ? (dbConv.messages || []) : [];
        }

        if (!isRegenerate) {
            let userMessageContent = message || '';
            if (attachments && attachments.length > 0) {
                userMessageContent = [];
                if (message) userMessageContent.push({ type: 'text', text: message });
                
                for (const att of attachments) {
                    if (att.type === 'image') {
                        userMessageContent.push({ type: 'image_url', image_url: { url: att.data } });
                    } else if (att.type === 'text') {
                        userMessageContent.push({ type: 'text', text: `\n[Attached File: ${att.name}]\n${att.data}` });
                    }
                }
            }

            // Add user message to history
            conversations[conversationId].push({
                role: 'user',
                content: userMessageContent,
            });
            // Instantly persist the user prompt to DB so it is not lost if OpenAI API crashes
            ConversationDB.saveConversation(conversationId, conversations[conversationId]);
        } else {
            // isRegenerate -> quietly pop the last assistant if failed
            let history = conversations[conversationId];
            if (history && history.length > 0 && history[history.length - 1].role === 'assistant') {
                history.pop();
            }
            if (!history || history.length === 0) {
                return res.status(400).json({ error: 'Cannot regenerate. Conversation history is logically empty.' });
            }
        }

        console.log(`[Chat] Using model: ${model || 'openai/gpt-3.5-turbo'}`);

        let assistantMessage = '';
        let imageUrl = null;

        if (model === 'dall-e-3' || model === 'google/imagen-3') {
            try {
                if (!process.env.OPENAI_API_KEY) {
                    throw new Error("Missing OPENAI_API_KEY for native features like DALL-E 3.");
                }
                const openaiNative = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
                const imageRes = await openaiNative.images.generate({
                    model: 'dall-e-3',
                    prompt: typeof userMessageContent === 'string' ? userMessageContent : message,
                    n: 1,
                    size: "1024x1024",
                });
                imageUrl = imageRes.data[0].url;
                assistantMessage = "Here is your generated image!";
            } catch (err) {
                console.error("Image generation failed:", err.message);
                assistantMessage = "Error generating image: " + err.message;
            }
        } else {
            // Stream response
            res.setHeader('Content-Type', 'text/event-stream');
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Connection', 'keep-alive');

            const stream = await openai.chat.completions.create({
                model: model || 'openai/gpt-3.5-turbo',
                messages: conversations[conversationId],
                temperature: 0.7,
                max_tokens: 1000,
                stream: true,
            });

            let fullAssistantMessage = '';
            for await (const chunk of stream) {
                const content = chunk.choices[0]?.delta?.content || '';
                if (content) {
                    fullAssistantMessage += content;
                    res.write(`data: ${JSON.stringify({ text: content })}\n\n`);
                }
            }
            assistantMessage = fullAssistantMessage;

            // Add assistant response to history
            conversations[conversationId].push({
                role: 'assistant',
                content: assistantMessage,
                image_url: null
            });

            // Save conversation to database
            ConversationDB.saveConversation(conversationId, conversations[conversationId]);

            res.write(`data: [DONE]\n\n`);
            return res.end();
        }

        // Add assistant response to history (DALL-E fallback JSON)
        conversations[conversationId].push({
            role: 'assistant',
            content: assistantMessage,
            image_url: imageUrl
        });

        // Save conversation to database
        ConversationDB.saveConversation(conversationId, conversations[conversationId]);

        res.json({
            success: true,
            message: assistantMessage,
            image_url: imageUrl,
            conversationId: conversationId,
        });
    } catch (error) {
        console.error('Error:', error.message);
        if (!res.headersSent) {
            res.status(500).json({
                error: 'Failed to get response',
                details: error.message,
            });
        }
    }
});

// Chat Undo Endpoint
app.post('/api/chat/undo', (req, res) => {
    const { conversationId, undoType } = req.body;
    let history = conversations[conversationId];
    
    if (!history) {
        const dbConv = ConversationDB.getConversation(conversationId);
        if (dbConv) {
            history = dbConv.messages || [];
            conversations[conversationId] = history;
        }
    }

    if (!history || history.length === 0) return res.json({ success: true, lastPrompt: null });

    let lastPrompt = null;
    if (undoType === 'response') {
        if (history[history.length - 1].role === 'assistant') history.pop();
    } else if (undoType === 'prompt') {
        if (history[history.length - 1].role === 'assistant') history.pop();
        if (history.length > 0 && history[history.length - 1].role === 'user') {
            lastPrompt = history.pop();
        }
    }
    ConversationDB.saveConversation(conversationId, history);
    res.json({ success: true, lastPrompt });
});

// Audio Endpoints (Whisper & TTS)
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'No audio file provided' });
        
        if (!process.env.OPENAI_API_KEY) {
            throw new Error("Missing OPENAI_API_KEY for Whisper STT.");
        }
        const openaiNative = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const transcription = await openaiNative.audio.transcriptions.create({
            file: fs.createReadStream(req.file.path),
            model: 'whisper-1',
        });
        
        fs.unlinkSync(req.file.path);
        res.json({ text: transcription.text });
    } catch (err) {
        console.error('Transcription error:', err.message);
        if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
        res.status(500).json({ error: 'Failed to transcribe audio' });
    }
});

app.post('/api/synthesize', async (req, res) => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ error: 'Text required' });
        
        if (!process.env.OPENAI_API_KEY) {
            throw new Error("Missing OPENAI_API_KEY for TTS.");
        }
        const openaiNative = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
        const mp3 = await openaiNative.audio.speech.create({
            model: 'tts-1',
            voice: 'alloy',
            input: text,
        });
        
        const buffer = Buffer.from(await mp3.arrayBuffer());
        res.set({
            'Content-Type': 'audio/mpeg',
            'Content-Length': buffer.length
        });
        res.send(buffer);
    } catch (err) {
        console.error('TTS error:', err.message);
        res.status(500).json({ error: 'Failed to synthesize speech' });
    }
});

// Get conversation history
app.get('/api/chat/:conversationId', (req, res) => {
    const { conversationId } = req.params;
    const data = ConversationDB.getConversation(conversationId);
    
    if (!data) {
        return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json({
        success: true,
        conversation: data,
    });
});

// Get all conversations
app.get('/api/conversations', (req, res) => {
    const conversations = ConversationDB.getAllConversations();
    res.json({
        success: true,
        conversations: conversations,
        count: conversations.length,
    });
});

// Get a single conversation by ID
app.get('/api/conversations/:conversationId', (req, res) => {
    const { conversationId } = req.params;
    const conversation = ConversationDB.getConversation(conversationId);
    
    if (!conversation) {
        return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json({
        success: true,
        conversation: conversation,
    });
});

// Reset conversation
app.post('/api/reset', (req, res) => {
    const { conversationId } = req.body;
    if (conversations[conversationId]) {
        delete conversations[conversationId];
    }
    // Optionally delete from database too - comment out to keep history
    // ConversationDB.deleteConversation(conversationId);
    res.json({ success: true });
});

// Delete conversation
app.delete('/api/conversations/:conversationId', (req, res) => {
    const { conversationId } = req.params;
    const success = ConversationDB.deleteConversation(conversationId);
    if (conversations[conversationId]) {
        delete conversations[conversationId];
    }
    res.json({ success: success });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'Server is running' });
});

// Start server
app.listen(PORT, () => {
    console.log(`✓ Server running on http://localhost:${PORT}`);
    console.log(`✓ OpenRouter API configured: ${process.env.OPENROUTER_API_KEY ? 'Yes' : 'No'}`);
});
