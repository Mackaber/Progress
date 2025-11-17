// This is our Ink application.
// It uses React hooks and connects to the server via WebSockets.

const React = require('react');
const { render, Box, Text, useInput } = require('ink');
const WebSocket = require('ws');
const { useState, useEffect } = React;

// --- A custom ProgressBar component ---
// Ink doesn't have one, so we build a simple one.
const ProgressBar = ({ progress = 0 }) => {
  const width = 30; // Total width of the progress bar
  const clampedProgress = Math.max(0, Math.min(100, progress));
  const filledWidth = Math.round((clampedProgress / 100) * width);
  const emptyWidth = width - filledWidth;

  return (
    <Box>
      <Text color="green">{'█'.repeat(filledWidth)}</Text>
      <Text color="gray">{'░'.repeat(emptyWidth)}</Text>
      <Text> {clampedProgress.toFixed(0)}%</Text>
    </Box>
  );
};

// --- The Main App Component ---
const App = () => {
  // progressBars: { [page]: { [name]: prog } }
  const [progressBars, setProgressBars] = useState({});
  const [status, setStatus] = useState('Connecting to server...');

  // Pages and UI state - show 3 pages at once
  const [startPageIndex, setStartPageIndex] = useState(0);
  const PAGES_PER_VIEW = 3; // show 3 pages side-by-side
  const PAGE_SIZE = 8; // how many bars to show per page
  const DEBUG = process.env.PROG_DEBUG === '1';

  useEffect(() => {
    // This effect runs once on mount
    const ws = new WebSocket('ws://localhost:8080'); // Connect to our server

    ws.on('open', () => {
      setStatus('Connected');
    });

    ws.on('message', (message) => {
      try {
        const payload = JSON.parse(message.toString());

        // Handle typed messages from the server
        if (payload.type === 'init' && payload.allBars) {
          // payload.allBars should be { [page]: { [name]: prog } }
          setProgressBars(payload.allBars || {});
          setStartPageIndex(0);
          return;
        }

        if (payload.type === 'update' && payload.page && payload.name && payload.prog !== undefined) {
          const { page, name, prog } = payload;
          setProgressBars(prev => {
            const next = { ...prev };
            if (!next[page]) next[page] = {};
            next[page] = { ...next[page], [name]: prog };
            return next;
          });
          return;
        }

        // Backwards-compatible: accept simple { name, prog } (no page)
        if (payload.name && payload.prog !== undefined) {
          setProgressBars(prev => ({
            // put into a default page named 'default' if server didn't provide pages
            ...prev,
            default: { ...(prev.default || {}), [payload.name]: payload.prog }
          }));
        }
      } catch (error) {
        console.error('Failed to parse message:', error);
      }
    });

    ws.on('close', () => {
      setStatus('Disconnected. Trying to reconnect...');
      // Note: A real app would have reconnection logic here
    });

    ws.on('error', (err) => {
      setStatus(`Error: ${err.message}`);
    });

    // Cleanup on unmount
    return () => {
      ws.close();
    };
  }, []); // The empty array [] means this effect runs only once

  const pages = Object.keys(progressBars);
  
  // Calculate which pages to show
  const visiblePages = pages.slice(startPageIndex, startPageIndex + PAGES_PER_VIEW);
  const hasMorePages = pages.length > PAGES_PER_VIEW;

  // Input handling for page navigation
  useInput((input, key) => {

    // Support both variants: key.left/key.right and key.leftArrow/key.rightArrow
    const left = key.left || key.leftArrow;
    const right = key.right || key.rightArrow;
    const pgUp = key.pageUp;
    const pgDown = key.pageDown;

    if (left || pgUp) {
      // scroll pages left
      setStartPageIndex(idx => Math.max(0, idx - PAGES_PER_VIEW));
    } else if (right || pgDown) {
      // scroll pages right
      setStartPageIndex(idx => {
        const maxStart = Math.max(0, pages.length - PAGES_PER_VIEW);
        return Math.min(idx + PAGES_PER_VIEW, maxStart);
      });
    }
  });

  return (
    <Box flexDirection="column" padding={1} borderStyle="round" borderColor="blue">
      <Box>
        <Text color="blue">Server Status: </Text>
        <Text color={status === 'Connected' ? 'green' : 'yellow'}>{status}</Text>
      </Box>

      <Box height={1} />

      <Box>
        <Text color="blue">Pages: </Text>
        {pages.length > 0 ? (
          <Text>
            {`Showing ${startPageIndex + 1}-${Math.min(startPageIndex + PAGES_PER_VIEW, pages.length)} of ${pages.length}`}
            {hasMorePages && <Text color="gray"> (←/→ or PgUp/PgDn to navigate)</Text>}
          </Text>
        ) : (
          <Text color="gray">No pages yet</Text>
        )}
      </Box>

      <Box height={1} />

      {pages.length === 0 ? (
        <Text color="gray">Waiting for progress updates...</Text>
      ) : (
        <Box flexDirection="row" gap={2}>
          {visiblePages.map((pageName, idx) => {
            const pageBars = progressBars[pageName] || {};
            const barEntries = Object.entries(pageBars).slice(0, PAGE_SIZE);

            return (
              <Box 
                key={pageName} 
                flexDirection="column" 
                borderStyle="single" 
                borderColor="cyan"
                paddingX={1}
                width="33%"
              >
                <Box marginBottom={1}>
                  <Text bold color="cyan">{pageName}</Text>
                </Box>
                
                {barEntries.length === 0 ? (
                  <Text color="gray" dimColor>No tasks</Text>
                ) : (
                  barEntries.map(([name, progress]) => (
                    <Box flexDirection="column" key={name} marginBottom={1}>
                      <Text>{name}</Text>
                      <ProgressBar progress={progress} />
                    </Box>
                  ))
                )}
                
                {Object.keys(pageBars).length > PAGE_SIZE && (
                  <Box marginTop={1}>
                    <Text color="gray" dimColor>
                      +{Object.keys(pageBars).length - PAGE_SIZE} more
                    </Text>
                  </Box>
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
};

// Render the Ink application
render(<App />);