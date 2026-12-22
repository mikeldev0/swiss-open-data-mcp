// Prism publishes its types at the package root, not its core-only entry point.
declare module 'prismjs/components/prism-core.js' {
  import Prism from 'prismjs';
  export default Prism;
}
declare module 'prismjs/components/prism-json.js' {}
