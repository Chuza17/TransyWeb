# TransY Static Prototype

Proyecto estático en HTML, CSS y JavaScript para el prototipo de TransY.

## Estructura

```text
.
├── index.html              # Página principal
├── pages/                  # Páginas internas del prototipo
├── assets/
│   ├── css/                # Estilos del sitio
│   ├── js/                 # JavaScript del sitio
│   └── images/             # Logos e imágenes locales
├── docs/
│   ├── prototypes/         # Wireframes y pantallas de handoff
│   └── assets/             # Recursos para documentación
├── server.js               # Servidor local simple
└── package.json
```

## Ejecutar localmente

```bash
npm start
```

Luego abre:

```text
http://127.0.0.1:5173
```

También puedes cambiar el puerto:

```bash
$env:PORT=3000; npm start
```

## Qué subir a GitHub

Sube la carpeta completa `project` como raíz del repositorio. No subas `node_modules/` ni archivos `.env`; ya están ignorados por `.gitignore`.
