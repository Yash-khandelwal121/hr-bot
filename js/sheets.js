class SheetsService {
    constructor() {
        this.apiKey = localStorage.getItem('sheetbot_api_key') || '';
        this.sheetId = localStorage.getItem('sheetbot_sheet_id') || '1VpNNc4QyBwg2eWIFFzviz6ECLIEtcqbG5Hw-2-UXA-4';
        this.oauthToken = localStorage.getItem('sheetbot_oauth_token') || '';
        
        // Let's assume Sheet1 is the name of the tab
        this.range = 'Sheet1!A:E'; 
        
        this.clientData = [];
        this.headers = [];
        this.useMockData = false;
        
        // Hardcoded data matching the user's CSV for testing without an API key
        this.mockData = [
            { "Employee ID": "EMP001", "Name ": "Yash ", "Mobile no ": "8769556805", "salary": "25000", "Department": "web devlopment", "E.mail": "yashkhandelwal520@gmail.com", "_rowIndex": 2 },
            { "Employee ID": "EMP002", "Name ": "Sneha ", "Mobile no ": "8769546805", "salary": "20000", "Department": "AI", "E.mail": "snehakri564@gmail.com", "_rowIndex": 3 },
            { "Employee ID": "EMP003", "Name ": "Lalu", "Mobile no ": "8769456262", "salary": "19000", "Department": "software", "E.mail": "lalukumar847@gmail.com", "_rowIndex": 4 },
            { "Employee ID": "EMP004", "Name ": "Kunal", "Mobile no ": "8759684235", "salary": "14000", "Department": "Business", "E.mail": "kunalbadaya963@gmail.com", "_rowIndex": 5 },
            { "Employee ID": "EMP005", "Name ": "Yash ", "Mobile no ": "9999999999", "salary": "30000", "Department": "HR", "E.mail": "yash.hr@gmail.com", "_rowIndex": 6 }
        ];
    }

    isConfigured() {
        // Allow proceeding without an API key to use mock mode
        return true; 
    }

    async testConnection() {
        if (!this.apiKey) {
            console.log("No API Key provided. Falling back to Mock Data mode.");
            this.useMockData = true;
            this.headers = ["Employee ID", "Name ", "Mobile no ", "salary", "Department", "E.mail"];
            this.clientData = [...this.mockData];
            return true;
        }

        this.useMockData = false;
        try {
            const url = `https://sheets.googleapis.com/v4/spreadsheets/${this.sheetId}/values/${this.range}?key=${this.apiKey}`;
            const response = await fetch(url);
            
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error.message || 'Failed to connect to Google Sheets');
            }
            
            const data = await response.json();
            
            if (data.values && data.values.length > 0) {
                let rawHeaders = data.values[0].map(h => h.trim());
                // Ensure 'Employee ID' is first if it doesn't exist in sheet
                if (!rawHeaders.includes('Employee ID')) {
                    this.headers = ['Employee ID', ...rawHeaders];
                } else {
                    this.headers = rawHeaders;
                }

                this.clientData = data.values.slice(1).map((row, index) => {
                    let obj = {};
                    rawHeaders.forEach((header, i) => {
                        let val = row[i] || '';
                        // Standardize name capitalization
                        if (header.toLowerCase().includes('name') && val) {
                            val = val.trim().charAt(0).toUpperCase() + val.trim().slice(1).toLowerCase();
                        }
                        obj[header] = val;
                    });
                    
                    // Assign Employee ID if missing
                    if (!obj['Employee ID']) {
                        obj['Employee ID'] = 'EMP' + String(index + 1).padStart(3, '0');
                    }
                    
                    obj._rowIndex = index + 2; 
                    return obj;
                });
            }
            return true;
        } catch (error) {
            console.error("Connection error:", error);
            throw error;
        }
    }

    async fetchAllClients() {
        if (this.clientData.length === 0) {
            await this.testConnection();
        }
        return this.clientData;
    }

    searchClients(query) {
        query = query.toLowerCase().trim();
        return this.clientData.filter(client => {
            return Object.values(client).some(val => 
                String(val).toLowerCase().includes(query)
            );
        });
    }

    // Write operations require OAuth token (or simulated in mock mode)
    async addClient(clientObj) {
        // Standardize name
        let nameKey = Object.keys(clientObj).find(k => k.toLowerCase().includes('name'));
        if (nameKey && clientObj[nameKey]) {
            let val = clientObj[nameKey].trim();
            clientObj[nameKey] = val.charAt(0).toUpperCase() + val.slice(1).toLowerCase();
        }

        // Generate unique ID
        const maxIdStr = this.clientData.reduce((max, c) => {
            if (c['Employee ID'] && c['Employee ID'].startsWith('EMP')) {
                const num = parseInt(c['Employee ID'].replace('EMP', ''), 10);
                return num > max ? num : max;
            }
            return max;
        }, 0);
        clientObj['Employee ID'] = 'EMP' + String(maxIdStr + 1).padStart(3, '0');

        if (this.useMockData) {
            clientObj._rowIndex = this.clientData.length + 2;
            this.clientData.push(clientObj);
            this.mockData.push(clientObj); // persist locally
            return true;
        }

        if (!this.oauthToken) {
            throw new Error('Write operations require an OAuth token to be configured in Settings.');
        }

        const rowData = this.headers.map(header => clientObj[header] || '');
        
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${this.sheetId}/values/${this.range}:append?valueInputOption=USER_ENTERED`;
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.oauthToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                values: [rowData]
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error.message);
        }

        // Refresh data
        await this.testConnection();
        return true;
    }

    async updateClient(rowIndex, clientObj) {
        if (this.useMockData) {
            const index = this.clientData.findIndex(c => c._rowIndex === rowIndex);
            if (index !== -1) {
                this.clientData[index] = { ...clientObj, _rowIndex: rowIndex };
            }
            return true;
        }

        if (!this.oauthToken) {
            throw new Error('Write operations require an OAuth token to be configured in Settings.');
        }

        const rowData = this.headers.map(header => clientObj[header] || '');
        // e.g., Sheet1!A2:E2
        const updateRange = `Sheet1!A${rowIndex}:E${rowIndex}`;
        
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${this.sheetId}/values/${updateRange}?valueInputOption=USER_ENTERED`;
        
        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Authorization': `Bearer ${this.oauthToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                values: [rowData]
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error.message);
        }

        await this.testConnection();
        return true;
    }

    async deleteClient(rowIndex) {
        if (this.useMockData) {
            this.clientData = this.clientData.filter(c => c._rowIndex !== rowIndex);
            return true;
        }

        if (!this.oauthToken) {
            throw new Error('Write operations require an OAuth token to be configured in Settings.');
        }

        // Just clear the row
        const clearRange = `Sheet1!A${rowIndex}:E${rowIndex}`;
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${this.sheetId}/values/${clearRange}:clear`;
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.oauthToken}`,
                'Content-Type': 'application/json'
            }
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error.message);
        }

        await this.testConnection();
        return true;
    }
}

// Global instance
window.sheetsService = new SheetsService();
