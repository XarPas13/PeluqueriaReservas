#!/usr/bin/env bash
set -e

# Uso: ./push_to_github.sh <repo-name> [--private]
# Ej: ./push_to_github.sh peluqueria-reservas
REPO_NAME="$1"
PRIVATE_FLAG="$2"

if [ -z "$REPO_NAME" ]; then
  echo "Uso: $0 <repo-name> [--private]"
  exit 1
fi

echo "Preparando para subir el proyecto a GitHub como repo: $REPO_NAME"

# Crear .gitignore si no existe
if [ ! -f .gitignore ]; then
  cat > .gitignore <<'EOF'
# Node
node_modules/
npm-debug.log
yarn-error.log

# Env
.env

# Local DB
data/*.db
data/*.db-journal

# Logs
logs/
*.log

# Editor / OS
.vscode/
.idea/
.DS_Store

# Build
dist/
EOF
  echo ".gitignore creado."
else
  echo ".gitignore ya existe."
fi

# Inicializar git si es necesario
if [ ! -d .git ]; then
  git init
  git checkout -b main || true
  echo "Git inicializado."
else
  echo "Repositorio git ya inicializado."
fi

# Agregar y commitear
git add .
git commit -m "Initial commit: aplicación reservas peluquería" || echo "No hay cambios para commitear."

# Intentar usar gh para crear y push
if command -v gh >/dev/null 2>&1; then
  echo "gh CLI detectada. Creando repo en GitHub..."
  if [ "$PRIVATE_FLAG" = "--private" ]; then
    gh repo create "$REPO_NAME" --private --source=. --remote=origin --push
  else
    gh repo create "$REPO_NAME" --public --source=. --remote=origin --push
  fi
  echo "Repositorio creado y push realizado."
else
  echo "gh CLI no encontrada. Debes crear el repo manualmente en GitHub y luego ejecutar:"
  echo "  git remote add origin https://github.com/<tu-usuario>/$REPO_NAME.git"
  echo "  git branch -M main"
  echo "  git push -u origin main"
fi

echo "Hecho."