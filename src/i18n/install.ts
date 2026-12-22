import { httpAccessPath } from '@root/site.config';
import { localePath, type Locale } from '@/i18n/locales';
import { setup, type AgentId } from '@/lib/agents';
import { parseJson } from '@/lib/json';
import { jsonBlock } from '@/lib/docs';

const block = (language: string, value: string) => ['```' + language, value, '```'].join('\n');

// The install prompt embeds an entry. Show it under the right root key as valid JSON.
const config = (key: string, entry: string) => jsonBlock({ [key]: parseJson(`{${entry}}`) });

// Share commands and config across all locales. Each item is one Markdown paragraph or code block.
const steps: Record<AgentId, (string | Record<Locale, string>)[]> = {
  'claude-code': [block('sh', setup.claude)],
  opencode: [
    {
      en: 'In your global `opencode.json` (usually `~/.config/opencode/opencode.json`), add the entry under `mcp`.',
      de: 'Füge den Eintrag in deiner globalen `opencode.json` (meist `~/.config/opencode/opencode.json`) unter `mcp` hinzu.',
      fr: 'Dans le fichier global `opencode.json` (en général `~/.config/opencode/opencode.json`), ajoutez cette entrée sous `mcp`.',
      it: 'Nel file globale `opencode.json` (di solito `~/.config/opencode/opencode.json`), aggiungi la voce sotto `mcp`.',
      rm: 'En la datoteca globala `opencode.json` (per ordinari `~/.config/opencode/opencode.json`) agiunta questa endata sut `mcp`.',
      es: 'En el archivo global de OpenCode, normalmente `~/.config/opencode/opencode.json`, añade la entrada dentro de `mcp`.',
    },
    config('mcp', setup.remote),
    {
      en: 'Check that the server appears as connected:',
      de: 'Prüfe, ob der Server verbunden ist:',
      fr: 'Vérifiez que le serveur est connecté :',
      it: 'Verifica che il server sia connesso:',
      rm: 'Controlla sche la connexiun cun il server funcziuna:',
      es: 'Comprueba que el servidor figure como conectado:',
    },
    block('sh', setup.opencodeList),
  ],
  codex: [block('sh', setup.codex)],
  antigravity: [block('sh', setup.antigravity)],
  hermes: [
    {
      en: 'In `~/.hermes/config.yaml`, add this entry under `mcp_servers`. Keep the indentation shown.',
      de: 'Füge in `~/.hermes/config.yaml` unter `mcp_servers` diesen Eintrag hinzu. Behalte die Einrückung bei.',
      fr: 'Dans `~/.hermes/config.yaml`, ajoutez cette entrée sous `mcp_servers` en respectant l’indentation.',
      it: 'In `~/.hermes/config.yaml` aggiungi la voce sotto `mcp_servers` mantenendo l’indentazione.',
      rm: 'En `~/.hermes/config.yaml` agiunta questa endata sut `mcp_servers`. Mantegna ils spazis al cumenzament da las lingias.',
      es: 'En `~/.hermes/config.yaml`, añade la entrada bajo `mcp_servers`. Respeta la sangría del ejemplo.',
    },
    block('yaml', 'mcp_servers:\n  swiss-open-data:\n    url: {url}'),
  ],
  vscode: [
    {
      en: 'Run «MCP: Open User Configuration» from the command palette or open your user profile’s `mcp.json`. Add the entry under `servers`.',
      de: 'Öffne «MCP: Open User Configuration» und füge den Eintrag unter `servers` hinzu.',
      fr: 'Ouvrez « MCP: Open User Configuration » et ajoutez cette entrée sous `servers`.',
      it: 'Apri «MCP: Open User Configuration» e aggiungi la voce sotto `servers`.',
      rm: 'Avra «MCP: Open User Configuration» ed agiunta questa endata sut `servers`.',
      es: 'Abre «MCP: Open User Configuration» y añade la entrada dentro de `servers`.',
    },
    config('servers', setup.http),
    {
      en: 'Check the entry with «MCP: List Servers».',
      de: 'Prüfe den Eintrag mit «MCP: List Servers».',
      fr: 'Vérifiez l’entrée avec « MCP: List Servers ».',
      it: 'Verifica la voce con «MCP: List Servers».',
      rm: 'Controlla l’endata cun «MCP: List Servers».',
      es: 'Comprueba la entrada con «MCP: List Servers».',
    },
  ],
  'grok-build': [
    {
      en: 'Add the entry under `mcpServers` in `~/.cursor/mcp.json`. If the file does not exist, create it with this content.',
      de: 'Füge den Eintrag in `~/.cursor/mcp.json` unter `mcpServers` hinzu. Fehlt die Datei, erstelle sie mit diesem Inhalt.',
      fr: 'Dans `~/.cursor/mcp.json`, ajoutez cette entrée sous `mcpServers`. Si le fichier n’existe pas, créez-le avec ce contenu.',
      it: 'In `~/.cursor/mcp.json` aggiungi la voce sotto `mcpServers`. Se il file non esiste, crealo con questo contenuto.',
      rm: 'En `~/.cursor/mcp.json` agiunta questa endata sut `mcpServers`. Sche la datoteca manca, creescha ella cun quest cuntegn.',
      es: 'Añade la entrada dentro de `mcpServers` en `~/.cursor/mcp.json`. Si el archivo no existe, créalo con este contenido.',
    },
    config('mcpServers', setup.cursor),
    {
      en: 'Check the server under «Customize» in the Agents Window.',
      de: 'Prüfe den Server unter «Customize» im Agentenfenster.',
      fr: 'Vérifiez le serveur dans « Customize » dans la fenêtre des agents.',
      it: 'Verifica il server in «Customize» nella finestra degli agenti.',
      rm: 'Controlla il server sut «Customize» en la fanestra dals agents.',
      es: 'Comprueba el servidor en «Customize», en la ventana de agentes.',
    },
  ],
  openclaw: [
    {
      en: 'Only run these commands if your version supports both `mcp` and remote HTTP. Otherwise stop.',
      de: 'Führe diese Befehle nur aus, wenn deine Version `mcp` und Remote-HTTP unterstützt.',
      fr: 'Exécutez ces commandes uniquement si votre version prend en charge `mcp` et HTTP distant.',
      it: 'Esegui questi comandi solo se la versione supporta `mcp` e HTTP remoto.',
      rm: 'Exequescha quests cumonds mo sche tia versiun sustegna `mcp` ed HTTP extern.',
      es: 'Ejecuta estos comandos solo si tu versión admite `mcp` y HTTP remoto.',
    },
    block('sh', setup.claw),
    block('sh', setup.probe),
  ],
  'grok-bot': [
    {
      en: 'In the desktop app, choose {connector}. Enter this URL without credentials and select «Add plugin».',
      de: 'Wähle in der Desktop-App {connector}. Gib diese URL ohne Zugangsdaten ein und klicke auf «Add plugin».',
      fr: 'Dans l’application de bureau, choisissez {connector}. Saisissez cette URL sans identifiants puis sélectionnez « Add plugin ».',
      it: 'Nell’app desktop scegli {connector}. Inserisci questo URL senza credenziali e seleziona «Add plugin».',
      rm: 'En l’app da desktop tscherna {connector}. Inditgescha questa URL senza datas d’access e tscherna «Add plugin».',
      es: 'En la aplicación de escritorio elige {connector}. Introduce esta URL sin credenciales y selecciona «Add plugin».',
    },
    block('text', '{url}'),
  ],
  'meta-muse': [
    {
      en: 'This is a personal connection to Lite, not a public directory installation. Copy the Meta Muse prompt from the [home page]({home}) and paste it into Muse. Tested on 16 December 2026: setup without credentials returned live Zürich HB departures and the connector remained available in a new chat. Availability may vary by account or surface. Swiss Open Data needs no account or API key. Approve only this read-only Custom Connector. If Muse requires credentials or cannot add the public server, stop and consider [one-session HTTP]({httpAccess}) only if it can send outbound POST requests. This alternative has not been tested in Muse.',
      de: 'Das ist eine persönliche Verbindung mit Lite, keine Installation aus einem öffentlichen Verzeichnis. Kopiere den Prompt für Meta Muse von der [Startseite]({home}) und füge ihn in Muse ein. Am 16. Dezember 2026 getestet: Die Einrichtung ohne Zugangsdaten lieferte Live-Abfahrten von Zürich HB und der Connector blieb in einem neuen Chat verfügbar. Die Verfügbarkeit kann je nach Konto oder Oberfläche abweichen. Swiss Open Data benötigt kein Konto und keinen API-Schlüssel. Genehmige nur diesen benutzerdefinierten Connector mit Lesezugriff. Falls Muse Zugangsdaten verlangt oder den öffentlichen Server nicht hinzufügen kann, brich ab. [HTTP für eine Sitzung]({httpAccess}) kommt nur infrage, wenn ausgehende POST-Anfragen möglich sind; diese Alternative wurde in Muse nicht getestet.',
      fr: 'Il s’agit d’une connexion personnelle à Lite, pas d’une installation depuis un répertoire public. Copiez le prompt de Meta Muse depuis la [page d’accueil]({home}) et collez-le dans Muse. Testé le 16 décembre 2026 : la configuration sans identifiants a renvoyé des départs en direct de Zürich HB et le connecteur est resté disponible dans un nouveau chat. La disponibilité peut varier selon le compte ou la surface. Swiss Open Data ne demande ni compte ni clé API. Autorisez uniquement ce connecteur personnalisé en lecture seule. Si Muse demande des identifiants ou ne peut pas ajouter le serveur public, arrêtez-vous. L’[accès HTTP pour une session]({httpAccess}) n’est envisageable que si Muse peut envoyer des requêtes POST sortantes ; cette alternative n’a pas été testée dans Muse.',
      it: 'È una connessione personale a Lite, non un’installazione dalla directory pubblica. Copia il prompt per Meta Muse dalla [pagina iniziale]({home}) e incollalo in Muse. Testato il 16 dicembre 2026: la configurazione senza credenziali ha restituito partenze live da Zürich HB e il connettore è rimasto disponibile in una nuova chat. La disponibilità può variare in base all’account o alla superficie. Swiss Open Data non richiede un account né una chiave API. Autorizza solo questo connettore personalizzato in sola lettura. Se Muse chiede credenziali o non può aggiungere il server pubblico, fermati. L’[accesso HTTP per una sessione]({httpAccess}) è un’alternativa solo se Muse può inviare richieste POST in uscita; questa alternativa non è stata testata in Muse.',
      rm: 'Quai è ina connexiun persunala cun Lite, betg in’installaziun or d’in register public. Copia il prompt da Meta Muse da la [pagina principala]({home}) ed al encolla en Muse. Testà ils 16 da december 2026: la configuraziun senza datas d’access ha returnà partenzas live da Zürich HB ed il connector è restà disponibel en in nov chat. La disponibladad po variar tenor conto u surfatscha. Swiss Open Data na dovra nagin conto e nagina clav API. Autorisescha mo quest connector persunalisà cun access da lectura. Sche Muse pretenda datas d’access u na po betg agiuntar il server public, interrumpa. L’[access HTTP per ina sesida]({httpAccess}) è ina alternativa mo sche Muse po trametter dumondas POST; questa alternativa n’è betg vegnida testada en Muse.',
      es: 'Es una conexión personal a Lite, no una instalación desde un directorio público. Copia el prompt de Meta Muse de la [portada]({home}) y pégalo en Muse. Probado el 16 de diciembre de 2026: la configuración sin credenciales devolvió salidas en directo de Zürich HB y el conector siguió disponible en un chat nuevo. La disponibilidad puede variar según la cuenta o el dispositivo. Swiss Open Data no requiere cuenta ni clave API. Aprueba solo este conector personalizado de solo lectura. Si Muse pide credenciales o no puede añadir el servidor público, detente. El [acceso HTTP para una sesión]({httpAccess}) es una alternativa solo si Muse puede enviar solicitudes POST; esta alternativa no se ha probado en Muse.',
    },
    block('text', '{url}'),
  ],
};

export function installStep(id: AgentId, locale: Locale, url: string): string {
  return steps[id]
    .map((part) => (typeof part === 'string' ? part : part[locale]))
    .join('\n\n')
    .replace('{connector}', setup.connector)
    .replace('{home}', localePath(locale, '/'))
    .replace('{httpAccess}', localePath(locale, httpAccessPath))
    .replaceAll('{url}', url);
}
