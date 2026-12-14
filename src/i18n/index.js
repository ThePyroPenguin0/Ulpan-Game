import { isLanguage, languageName, loadLanguage, meaningsFor, saveLanguage } from '../systems/Language.js';
import en from './en.js';
import de from './de.js';
import ru from './ru.js';
import es from './es.js';
import tr from './tr.js';
import { productionMessages } from './production.js';
import { contextualMessages } from './contextual.js';
import { brandingMessages } from './branding.js';

const messages = { en, de, ru, es, tr };
const key = 'translationLanguage';

// Resolve on each scene entry. The registry also works when localStorage is blocked.
export function getLocale(registry) {
    const current = registry.get(key);
    const code = isLanguage(current) ? current : loadLanguage();
    if (current !== code) registry.set(key, code);
    return {
        code,
        name: languageName(code),
        ui: { ...messages[code], ...productionMessages[code], ...contextualMessages[code], ...brandingMessages[code] },
        meanings: item => meaningsFor(item, code)
    };
}

export function selectLanguage(registry, code) {
    if (!isLanguage(code)) return false;
    registry.set(key, code);
    return saveLanguage(code);
}
