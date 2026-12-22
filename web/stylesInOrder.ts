/**
 * The style files of a page in the order the page imports them, so its own rules come last and win.
 *
 * Vite puts a style file that several pages share behind each page's own. In the whole site the
 * library's rules then beat a page's rule of the same strength, without a word. A page built alone
 * has one style file, in the right order, so it does not show the fault.
 */
import { isCSSRequest, type Plugin } from 'vite';

export function stylesInOrder(): Plugin {
  const fileOf = new Map<string, string>(); // a style module → the file it went into
  let importsOf: (id: string) => readonly string[] = () => [];

  /** The style files under a module. A file with several styles stands where the last of them is imported. */
  function filesUnder(id: string, files = new Set<string>(), seen = new Set<string>()): ReadonlySet<string> {
    if (seen.has(id)) return files;
    seen.add(id);
    for (const imported of importsOf(id)) filesUnder(imported, files, seen);
    const file = fileOf.get(id);
    if (file) {
      files.delete(file);
      files.add(file);
    }
    return files;
  }

  return {
    name: 'vizfootprint-demo:styles-in-order',
    apply: 'build',
    enforce: 'post', // by then Vite has written the styles of a chunk into a file
    renderChunk(_code, { moduleIds, viteMetadata }) {
      importsOf = (id) => this.getModuleInfo(id)?.importedIds ?? [];
      const [file] = viteMetadata!.importedCss;
      if (file) for (const id of moduleIds) if (isCSSRequest(id)) fileOf.set(id, file);
      return null;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { chunk }) {
        const files = [...filesUnder(chunk!.facadeModuleId!)];
        const place = (link: string) => files.findIndex((file) => link.includes(file));
        const links = html.match(/<link rel="stylesheet"[^>]*>/g) ?? [];
        const inOrder = [...links].sort((a, b) => place(a) - place(b));
        return html.replace(/<link rel="stylesheet"[^>]*>/g, () => inOrder.shift()!);
      },
    },
  };
}
