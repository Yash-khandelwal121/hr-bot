class Chatbot {
    constructor(sheetsService, analyticsService) {
        this.sheets = sheetsService;
        this.analytics = analyticsService;
    }

    async processMessage(message) {
        const lowerMsg = message.toLowerCase().trim();
        
        // 0. GREETING
        if (lowerMsg === 'hi' || lowerMsg === 'hello' || lowerMsg === 'hey') {
            return "Hello! I'm HR Bot 🤖. I can help you manage employee records, salaries, and departments.";
        }

        // 1. HELP COMMAND
        if (lowerMsg === 'help' || lowerMsg === 'commands') {
            return `
                Here are some things you can ask me:
                <ul>
                    <li><strong>"show all employees"</strong></li>
                    <li><strong>"find Yash"</strong> or <strong>"show details of Yash"</strong></li>
                    <li><strong>"add employee Rahul, 9876543210, rahul@mail.com, 30000, IT"</strong></li>
                    <li><strong>"update salary of Yash to 35000"</strong></li>
                    <li><strong>"analytics"</strong></li>
                </ul>
            `;
        }

        // 2. ANALYTICS COMMAND
        if (lowerMsg === 'analytics') {
            return await this.analytics.formatStatsHTML();
        }

        // 3. SHOW ALL
        if (lowerMsg === 'show all employees' || lowerMsg === 'show all') {
            const data = await this.sheets.fetchAllClients();
            return this.formatTable(data);
        }

        // 4. ADD EMPLOYEE
        // Format: "add employee <name>, <mobile>, <email>, <salary>, <department>"
        if (lowerMsg.startsWith('add employee ')) {
            const parts = message.substring(message.toLowerCase().indexOf('add employee ') + 13).split(',').map(s => s.trim());
            
            if (parts.length < 2) {
                return "Please provide data separated by commas. Example: add employee Rahul, 9876543210, rahul@mail.com, 30000, IT";
            }
            
            try {
                const newObj = {
                    'Name ': parts[0],
                    'Mobile no ': parts[1] || '',
                    'E.mail': parts[2] || '',
                    'salary': parts[3] || '',
                    'Department': parts[4] || ''
                };
                
                await this.sheets.addClient(newObj);
                return `Employee added successfully`;
            } catch (e) {
                return `Error adding employee: ${e.message}`;
            }
        }

        // 5. UPDATE SALARY
        // Command: "update salary of <name> to <amount>"
        if (lowerMsg.startsWith('update salary of ') && lowerMsg.includes(' to ')) {
            const match = lowerMsg.match(/update salary of (.+?) to (\d+)/);
            if (match && match.length === 3) {
                const nameToUpdate = match[1].trim();
                const newSalary = match[2].trim();
                
                const results = this.sheets.searchClients(nameToUpdate);
                
                if (results.length === 0) {
                    return `No employee found matching "${nameToUpdate}".`;
                }
                
                if (results.length > 1) {
                    return `I found multiple employees named '${nameToUpdate}'. Please select one using Employee ID or Mobile Number.<br>Try: "update salary of EMP002 to ${newSalary}"`;
                }
                
                try {
                    const client = results[0];
                    client['salary'] = newSalary;
                    await this.sheets.updateClient(client._rowIndex, client);
                    return `Salary updated successfully`;
                } catch (e) {
                    return `Error updating salary: ${e.message}`;
                }
            }
        }

        // 6. SEARCH EMPLOYEE
        if (lowerMsg.startsWith('find ') || lowerMsg.startsWith('show details of ')) {
            let query = lowerMsg.replace('show details of', '').replace('find', '').trim();
            
            if (!query) return "Who are you looking for? (e.g., 'find Yash')";

            const results = this.sheets.searchClients(query);
            
            if (results.length === 0) {
                return `No employee found`;
            }
            if (results.length === 1) {
                return this.formatTable(results);
            }
            
            // Multiple matches
            let specificFields = ['Employee ID'];
            // Find actual exact keys in the data for Name, Mobile, Dept
            if (results.length > 0) {
                const keys = Object.keys(results[0]);
                specificFields.push(keys.find(k => k.toLowerCase().includes('name')) || 'Name');
                specificFields.push(keys.find(k => k.toLowerCase().includes('mobile') || k.toLowerCase().includes('phone')) || 'Mobile no ');
                specificFields.push(keys.find(k => k.toLowerCase().includes('dept') || k.toLowerCase().includes('department')) || 'Department');
            }
            
            return `I found multiple employees matching '${query}'. Please select one using Employee ID or Mobile Number.<br>` + 
                   this.formatTable(results, specificFields.filter(Boolean));
        }

        // 7. DEFAULT - Just try to search it
        const results = this.sheets.searchClients(lowerMsg);
        if (results.length > 0) {
            return `I found some matches for "${message}":<br>` + this.formatTable(results);
        }

        return "I'm not sure how to handle that. Try asking 'help' to see what I can do.";
    }

    formatTable(data, specificFields = null) {
        if (!data || data.length === 0) return "No employee found";
        
        let headers = specificFields || Object.keys(data[0]).filter(h => h !== '_rowIndex');
        
        let html = '<div style="overflow-x:auto;"><table class="data-table"><thead><tr>';
        headers.forEach(h => html += `<th>${h}</th>`);
        html += '</tr></thead><tbody>';
        
        data.forEach(row => {
            html += '<tr>';
            headers.forEach(h => html += `<td>${row[h] || '-'}</td>`);
            html += '</tr>';
        });
        
        html += '</tbody></table></div>';
        return html;
    }
}

window.chatbot = new Chatbot(window.sheetsService, window.analyticsService);
