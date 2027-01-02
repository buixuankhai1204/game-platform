import {
  categoriesOf,
  gamesFrom,
  matching,
  pageOf,
  readView,
  writeView,
  type Game,
  type View,
} from '../logic/list/list';

const games = gamesFrom(
  import.meta.glob<string>('/*.html', { query: '?raw', import: 'default', eager: true }),
);
const categories = categoriesOf(games);
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const search = find('#search') as HTMLInputElement;
const count = find('#count');

let view: View;

function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...inside: (Node | string)[]
) {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...inside);
  return element;
}

const addressOf = (next: View) => location.pathname + writeView(next);

function go(next: View) {
  const here = location.pathname + location.search;
  if (addressOf(next) !== here) history.pushState(null, '', addressOf(next));
  show(next);
}

function choice(label: string, next: View, chosen: false | 'page' | 'true', focusAfter: string) {
  const link = make('a', 'choice', label);
  link.href = addressOf(next);
  if (chosen) link.setAttribute('aria-current', chosen);
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    go(next);
    find(focusAfter).focus();
  });
  return link;
}

function ticket({ address, name, category, sentence }: Game) {
  const link = make('a', 'ticket', make('h2', '', name), make('p', '', sentence));
  link.href = address;
  link.prepend(make('span', 'stub', category));
  link.style.setProperty(
    '--hue',
    String(40 + (categories.indexOf(category) * 360) / categories.length),
  );
  return make('li', '', link);
}

function pageLinks(page: number, pages: number) {
  if (pages === 1) return [];
  const to = (label: string, target: number) =>
    choice(label, { ...view, page: target }, label === String(page) && 'page', '#count');
  const numbers = Array.from({ length: pages }, (_, index) => to(String(index + 1), index + 1));
  return [
    ...(page > 1 ? [to('Previous', page - 1)] : []),
    ...numbers,
    ...(page < pages ? [to('Next', page + 1)] : []),
  ];
}

function nothingFound() {
  const clear = make('button', 'choice', 'Show all games');
  clear.addEventListener('click', () => {
    search.value = '';
    go({ category: '', search: '', page: 1 });
    count.focus();
  });
  return [make('p', '', 'No game fits this search.'), clear];
}

function show(next: View) {
  view = next;
  const found = matching(games, view);
  const { page, pages, shown } = pageOf(found, view.page);
  const total = found.length === 1 ? '1 game' : `${found.length} games`;
  count.textContent = pages > 1 ? `${total}, page ${page} of ${pages}` : total;
  find('#categories').replaceChildren(
    ...['', ...categories].map((category) =>
      choice(
        category || 'All',
        { ...view, category, page: 1 },
        category === view.category && 'true',
        '#categories [aria-current]',
      ),
    ),
  );
  find('#games').replaceChildren(...shown.map(ticket));
  find('#nothing').replaceChildren(...(found.length === 0 ? nothingFound() : []));
  find('#pages').replaceChildren(...pageLinks(page, pages));
}

function showAddress() {
  const asked = readView(location.search, categories);
  search.value = asked.search;
  show(asked);
}

search.addEventListener('input', () => {
  show({ ...view, search: search.value, page: 1 });
  history.replaceState(null, '', addressOf(view));
});
window.addEventListener('popstate', showAddress);
showAddress();
