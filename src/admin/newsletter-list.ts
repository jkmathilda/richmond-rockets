/** /admin/newsletters/ */
import { adminData } from '../club/store';
import { badge, byId, el, rowLink, table } from './dom';
import { formatDate, newsletterStatus } from './format';
import { requireAdmin } from './shell';

await requireAdmin();
const { newsletters } = await adminData();
newsletters.sort((a, b) => b.date.localeCompare(a.date));

byId('list').replaceChildren(
  newsletters.length
    ? table('Newsletters', ['Title', 'Date', 'Status', 'Actions'], newsletters.map((n) => {
        const href = `/admin/newsletters/edit/?id=${encodeURIComponent(n.id)}`;
        const status = newsletterStatus[n.status];
        return el('tr', {},
          el('th', { scope: 'row' }, el('a', { href }, n.title), n.excerpt && el('span', { class: 'adm-sub' }, n.excerpt)),
          el('td', { class: 'adm-nowrap' }, formatDate(n.date)),
          el('td', {}, badge(status.label, status.tone)),
          el('td', {}, el('div', { class: 'adm-acts' }, rowLink('Edit', n.title, href))));
      }))
    : el('p', { class: 'adm-none' }, 'No newsletters yet.'));
