// This is our backend server.
// It runs Express to handle API requests and a WebSocket server to push updates to the CLI.

const express = require('express');
const http = require('http');
const WebSocket = require('ws');

const port = 8080; // We'll run the server on this port
const app = express();
app.use(express.json()); // Middleware to parse JSON bodies

// Create an HTTP server from the Express app
const server = http.createServer(app);

// Attach a WebSocket server to the HTTP server
const wss = new WebSocket.Server({ server });

// This object will hold the state of all progress bars grouped by page
// Structure: { [page]: { [name]: prog } }
let progressBars = {};

// --- WebSocket Logic ---

wss.on('connection', (ws) => {
  console.log('CLI client connected');

  // When a new client connects, send them the current state of all pages and bars
  ws.send(JSON.stringify({
    type: 'init',
    allBars: progressBars
  }));

  ws.on('close', () => {
    console.log('CLI client disconnected');
  });
});

// Helper function to broadcast updates to all connected clients
function broadcastUpdate(page, name, prog) {
  const message = JSON.stringify({
    type: 'update',
    page: page,
    name: name,
    prog: prog
  });

  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// --- API Endpoint ---

// New endpoint: POST /prog/:page/:name
app.post('/prog/:page/:name', (req, res) => {
  const { page, name } = req.params;
  const { prog } = req.body;

  if (typeof prog !== 'number' || prog < 0 || prog > 100) {
    return res.status(400).send({ error: 'Invalid progress. Must be a number between 0 and 100.' });
  }

  // Ensure the page object exists
  if (!progressBars[page]) progressBars[page] = {};

  // Update the progress bar state on the server
  progressBars[page][name] = prog;

  // Broadcast this update to all connected clients, include page
  broadcastUpdate(page, name, prog);

  console.log(`Updated progress for '${page}/${name}': ${prog}%`);
  res.status(200).send({ message: `Progress for '${page}/${name}' updated to ${prog}%` });
});

// Start the server
server.listen(port, () => {
  console.log(`[Progress Server] API listening at http://localhost:${port}`);
});