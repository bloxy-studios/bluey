/**
 * The diagram source is model output: a `click … href` directive survives
 * mermaid's strict mode and would navigate the HUD itself to a site of the
 * model's choosing. Diagrams are pictures here — links are made inert.
 */
export function withoutLinks(svg: string): string {
  return svg.replace(/\s(?:xlink:)?href\s*=\s*(?:"[^"#][^"]*"|'[^'#][^']*')/gi, "");
}
