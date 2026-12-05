/**
 * Notificações do Windows no computador que hospeda o site: avisa quando
 * alguém entra, cadastra a senha ou mexe nas escolhas de lotação.
 *
 * Desligue com LOTAFACIL_NOTIFICAR=0. Fora do Windows, não faz nada.
 * Os avisos que chegam juntos (em ~2 s) viram uma notificação só, para não
 * abrir dezenas de processos quando muita gente entra ao mesmo tempo.
 */
import { spawn } from 'node:child_process';

const ATIVO = process.platform === 'win32' && process.env.LOTAFACIL_NOTIFICAR !== '0';
const AGRUPAR_MS = 2000;

// O texto vai por variável de ambiente e entra no XML com CreateTextNode:
// nomes e unidades nunca são interpretados como comando ou como XML.
const SCRIPT = `
[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] | Out-Null
$t = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02)
$textos = $t.GetElementsByTagName('text')
$textos.Item(0).AppendChild($t.CreateTextNode($env:LF_TITULO)) | Out-Null
$textos.Item(1).AppendChild($t.CreateTextNode($env:LF_TEXTO)) | Out-Null
$app = '{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}\WindowsPowerShell\v1.0\powershell.exe'
[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier($app).Show([Windows.UI.Notifications.ToastNotification]::new($t))
`;
const SCRIPT_CODIFICADO = Buffer.from(SCRIPT, 'utf16le').toString('base64');

let pendentes = [];
let timer = null;
let mostrando = false;

function mostrar(titulo, texto) {
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', SCRIPT_CODIFICADO], {
      env: { ...process.env, LF_TITULO: titulo, LF_TEXTO: texto },
      windowsHide: true,
      stdio: 'ignore'
    });
    p.on('error', resolve);
    p.on('exit', resolve);
  });
}

async function despachar() {
  timer = null;
  if (mostrando || !pendentes.length) return;
  const lote = pendentes;
  pendentes = [];
  mostrando = true;
  try {
    if (lote.length === 1) await mostrar('LotaFácil', lote[0]);
    else {
      const linhas = lote.slice(-4).join('\n');
      const extra = lote.length > 4 ? `\n(+${lote.length - 4} anteriores)` : '';
      await mostrar(`LotaFácil: ${lote.length} novidades`, linhas + extra);
    }
  } finally {
    mostrando = false;
    if (pendentes.length) timer = setTimeout(despachar, AGRUPAR_MS);
  }
}

/** Registra um evento no log e mostra a notificação no Windows. */
export function notificar(texto) {
  const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  console.log(`[evento] ${new Date().toISOString()} ${texto}`);
  if (!ATIVO) return;
  pendentes.push(`${hora} ${texto}`);
  if (!timer && !mostrando) timer = setTimeout(despachar, AGRUPAR_MS);
}
