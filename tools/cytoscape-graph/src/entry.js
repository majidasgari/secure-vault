import cytoscape from "cytoscape";
import fcose from "cytoscape-fcose";

cytoscape.use(fcose);

export const CYTOSCAPE_VERSION = typeof __CYTOSCAPE_VERSION__ === "string" ? __CYTOSCAPE_VERSION__ : "unknown";
export { cytoscape };
export default cytoscape;
