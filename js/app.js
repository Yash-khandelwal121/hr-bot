document.addEventListener('DOMContentLoaded', () => {
    const chatContainer = document.getElementById('chat-container');
    const chatForm = document.getElementById('chat-form');
    const chatInput = document.getElementById('chat-input');
    const setupModal = document.getElementById('setup-modal');
    const saveSetupBtn = document.getElementById('save-setup');
    const settingsBtn = document.getElementById('settings-btn');
    const exportBtn = document.getElementById('export-btn');
    const connectionDot = document.getElementById('connection-dot');
    const connectionStatus = document.getElementById('connection-status');

    // UI Helpers
    function appendMessage(content, isUser = false) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${isUser ? 'user-message' : 'bot-message'}`;
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content';
        contentDiv.innerHTML = content;
        
        msgDiv.appendChild(contentDiv);
        chatContainer.appendChild(msgDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function showTyping() {
        const msgDiv = document.createElement('div');
        msgDiv.className = 'message bot-message typing-msg';
        msgDiv.id = 'typing-indicator';
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'message-content typing-indicator';
        contentDiv.innerHTML = '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>';
        
        msgDiv.appendChild(contentDiv);
        chatContainer.appendChild(msgDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;
    }

    function removeTyping() {
        const indicator = document.getElementById('typing-indicator');
        if (indicator) {
            indicator.remove();
        }
    }

    // Initialization
    async function initialize() {
        if (!window.sheetsService.isConfigured()) {
            setupModal.classList.add('active');
            return;
        }

        try {
            connectionStatus.innerText = "Connecting...";
            await window.sheetsService.testConnection();
            
            connectionDot.classList.add('connected');
            connectionStatus.innerText = "Connected to Sheet";
            
            // Initial stats update
            const stats = await window.analyticsService.getStats();
            window.analyticsService.updateSidebar(stats);
            
        } catch (error) {
            connectionStatus.innerText = "Connection Failed";
            appendMessage(`❌ Connection error: ${error.message}. Please check your settings.`);
            setupModal.classList.add('active');
        }
    }

    // Event Listeners
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msg = chatInput.value.trim();
        if (!msg) return;

        chatInput.value = '';
        appendMessage(msg, true);
        showTyping();

        try {
            const responseHTML = await window.chatbot.processMessage(msg);
            removeTyping();
            appendMessage(responseHTML);
            
            // Update stats subtly in background
            const stats = await window.analyticsService.getStats();
            window.analyticsService.updateSidebar(stats);
            
        } catch (err) {
            removeTyping();
            appendMessage(`⚠️ Error: ${err.message}`);
        }
    });

    // Quick command buttons
    document.querySelectorAll('.cmd-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const cmd = btn.getAttribute('data-cmd');
            chatInput.value = cmd;
            chatForm.dispatchEvent(new Event('submit'));
        });
    });

    // Settings Modal
    settingsBtn.addEventListener('click', () => {
        document.getElementById('api-key').value = localStorage.getItem('sheetbot_api_key') || '';
        document.getElementById('sheet-id').value = localStorage.getItem('sheetbot_sheet_id') || '1VpNNc4QyBwg2eWIFFzviz6ECLIEtcqbG5Hw-2-UXA-4';
        document.getElementById('oauth-token').value = localStorage.getItem('sheetbot_oauth_token') || '';
        setupModal.classList.add('active');
    });

    saveSetupBtn.addEventListener('click', () => {
        const apiKey = document.getElementById('api-key').value.trim();
        const sheetId = document.getElementById('sheet-id').value.trim();
        const token = document.getElementById('oauth-token').value.trim();

        if (!apiKey || !sheetId) {
            alert("API Key and Sheet ID are required.");
            return;
        }

        localStorage.setItem('sheetbot_api_key', apiKey);
        localStorage.setItem('sheetbot_sheet_id', sheetId);
        localStorage.setItem('sheetbot_oauth_token', token);

        window.sheetsService.apiKey = apiKey;
        window.sheetsService.sheetId = sheetId;
        window.sheetsService.oauthToken = token;

        setupModal.classList.remove('active');
        appendMessage("Settings saved. Reconnecting...", false);
        initialize();
    });

    // Export CSV
    exportBtn.addEventListener('click', async () => {
        try {
            const data = await window.sheetsService.fetchAllClients();
            if (data.length === 0) return alert("No data to export.");

            const headers = Object.keys(data[0]).filter(h => h !== '_rowIndex');
            let csvContent = headers.join(",") + "\n";

            data.forEach(row => {
                let rowArr = headers.map(h => {
                    let val = row[h] ? String(row[h]) : '';
                    // Escape quotes and commas
                    if (val.includes(',') || val.includes('"')) {
                        val = `"${val.replace(/"/g, '""')}"`;
                    }
                    return val;
                });
                csvContent += rowArr.join(",") + "\n";
            });

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement("a");
            const url = URL.createObjectURL(blob);
            
            link.setAttribute("href", url);
            link.setAttribute("download", "employees_export.csv");
            link.style.visibility = 'hidden';
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            appendMessage("✅ Exported data successfully.");
        } catch (e) {
            alert("Export failed: " + e.message);
        }
    });

    // Start
    initialize();
});
