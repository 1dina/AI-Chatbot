# ChatGPT Interface with OpenAI Integration

A modern ChatGPT-like interface with real AI responses powered by OpenAI's Chat Completion API.

## Features

- 🎨 Modern, clean UI similar to ChatGPT
- 💬 Real AI responses using OpenAI API
- 📝 Conversation history management
- 🔄 Auto-scrolling and message animations
- 📱 Responsive design
- ⌨️ Keyboard shortcuts (Enter to send)

## Setup Instructions

### 1. Get Your OpenAI API Key

1. Go to [OpenAI Platform](https://platform.openai.com/api-keys)
2. Sign in or create an account
3. Create a new API key
4. Copy the key (you won't be able to see it again)

### 2. Install Dependencies

```bash
# Navigate to the project directory
cd c:\Users\Interface\Desktop\lab2

# Install Node packages
npm install
```

### 3. Configure Environment Variables

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Open `.env` and replace `your_openai_api_key_here` with your actual API key:
   ```
   OPENAI_API_KEY=sk-...your-key-here...
   PORT=5000
   ```

### 4. Start the Server

```bash
npm start
```

You should see:
```
✓ Server running on http://localhost:5000
✓ OpenAI API configured: Yes
```

### 5. Open in Browser

Open `index.html` in your browser (or go to `http://localhost:5000`)

## How It Works

1. **Frontend** (HTML/CSS/JS) - User interface in the browser
2. **Backend** (Node.js/Express) - Handles OpenAI API calls
3. **OpenAI API** - Processes requests and returns AI responses

### Request Flow

```
User Types Message
       ↓
Browser sends to Server (http://localhost:5000/api/chat)
       ↓
Server calls OpenAI API
       ↓
OpenAI returns response
       ↓
Server sends back to Browser
       ↓
Message appears in chat
```

## API Endpoints

### POST `/api/chat`
Send a message and get AI response

**Request:**
```json
{
  "message": "What is AI?",
  "conversationId": "chat_123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "AI stands for Artificial Intelligence...",
  "conversationId": "chat_123"
}
```

### POST `/api/reset`
Reset a conversation

**Request:**
```json
{
  "conversationId": "chat_123"
}
```

### GET `/api/health`
Check if server is running

## Troubleshooting

### "Server not running" warning appears
- Make sure you ran `npm start` in the lab2 directory
- Check that port 5000 is not already in use

### "API key not configured" error
- Check that `.env` file exists in the project directory
- Verify your OpenAI API key is correct in `.env`
- Make sure the line format is: `OPENAI_API_KEY=sk-...`

### CORS errors
- The server already has CORS enabled
- Make sure you're accessing from `http://localhost:5000` (not `file://`)

### Rate limit errors
- You may have exceeded OpenAI's rate limits
- Wait a minute before trying again
- Check your usage at [OpenAI Usage](https://platform.openai.com/account/usage/overview)

## Customization

### Change AI Model
In `server.js`, change:
```javascript
model: 'gpt-3.5-turbo',  // Change to 'gpt-4', 'gpt-4-turbo', etc.
```

### Adjust Temperature
In `server.js`:
```javascript
temperature: 0.7,  // 0-2 (higher = more creative, lower = more focused)
```

### Change Server Port
In `.env`:
```
PORT=3000  // Use different port
```

## Technologies Used

- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Backend:** Node.js, Express.js
- **API:** OpenAI Chat Completion API
- **Styling:** Modern CSS with Flexbox

## Project Structure

```
lab2/
├── index.html          # Main HTML file
├── styles.css          # CSS styling
├── script.js           # Frontend JavaScript
├── server.js           # Node.js backend server
├── package.json        # Node dependencies
├── .env               # Environment variables (create from .env.example)
└── .env.example       # Example env file
```

## Notes

- Each conversation is stored in memory on the server
- Conversations are reset when the server restarts
- For production, use a database to persist conversations
- Keep your API key secret - never commit `.env` to version control

## Next Steps

For production:
1. Add database support (MongoDB, PostgreSQL, etc.)
2. Add user authentication
3. Deploy to a cloud service (Heroku, Vercel, AWS, etc.)
4. Add rate limiting and usage tracking
5. Implement persistent conversation storage
