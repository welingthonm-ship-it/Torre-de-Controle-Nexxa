# Portal de Ciclo de Pedido (Nexxa)

Acompanha cada pedido da captação até a entrega, cruzando a Torre de Controle (Supabase, só leitura) com os arquivos importados: grade fixa, captação, Histórico (programação) e controle de separação.

**Portal publicado:** https://claude.ai/artifact/1Yq8L1BJenxo5h2dduM4mu

> Esta pasta é uma cópia do código-fonte. Ela **não** atualiza o portal: o portal roda a partir dos arquivos guardados no próprio artifact. Depois de mudanças no portal, os arquivos precisam ser enviados de novo para cá.
>
> Fora do Claude a página não funciona sozinha: ela usa o banco do artifact (`claude.use('db')`) para guardar as importações e o conector do Supabase (`execute_sql`) para ler a Torre.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `index.html` | Telas (Painel, Pedidos, Resumo de rotas, Importar), importação de planilhas (inclusive com senha, decifrada só no navegador) e leitura da Torre |
| `core.js` | Regras do ciclo (`Ciclo`): leitura das planilhas, cruzamento captação × Histórico × separação × Torre × grade, etapas, alertas e atrasos |

## Regras principais

- **Etapas:** grade fixa → captação → programado → separação e conferência → pronto no CD → em rota → entregue.
- **Data principal:** a da grade (pede, carrega, entrega). Sem grade, vale o carregamento do Histórico.
- **Atraso:** sem saída do CD depois do carregamento da grade é atraso; 24h, 48h e 72h ou mais é carga postergada.
- **Pedido não captado:** loja da grade sem captação na data, dentro do período coberto pelas planilhas de captação.
- **Sem duplicidade:** mesma loja, rota e dia viram uma linha; captação repetida de uma carga que já existe entra na linha da carga.

## Dados

As planilhas (grade, captação, Histórico, separação) ficam no banco do artifact e **não** estão neste repositório. A senha do Histórico não é gravada em lugar nenhum.
