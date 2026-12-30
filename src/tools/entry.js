import { siteLink, tools } from '../lab/apps.ts'
import { labHeader, logo, mark, setupHeader } from '../lab/navigation.js'

// Tools keep their own address and saved work, so each one opens beside this page.
const link = (href, name, more = '') => `<a href="${siteLink(href)}" target="_blank" rel="noopener noreferrer"${more}>${name}</a>`

document.querySelector('#home').insertAdjacentHTML('afterbegin', labHeader('tools'))
document.querySelector('footer .logo').innerHTML = logo
document.querySelector('#tools').innerHTML = tools.map(([id, { name, href, tool }]) => `<article class="tool-card" data-tool="${id}">
  <img src="${tool.cover}" alt="" width="1200" height="670">
  <div class="tool-copy">
    <span>${tool.category}</span>
    <h2>${name}</h2>
    <p>${tool.description}</p>
    <div class="tool-actions">${link(href, tool.action + ' ' + mark('go'), ` class="open" aria-label="${name} 새 창에서 열기"`)}${
      tool.practice ? link(tool.practice.href, tool.practice.name) : ''}</div>
  </div>
</article>`).join('')
// Visiting a teacher's tool is not a child's daily attendance.
setupHeader(() => {})
