/** Parses list markup built from data into the detached `<ol>` an element adopts as if it had been authored. */
export function parseList(html: string): Element | null {
	const template = document.createElement("template");
	template.innerHTML = html;
	return template.content.firstElementChild;
}
