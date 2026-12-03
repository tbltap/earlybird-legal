// Static pages: the shared top bar and footer. Put these in the page (config.js is optional; without it the footer has no cities):
//   <header class="top" id="site-top"></header><div class="drawer" id="site-drawer"></div>   …page…   <footer class="site" id="site-foot"></footer>
//   <script src="/book/config.js"></script><script src="/book/links.js"></script>
//   <script type="module" src="/assets/js/shell.js" data-active="faq"></script>
import { renderShell } from "/book/shell.js?v=20261203look1";
const me = document.currentScript || document.querySelector('script[src*="/assets/js/shell.js"]');
renderShell({ active: me?.dataset.active || "" });
