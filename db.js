const fs = require('fs');
const path = require('path');

const DB_DIR = path.join(__dirname, 'conversations');

// Create conversations directory if it doesn't exist
if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
}

class ConversationDB {
    // Save a conversation
    static saveConversation(conversationId, messages) {
        try {
            const filePath = path.join(DB_DIR, `${conversationId}.json`);
            const data = {
                id: conversationId,
                messages: messages,
                createdAt: this.getConversationData(conversationId)?.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                title: this.generateTitle(messages),
            };
            fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
            return data;
        } catch (error) {
            console.error('Error saving conversation:', error);
            throw error;
        }
    }

    // Get a conversation
    static getConversation(conversationId) {
        try {
            const filePath = path.join(DB_DIR, `${conversationId}.json`);
            if (!fs.existsSync(filePath)) {
                return null;
            }
            const data = fs.readFileSync(filePath, 'utf-8');
            return JSON.parse(data);
        } catch (error) {
            console.error('Error reading conversation:', error);
            return null;
        }
    }

    // Get all conversations
    static getAllConversations() {
        try {
            const files = fs.readdirSync(DB_DIR).filter(f => f.endsWith('.json'));
            const conversations = files.map(file => {
                const filePath = path.join(DB_DIR, file);
                const data = fs.readFileSync(filePath, 'utf-8');
                return JSON.parse(data);
            });
            // Sort by updatedAt (newest first)
            return conversations.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
        } catch (error) {
            console.error('Error reading conversations:', error);
            return [];
        }
    }

    // Delete a conversation
    static deleteConversation(conversationId) {
        try {
            const filePath = path.join(DB_DIR, `${conversationId}.json`);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                return true;
            }
            return false;
        } catch (error) {
            console.error('Error deleting conversation:', error);
            return false;
        }
    }

    // Get specific conversation data
    static getConversationData(conversationId) {
        return this.getConversation(conversationId);
    }

    // Generate title from first message
    static generateTitle(messages) {
        if (!messages || messages.length === 0) return 'New Chat';
        const firstUserMessage = messages.find(m => m.role === 'user');
        if (!firstUserMessage) return 'New Chat';
        
        let fullText = '';
        if (typeof firstUserMessage.content === 'string') {
            fullText = firstUserMessage.content;
        } else if (Array.isArray(firstUserMessage.content)) {
            const textObj = firstUserMessage.content.find(c => c.type === 'text');
            fullText = textObj ? textObj.text : 'Image Attachment';
        }
        
        if (!fullText) return 'New Chat';
        const safeText = fullText.trim();
        return safeText.length > 50 ? safeText.substring(0, 50) + '...' : safeText;
    }

    // Clear all conversations (for testing)
    static clearAll() {
        try {
            const files = fs.readdirSync(DB_DIR);
            files.forEach(file => {
                fs.unlinkSync(path.join(DB_DIR, file));
            });
            return true;
        } catch (error) {
            console.error('Error clearing conversations:', error);
            return false;
        }
    }
}

module.exports = ConversationDB;
