// Global state and network references
let nodes, edges, network;
let graphData = {
    adjList: {}
};

// Initialize the Vis.js Network
function initNetwork() {
    // We recreate the user's Java graph locally
    // n = 4, edges: 0-1, 2-3
    
    nodes = new vis.DataSet([
        { id: 0, label: "0" },
        { id: 1, label: "1" },
        { id: 2, label: "2" },
        { id: 3, label: "3" }
    ]);

    edges = new vis.DataSet([
        { id: '0-1', from: 0, to: 1 },
        { id: '2-3', from: 2, to: 3 }
    ]);

    buildAdjacencyList();

    const container = document.getElementById('mynetwork');
    const data = { nodes, edges };
    
    // Vis.js configuration for a premium look
    const options = {
        nodes: {
            shape: 'circle',
            size: 30,
            font: {
                color: '#ffffff',
                face: 'Inter',
                size: 16,
                bold: true
            },
            borderWidth: 2,
            color: {
                background: '#4f46e5',
                border: '#818cf8',
                highlight: {
                    background: '#6366f1',
                    border: '#ffffff'
                }
            },
            shadow: {
                enabled: true,
                color: 'rgba(0,0,0,0.5)',
                size: 10,
                x: 0,
                y: 5
            }
        },
        edges: {
            width: 3,
            color: {
                color: 'rgba(255,255,255,0.4)',
                highlight: '#818cf8',
                hover: '#818cf8',
            },
            smooth: {
                type: 'continuous'
            }
        },
        physics: {
            solver: 'forceAtlas2Based',
            forceAtlas2Based: {
                gravitationalConstant: -100,
                centralGravity: 0.01,
                springLength: 150,
                springConstant: 0.08
            },
            stabilization: { iterations: 150 }
        },
        interaction: {
            hover: true,
            tooltipDelay: 200
        }
    };

    network = new vis.Network(container, data, options);
}

// Ensure adjacency list is synced with Vis.js edges
function buildAdjacencyList() {
    graphData.adjList = {};
    
    // Initialize empty lists for all nodes based on nodes dataset
    nodes.get().forEach(n => {
        graphData.adjList[n.id] = [];
    });

    edges.get().forEach(e => {
        const u = parseInt(e.from);
        const v = parseInt(e.to);
        
        if (!graphData.adjList[u]) graphData.adjList[u] = [];
        if (!graphData.adjList[v]) graphData.adjList[v] = [];
        
        // Undirected graph logic
        if(!graphData.adjList[u].includes(v)) graphData.adjList[u].push(v);
        if(!graphData.adjList[v].includes(u)) graphData.adjList[v].push(u);
    });
}

function updateLog(message, append = true) {
    const logEl = document.getElementById('dfs-log');
    if (append) {
        logEl.innerHTML += `<br>> ${message}`;
    } else {
        logEl.innerHTML = `> ${message}`;
    }
    // Auto-scroll to bottom using setTimeout to ensure DOM is updated
    setTimeout(() => {
        logEl.scrollTop = logEl.scrollHeight;
    }, 10);
}

// User Action: Add Edge (and implicit Nodes)
function addEdgeUI() {
    const fromInput = document.getElementById('edge-from');
    const toInput = document.getElementById('edge-to');
    
    const from = parseInt(fromInput.value);
    const to = parseInt(toInput.value);
    
    if (isNaN(from) || isNaN(to)) {
        updateLog("<span style='color: #ef4444'>Error: Enter valid node numbers.</span>");
        return;
    }
    
    if (from === to) {
        updateLog("<span style='color: #ef4444'>Error: Self loops not supported in this simple check.</span>");
        return;
    }

    // Add nodes if they don't exist
    [from, to].forEach(nodeId => {
        if (!nodes.get(nodeId)) {
            nodes.add({ id: nodeId, label: nodeId.toString() });
        }
    });

    // Check if edge already exists
    const edgeId1 = `${from}-${to}`;
    const edgeId2 = `${to}-${from}`;
    
    if (edges.get(edgeId1) || edges.get(edgeId2)) {
        updateLog(`<span style='color: #ef4444'>Error: Edge between ${from} and ${to} already exists.</span>`);
        return;
    }

    // Add edge
    edges.add({ id: edgeId1, from: from, to: to });
    
    fromInput.value = '';
    toInput.value = '';
    
    buildAdjacencyList();
    resetHighlight(); // Reset colors just in case
    
    document.getElementById('connectivity-result').className = 'result neutral';
    document.getElementById('connectivity-result').innerText = 'Graph altered. Run check again.';
    updateLog(`Added edge ${from} - ${to}`);
}

function resetGraph() {
    nodes.clear();
    edges.clear();
    
    // Load initial data
    nodes.add([
        { id: 0, label: "0" },
        { id: 1, label: "1" },
        { id: 2, label: "2" },
        { id: 3, label: "3" }
    ]);
    
    edges.add([
        { id: '0-1', from: 0, to: 1 },
        { id: '2-3', from: 2, to: 3 }
    ]);
    
    buildAdjacencyList();
    document.getElementById('connectivity-result').className = 'result neutral';
    document.getElementById('connectivity-result').innerText = 'Ready to evaluate...';
    updateLog('Graph reset to user initial state.', false);
}

function resetHighlight() {
    const nodeUpdates = [];
    nodes.getIds().forEach(nodeId => {
        nodeUpdates.push({
            id: nodeId,
            color: { background: '#4f46e5', border: '#818cf8' }
        });
    });
    nodes.update(nodeUpdates);
}

// -------------------------------------------------------------
// Core Connectivity Algorithm (Translated from User's Java code)
// -------------------------------------------------------------

async function checkConnectivity() {
    resetHighlight();
    updateLog("Starting Connectivity Check...", false);
    
    const nodeIds = nodes.getIds();
    const n = nodeIds.length;
    
    if (n === 0) {
        updateLog("Graph is empty.");
        showResult(false);
        return;
    }

    // Sort to easily map indices to node IDs if user added random nodes
    // Our visited array will be an object acting like a map since node IDs can be sparse (e.g. 0, 1, 5)
    let visited = {};
    nodeIds.forEach(id => visited[id] = false);

    // Run DFS starting from the smallest node ID
    nodeIds.sort((a,b) => a-b);
    let startNode = nodeIds[0];
    
    updateLog(`Running DFS starting from node ${startNode}...`);
    
    await dfs(startNode, visited);
    
    // Check if every node was visited
    let connected = true;
    let unvisitedNodes = [];
    for (let id of nodeIds) {
        if (!visited[id]) {
            connected = false;
            unvisitedNodes.push(id);
        }
    }
    
    if (connected) {
        updateLog("<span style='color: #22c55e'>All nodes visited! Graph is Connected.</span>");
    } else {
        updateLog(`<span style='color: #ef4444'>DFS terminated. Nodes ${unvisitedNodes.join(', ')} were unreachable. Graph is Not Connected.</span>`);
    }

    showResult(connected);
}

// Async DFS for step-by-step animation effect
async function dfs(node, visited) {
    visited[node] = true;
    
    // Visually highlight the node to show it's currently being visited
    updateNodeColor(node, '#22c55e');
    updateLog(`Visited node ${node}`);
    await sleep(400); // UI breathing room
    
    const neighbors = graphData.adjList[node] || [];
    for (let nei of neighbors) {
        if (!visited[nei]) {
            await dfs(nei, visited);
        }
    }
}

function updateNodeColor(nodeId, color) {
    nodes.update({ id: nodeId, color: { background: color, border: '#ffffff' } });
}

function showResult(isConnected) {
    const el = document.getElementById('connectivity-result');
    if (isConnected) {
        el.className = 'result connected';
        el.innerText = 'Graph is Connected';
    } else {
        el.className = 'result disconnected';
        el.innerText = 'Graph is Not Connected';
    }
}

// Utility
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Start
window.onload = () => {
    initNetwork();
};
