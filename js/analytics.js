class Analytics {
    constructor(sheetsService) {
        this.sheets = sheetsService;
    }

    async getStats() {
        const data = await this.sheets.fetchAllClients();
        
        if (!data || data.length === 0) {
            return { total: 0, avgSalary: 0, byDept: {} };
        }

        const total = data.length;
        
        // Calculate average salary
        let totalSalary = 0;
        let salaryCount = 0;
        const byDept = {};

        data.forEach(client => {
            // Salary
            let salaryStr = client['salary'] || client['Salary'] || '0';
            let salary = parseFloat(salaryStr.replace(/,/g, ''));
            if (!isNaN(salary) && salary > 0) {
                totalSalary += salary;
                salaryCount++;
            }

            // Department
            let dept = client['Department'] || client['department'] || 'Unknown';
            dept = dept.trim();
            if (byDept[dept]) {
                byDept[dept]++;
            } else {
                byDept[dept] = 1;
            }
        });

        const avgSalary = salaryCount > 0 ? Math.round(totalSalary / salaryCount) : 0;

        return {
            total,
            avgSalary,
            byDept
        };
    }
    
    async formatStatsHTML() {
        const stats = await this.getStats();
        
        let deptHTML = '';
        for (const [dept, count] of Object.entries(stats.byDept)) {
            deptHTML += `<tr><td>${dept}</td><td>${count}</td></tr>`;
        }

        return `
            <div style="margin-bottom: 10px;">
                <strong>Total Employees:</strong> ${stats.total}<br>
                <strong>Average Salary:</strong> ₹${stats.avgSalary.toLocaleString()}<br>
            </div>
            <p><strong>By Department:</strong></p>
            <table class="data-table">
                <thead>
                    <tr><th>Department</th><th>Count</th></tr>
                </thead>
                <tbody>
                    ${deptHTML}
                </tbody>
            </table>
        `;
    }

    updateSidebar(stats) {
        document.getElementById('stat-total').innerText = stats.total;
        document.getElementById('stat-avg-salary').innerText = '₹' + stats.avgSalary.toLocaleString();
    }
}

window.analyticsService = new Analytics(window.sheetsService);
