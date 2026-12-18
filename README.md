<p align="center"><img src="src/logo.svg" alt="" width="78"></p>

# Figô

Crie figurinhas estáticas e animadas para o WhatsApp no Android. Recorte fotos, escolha trechos de vídeos quadro a quadro e organize suas criações em pacotes. O editor funciona offline e a biblioteca fica no dispositivo.

**[Baixar Figô 1.1 para Android (.apk)](https://github.com/Jefferson-JSilva/Figo/releases/download/v1.1.0/Figo-1.1.apk)** · [Notas da versão](https://github.com/Jefferson-JSilva/Figo/releases/tag/v1.1.0) · [Relatar um problema](https://github.com/Jefferson-JSilva/Figo/issues)

Android 9 ou superior · Português do Brasil · [Licença ISC](LICENSE)

<p align="center">
  <img src="docs/inicio.png" alt="Tela inicial com os botões Foto e Vídeo e a biblioteca" width="42%">
  &nbsp;
  <img src="docs/previa.png" alt="Prévia da animação com taxa de quadros, tamanho e ajuste de qualidade" width="42%">
</p>

## Instalar no celular

1. Atualize o **Android System WebView** e baixe o [APK da versão 1.1](https://github.com/Jefferson-JSilva/Figo/releases/download/v1.1.0/Figo-1.1.apk) pelo navegador do celular.
2. Abra `Figo-1.1.apk` em **Downloads**. Se o Android solicitar, permita a instalação por esse navegador ou gerenciador de arquivos. Você pode revogar essa permissão depois.
3. Toque em **Instalar** ou **Atualizar**. Se já usa a versão 1.0 com a mesma assinatura, instale por cima dela. Desinstalar apaga a biblioteca.

> **Versão de teste** com assinatura de desenvolvimento. A integração com o WhatsApp ainda precisa de validação em aparelhos reais. Os formatos disponíveis dependem do WebView e dos codecs do dispositivo. O Figô é um projeto independente, sem vínculo com o WhatsApp.

<details>
<summary>Conferir a integridade do APK</summary>

O SHA-256 do arquivo publicado é `3119afac25e19ddf3c463415aed2e41410f7e1e62752208b20d5dff51760862b`. No PowerShell, execute `Get-FileHash .\Figo-1.1.apk -Algorithm SHA256` na pasta do download e compare os valores.

</details>

## Criar e enviar figurinhas

1. Toque em **Foto** ou **Vídeo**. Arraste a imagem na área quadriculada e use o zoom. Os controles em **Ajustar posição** permitem recortar sem arrastar. Em fotos com fundo uniforme, teste a remoção por cor conectada aos cantos. Desmarque se o resultado apagar partes do objeto.
2. No vídeo, mova o cursor até o primeiro quadro, ajuste com as setas e toque em **Início**. Faça o mesmo no último quadro com **Fim**. A faixa roxa indica o trecho. O fim inclui a duração do quadro selecionado. Ao ultrapassar dez segundos, a outra ponta se ajusta.
3. Selecione som original ou um arquivo de áudio. O original acompanha o corte, o externo começa no início do arquivo e é limitado ao trecho. Confira o WebP em **Prévia da animação** e use **Reproduzir juntos** para iniciar imagem e som localmente. Essa prévia é aproximada. O WhatsApp toca o som ao toque e não garante sincronia com a animação.
4. Salve e abra **Pacotes → Novo pacote**. Escolha uma capa ou use a primeira figurinha. Em **Adicionar**, crie outra ou selecione da biblioteca. Toque numa figurinha para mudar sua posição ou removê-la. Na biblioteca, toque para editar ou excluir.
5. Use **Adicionar ao WhatsApp** e confirme no WhatsApp. A validação final é do aplicativo receptor. Ao editar um pacote, adicione-o de novo para atualizar a versão exportada. O ZIP guarda a capa e os arquivos WebP e Opus separados, sem importação direta garantida ou restauração dos projetos.

## Qualidade do vídeo na versão 1.1

No editor, escolha **O que priorizar?**. O aplicativo lembra a última escolha. Na prévia, use **Ajustar qualidade** para comparar as opções sem perder o corte.

| Modo | Comportamento |
|---|---|
| **Fluidez** (padrão) | Tenta manter a cadência de origem até 30 FPS. Comprime e reduz a resolução de trabalho antes de baixar o FPS. |
| **Equilíbrio** | Alterna reduções de taxa e detalhe. |
| **Nitidez** | Preserva contornos e texto por mais tempo, aceitando menos quadros por segundo. |

A tela final continua com 512 × 512 pixels. Para poupar espaço, o conversor pode trabalhar com uma imagem menor e reamostrá-la. A prévia avisa quando isso ocorre. O conversor procura a região que mudou desde o último quadro enviado, mantém o restante e prolonga o quadro anterior quando a imagem se repete. A duração total do corte é preservada. O FPS indicado é a média de quadros gravados no WebP por segundo de animação, não uma medição do desempenho do celular.

Trechos de 1 a 3 segundos tendem a preservar mais detalhes. Para refazer uma figurinha antiga, abra **Editar** e selecione o vídeo original. A atualização não altera automaticamente os arquivos já salvos. Instale a nova versão sobre a anterior para preservar os dados locais.

O teste `tests/motion.spec.js` lê os blocos ANMF do WebP para conferir dimensões, duração, cadência e tamanho. Os vídeos sintéticos de movimento e fundo parado estão em `tests`. Para repetir os testes extras de ruído e de duração máxima, com FFmpeg disponível no PATH, execute no PowerShell:

```powershell
New-Item -ItemType Directory -Force .tools | Out-Null
ffmpeg -f lavfi -i "testsrc2=size=512x512:rate=30,noise=alls=22:allf=t+u" -t 3 -c:v libx264 -crf 21 .tools/ruido.mp4
ffmpeg -f lavfi -i "testsrc2=size=512x512:rate=30,noise=alls=22:allf=t+u" -t 10 -c:v libx264 -crf 21 .tools/longo.mp4
$env:NOISE="1"
$env:LONG="1"
npm.cmd test
```

## Compilar no Windows

Requisitos testados com Node.js 24, npm, JDK 21 no PATH e PowerShell 7. O script baixa a plataforma Android 35 e Build Tools 35 para `.tools` na primeira execução e verifica SHA-256. Usa aapt2, javac, D8, zipalign e apksigner diretamente. Não depende de Android Studio.

```powershell
git clone https://github.com/Jefferson-JSilva/Figo.git
Set-Location Figo
npm.cmd ci
./build.ps1
```

Abra `out/Figo.apk` no aparelho ou use `adb install -r out/Figo.apk` com depuração USB já configurada. Preserve `.tools/debug.jks` para atualizar a instalação de teste. A chave usa senha de desenvolvimento e não deve ser publicada.

Para testar no computador, rode `npm.cmd start` e abra [localhost](http://127.0.0.1:4173). O navegador tem biblioteca própria. A inclusão direta de pacotes exige a versão Android.

## Arquitetura e privacidade

- **Android em Java** em `android/Main.java` e `Packs.java`. O WebView recebe recursos empacotados por interceptação de uma origem HTTPS local, com navegação externa bloqueada. Não há permissão de internet, microfone, câmera nem leitura geral da galeria. Os seletores do Android concedem acesso só aos arquivos escolhidos e ao destino do ZIP. Use arquivos locais para trabalhar totalmente offline.
- **Interface** em `src/app.js` e `style.css`, com ícones Lucide e fontes locais Nunito e DM Sans. O esbuild empacota os módulos. Licenças incluídas nos assets. Código da [Mediabunny](https://github.com/Vanilagy/mediabunny) sob MPL 2.0, sem alterações, versão no package-lock.
- **Mídia** em `src/media.js`. Mediabunny lê os contêineres por partes e usa WebCodecs para decodificar por tempo de apresentação. Canvas preserva alfa e gera quadros WebP. O montador reúne os quadros, reduzindo taxa e qualidade progressivamente quando necessário. Web Audio renderiza o trecho em mono a 48 kHz, com codificação Opus a 32 kb/s em Ogg. Limite conservador de 9,96 s de PCM para acomodar o fim do fluxo. A validação verifica cabeçalhos, sequências de páginas, amostras e posições de grânulos do perfil gerado.
- **Armazenamento** em `src/storage.js`. IndexedDB mantém figurinhas prontas, áudios, capas e composição dos pacotes. Não conserva os vídeos originais. Para refazer o corte, selecione o original novamente. Editar uma foto parte do WebP salvo. Limpar os dados ou desinstalar apaga a biblioteca.
- **Exportação** em `src/export.js`. O ZIP usa fflate no navegador e ZipOutputStream no Android. Apenas pacotes enviados à integração são copiados para arquivos internos do provedor, protegido por `com.whatsapp.sticker.READ`. O aplicativo tenta primeiro WhatsApp e depois WhatsApp Business se o primeiro não resolver a ação. A verificação de versão é indicativa, especialmente no Business.

## Regras aplicadas

Conforme o [guia oficial de figurinhas para Android](https://github.com/WhatsApp/stickers/blob/main/Android/README.md), as [regras de áudio](https://github.com/WhatsApp/stickers/blob/main/Android/README.md#sticker-sounds) e o [provedor de referência](https://github.com/WhatsApp/stickers/blob/main/Android/app/src/main/java/com/example/samplestickerapp/StickerContentProvider.java).

| Item | Validação |
|---|---|
| Pacote | Até 10 pacotes, cada um com 3 a 30 figurinhas para importar, todas fixas ou todas animadas |
| Capa | Estática, 96 × 96, até 50 KB |
| Figurinha | WebP de 512 × 512 com transparência, até 100 KB fixa ou 500 KB animada |
| Animação | Até 10 s, no mínimo 8 ms por quadro |
| Som | Opcional, até 256 KB e 10 s. O app gera apenas Ogg Opus com extensão .opus. O WhatsApp também admite AAC em M4A sem lista de edição |
| Integração | ContentProvider, coluna sticker_sound_file_name e ação com.whatsapp.intent.action.ENABLE_STICKER_PACK. Som a partir de 2.26.48.10. Versão anterior recebe pacote sem som |

Limites locais de entrada de 48 MB por foto e de 0,1 s a uma hora por vídeo. Fontes incompatíveis, vídeos muito complexos, pouca memória ou espaço insuficiente podem exigir outro arquivo ou um trecho menor. A remoção de fundo é por cor, sem segmentação de pessoas.

## Verificação

Com Chrome instalado, depois da compilação, execute

```powershell
npm.cmd test
javac -encoding UTF-8 -d out android/Version.java tests/VersionTest.java
java -cp out br.app.figo.VersionTest
```

Playwright exercita o editor, arquivos gerados localmente, persistência após recarregar, pacotes, ZIP, falha de decodificação e uma ponte Android simulada. A suíte Java verifica os limites de versão. A compilação verifica a assinatura do APK. As verificações em navegador não substituem o teste de integração no aparelho.

Para validar em dispositivo, faça um pacote de três fotos e outro com três animações, incluindo uma com áudio. Feche e reabra o app, confira o seletor de mídia, a gravação do ZIP, a confirmação no WhatsApp e o som ao tocar na figurinha. Teste também a opção sem som. A importação real e o comportamento em aparelhos com pouca memória não foram verificados neste ambiente.

## Contribuir

Encontrou um problema? [Abra uma issue](https://github.com/Jefferson-JSilva/Figo/issues/new) com o modelo do aparelho, as versões do Android, WebView e WhatsApp, os passos para reproduzir e o resultado esperado. Para problemas com vídeo, inclua formato e duração. Evite publicar conversas, imagens pessoais ou arquivos sem autorização.

Para sugerir mudanças, crie um fork e uma branch, faça as alterações, rode os testes e abra um pull request explicando o que mudou. Inclua capturas de tela se a interface mudou. Mantenha o processamento local e nunca envie chaves de assinatura.

## Licença

O código do Figô usa a [licença ISC](LICENSE). As dependências e fontes mantêm suas licenças originais, incluídas no pacote durante a compilação.
