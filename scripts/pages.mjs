export function pagesFor(files, mode) {
  return files
    .filter((file) => file.endsWith('.html'))
    .filter((file) => mode !== 'production' || file !== 'starter.html')
    .sort();
}
