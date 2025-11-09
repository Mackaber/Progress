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

  // Pages and UI state
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [scrollOffset, setScrollOffset] = useState(0);
  const PAGE_SIZE = 8; // how many bars to show at once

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
          setCurrentPageIndex(0);
          setScrollOffset(0);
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
  const currentPageName = pages.length > 0 ? pages[currentPageIndex] : null;
  const currentPageBars = currentPageName ? progressBars[currentPageName] || {} : {};
  const barEntries = Object.entries(currentPageBars);

  // Ensure scroll offset is within bounds
  const maxScroll = Math.max(0, barEntries.length - PAGE_SIZE);
  const clampedScroll = Math.max(0, Math.min(scrollOffset, maxScroll));

  // Visible subset
  const visibleBars = barEntries.slice(clampedScroll, clampedScroll + PAGE_SIZE);

  // Input handling for page navigation and scrolling
  useInput((input, key) => {
    if (key.left) {
      // previous page
      setCurrentPageIndex(idx => {
        const pagesCount = pages.length || 1;
        const next = (idx - 1 + pagesCount) % pagesCount;
        setScrollOffset(0);
        return next;
      });
    } else if (key.right) {
      // next page
      setCurrentPageIndex(idx => {
        const pagesCount = pages.length || 1;
        const next = (idx + 1) % pagesCount;
        setScrollOffset(0);
        return next;
      });
    } else if (key.up) {
      setScrollOffset(s => Math.max(0, s - 1));
    } else if (key.down) {
      setScrollOffset(s => Math.min(maxScroll, s + 1));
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
        <Text color="blue">Page: </Text>
        {currentPageName ? (
          <Text bold>{`${currentPageIndex + 1}/${pages.length} — ${currentPageName}`}</Text>
        ) : (
          <Text color="gray">No pages yet</Text>
        )}
      </Box>

      <Box height={1} />

      <Box flexDirection="column">
        {barEntries.length === 0 ? (
          <Text color="gray">Waiting for progress updates...</Text>
        ) : (
          visibleBars.map(([name, progress]) => (
            <Box flexDirection="column" key={name} marginBottom={1}>
              <Text bold>{name}</Text>
              <ProgressBar progress={progress} />
            </Box>
          ))
        )}

        {barEntries.length > PAGE_SIZE && (
          <Box>
            <Text color="gray">Showing {clampedScroll + 1}-{Math.min(clampedScroll + PAGE_SIZE, barEntries.length)} of {barEntries.length}</Text>
          </Box>
        )}
      </Box>
    </Box>
  );
};

// Render the Ink application
render(<App />);