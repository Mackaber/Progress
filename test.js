// Test script to send progress updates to the server
// Reads configuration from test-config.json and makes fetch requests

const fs = require('fs');

// Load the test configuration
const config = JSON.parse(fs.readFileSync('./test-config.json', 'utf8'));

// Function to send a single progress update
async function sendProgress(server, page, name, progress) {
  const url = `${server}/prog/${encodeURIComponent(page)}/${encodeURIComponent(name)}`;
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prog: progress })
    });

    const result = await response.json();
    
    if (response.ok) {
      console.log(`✓ ${page}/${name}: ${progress}% - ${result.message}`);
    } else {
      console.error(`✗ ${page}/${name}: ${progress}% - Error: ${result.error}`);
    }
  } catch (error) {
    console.error(`✗ ${page}/${name}: ${progress}% - Failed to send: ${error.message}`);
  }
}

// Function to send all test scenarios
async function runAllTests() {
  console.log(`Sending test data to ${config.server}...\n`);

  for (const scenario of config.testScenarios) {
    console.log(`--- ${scenario.description} (${scenario.page}) ---`);
    
    for (const task of scenario.tasks) {
      await sendProgress(config.server, scenario.page, task.name, task.progress);
    }
    
    console.log('');
  }

  console.log('All test requests completed!');
}

// Function to send a specific scenario by index
async function runScenario(index) {
  if (index < 0 || index >= config.testScenarios.length) {
    console.error(`Invalid scenario index. Choose between 0 and ${config.testScenarios.length - 1}`);
    return;
  }

  const scenario = config.testScenarios[index];
  console.log(`Sending scenario: ${scenario.description} (${scenario.page})\n`);

  for (const task of scenario.tasks) {
    await sendProgress(config.server, scenario.page, task.name, task.progress);
  }

  console.log('\nScenario completed!');
}

// Function to simulate progress updates over time
async function simulateProgress(page, name, duration = 5000) {
  console.log(`Simulating progress for ${page}/${name} over ${duration}ms...\n`);

  for (let i = 0; i <= 100; i += 5) {
    await sendProgress(config.server, page, name, i);
    await new Promise(resolve => setTimeout(resolve, duration / 20));
  }

  console.log('\nSimulation completed!');
}

// Parse command line arguments
const args = process.argv.slice(2);
const command = args[0];

if (command === 'all' || !command) {
  runAllTests();
} else if (command === 'scenario') {
  const scenarioIndex = parseInt(args[1], 10);
  runScenario(scenarioIndex);
} else if (command === 'simulate') {
  const page = args[1] || 'test-page';
  const name = args[2] || 'test-task';
  const duration = parseInt(args[3], 10) || 5000;
  simulateProgress(page, name, duration);
} else if (command === 'list') {
  console.log('Available test scenarios:\n');
  config.testScenarios.forEach((scenario, index) => {
    console.log(`${index}: ${scenario.description} (${scenario.page})`);
    console.log(`   Tasks: ${scenario.tasks.map(t => t.name).join(', ')}`);
    console.log('');
  });
} else {
  console.log('Usage:');
  console.log('  node test.js [all]              - Send all test scenarios');
  console.log('  node test.js scenario <index>   - Send a specific scenario by index');
  console.log('  node test.js simulate [page] [name] [duration] - Simulate progress 0-100%');
  console.log('  node test.js list               - List all available scenarios');
  console.log('\nExample:');
  console.log('  node test.js all');
  console.log('  node test.js scenario 0');
  console.log('  node test.js simulate my-page my-task 3000');
}
