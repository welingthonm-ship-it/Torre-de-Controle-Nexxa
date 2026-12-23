#!/bin/sh
# Gera a versão web (index.html) a partir da página do artifact (artifact.html).
# Uso: sh ciclo-pedido/montar.sh   (rodar depois de trocar artifact.html e core.js pelos do artifact)
cd "$(dirname "$0")" || exit 1
V=$(date +%Y%m%d%H%M)
sed -e "s#<script src=\"https://cdnjs.cloudflare.com/ajax/libs/xlsx/#<script src=\"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.50.0/dist/umd/supabase.min.js\"></script>\n<script src=\"/site/config.js?v=$V\"></script>\n<script src=\"/ciclo-pedido/web.js?v=$V\"></script>\n<script src=\"https://cdnjs.cloudflare.com/ajax/libs/xlsx/#" \
    -e "s#Seu acesso é só de leitura.#Para importar, clique em Entrar para importar (usuário e senha da Torre).#" \
    -e "s#<script src=\"core.js\"></script>#<script src=\"/ciclo-pedido/core.js?v=$V\"></script>#" \
    -e "s#<head>#<head>\n<!-- gerado por montar.sh a partir de artifact.html: não editar à mão -->\n<link rel=\"icon\" type=\"image/png\" href=\"/site/favicon.png\">#" \
    artifact.html > index.html
grep -q '/ciclo-pedido/web.js' index.html && grep -q '/ciclo-pedido/core.js' index.html || { echo 'montar.sh: não achei onde injetar os scripts' >&2; exit 1; }
echo "index.html gerado ($V)"
