/** Paired author markers apply only to an explicit prompt, never to an ordinary quotation. */
export function promptParts(content: string) {
  return content
    .split(/^<!-- agent-prompt -->\n\n?([\s\S]*?)\n\n?<!-- \/agent-prompt -->$/gm)
    .map((text, index) => ({
      text,
      prompt: index % 2 === 1,
    }));
}
