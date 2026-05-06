const { app, BrowserWindow, ipcMain } = require('electron');
const vm = require('vm');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

let db;

const htmlTemplate = `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <title>RunJS Clone</title>
    <!-- CodeMirror 5 desde CDN -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.css">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/theme/dracula.min.css">
    <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/codemirror.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/mode/javascript/javascript.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/addon/edit/closebrackets.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/addon/edit/matchbrackets.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/addon/hint/show-hint.min.js"></script>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/addon/hint/javascript-hint.min.js"></script>
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/codemirror/5.65.16/addon/hint/show-hint.min.css">
    
    <style>
        * { box-sizing: border-box; }
        body { margin: 0; display: flex; height: 100vh; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #1e1e1e; color: #d4d4d4; }
        #editor-container, #output { flex: 1; overflow: hidden; }
        #editor-container { border-right: 1px solid #333; }
        #output { padding: 20px; font-family: 'Consolas', 'Courier New', monospace; font-size: 15px; background-color: #1a1a1a; color: #9cdcfe; white-space: pre-wrap; word-wrap: break-word; overflow-y: auto; line-height: 1.5; }
        ::-webkit-scrollbar { width: 10px; }
        ::-webkit-scrollbar-track { background: #1e1e1e; }
        ::-webkit-scrollbar-thumb { background: #444; border-radius: 5px; }
        ::-webkit-scrollbar-thumb:hover { background: #555; }
        .error { color: #f48771; }
        .warn { color: #cca700; }
        .return { color: #6a9955; font-style: italic; }
        
        /* CodeMirror 5 theming */
        .CodeMirror { height: 100%; font-family: 'Consolas', 'Courier New', monospace; font-size: 15px; line-height: 1.5; }
        .cm-s-dracula.CodeMirror { background: #1e1e1e; color: #d4d4d4; }
        .cm-s-dracula .CodeMirror-gutters { background: #1e1e1e; border-right: 1px solid #333; }
        .cm-s-dracula .CodeMirror-linenumber { color: #858585; }
        .cm-s-dracula .CodeMirror-cursor { border-left: 2px solid #fff; }
        .cm-s-dracula .cm-keyword { color: #c586c0; }
        .cm-s-dracula .cm-def { color: #4fc1ff; }
        .cm-s-dracula .cm-variable { color: #9cdcfe; }
        .cm-s-dracula .cm-property { color: #9cdcfe; }
        .cm-s-dracula .cm-string { color: #ce9178; }
        .cm-s-dracula .cm-number { color: #b5cea8; }
        .cm-s-dracula .cm-comment { color: #6a9955; }
        .cm-s-dracula .cm-operator { color: #d4d4d4; }
        
        /* Autocomplete popup */
        .CodeMirror-hints { background: #252526; border: 1px solid #454545; border-radius: 4px; }
        .CodeMirror-hint { color: #d4d4d4; padding: 4px 8px; }
        .CodeMirror-hint-active { background: #094771; color: #fff; }
    </style>
</head>
<body>
    <div id="editor-container"></div>
    <div id="output"></div>

    <script>
        const { ipcRenderer } = require('electron');
        const output = document.getElementById('output');
        let timeoutId;

        const editor = CodeMirror(document.getElementById('editor-container'), {
            value: "",
            mode: "javascript",
            theme: "dracula",
            lineNumbers: true,
            autoCloseBrackets: true,
            matchBrackets: true,
            indentUnit: 2,
            tabSize: 2,
            lineWrapping: true,
            extraKeys: {
                "Ctrl-Space": "autocomplete",
                "Tab": function(cm) {
                    if (cm.somethingSelected()) {
                        cm.indentSelection("add");
                    } else {
                        cm.replaceSelection("  ", "end");
                    }
                }
            }
        });

        function runCode() {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                const code = editor.getValue();
                ipcRenderer.invoke('run-code', code).then(result => {
                    output.innerHTML = result;
                });
                ipcRenderer.invoke('save-code', code).catch(err => console.error("Error al guardar código:", err));
            }, 300);
        }

        // Ejecutar en tiempo real
        editor.on('change', runCode);

        // Autocompletado inteligente al escribir
        editor.on("keyup", function (cm, event) {
            if (!cm.state.completionActive && 
                event.key.length === 1 && 
                /[\\w.$]/.test(event.key)) {
                CodeMirror.commands.autocomplete(cm, null, { completeSingle: false });
            }
        });

        // Cargar código guardado y ejecutar
        ipcRenderer.invoke('load-code').then(savedCode => {
            if (savedCode) {
                editor.setValue(savedCode);
            } else {
                editor.setValue("// Escribe tu código JavaScript aquí...\\n// Se ejecutará automáticamente\\n\\nconsole.log('Hola Mundo');");
            }
            runCode();
        }).catch(err => {
            console.error("Error al cargar código:", err);
            runCode();
        });
    </script>
</body>
</html>
`;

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
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(htmlTemplate));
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
            log: (...args) => logs.push(`<div>${args.map(formatArg).join(' ')}</div>`),
            error: (...args) => logs.push(`<div class="error">❌ ${args.map(formatArg).join(' ')}</div>`),
            warn: (...args) => logs.push(`<div class="warn">⚠️ ${args.map(formatArg).join(' ')}</div>`)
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