// Grammar labels describe the form without supplying a Hebrew pronoun.
export const pielGrammar = {
    en: {
        tenses: { present: 'present', past: 'past', future: 'future', imperative: 'imperative', infinitive: 'infinitive' },
        persons: ['first person', 'second person', 'third person'],
        genders: { masculine: 'masculine', feminine: 'feminine' },
        numbers: { singular: 'singular', plural: 'plural' },
        build: 'Build the Pi’el form from the root and grammar cues.'
    },
    de: {
        tenses: { present: 'Gegenwart', past: 'Vergangenheit', future: 'Zukunft', imperative: 'Imperativ', infinitive: 'Infinitiv' },
        persons: ['erste Person', 'zweite Person', 'dritte Person'],
        genders: { masculine: 'maskulin', feminine: 'feminin' },
        numbers: { singular: 'Singular', plural: 'Plural' },
        build: 'Bilde die Pi’el-Form aus Wurzel und Grammatikhilfen.'
    },
    es: {
        tenses: { present: 'presente', past: 'pasado', future: 'futuro', imperative: 'imperativo', infinitive: 'infinitivo' },
        persons: ['primera persona', 'segunda persona', 'tercera persona'],
        genders: { masculine: 'masculino', feminine: 'femenino' },
        numbers: { singular: 'singular', plural: 'plural' },
        build: 'Forma el Pi’el con la raíz y las pistas gramaticales.'
    },
    ru: {
        tenses: { present: 'настоящее', past: 'прошедшее', future: 'будущее', imperative: 'повелительное наклонение', infinitive: 'инфинитив' },
        persons: ['первое лицо', 'второе лицо', 'третье лицо'],
        genders: { masculine: 'мужской род', feminine: 'женский род' },
        numbers: { singular: 'единственное число', plural: 'множественное число' },
        build: 'Образуйте форму пиэль по корню и грамматическим подсказкам.'
    },
    tr: {
        tenses: { present: 'şimdiki zaman', past: 'geçmiş zaman', future: 'gelecek zaman', imperative: 'emir kipi', infinitive: 'mastar' },
        persons: ['birinci kişi', 'ikinci kişi', 'üçüncü kişi'],
        genders: { masculine: 'eril', feminine: 'dişil' },
        numbers: { singular: 'tekil', plural: 'çoğul' },
        build: 'Kök ve dilbilgisi ipuçlarıyla Pi’el biçimini oluştur.'
    }
};
