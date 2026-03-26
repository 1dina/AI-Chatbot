# Chat History Guide

## Features Added

### 1. **Persistent Chat Storage**
- All conversations are automatically saved to JSON files in the `conversations/` directory
- Conversations persist even after the server restarts
- Each conversation file contains the full message history and metadata

### 2. **Display Chat History**
- The sidebar now shows all saved conversations sorted by newest first
- Click any conversation to load and view its full history
- Conversation titles are auto-generated from the first message

### 3. **Continue Old Conversations**
- Click a conversation in the history to load it
- Continue the conversation from where you left off
- The AI will have full context of previous messages

### 4. **Delete Conversations**
- Click the × icon next to a conversation to delete it
- Deleted conversations are removed from database and sidebar
- If you delete the active conversation, a new chat is started

## Database Structure

### Conversations Directory
```
conversations/
├── chat_1711342800000_abc12def.json
├── chat_1711342850000_xyz98pos.json
└── chat_1711342900000_mno56rst.json
```

### JSON File Format
```json
{
  "id": "chat_1711342800000_abc12def",
  "title": "What is AI?",
  "createdAt": "2024-03-25T10:00:00.000Z",
  "updatedAt": "2024-03-25T10:15:00.000Z",
  "messages": [
    {
      "role": "user",
      "content": "What is AI?"
    },
    {
      "role": "assistant",
      "content": "AI stands for Artificial Intelligence..."
    }
  ]
}
```

## API Endpoints

### Get All Conversations
```bash
GET http://localhost:5000/api/conversations
```
Returns: Array of all conversations with metadata

### Get Specific Conversation
```bash
GET http://localhost:5000/api/conversations/:conversationId
```
Returns: Full conversation with all messages

### Delete Conversation
```bash
DELETE http://localhost:5000/api/conversations/:conversationId
```
Returns: Success status

### Send Message (existing)
```bash
POST http://localhost:5000/api/chat
Body: { message, conversationId }
```

## Usage Flow

1. **Start New Chat**
   - Click "New Chat" button
   - New conversation ID is generated
   - Start typing messages

2. **Load Old Chat**
   - Scroll sidebar to find conversation
   - Click conversation title
   - Full history loads with all messages
   - Continue from where you left off

3. **Delete Chat**
   - Hover over conversation in sidebar
   - Click × icon
   - Conversation is deleted from database

## Frontend-Backend Communication

```
User Types Message
    ↓
Browser sends to /api/chat endpoint
    ↓
Server receives, calls OpenAI API
    ↓
OpenAI returns response
    ↓
Server saves conversation to JSON file
    ↓
Response sent back to browser
    ↓
Browser displays message
    ↓
loadConversationHistory() refreshes sidebar
```

## Troubleshooting

### Conversations Not Showing
- Ensure server is running (`npm start`)
- Check that `conversations/` directory exists
- Open browser console (F12) and check for errors

### Can't Load Old Conversation
- Verify conversation ID exists in `conversations/` folder
- Check that conversation JSON file is valid
- Try deleting and restarting the server

### Messages Not Saving
- Ensure OpenAI API key is set in `.env`
- Check server logs for save errors
- Verify file permissions on `conversations/` directory

## Data Persistence

- Conversations are stored in the `conversations/` folder
- Each conversation is a separate JSON file
- Data persists across server restarts
- No database setup required

## Next Steps (Production)

For production deployment:
1. Replace JSON storage with MongoDB or PostgreSQL
2. Add user authentication
3. Add encryption for stored conversations
4. Implement conversion export (PDF, markdown)
5. Add search functionality
6. Add conversation sharing
