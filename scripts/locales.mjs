export const languages = [
  {code:'en',name:'English',locale:'en-GB',dir:'ltr'},
  {code:'ru',name:'Русский',locale:'ru-RU',dir:'ltr'},
  {code:'es',name:'Español',locale:'es-ES',dir:'ltr'},
  {code:'fr',name:'Français',locale:'fr-FR',dir:'ltr'},
  {code:'ar',name:'العربية',locale:'ar-SA',dir:'rtl'},
  {code:'id',name:'Bahasa Indonesia',locale:'id-ID',dir:'ltr'}
];
export const runtimeEnglish = {
  openMenu:'Open navigation', closeMenu:'Close navigation',
  searchUnavailable:'Search is temporarily unavailable. Please use the navigation to explore the website.',
  searchStart:'Start typing to explore JFUJI.', searching:'Searching…',
  results:'Results found: {count}', firstResults:'Showing the first {count}.',
  noResults:'No results found. Try another keyword.',
  projectCount:'Projects: {count}', storyCount:'Stories: {count}',
  previous:'Previous', next:'Next', previousPage:'Previous page', nextPage:'Next page', page:'Page {count}',
  invalidName:'Please enter your full name.', invalidMessage:'Please describe your project in at least 10 characters.',
  inquirySubject:'JFUJI project inquiry', greeting:'Hello JFUJI team,',
  name:'Name', email:'Email', company:'Company', phone:'Phone', country:'Country / region', solution:'Solution',
  notSpecified:'Not specified', copied:'Copied to clipboard', copyFallback:'Text selected — copy with your keyboard',
  heroTitle0:'Elevating life.',heroSubtitle0:'Connecting possibilities.',
  heroDescription0a:'Thoughtful engineering. Seamless journeys.',heroDescription0b:'Complete mobility solutions for a world on the move.',heroLink0:'Explore our solutions',
  heroTitle1:'Closer to home.',heroSubtitle1:'A level above.',
  heroDescription1a:'Personal spaces. Effortless connections.',heroDescription1b:'Discover home elevators designed around your life.',heroLink1:'Discover home elevators',
  heroTitle2:'Connecting spaces.',heroSubtitle2:'Keeping life in motion.',
  heroDescription2a:'From everyday places to shared destinations.',heroDescription2b:'Smooth, continuous movement for the modern city.',heroLink2:'Explore escalators & moving walks',
  language:'Choose language'
};
export const attributes = ['alt','aria-label','placeholder','title','data-title'];
export function needsTranslation(text) {
  return /[A-Za-z]{2}/.test(text) && !/^(?:(?:© \d{4} )?JFUJI Elevator Technology Co\., Ltd\.|JFUJI|FUJI|EN|A1|m²|https?:\/\/\S+|\S+@\S+)$/.test(text);
}
export function textNodes(node, callback) {
  if (['SCRIPT','STYLE','TIME'].includes(node.tagName)) return;
  if (node.nodeType===3) { callback(node); return; }
  for (const child of node.childNodes || []) textNodes(child,callback);
}
export const localizedUrl = (route,code) => code==='en'?route:`/${code}${route}`;
