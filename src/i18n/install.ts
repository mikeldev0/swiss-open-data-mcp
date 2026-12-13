import type { Locale } from '@/i18n/locales';
import { setup, type Agent } from '@/lib/agents';

// Installation commands are not translated. Only clients with manual steps need copy.
const installSteps: Record<string, Record<Exclude<Locale, 'en'>, string>> = {
  opencode: {
    de: 'Füge {remote} unter `mcp` in `~/.config/opencode/opencode.json` ein. Prüfe mit `opencode mcp list`, ob der Server verbunden ist',
    fr: 'Ajoutez {remote} sous `mcp` dans `~/.config/opencode/opencode.json`. Vérifiez la connexion avec `opencode mcp list`',
    it: 'Aggiungi {remote} sotto `mcp` in `~/.config/opencode/opencode.json`. Verifica la connessione con `opencode mcp list`',
    rm: 'Agiunta {remote} sut `mcp` en `~/.config/opencode/opencode.json`. Controlla la connexiun cun `opencode mcp list`',
    es: 'Añade {remote} dentro de `mcp` en `~/.config/opencode/opencode.json`. Comprueba la conexión con `opencode mcp list`',
  },
  hermes: {
    de: 'Füge in `~/.hermes/config.yaml` unter `mcp_servers` den Eintrag `swiss-open-data` mit `url: {url}` ein',
    fr: 'Dans `~/.hermes/config.yaml`, ajoutez `swiss-open-data` avec `url: {url}` sous `mcp_servers`',
    it: 'In `~/.hermes/config.yaml` aggiungi `swiss-open-data` con `url: {url}` sotto `mcp_servers`',
    rm: 'En `~/.hermes/config.yaml` agiunta `swiss-open-data` cun `url: {url}` sut `mcp_servers`',
    es: 'En `~/.hermes/config.yaml` añade `swiss-open-data` con `url: {url}` bajo `mcp_servers`',
  },
  vscode: {
    de: 'Öffne «MCP: Open User Configuration». Füge {http} unter `servers` ein und prüfe den Eintrag mit «MCP: List Servers»',
    fr: 'Ouvrez « MCP: Open User Configuration ». Ajoutez {http} sous `servers` et vérifiez avec « MCP: List Servers »',
    it: 'Apri «MCP: Open User Configuration». Aggiungi {http} sotto `servers` e verifica con «MCP: List Servers»',
    rm: 'Avra «MCP: Open User Configuration». Agiunta {http} sut `servers` e controlla cun «MCP: List Servers»',
    es: 'Abre «MCP: Open User Configuration». Añade {http} dentro de `servers` y compruébalo con «MCP: List Servers»',
  },
  'grok-build': {
    de: 'Füge {cursor} unter `mcpServers` in `~/.cursor/mcp.json` ein. Erstelle die Datei bei Bedarf und prüfe den Server unter «Customize» im Agentenfenster',
    fr: 'Ajoutez {cursor} sous `mcpServers` dans `~/.cursor/mcp.json`. Créez le fichier si nécessaire et vérifiez le serveur dans « Customize » de la fenêtre des agents',
    it: 'Aggiungi {cursor} sotto `mcpServers` in `~/.cursor/mcp.json`. Crea il file se manca e verifica il server in «Customize» nella finestra degli agenti',
    rm: 'Agiunta {cursor} sut `mcpServers` en `~/.cursor/mcp.json`. Creescha la datoteca sch’i fa da basegn e controlla il server sut «Customize» en la fanestra dals agents',
    es: 'Añade {cursor} dentro de `mcpServers` en `~/.cursor/mcp.json`. Crea el archivo si no existe y comprueba el servidor en «Customize» en la ventana de agentes',
  },
  openclaw: {
    de: 'Nur wenn deine Version `mcp` und Remote-HTTP unterstützt: {claw}. Prüfe danach mit {probe}',
    fr: 'Uniquement si votre version prend en charge `mcp` et HTTP distant : {claw}. Vérifiez ensuite avec {probe}',
    it: 'Solo se la versione supporta `mcp` e HTTP remoto: {claw}. Poi verifica con {probe}',
    rm: 'Mo sche tia versiun sustegna `mcp` ed HTTP extern: {claw}. Controlla lura cun {probe}',
    es: 'Solo si tu versión admite `mcp` y HTTP remoto: {claw}. Después compruébalo con {probe}',
  },
  'grok-bot': {
    de: 'Wähle in der Desktop-App {connector}, gib `{url}` ohne Zugangsdaten ein und klicke auf «Add plugin»',
    fr: 'Dans l’application de bureau, choisissez {connector}, saisissez `{url}` sans identifiants puis sélectionnez « Add plugin »',
    it: 'Nell’app desktop scegli {connector}, inserisci `{url}` senza credenziali e seleziona «Add plugin»',
    rm: 'En l’app da desktop tscherna {connector}, inditgescha `{url}` senza datas d’access e tscherna «Add plugin»',
    es: 'En la aplicación de escritorio elige {connector}, introduce `{url}` sin credenciales y selecciona «Add plugin»',
  },
};

export function installStep(agent: Agent, locale: Locale, url: string): string {
  if (locale === 'en') return agent.add.replaceAll('{url}', url);
  const step = installSteps[agent.id]?.[locale] ?? agent.add.replace(/^run /, '');
  return step
    .replace('{remote}', `\`${setup.remote}\``)
    .replace('{http}', `\`${setup.http}\``)
    .replace('{cursor}', `\`${setup.cursor}\``)
    .replace('{claw}', `\`${setup.claw}\``)
    .replace('{probe}', `\`${setup.probe}\``)
    .replace('{connector}', setup.connector)
    .replaceAll('{url}', url);
}
