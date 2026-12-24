# Portal de Ciclo de Pedido (Nexxa)

Acompanha cada pedido da captação até a entrega, cruzando a Torre de Controle (Supabase, só leitura) com os arquivos importados: grade fixa, captação, Histórico (programação) e controle de separação.

Duas versões do mesmo código:

- **Web (Vercel):** `/ciclo-pedido/` no site da Torre. Abre sem login; qualquer visitante importa e atualiza arquivos; excluir importações pede o usuário e senha da Torre; as planilhas importadas ficam no Supabase (`public.ciclo_docs`) e a Torre é lida pela função `public.ciclo_torre`. Estrutura do banco em `supabase/ciclo.sql`.
- **Claude (artifact):** https://claude.ai/artifact/1Yq8L1BJenxo5h2dduM4mu, com o banco do próprio artifact.

As duas têm bancos separados: o que é importado numa não aparece na outra.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `artifact.html` | Página do artifact, igual à publicada no Claude |
| `index.html` | Versão web, **gerada** a partir de `artifact.html` por `montar.sh` (não editar à mão) |
| `web.js` | Faz a ponte da página com o Supabase: login, banco (`ciclo_docs`), leitura da Torre (`ciclo_torre`) e downloads |
| `montar.sh` | Gera o `index.html`: `sh ciclo-pedido/montar.sh` |
| (dentro de `artifact.html`) | Telas (Painel, Pedidos, Resumo de rotas, Importar), importação de planilhas (inclusive com senha, decifrada só no navegador) e leitura da Torre |
| `core.js` | Regras do ciclo (`Ciclo`): leitura das planilhas, cruzamento captação × Histórico × separação × Torre × grade, etapas, alertas e atrasos |

## Regras principais

- **Etapas:** grade fixa → captação → programado → separação e conferência → pronto no CD → em rota → entregue.
- **Data principal:** a da grade (pede, carrega, entrega). Sem grade, vale o carregamento do Histórico.
- **Atraso:** sem saída do CD depois do carregamento da grade é atraso; 24h, 48h e 72h ou mais é carga postergada.
- **Pedido não captado:** loja da grade sem captação na data, dentro do período coberto pelas planilhas de captação.
- **Sem duplicidade:** mesma loja, rota e dia viram uma linha; captação repetida de uma carga que já existe entra na linha da carga.

## Dados

As planilhas (grade, captação, Histórico, separação) ficam no Supabase (versão web) ou no banco do artifact e **não** estão neste repositório. A senha do Histórico não é gravada em lugar nenhum.

## Atualizar a versão web

1. Copie `index.html` e `core.js` do artifact para `artifact.html` e `core.js` desta pasta.
2. Rode `sh ciclo-pedido/montar.sh`.
3. Envie para a `main`: a Vercel publica sozinha.
