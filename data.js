// The findings of the feature in the address: report.html?project/feature. A shared file has them inside instead.
window.here = decodeURIComponent(location.search.slice(1).split('&')[0])
// Only plain names, so that an address cannot load anything else.
if (/^[\w-][\w .-]*\/[\w-][\w .-]*$/.test(here)) document.write(`<script src="data/${here.split('/').map(encodeURIComponent).join('/')}.js"><\/script>`)
