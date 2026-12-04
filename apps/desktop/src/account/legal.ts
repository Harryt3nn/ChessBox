/*apps/desktop/src/account/legal.ts*/

// the privacy notice and terms are hard-wrapped markdown: rejoin wrapped lines (they continue in lower case)
// and drop bold markers, so they read as plain text without a markdown renderer
export const readableMarkdown = (text: string) => text.replace(/\n[ ]*(?=[a-z(`"'])/g, " ").replace(/\*\*/g, "");
