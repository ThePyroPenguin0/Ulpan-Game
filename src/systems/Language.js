// Supported translation languages
export const LANGUAGES = Object.freeze([
    { code: 'en', name: 'English' },
    { code: 'de', name: 'Deutsch' },
    { code: 'ru', name: 'Русский' },
    { code: 'es', name: 'Español' },
    { code: 'tr', name: 'Türkçe' }
].map(Object.freeze));


// Local storage identifier
export const LANGUAGE_KEY =
    'ulpan-game.translation-language.v1';


// Validate a language code
export const isLanguage = code =>
    LANGUAGES.some(l => l.code === code);


// Retrieve a language's display name
export const languageName = code =>
    LANGUAGES.find(l => l.code === code)?.name
    ?? LANGUAGES[0].name;


// Load the player's preferred language
export function loadLanguage(storage) {

    try {

        const value = (
            storage ?? globalThis.localStorage
        ).getItem(LANGUAGE_KEY);

        return isLanguage(value) ? value : 'en';

    } catch {

        return 'en';

    }

}


// Save the player's preferred language
export function saveLanguage(code, storage) {

    if (!isLanguage(code)) {
        return false;
    }

    try {

        (storage ?? globalThis.localStorage)
            .setItem(LANGUAGE_KEY, code);

        return true;

    } catch {

        return false;

    }

}


// Retrieve translations for a vocabulary entry
export function meaningsFor(item, code = 'en') {

    const local = item.translations?.[code];

    return Array.isArray(local) && local.length
        ? local
        : item.meanings;

}


// Normalize translations for comparison
const normalizeGloss = (value, code) =>
    value
        .normalize('NFC')
        .trim()
        .replace(/\s+/gu, ' ')
        .toLocaleLowerCase(code);


// Generate translation keys to prevent ambiguous
// matching choices across supported languages
export function translationKeys(item) {

    const codes = item.translations
        ? LANGUAGES.map(l => l.code)
        : ['en'];

    return [
        ...new Set(
            codes.flatMap(code =>
                meaningsFor(item, code).map(value =>
                    `${code}:${normalizeGloss(value, code)}`
                )
            )
        )
    ];

}