// Public site light/dark theme. The site opens light (the brand look); a visitor's choice is
// kept in localStorage and applied before paint by THEME_SCRIPT, which the layout puts in <head>
// so a dark choice doesn't flash white. Kept out of the client component so the server layout
// gets the plain string.
export const THEME_KEY = 'dp-theme'

export const THEME_SCRIPT = `try{if(localStorage.getItem('${THEME_KEY}')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`
