# RunJS Clone

Un clon de RunJS desarrollado con Electron que permite ejecutar código JavaScript en tiempo real y persistirlo en una base de datos SQLite.

## Características

- **Ejecución en tiempo real**: El código se evalúa automáticamente mientras escribes.
- **Persistencia con SQLite**: Tus fragmentos de código se guardan automáticamente y se cargan al iniciar la aplicación.
- **Interfaz moderna**: Basada en CodeMirror con tema Dracula.
- **Autocompletado**: Soporte para sugerencias de código.

## Instalación

1. Clona el repositorio.
2. Instala las dependencias:
   ```bash
   npm install
   ```
3. Ejecuta la aplicación:
   ```bash
   npm start
   ```

## Tecnologías utilizadas

- Electron
- Node.js (VM module para ejecución segura)
- SQLite3
- CodeMirror 5
