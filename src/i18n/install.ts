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
  'claude-code': [
    {
      en: 'Check `claude mcp list` first; add `swiss-open-data` only once. Use Lite unless `/context` in this session shows deferred or on-demand MCP tools and this server is not set to `alwaysLoad`. A Tool Search setting alone does not guarantee deferral.',
      de: 'Prüfe zuerst `claude mcp list` und füge `swiss-open-data` nur einmal hinzu. Nutze Lite, ausser `/context` zeigt in dieser Sitzung verzögert oder bei Bedarf geladene MCP-Tools und für diesen Server gilt nicht `alwaysLoad`. Die Tool-Search-Einstellung allein reicht nicht aus.',
      fr: 'Vérifiez d’abord `claude mcp list` pour ne pas ajouter deux fois `swiss-open-data`. Gardez Lite sauf si `/context` indique que les outils MCP de cette session sont chargés à la demande et que ce serveur n’utilise pas `alwaysLoad`. Le réglage Tool Search ne suffit pas.',
      it: 'Verifica prima `claude mcp list` per non aggiungere due volte `swiss-open-data`. Usa Lite a meno che `/context` indichi che gli strumenti MCP della sessione vengono caricati su richiesta e che il server non usi `alwaysLoad`. L’impostazione Tool Search da sola non basta.',
      rm: 'Controlla l’emprim `claude mcp list` per betg agiuntar duas giadas `swiss-open-data`. Dovra Lite, nun che `/context` mussia che la sesida chargia ils utensils MCP sin dumonda e che `alwaysLoad` na valia betg per quest server. L’opziun Tool Search suletta na basta betg.',
      es: 'Comprueba primero `claude mcp list` para no añadir `swiss-open-data` dos veces. Usa Lite salvo que `/context` muestre herramientas MCP diferidas o cargadas bajo demanda en esta sesión y el servidor no tenga `alwaysLoad`. El ajuste de Tool Search por sí solo no basta.',
    },
    block('sh', setup.claude),
    block('sh', 'claude mcp list'),
  ],
  opencode: [
    {
      en: 'Check `opencode mcp list` first. If the server is absent, add it with the v2 CLI. Use Full only when this server’s effective `codemode` is enabled and the agent can use `execute`; otherwise use Lite.',
      de: 'Prüfe zuerst `opencode mcp list`. Fehlt der Server, füge ihn mit der v2-CLI hinzu. Nutze Full nur, wenn `codemode` für diesen Server tatsächlich aktiv ist und der Agent `execute` nutzen kann; sonst Lite.',
      fr: 'Consultez d’abord `opencode mcp list`. Si le serveur est absent, ajoutez-le avec la CLI v2. N’utilisez Full que si `codemode` est actif pour ce serveur et que l’agent peut utiliser `execute` ; sinon, gardez Lite.',
      it: 'Controlla prima `opencode mcp list`. Se manca il server, aggiungilo con la CLI v2. Usa Full solo se `codemode` è attivo per questo server e l’agente può usare `execute`; altrimenti scegli Lite.',
      rm: 'Controlla l’emprim `opencode mcp list`. Sche il server manca, agiunta el cun la CLI v2. Dovra Full mo sche `codemode` è activ per quest server e l’agent po duvrar `execute`; uschiglio dovra Lite.',
      es: 'Comprueba primero `opencode mcp list`. Si el servidor no figura, añádelo con la CLI v2. Usa Full solo si `codemode` está activo para este servidor y el agente puede usar `execute`; de lo contrario, usa Lite.',
    },
    block('sh', setup.opencode),
    block('sh', setup.opencodeList),
    {
      en: 'The list should show `swiss-open-data` as connected. The v2 CLI uses `mcp.servers`. Only on 2.4.5, if the CLI wrote the entry there but the list ignores it, move that single entry directly under `mcp` in the same file and check again. Do not copy it.',
      de: 'Die Liste sollte `swiss-open-data` als verbunden anzeigen. Die v2-CLI verwendet `mcp.servers`. Nur bei 2.4.5: Hat die CLI den Eintrag dort angelegt, aber die Liste ignoriert ihn, verschiebe nur diesen Eintrag in derselben Datei direkt unter `mcp` und prüfe erneut. Nicht kopieren.',
      fr: 'La liste doit indiquer que `swiss-open-data` est connecté. La CLI v2 utilise `mcp.servers`. En 2.4.5 uniquement, si la CLI y a écrit l’entrée mais que la liste l’ignore, déplacez cette seule entrée directement sous `mcp` dans le même fichier et vérifiez à nouveau. Ne la dupliquez pas.',
      it: 'La lista deve mostrare `swiss-open-data` connesso. La CLI v2 usa `mcp.servers`. Solo nella 2.4.5, se la CLI vi ha scritto la voce ma la lista la ignora, sposta solo quella voce direttamente sotto `mcp` nello stesso file e controlla di nuovo. Non duplicarla.',
      rm: 'La glista duess mussar che `swiss-open-data` è collià. La CLI v2 dovra `mcp.servers`. Mo per la versiun 2.4.5: sche la CLI ha scrit l’endata là, ma la glista na la mussa betg, sposta mo questa endata directamain sut `mcp` en la medema datoteca e controlla anc ina giada. Na la copiescha betg.',
      es: 'La lista debe mostrar `swiss-open-data` conectado. La CLI v2 usa `mcp.servers`. Solo en 2.4.5, si la CLI ha escrito ahí la entrada pero la lista la ignora, mueve únicamente esa entrada directamente bajo `mcp` en el mismo archivo y vuelve a comprobarlo. No la dupliques.',
    },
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
      en: 'In the Command Palette, choose **MCP: Add Server** → **HTTP**. Enter `{url}`, name it `swiss-open-data` and choose personal scope. Alternatively, merge the entry below into your user `mcp.json`; do not use both methods.',
      de: 'Wähle in der Befehlspalette **MCP: Add Server** → **HTTP**. Gib `{url}` und den Namen `swiss-open-data` ein und wähle den persönlichen Bereich. Alternativ kannst du den Eintrag unten in deine Benutzer-`mcp.json` einfügen. Nutze nur eine Methode.',
      fr: 'Dans la palette de commandes, choisissez **MCP: Add Server** → **HTTP**. Saisissez `{url}`, nommez le serveur `swiss-open-data` et choisissez la portée personnelle. Sinon, ajoutez l’entrée ci-dessous à votre `mcp.json` utilisateur ; ne combinez pas les deux méthodes.',
      it: 'Nella tavolozza dei comandi seleziona **MCP: Add Server** → **HTTP**. Inserisci `{url}`, assegna il nome `swiss-open-data` e scegli l’ambito personale. In alternativa integra la voce qui sotto nel tuo `mcp.json` utente; non usare entrambi i metodi.',
      rm: 'En la paletta da cumonds tscherna **MCP: Add Server** → **HTTP**. Endatescha `{url}`, numna il server `swiss-open-data` e tscherna la configuraziun persunala. Sco alternativa, agiunta l’endata qua sut a tia datoteca `mcp.json` d’utilisader; na dovra betg tuttas duas metodas.',
      es: 'En la paleta de comandos elige **MCP: Add Server** → **HTTP**. Introduce `{url}`, usa `swiss-open-data` como identificador y elige el ámbito personal. Como alternativa, integra la entrada de abajo en tu `mcp.json` de usuario; no uses ambos métodos.',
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
