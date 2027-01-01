// The Markdown our own pages use, as HTML. Anything else is an error, so nothing goes missing on the way.
import {codeLines} from '../packages/core/dist/src/text/code.js';
import {escape} from './cells.mjs';

export const attribute = text => escape(text).replaceAll('"', '&quot;');
const placeOf = title => title.toLowerCase().replaceAll(/[^a-z\d]+/g, '-').replaceAll(/^-|-$/g, '');

/** Links to our own site stay on whatever computer shows it, and go to the page for people. */
const linkTo = link => link.replace(/^https:\/\/slashui\.dev\/?/, '/').replace(/^(\/[a-z/-]+)\.md/, '$1');

/** Code, links and bold inside a sentence. */
export function sentence(text) {
  let html = '';
  let at = 0;
  for (const found of text.matchAll(/`([^`]+)`|\*\*(.+?)\*\*|\[((?:`[^`]*`|[^\]`])+)\]\(([^)\s]+)\)/g)) {
    const [all, code, bold, label, link] = found;
    html += escape(text.slice(at, found.index));
    // Long names break where a person would break them.
    if (code) html += `<code${code.length > 24 ? ' class="long"' : ''}>${escape(code).replaceAll('_', '_<wbr>')}</code>`;
    else if (bold) html += `<strong>${sentence(bold)}</strong>`;
    else html += `<a href="${attribute(linkTo(link))}">${sentence(label)}</a>`;
    at = found.index + all.length;
  }
  return html + escape(text.slice(at));
}

/** Code with core's own colours for it. */
export const colored = (code, language) =>
  codeLines(code.trimEnd(), language)
    .map(line => line.map(({text, tone}) => (tone ? `<span class="c-${tone}">${escape(text)}</span>` : escape(text))).join(''))
    .join('\n');

export const copyButton = '<button type="button" class="js" data-copy><span>Copy</span><span>Copied</span></button>';
/** Where it has to break, an address breaks after a slash. */
export const copyLine = text => `<div class="copy line"><code>${escape(text).replaceAll(/(?<=\w)\/(?=\w)/g, '/<wbr>')}</code>${copyButton}</div>`;
/** A command of one line looks the same wherever it stands. */
export const codeBlock = (code, language) =>
  /^(?:sh|text)$/.test(language) && !code.trim().includes('\n')
    ? copyLine(code.trim())
    : `<div class="copy"><pre${language === 'text' ? ' class="prose"' : ''}><code>${colored(code, language)}</code></pre>${copyButton}</div>`;

const cellsOf = row => row.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(cell => cell.trim().replaceAll('\\|', '|'));

export function markdownToHtml(text) {
  const blocks = [];
  // Code first, because an empty line in it ends nothing.
  for (const piece of text.trim().split(/(^```\w*\n[^]*?^```$)/m)) {
    const code = /^```(\w*)\n([^]*?)```$/.exec(piece);
    if (code) blocks.push(codeBlock(code[2], code[1]));
    else for (const block of piece.split(/\n{2,}/).map(one => one.trim()).filter(Boolean)) blocks.push(blockToHtml(block));
  }
  return blocks.join('\n');
}

function blockToHtml(block) {
  const lines = block.split('\n');
  const heading = /^(#{1,4}) (.+)$/.exec(block);
  if (heading) return `<h${heading[1].length} id="${placeOf(heading[2])}">${sentence(heading[2])}</h${heading[1].length}>`;
  if (lines.every(line => line.startsWith('- '))) return `<ul>${lines.map(line => `<li>${sentence(line.slice(2))}</li>`).join('')}</ul>`;
  if (lines.every(line => /^\d+\. /.test(line))) return `<ol>${lines.map(line => `<li>${sentence(line.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
  if (lines.length > 2 && lines.every(line => line.startsWith('|'))) {
    const [head, , ...rows] = lines.map(cellsOf);
    const row = (cells, tag) => `<tr>${cells.map(cell => `<${tag}>${sentence(cell)}</${tag.split(' ')[0]}>`).join('')}</tr>`;
    return `<table><thead>${row(head, 'th scope="col"')}</thead><tbody>${rows.map(cells => row(cells, 'td')).join('')}</tbody></table>`;
  }
  if (/^(?:[#>|!]|[-*] |\d+\. |---)/.test(block)) throw new Error(`This Markdown has no HTML yet:\n${block}`);
  return `<p>${sentence(lines.join(' '))}</p>`;
}
