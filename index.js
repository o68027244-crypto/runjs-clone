const { app, BrowserWindow, ipcMain } = require('electron');
const vm = require('vm');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

let db;

function createWindow() {
    const win = new BrowserWindow({
        width: 1100,
        height: 700,
        title: "RunJS Clone",
        backgroundColor: '#1e1e1e',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    win.setMenuBarVisibility(false);
    win.loadFile(path.join(__dirname, 'index.html'));
}

app.whenReady().then(() => {
    const dbPath = path.join(app.getPath('userData'), 'code_snippets.db');
    db = new sqlite3.Database(dbPath);
    
    db.serialize(() => {
        db.run("CREATE TABLE IF NOT EXISTS snippets (id INTEGER PRIMARY KEY, code TEXT)");
    });

    createWindow();
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// --- MOTOR DE EVALUACIÓN BACKEND ---
ipcMain.handle('run-code', async (event, code) => {
    if (!code.trim()) return '';

    let logs = [];
    const formatArg = (arg) => typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg);

    const sandbox = {
        console: {
            log: (...args) => { logs.push(`<div>${args.map(formatArg).join(' ')}</div>`); },
            error: (...args) => { logs.push(`<div class="error">❌ ${args.map(formatArg).join(' ')}</div>`); },
            warn: (...args) => { logs.push(`<div class="warn">⚠️ ${args.map(formatArg).join(' ')}</div>`); }
        }
    };

    const context = vm.createContext(sandbox);

    try {
        const script = new vm.Script(code);
        const result = script.runInContext(context, { timeout: 1000 });

        if (result !== undefined) {
            logs.push(`<div class="return">=> ${formatArg(result)}</div>`);
        }
    } catch (error) {
        logs.push(`<div class="error">❌ ${error.name}: ${error.message}</div>`);
    }

    return logs.join('');
});

// --- GUARDAR Y CARGAR CÓDIGO ---
ipcMain.handle('save-code', async (event, code) => {
    return new Promise((resolve, reject) => {
        db.run("INSERT OR REPLACE INTO snippets (id, code) VALUES (1, ?)", [code], function(err) {
            if (err) reject(err);
            else resolve();
        });
    });
});

ipcMain.handle('load-code', async (event) => {
    return new Promise((resolve, reject) => {
        db.get("SELECT code FROM snippets WHERE id = 1", (err, row) => {
            if (err) reject(err);
            else resolve(row ? row.code : null);
        });
    });
});