// The page for people who build with a coding agent. Its words are the guide's, which is also what an agent gets.
import {escape} from './cells.mjs';
import {codeBlock, markdownToHtml, sentence} from './markdown.mjs';
import {aboutGuide, bay, demo, fit, head, hint, page, sheet, turnings} from './site-pages.mjs';

const fence = /^```(\w+)\n([^]*?)^```$/gm;
/** The guide in pieces: what each section says, and what there is to copy. */
const sectionsOf = text =>
  text.split(/^## /m).slice(1).map(section => {
    const [title, ...rest] = section.split('\n');
    const body = rest.join('\n');
    return {
      title,
      body,
      codes: Array.from(body.matchAll(fence), ([, language, code]) => [code.trimEnd(), language]),
      words: body.replaceAll(fence, '').split(/\n{2,}/).map(one => one.trim()).filter(Boolean),
    };
  });

export function agentsPage(guide, all, read, fonts, fileAt) {
  const [paste, skill, search, reads, checks] = sectionsOf(guide.text);
  const select = all.parts.find(({name}) => name === 'select');
  const size = path => `<b>${Math.max(1, Math.round(Buffer.byteLength(fileAt(path)) / 1000))} KB</b>`;
  const way = ({title, body}) => `<div class="cell"><h2>${title}</h2><div>${markdownToHtml(body)}</div></div>`;
  const text = (label, lines) => `<pre class="text" tabindex="0" role="region" aria-label="${label}"><code>${lines}</code></pre>`;
  // The guide about it has a script, and what that prints.
  const {codes: [script, , printed]} = sectionsOf(all.guides.find(({name}) => name === 'testing').text)[0];
  const files = Array.from(reads.words[1].matchAll(/^- (?:\[[^\]]+\]\(https:\/\/[^/]+([^)]+)\)|`https:\/\/[^/]+([^`]+)`): (.+)$/gm), ([, link, pattern, line]) => [link ?? pattern.replace('<part>', select.name), line]);

  const main = `<div class="s">
<div class="head first"><h1>${escape(guide.title)}</h1><p>${sentence(guide.line)}</p></div>
<div class="ways cells">
${[paste, skill, search].map(way).join('\n')}
</div>
</div>

${sheet('what-it-reads', `${head(reads.title, [sentence(reads.words[0])])}
<div class="both cells">
<div class="cell">${bay(`${demo(select, read, {more: fit})}<div class="foot"><p><a href="/docs/select">select</a> the way people see it.</p>${hint(select)}</div>`)}</div>
<div class="cell">${bay(`${text('The page of this part, as text', escape(fileAt('/docs/select.md')))}<div class="foot"><p><a href="/docs/select.md">docs/select.md</a>${size('/docs/select.md')}the way your agent reads it.</p></div>`)}</div>
</div>
<ul class="files cells">${files.map(([path, line]) => `<li class="cell"><a href="${path}"><span>${path.slice(1)}</span>${size(path)}</a><p>${sentence(line)}</p></li>`).join('')}</ul>`)}

${sheet('it-checks', `${head(checks.title, [sentence(checks.words[0])])}
<div class="both cells">
<div class="cell">${bay(`${codeBlock(...script)}<div class="foot"><p>your agent runs this.</p></div>`)}</div>
<div class="cell">${bay(`${text('What the script prints', escape(printed[0]))}<div class="foot"><p>and reads this.</p></div>`)}</div>
</div>
${turnings(all, guide.name)}`)}`;
  return page(all, {...aboutGuide(guide), fonts, main});
}
